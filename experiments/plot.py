"""Draw comparison plots from the verified benchmark summaries.

Reads only the published ``summary.json`` files; it never recomputes or
changes measurements. Usage, from the repository root:

    python experiments/plot.py [benchmark_dir] [output_dir] [--headlines]

Each chart is drawn at the size it occupies on its presentation slide, so the
font sizes in this file are the sizes the audience sees. Headlines and the
conditions footnote are omitted by default because the slides carry both;
pass --headlines for standalone copies.

Defaults: results/raw/benchmark-2026-11-19 and results/plots.
Requires matplotlib (listed in requirements.txt). Uses the Bahnschrift font
when it is installed (it ships with Windows) and falls back to DejaVu Sans.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.ticker import FuncFormatter  # noqa: E402

PUSH, PULL = "#1D4ED8", "#C2410C"
INK, MUTED, GRID = "#16181D", "#5B6270", "#DADDE3"
PAPER = "#F5F6F8"  # slide background, so charts sit on the slide without a white box
INTERVALS = (0.5, 2, 5)

# Slide placements in inches. Labels are 14-16 pt at these sizes.
WIDE = (12.1, 4.9)    # full-width chart under the slide title
SIDE = (8.0, 5.3)     # chart in the right 60% of the slide

plt.rcParams.update({
    "font.family": ["Bahnschrift", "DejaVu Sans"], "font.size": 15,
    "axes.labelsize": 15, "xtick.labelsize": 14, "ytick.labelsize": 14, "legend.fontsize": 15,
    "axes.edgecolor": MUTED, "axes.labelcolor": INK, "xtick.color": INK, "ytick.color": INK,
    "axes.spines.top": False, "axes.spines.right": False, "axes.facecolor": PAPER,
    "figure.facecolor": PAPER, "axes.grid": True, "grid.color": GRID, "grid.linewidth": 1,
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


def headline(fig, text):
    """Slides carry the takeaway as their title, so chart headlines are opt-in."""
    if HEADLINES:
        fig.suptitle(text, x=0.01, ha="left", fontsize=18, color=INK, weight="bold")


def footnote(fig, text):
    """Slides print the conditions as a caption, so the in-chart footnote is opt-in too."""
    if HEADLINES:
        fig.text(0.01, 0.005, text, color=MUTED, fontsize=11)


def figure(size, *args, **kwargs):
    return plt.subplots(*args, figsize=size, layout="constrained", **kwargs)


def thousands(value, _):
    return f"{value:,.0f}"


def save(fig, out: Path, name: str):
    out.mkdir(parents=True, exist_ok=True)
    fig.savefig(out / name, dpi=200, facecolor=PAPER)  # exact slide size, no tight crop
    plt.close(fig)


def tradeoff(data, out):
    """Messages per run vs p95 latency, 8 peers, 100 ms delay."""
    fig, axes = figure(WIDE, 1, 2, sharey=True)
    for ax, rate in zip(axes, (0.2, 1.0)):
        push = data[(8, rate, 0.5)][("push", 100.0)]
        ax.scatter(push["mean_messages"], push["mean_run_p95_ms"] / 1000, s=220, color=PUSH, zorder=3)
        ax.annotate("push", (push["mean_messages"], push["mean_run_p95_ms"] / 1000),
                    textcoords="offset points", xytext=(12, 2), color=PUSH, fontsize=15, weight="bold")
        xs, ys = [], []
        for interval in INTERVALS:
            row = data[(8, rate, interval)][("pull", 100.0)]
            xs.append(row["mean_messages"])
            ys.append(row["mean_run_p95_ms"] / 1000)
        ax.plot(xs, ys, color=PULL, linewidth=2.5, zorder=2)
        ax.scatter(xs, ys, s=220, color=PULL, zorder=3)
        for x, y, interval in zip(xs, ys, INTERVALS):
            ax.annotate(f"pull {interval:g} s", (x, y), textcoords="offset points",
                        xytext=(12, 2), color=PULL, fontsize=15, weight="bold")
        ax.set_xscale("log")
        ax.set_title("1 update/s" if rate == 1 else "1 update every 5 s",
                     fontsize=16, color=INK, loc="left", pad=8)
        ax.set_xlabel("Messages per 105 s run (log scale)")
        ax.xaxis.set_major_formatter(FuncFormatter(thousands))
        ax.set_xlim(120, 16000)
    axes[0].set_ylabel("p95 latency (s)")
    axes[0].set_ylim(0, 19)
    headline(fig, "Pull trades latency for messages; push sits in the low-latency corner")
    footnote(fig, "8 peers · 100 ms added one-way delay · means of 5 matched seeds")
    save(fig, out, "tradeoff-8peers-100ms.png")


def interval_latency(data, out):
    """p95 by pull interval at both delays, 8 peers, 1 update/s."""
    fig, ax = figure(WIDE)
    width = 0.36
    for offset, delay, alpha in ((-width / 2, 0.0, 0.5), (width / 2, 100.0, 1.0)):
        values = [data[(8, 1.0, i)][("pull", delay)]["mean_run_p95_ms"] / 1000 for i in INTERVALS]
        errors = [data[(8, 1.0, i)][("pull", delay)]["std_run_p95_ms"] / 1000 for i in INTERVALS]
        bars = ax.bar([x + offset for x in range(3)], values, width, yerr=errors, capsize=6,
                      color=PULL, alpha=alpha, label=f"pull, {delay:g} ms delay")
        ax.bar_label(bars, labels=[f"{v:.1f} s" for v in values], padding=5, fontsize=15, color=INK)
    push = max(data[(8, 1.0, i)][("push", 100.0)]["mean_run_p95_ms"] for i in INTERVALS) / 1000
    ax.axhline(push, color=PUSH, linewidth=3, label=f"push, 100 ms delay (≤ {push:.2f} s)")
    ax.set_xticks(range(3), [f"{i:g} s pull interval" for i in INTERVALS])
    ax.tick_params(axis="x", labelsize=15)
    ax.grid(axis="x", visible=False)
    ax.set_ylabel("p95 latency (s)")
    ax.set_ylim(0, 20)
    ax.legend(loc="upper left")
    headline(fig, "Longer pull intervals stretch the latency tail")
    footnote(fig, "8 peers · 1 update/s · error bars = sample SD across 5 seeds · push at 0 ms is under 0.01 s")
    save(fig, out, "latency-by-interval-8peers-rate1.png")


def traffic(data, out):
    """Messages and bytes per run at 1 update/s, 100 ms."""
    fig, axes = figure(SIDE, 1, 2)
    labels = ["push"] + [f"pull\n{i:g} s" for i in INTERVALS]
    colors = [PUSH, PULL, PULL, PULL]
    push = data[(8, 1.0, 0.5)][("push", 100.0)]
    pulls = [data[(8, 1.0, i)][("pull", 100.0)] for i in INTERVALS]
    for ax, field, title, scale in (
        (axes[0], "mean_messages", "Messages per run", 1),
        (axes[1], "mean_bytes", "Kilobytes per run", 1000),
    ):
        values = [push[field] / scale] + [row[field] / scale for row in pulls]
        bars = ax.bar(labels, values, color=colors, width=0.7)
        ax.bar_label(bars, labels=[f"{v:,.0f}" for v in values], padding=4, fontsize=14)
        ax.axhline(values[0], color=PUSH, linewidth=1.5, linestyle="--")
        ax.set_title(title, fontsize=16, loc="left", color=INK, pad=8)
        ax.yaxis.set_major_formatter(FuncFormatter(thousands))
        ax.set_ylim(0, max(values) * 1.15)
        ax.grid(axis="x", visible=False)
    headline(fig, "At a 5 s interval pull sends fewer messages than push, but still more bytes")
    footnote(fig, "8 peers · 1 update/s · 100 ms added one-way delay · 105 s counting window · TCP/IP headers excluded")
    save(fig, out, "traffic-8peers-rate1-100ms.png")


def scaling(data, out):
    """p95 vs ring size, 1 update/s, 0.5 s pull, 100 ms."""
    fig, ax = figure(WIDE)
    sizes = (4, 8, 16)
    for mode, color in (("pull", PULL), ("push", PUSH)):
        values = [data[(n, 1.0, 0.5)][(mode, 100.0)]["mean_run_p95_ms"] for n in sizes]
        ax.plot(sizes, values, marker="o", markersize=12, linewidth=3, color=color, label=mode)
        for n, v in zip(sizes, values):
            ax.annotate(f"{v:,.0f} ms", (n, v), textcoords="offset points", xytext=(0, 12),
                        ha="center", fontsize=15, color=color, weight="bold")
    ax.set_xticks(sizes, [f"{n} peers ({n // 2} hops)" for n in sizes])
    ax.tick_params(axis="x", labelsize=15)
    ax.set_xlim(3, 17)
    ax.set_ylabel("p95 latency (ms)")
    ax.yaxis.set_major_formatter(FuncFormatter(thousands))
    ax.set_ylim(0, 4400)
    ax.legend(loc="upper left")
    headline(fig, "Both tails roughly double as the ring doubles")
    footnote(fig, "1 update/s · 0.5 s pull interval · 100 ms added one-way delay · means of 5 matched seeds")
    save(fig, out, "scaling-p95-100ms.png")


def idle(data, out):
    """Idle messages per second; push is zero everywhere."""
    fig, ax = figure(SIDE)
    cases = [(8, 1.0, i) for i in INTERVALS] + [(4, 1.0, 0.5), (16, 1.0, 0.5)]
    labels = [f"{n} peers\npull {i:g} s" for n, _, i in cases]
    values = [data[c][("pull", 100.0)]["mean_idle_messages_per_second"] for c in cases]
    bars = ax.bar(labels, values, color=PULL, width=0.66)
    ax.bar_label(bars, labels=[f"{v:g}/s" for v in values], padding=4, fontsize=15)
    ax.text(0.02, 0.97, "push: 0/s in every run", transform=ax.transAxes, ha="left", va="top",
            fontsize=16, color=PUSH, weight="bold")
    ax.set_ylabel("Idle messages per second")
    ax.set_ylim(0, 150)
    ax.grid(axis="x", visible=False)
    headline(fig, "Pull keeps talking when nothing changes; push sends nothing")
    footnote(fig, "Last 20 s of each run, no writes · push measured 0 messages/s in every configuration")
    save(fig, out, "idle-traffic.png")


def crossover(data, out):
    """Message-count model (lines) against measured runs (points), 8 peers.

    push = 2 * peers * updates; pull = 4 * peers * ceil(window / interval).
    Both formulas reproduce every measured message count in the benchmark.
    """
    peers, window, duration = 8, 105, 60
    fig, axes = figure(SIDE, 1, 2, sharey=True)
    grid = [0.25 + 0.05 * k for k in range(0, 600)]
    for ax, rate in zip(axes, (1.0, 0.2)):
        push = 2 * peers * round(duration * rate)
        pull = [4 * peers * math.ceil(window / i) for i in grid]
        ax.plot(grid, pull, color=PULL, linewidth=2.5)
        ax.axhline(push, color=PUSH, linewidth=2.5)
        measured = [data[(peers, rate, i)][("pull", 100.0)]["mean_messages"] for i in INTERVALS]
        ax.scatter(INTERVALS, measured, s=110, color=PULL, edgecolor=PAPER, linewidth=2, zorder=4)
        ax.scatter([0.5], [data[(peers, rate, 0.5)][("push", 100.0)]["mean_messages"]], s=110, color=PUSH,
                   edgecolor=PAPER, linewidth=2, zorder=4)
        cross = 4 * window / (2 * round(duration * rate))  # pull == push over this 105 s window
        ax.axvline(cross, color=MUTED, linestyle="--", linewidth=1.5)
        ax.annotate(f"break-even\n≈ {cross:g} s", (cross, 9000), textcoords="offset points",
                    xytext=(6, 0), fontsize=14, color=INK, va="center")
        ax.text(29.5, push * 1.12, "push", color=PUSH, fontsize=15, weight="bold", ha="right", va="bottom")
        ax.text(5, 2200, "pull", color=PULL, fontsize=15, weight="bold", ha="left", va="center")
        ax.set_yscale("log")
        ax.set_xlim(0, 30)
        ax.set_ylim(100, 20000)
        ax.yaxis.set_major_formatter(FuncFormatter(thousands))
        ax.set_xlabel("Pull interval (s)")
        ax.set_title("1 update/s" if rate == 1 else "1 update every 5 s", fontsize=16, loc="left",
                     color=INK, pad=8)
    axes[0].set_ylabel("Messages per run (log scale)")
    headline(fig, "Simple formulas predict every message count")
    footnote(fig, "8 peers · lines: push = 2 × peers × updates, pull = 4 × peers × polls · dots: measured means, 100 ms")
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
