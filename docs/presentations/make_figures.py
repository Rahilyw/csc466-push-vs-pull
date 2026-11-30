"""Explanatory diagrams for the final presentation (not measurements).

Usage, from the repository root:  python docs/presentations/make_figures.py
Writes PNGs to docs/presentations/figures/. Colours match experiments/plot.py.
"""

from __future__ import annotations

import math
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch  # noqa: E402

PUSH, PULL = "#1D4ED8", "#C2410C"
PUSH_BG, PULL_BG = "#DBEAFE", "#FFEDD5"
INK, MUTED, LINE = "#111827", "#6B7280", "#CBD5E1"
OUT = Path(__file__).resolve().parent / "figures"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 16})


def canvas(w=16, h=9):
    fig = plt.figure(figsize=(w, h))
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, w)
    ax.set_ylim(0, h)
    ax.axis("off")
    return fig, ax


def save(fig, name):
    OUT.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT / name, dpi=150, facecolor="white")
    plt.close(fig)


def arrow(ax, a, b, color, width=2.5, rad=0.0, style="-|>", ls="-", shrink=26):
    ax.add_patch(FancyArrowPatch(a, b, arrowstyle=style, mutation_scale=22, color=color, linewidth=width,
                                 linestyle=ls, connectionstyle=f"arc3,rad={rad}", shrinkA=shrink, shrinkB=shrink))


def ring(ax, cx, cy, r, n=8):
    pts = [(cx + r * math.sin(2 * math.pi * k / n), cy + r * math.cos(2 * math.pi * k / n)) for k in range(n)]
    for k in range(n):
        a, b = pts[k], pts[(k + 1) % n]
        ax.plot([a[0], b[0]], [a[1], b[1]], color=LINE, linewidth=3, zorder=1)
    return pts


def node(ax, xy, label, face="white", edge=INK, size=0.42, text=INK, weight="bold"):
    ax.add_patch(plt.Circle(xy, size, facecolor=face, edgecolor=edge, linewidth=2.5, zorder=3))
    ax.text(*xy, label, ha="center", va="center", fontsize=15, color=text, weight=weight, zorder=4)


def strategies():
    """Same 8-peer ring, two ways to spread one write from P0."""
    fig, ax = canvas()
    for cx, color, bg, title in ((4.1, PUSH, PUSH_BG, "PUSH"), (11.9, PULL, PULL_BG, "PULL")):
        ax.add_patch(FancyBboxPatch((cx - 3.7, 0.55), 7.4, 7.9, boxstyle="round,pad=0,rounding_size=0.3",
                                    facecolor=bg, edgecolor="none", zorder=0))
        ax.text(cx - 3.35, 7.85, title, fontsize=30, weight="bold", color=color, va="center")
        pts = ring(ax, cx, 4.35, 2.45)
        hops = [0, 1, 2, 3, 4, 3, 2, 1]
        for k, p in enumerate(pts):
            writer = k == 0
            node(ax, p, f"P{k}", face=color if writer else "white", edge=color,
                 text="white" if writer else INK)
            if not writer:
                below = k == 4
                ax.text(p[0] + (0.85 if below else 0.75 if p[0] >= cx else -0.75), p[1] + 0.05,
                        f"hop {hops[k]}", ha="center", va="center", fontsize=12, color=MUTED)
        if color == PUSH:
            order = [(0, 1), (1, 2), (2, 3), (3, 4), (0, 7), (7, 6), (6, 5)]
            for a, b in order:
                arrow(ax, pts[a], pts[b], PUSH, width=3, rad=-0.25 if b in (1, 2, 3, 4) else 0.25)
            ax.text(cx, 1.05, "Writer sends at once; each peer forwards once.\nCost per hop: one message delay.",
                    ha="center", va="center", fontsize=15, color=INK)
        else:
            for k in range(8):
                a, b = pts[k], pts[(k + 1) % 8]
                arrow(ax, a, b, PULL, width=2, rad=0.0, style="<|-|>", ls="--", shrink=28)
            ax.text(cx, 4.65, "every peer polls\nboth neighbours", ha="center", va="center", fontsize=16,
                    color=PULL, weight="bold")
            ax.text(cx, 3.85, "request + reply,\nevery interval", ha="center", va="center", fontsize=14,
                    color=INK)
            ax.text(cx, 1.05, "Peers ask neighbours on a timer.\nCost per hop: wait for next poll + round trip.",
                    ha="center", va="center", fontsize=15, color=INK)
    save(fig, "strategies-ring.png")


def architecture():
    fig, ax = canvas()
    ax.add_patch(FancyBboxPatch((5.6, 7.35), 4.8, 1.15, boxstyle="round,pad=0,rounding_size=0.2",
                                facecolor="#F1F5F9", edgecolor=MUTED, linewidth=2))
    ax.text(8, 7.92, "Controller process", ha="center", va="center", fontsize=19, weight="bold", color=INK)
    pts = ring(ax, 8, 4.0, 2.2)
    for k, p in enumerate(pts):
        node(ax, p, f"P{k}", size=0.46)
    ax.add_patch(FancyArrowPatch((6.2, 7.35), (6.2, 5.3), arrowstyle="<|-|>", mutation_scale=18, color=MUTED,
                                 linewidth=1.8, linestyle=":"))
    ax.text(6.0, 6.35, "pipes to\nall 8 peers", ha="right", va="center", fontsize=13, color=MUTED)
    ax.text(8, 4.0, "TCP ring\n8 OS processes", ha="center", va="center", fontsize=16, color=INK)
    # Left callouts
    notes_left = [("Versioned store", "one writer per key,\nversions only increase"),
                  ("Neighbours only", "each peer talks to\nits left and right peer")]
    for i, (h, b) in enumerate(notes_left):
        y = 5.6 - i * 2.3
        ax.text(0.5, y, h, fontsize=18, weight="bold", color=INK)
        ax.text(0.5, y - 0.95, b, fontsize=15, color=MUTED)
    notes_right = [("Control pipes", "start, writes, logs —\nnever sync records"),
                   ("Same host", "one shared monotonic\nclock for all timing")]
    for i, (h, b) in enumerate(notes_right):
        y = 5.6 - i * 2.3
        ax.text(11.6, y, h, fontsize=18, weight="bold", color=INK)
        ax.text(11.6, y - 0.95, b, fontsize=15, color=MUTED)
    # Frame format
    x0, y0 = 4.3, 0.15
    ax.add_patch(FancyBboxPatch((x0, y0), 2.0, 0.6, boxstyle="square,pad=0", facecolor=INK, edgecolor=INK))
    ax.text(x0 + 1.0, y0 + 0.3, "4-byte length", ha="center", va="center", color="white", fontsize=13, weight="bold")
    ax.add_patch(FancyBboxPatch((x0 + 2.0, y0), 5.4, 0.6, boxstyle="square,pad=0", facecolor="white", edgecolor=INK,
                                linewidth=2))
    ax.text(x0 + 4.7, y0 + 0.3, 'UTF-8 JSON  {"type": "push", "record": {...}}', ha="center", va="center",
            color=INK, fontsize=13, family="DejaVu Sans Mono")
    ax.text(x0 - 0.2, y0 + 0.3, "Every frame:", ha="right", va="center", fontsize=15, color=MUTED)
    save(fig, "architecture.png")


def sequences():
    fig, ax = canvas()
    for x0, color, bg, title in ((0.35, PUSH, PUSH_BG, "PUSH"), (8.2, PULL, PULL_BG, "PULL  (one round trip)")):
        ax.add_patch(FancyBboxPatch((x0, 0.35), 7.45, 8.3, boxstyle="round,pad=0,rounding_size=0.3",
                                    facecolor=bg, edgecolor="none"))
        ax.text(x0 + 0.35, 8.05, title, fontsize=24, weight="bold", color=color, va="center")
    # Push lanes
    lanes = {"P0\nwriter": 1.6, "P1": 4.1, "P2": 6.6}
    for name, x in lanes.items():
        ax.text(x, 7.1, name, ha="center", va="center", fontsize=16, weight="bold", color=INK)
        ax.plot([x, x], [6.55, 2.35], color=MUTED, linewidth=1.5, linestyle=":")

    def msg(x1, x2, y, label, color, ls="-", dy=0.55):
        ax.add_patch(FancyArrowPatch((x1, y), (x2, y - dy), arrowstyle="-|>", mutation_scale=20, color=color,
                                     linewidth=2.5, linestyle=ls))
        ax.text((x1 + x2) / 2, y - dy / 2 + 0.22, label, ha="center", fontsize=13, color=INK,
                family="DejaVu Sans Mono")

    ax.text(1.6, 6.3, "write v3", ha="center", fontsize=13, color=PUSH, weight="bold",
            bbox=dict(facecolor=PUSH_BG, edgecolor="none", pad=2))
    msg(1.6, 4.1, 6.0, "push(key, v3)", PUSH)
    ax.text(4.1, 5.05, "newer → accept", ha="center", fontsize=13, color=PUSH, weight="bold",
            bbox=dict(facecolor="white", edgecolor="none", pad=2))
    msg(4.1, 6.6, 4.6, "push(key, v3)", PUSH)
    msg(4.1, 1.6, 4.6, "push(key, v3)", PUSH)
    ax.text(1.6, 3.6, "already v3 →\ndrop, no forward", ha="center", fontsize=13, color=MUTED,
            bbox=dict(facecolor="white", edgecolor="none", pad=2))
    ax.text(4.05, 1.55, "Versions stop duplicates looping.\nPer update: 2 messages per peer.",
            ha="center", fontsize=15, color=INK)
    # Pull lanes
    for name, x in (("P1\nasks", 10.0), ("P0\nanswers", 14.2)):
        ax.text(x, 7.1, name, ha="center", va="center", fontsize=16, weight="bold", color=INK)
        ax.plot([x, x], [6.55, 2.35], color=MUTED, linewidth=1.5, linestyle=":")
    msg(10.0, 14.2, 6.0, "pull_request {versions}", PULL)
    msg(14.2, 10.0, 5.2, "pull_reply [newer records]", PULL)
    ax.text(12.1, 4.15, "wait one interval", ha="center", fontsize=13, color=PULL, weight="bold")
    msg(10.0, 14.2, 3.75, "pull_request {versions}", PULL)
    msg(14.2, 10.0, 2.95, "pull_reply [ ]  (empty)", PULL, ls="--")
    ax.text(12.1, 1.55, "Proposal: two round trips → now one.\nPer poll: 4 messages per peer.",
            ha="center", fontsize=15, color=INK)
    save(fig, "message-flows.png")


def timeline():
    fig, ax = canvas(16, 5)
    segs = [(0, 60, "Writes: 60 s", "#E2E8F0"), (60, 85, "Settling: 25 s", "#F1F5F9"), (85, 105, "Idle: 20 s", "#FEF3C7")]
    scale = 14 / 105
    x0 = 1.0
    for a, b, label, color in segs:
        ax.add_patch(FancyBboxPatch((x0 + a * scale, 2.0), (b - a) * scale, 1.2, boxstyle="square,pad=0",
                                    facecolor=color, edgecolor="white", linewidth=4))
        ax.text(x0 + (a + b) / 2 * scale, 2.6, label, ha="center", va="center", fontsize=18, weight="bold", color=INK)
    for t in range(0, 60, 5):
        ax.plot([x0 + t * scale] * 2, [3.2, 3.5], color=INK, linewidth=2)
    ax.text(x0, 3.75, "seeded writes on a fixed schedule: 1 per s or 1 per 5 s, identical for push and pull", fontsize=14, color=MUTED)
    for t, label in ((85, "convergence\ndeadline"), (105, "end")):
        ax.plot([x0 + t * scale] * 2, [1.7, 3.5], color=INK, linewidth=2)
        ax.text(x0 + t * scale, 1.15, label, ha="center", fontsize=14, color=INK)
    ax.annotate("", (x0 + 105 * scale, 0.55), (x0, 0.55),
                arrowprops=dict(arrowstyle="<->", color=PULL, linewidth=2))
    ax.text(x0 + 52.5 * scale, 0.15, "traffic counted over all 105 s", ha="center", fontsize=14, color=PULL)
    ax.text(x0 + 95 * scale, 4.4, "idle traffic\nmeasured here", ha="center", fontsize=14, color=INK, weight="bold")
    save(fig, "run-timeline.png")


if __name__ == "__main__":
    for draw in (strategies, architecture, sequences, timeline):
        draw()
    print(f"wrote 4 figures to {OUT}")
