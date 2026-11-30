"""Draw comparison plots from the verified benchmark summaries.

Reads only the published ``summary.json`` files; it never recomputes or
changes measurements. Usage, from the repository root:

    python experiments/plot.py [benchmark_dir] [output_dir] [--headlines]

Charts omit their headline by default because slides carry it as the title.

Defaults: results/raw/benchmark-2026-11-19 and results/plots.
Requires matplotlib (listed in requirements.txt).
"""

from __future__ import annotations

import json
from pathlib import Path
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.ticker import FuncFormatter  # noqa: E402

PUSH, PULL = "#1D4ED8", "#C2410C"
INK, MUTED, GRID = "#111827", "#6B7280", "#E5E7EB"
INTERVALS = (0.5, 2, 5)

plt.rcParams.update({
    "font.family": "DejaVu Sans", "font.size": 15, "axes.edgecolor": MUTED,
    "axes.labelcolor": INK, "xtick.color": INK, "ytick.color": INK,
    "axes.spines.top": False, "axes.spines.right": False,
    "axes.grid": True, "grid.color": GRID, "grid.linewidth": 1,
    "axes.axisbelow": True, "legend.frameon": False, "figure.dpi": 100,
})


def load(root: Path) -> dict:
    data = {}
    for path in sorted(root.glob("peers*/summary.json")):
        name = path.parent.name  # e.g. peers8-rate1-pull0.5
        peers, rate, pull = name.removeprefix("peers").split("-")
        key = (int(peers), float(rate.removeprefix("rate")), float(pull.removeprefix("pull")))
        summary = json.loads(path.read_text(encoding="utf-8"))
        if summary.get("completeness", {}).get("status") != "complete":
            raise ValueError(f"{path} is not a verified complete batch")
        data[key] = {(row["mode"], row["delay_ms"]): row for row in summary["rows"]}
    return data


HEADLINES = "--headlines" in sys.argv


def headline(fig, text, **kwargs):
    """Slides carry the takeaway as their title, so chart headlines are opt-in."""
    if HEADLINES:
        fig.suptitle(text, **kwargs)


def thousands(value, _):
    return f"{value:,.0f}"


def save(fig, out: Path, name: str):
    out.mkdir(parents=True, exist_ok=True)
    fig.savefig(out / name, dpi=150, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def tradeoff(data, out):
    """Messages per run vs p95 latency, 8 peers, 100 ms delay."""
    fig, axes = plt.subplots(1, 2, figsize=(16, 6.6), sharey=True)
    for ax, rate in zip(axes, (0.2, 1.0)):
        push = data[(8, rate, 0.5)][("push", 100.0)]
        ax.scatter(push["mean_messages"], push["mean_run_p95_ms"] / 1000, s=260, color=PUSH, zorder=3)
        ax.annotate("push", (push["mean_messages"], push["mean_run_p95_ms"] / 1000),
                    textcoords="offset points", xytext=(14, -4), color=PUSH, fontsize=16, weight="bold")
        xs, ys = [], []
        for interval in INTERVALS:
            row = data[(8, rate, interval)][("pull", 100.0)]
            xs.append(row["mean_messages"])
            ys.append(row["mean_run_p95_ms"] / 1000)
        ax.plot(xs, ys, color=PULL, linewidth=2.5, zorder=2)
        ax.scatter(xs, ys, s=260, color=PULL, zorder=3)
        for x, y, interval in zip(xs, ys, INTERVALS):
            ax.annotate(f"pull {interval:g} s", (x, y), textcoords="offset points",
                        xytext=(14, 4), color=PULL, fontsize=16, weight="bold")
        ax.set_xscale("log")
        ax.set_title(f"{rate:g} update/s" if rate == 1 else f"{rate:g} updates/s (1 per 5 s)",
                     fontsize=18, color=INK, loc="left", pad=12)
        ax.set_xlabel("Messages per 105 s run (log scale)")
        ax.xaxis.set_major_formatter(FuncFormatter(thousands))
        ax.set_xlim(120, 14000)
    axes[0].set_ylabel("p95 propagation latency (s)")
    axes[0].set_ylim(0, 19)
    headline(fig, "Pull trades latency for messages; push sits in the low-latency corner",
                 x=0.06, ha="left", fontsize=20, color=INK, weight="bold")
    fig.text(0.06, -0.03, "8 peers · 100 ms added one-way delay · means of 5 matched seeds",
             color=MUTED, fontsize=13)
    save(fig, out, "tradeoff-8peers-100ms.png")


def interval_latency(data, out):
    """p95 by pull interval at both delays, 8 peers, 1 update/s."""
    fig, ax = plt.subplots(figsize=(16, 6.6))
    width = 0.38
    for offset, delay, alpha in ((-width / 2, 0.0, 0.55), (width / 2, 100.0, 1.0)):
        values = [data[(8, 1.0, i)][("pull", delay)]["mean_run_p95_ms"] / 1000 for i in INTERVALS]
        errors = [data[(8, 1.0, i)][("pull", delay)]["std_run_p95_ms"] / 1000 for i in INTERVALS]
        bars = ax.bar([x + offset for x in range(3)], values, width, yerr=errors, capsize=6,
                      color=PULL, alpha=alpha, label=f"pull, {delay:g} ms")
        ax.bar_label(bars, labels=[f"{v:.1f} s" for v in values], padding=6, fontsize=14, color=INK)
    push = max(data[(8, 1.0, i)][("push", 100.0)]["mean_run_p95_ms"] for i in INTERVALS) / 1000
    ax.axhline(push, color=PUSH, linewidth=3, label=f"push, 100 ms (≤ {push:.2f} s)")
    ax.set_xticks(range(3), [f"{i:g} s pull interval" for i in INTERVALS])
    ax.set_ylabel("p95 propagation latency (s)")
    ax.set_ylim(0, 20)
    ax.legend(loc="upper left", fontsize=15)
    headline(fig, "Longer pull intervals stretch the latency tail",
                 x=0.06, ha="left", fontsize=20, color=INK, weight="bold")
    fig.text(0.06, -0.03, "8 peers · 1 update/s · error bars = sample SD across 5 seeds · push at 0 ms is under 0.01 s",
             color=MUTED, fontsize=13)
    save(fig, out, "latency-by-interval-8peers-rate1.png")


def traffic(data, out):
    """Messages and bytes per run at 1 update/s, 100 ms."""
    fig, axes = plt.subplots(1, 2, figsize=(16, 6.6))
    labels = ["push"] + [f"pull {i:g} s" for i in INTERVALS]
    colors = [PUSH, PULL, PULL, PULL]
    push = data[(8, 1.0, 0.5)][("push", 100.0)]
    pulls = [data[(8, 1.0, i)][("pull", 100.0)] for i in INTERVALS]
    for ax, field, title, scale, unit in (
        (axes[0], "mean_messages", "Messages per run", 1, ""),
        (axes[1], "mean_bytes", "Application bytes per run", 1000, " KB"),
    ):
        values = [push[field] / scale] + [row[field] / scale for row in pulls]
        bars = ax.bar(labels, values, color=colors)
        ax.bar_label(bars, labels=[f"{v:,.0f}{unit}" for v in values], padding=6, fontsize=14)
        ax.axhline(values[0], color=PUSH, linewidth=1.5, linestyle="--")
        ax.set_title(title, fontsize=18, loc="left", color=INK, pad=12)
        ax.yaxis.set_major_formatter(FuncFormatter(thousands))
        ax.set_ylim(0, max(values) * 1.15)
    headline(fig, "At a 5 s interval pull sends fewer messages than push, but still more bytes",
                 x=0.06, ha="left", fontsize=20, color=INK, weight="bold")
    fig.text(0.06, -0.03, "8 peers · 1 update/s · 100 ms added one-way delay · 105 s counting window · TCP/IP headers excluded",
             color=MUTED, fontsize=13)
    save(fig, out, "traffic-8peers-rate1-100ms.png")


def scaling(data, out):
    """p95 vs ring size, 1 update/s, 0.5 s pull, 100 ms."""
    fig, ax = plt.subplots(figsize=(16, 6.6))
    sizes = (4, 8, 16)
    for mode, color in (("pull", PULL), ("push", PUSH)):
        values = [data[(n, 1.0, 0.5)][(mode, 100.0)]["mean_run_p95_ms"] for n in sizes]
        ax.plot(sizes, values, marker="o", markersize=14, linewidth=3, color=color, label=mode)
        for n, v in zip(sizes, values):
            ax.annotate(f"{v:,.0f} ms", (n, v), textcoords="offset points", xytext=(0, 14),
                        ha="center", fontsize=14, color=color, weight="bold")
    ax.set_xticks(sizes, [f"{n} peers" for n in sizes])
    ax.set_ylabel("p95 propagation latency (ms)")
    ax.yaxis.set_major_formatter(FuncFormatter(thousands))
    ax.set_ylim(0, 4400)
    ax.legend(loc="upper left", fontsize=16)
    headline(fig, "Both tails roughly double as the ring doubles",
                 x=0.06, ha="left", fontsize=20, color=INK, weight="bold")
    fig.text(0.06, -0.03, "1 update/s · 0.5 s pull interval · 100 ms added one-way delay · means of 5 matched seeds",
             color=MUTED, fontsize=13)
    save(fig, out, "scaling-p95-100ms.png")


def idle(data, out):
    """Idle messages per second; push is zero everywhere."""
    fig, ax = plt.subplots(figsize=(16, 6.6))
    cases = [(8, 1.0, i) for i in INTERVALS] + [(4, 1.0, 0.5), (16, 1.0, 0.5)]
    labels = [f"{n} peers\npull {i:g} s" for n, _, i in cases]
    values = [data[c][("pull", 100.0)]["mean_idle_messages_per_second"] for c in cases]
    bars = ax.bar(labels, values, color=PULL)
    ax.bar_label(bars, labels=[f"{v:.1f}/s" for v in values], padding=6, fontsize=14)
    ax.set_ylabel("Idle messages per second")
    ax.set_ylim(0, 145)
    headline(fig, "Pull keeps talking when nothing changes; push sends nothing",
                 x=0.06, ha="left", fontsize=20, color=INK, weight="bold")
    fig.text(0.06, -0.03, "Last 20 s of each run, no writes · push measured 0 messages/s in every configuration",
             color=MUTED, fontsize=13)
    save(fig, out, "idle-traffic.png")


def crossover(data, out):
    """Message-count model (lines) against measured runs (points), 8 peers.

    push = 2 * peers * updates; pull = 4 * peers * ceil(window / interval).
    Both formulas reproduce every measured message count in the benchmark.
    """
    import math

    peers, window, duration = 8, 105, 60
    fig, axes = plt.subplots(1, 2, figsize=(16, 6.6), sharey=True)
    grid = [0.25 + 0.05 * k for k in range(0, 600)]
    for ax, rate in zip(axes, (1.0, 0.2)):
        push = 2 * peers * round(duration * rate)
        pull = [4 * peers * math.ceil(window / i) for i in grid]
        ax.plot(grid, pull, color=PULL, linewidth=3, label="pull (model)")
        ax.axhline(push, color=PUSH, linewidth=3, label="push (model)")
        measured = [data[(peers, rate, i)][("pull", 100.0)]["mean_messages"] for i in INTERVALS]
        ax.scatter(INTERVALS, measured, s=180, color=PULL, edgecolor="white", linewidth=2, zorder=4,
                   label="pull (measured)")
        ax.scatter([0.5], [data[(peers, rate, 0.5)][("push", 100.0)]["mean_messages"]], s=180, color=PUSH,
                   edgecolor="white", linewidth=2, zorder=4, label="push (measured)")
        cross = 4 * window / (2 * round(duration * rate))  # pull == push over this 105 s window
        ax.axvline(cross, color=MUTED, linestyle="--", linewidth=1.5)
        ax.annotate(f"break-even ≈ {cross:g} s\n(longer intervals:\npull sends fewer)", (cross, push),
                    textcoords="offset points", xytext=(12, 40), fontsize=15, color=INK)
        ax.set_yscale("log")
        ax.set_xlim(0, 30)
        ax.set_ylim(100, 20000)
        ax.yaxis.set_major_formatter(FuncFormatter(thousands))
        ax.set_xlabel("Pull interval (s)")
        ax.set_title("1 update/s" if rate == 1 else "1 update every 5 s", fontsize=18, loc="left", color=INK, pad=12)
    axes[0].set_ylabel("Messages per 105 s run (log scale)")
    axes[0].legend(loc="upper right", fontsize=13)
    headline(fig, "Simple formulas predict every message count",
             x=0.06, ha="left", fontsize=20, color=INK, weight="bold")
    fig.text(0.06, -0.03, "8 peers · lines: push = 2 × peers × updates, pull = 4 × peers × polls · dots: measured means, 100 ms",
             color=MUTED, fontsize=13)
    save(fig, out, "crossover-model-8peers.png")


def main(argv):
    args = [a for a in argv[1:] if not a.startswith("--")]
    root = Path(args[0]) if args else Path("results/raw/benchmark-2026-11-19")
    out = Path(args[1]) if len(args) > 1 else Path("results/plots")
    data = load(root)
    draws = (tradeoff, interval_latency, traffic, scaling, idle, crossover)
    for draw in draws:
        draw(data, out)
    print(f"wrote {len(draws)} plots to {out}")


if __name__ == "__main__":
    main(sys.argv)
