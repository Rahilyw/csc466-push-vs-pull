"""Explanatory diagrams for the final presentation (not measurements).

Usage, from the repository root:  python docs/presentations/make_figures.py
Writes PNGs to docs/presentations/figures/. Colours match experiments/plot.py.

Every canvas is measured in inches at the size the figure occupies on its slide,
so coordinates are slide inches and font sizes are the sizes the audience sees.
"""

from __future__ import annotations

import math
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch  # noqa: E402

PUSH, PULL = "#1D4ED8", "#C2410C"
PUSH_BG, PULL_BG = "#E1E8F8", "#F8E6DC"
INK, MUTED, LINE = "#16181D", "#5B6270", "#B8BEC8"
PAPER = "#F5F6F8"
MONO = "DejaVu Sans Mono"
OUT = Path(__file__).resolve().parent / "figures"
plt.rcParams.update({"font.family": ["Bahnschrift", "DejaVu Sans"], "font.size": 15})


def canvas(w, h):
    fig = plt.figure(figsize=(w, h), facecolor=PAPER)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, w)
    ax.set_ylim(0, h)
    ax.set_aspect("equal")
    ax.axis("off")
    return fig, ax


def save(fig, name):
    OUT.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT / name, dpi=200, facecolor=PAPER)
    plt.close(fig)


def panel(ax, x, y, w, h, color):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.18",
                                facecolor=color, edgecolor="none", zorder=0))


def arrow(ax, a, b, color, width=2.2, rad=0.0, style="-|>", ls="-", shrink=20, scale=16):
    ax.add_patch(FancyArrowPatch(a, b, arrowstyle=style, mutation_scale=scale, color=color, linewidth=width,
                                 linestyle=ls, connectionstyle=f"arc3,rad={rad}", shrinkA=shrink,
                                 shrinkB=shrink, zorder=2))


def ring_points(cx, cy, r, n=8):
    return [(cx + r * math.sin(2 * math.pi * k / n), cy + r * math.cos(2 * math.pi * k / n)) for k in range(n)]


def ring_edges(ax, pts):
    for k in range(len(pts)):
        a, b = pts[k], pts[(k + 1) % len(pts)]
        ax.plot([a[0], b[0]], [a[1], b[1]], color=LINE, linewidth=2.5, zorder=1)


def node(ax, xy, label, color=INK, lit=False, r=0.27, size=14):
    ax.add_patch(plt.Circle(xy, r, facecolor=color if lit else "white", edgecolor=color, linewidth=2.2,
                            zorder=3))
    ax.text(*xy, label, ha="center", va="center", fontsize=size, color="white" if lit else INK, zorder=4)


# Slide 4: the same ring, two ways to spread one write from P0. The slide builds
# through four frames on click; the last frame is also saved as strategies-ring.png.
HOPS = [0, 1, 2, 3, 4, 3, 2, 1]


def strategies_frame(step: int):
    w, h = 12.1, 5.3
    fig, ax = canvas(w, h)
    pw = 5.85
    for x0, color, bg, title in ((0, PUSH, PUSH_BG, "Push"), (w - pw, PULL, PULL_BG, "Pull")):
        panel(ax, x0, 0, pw, h, bg)
        ax.text(x0 + 0.3, h - 0.42, title, fontsize=22, color=color, va="center")
        cx, cy = x0 + pw / 2, 2.85
        pts = ring_points(cx, cy, 1.45)
        ring_edges(ax, pts)
        if color == PUSH:
            lit = set(range(8)) if step >= 1 else {0}
            if step >= 1:
                for a, b in ((0, 1), (1, 2), (2, 3), (3, 4), (0, 7), (7, 6), (6, 5)):
                    arrow(ax, pts[a], pts[b], PUSH, rad=-0.3 if b in (1, 2, 3, 4) else 0.3)
            caption = ("Each peer forwards once. Everyone has it after\n4 hops, each costing one message delay."
                       if step >= 1 else "P0 writes a new version.")
        else:
            lit = {0}
            if step >= 2:
                for k in range(8):
                    arrow(ax, pts[k], pts[(k + 1) % 8], PULL, width=1.6, style="<|-|>", ls=(0, (3, 2)),
                          shrink=22, scale=13)
                lit = {0, 1, 7} if step == 2 else set(range(8))
            caption = {0: "P0 writes a new version.",
                       1: "Nobody announces anything.\nThe write waits for the next poll.",
                       2: "Every peer polls both neighbours on a timer.\nOne hop per poll: P1 and P7 have it.",
                       3: "Everyone has it after 4 polls, each costing\nup to one interval plus a round trip."}[step]
        for k, p in enumerate(pts):
            node(ax, p, f"P{k}", color=color, lit=k in lit)
            if k and k in lit and (color == PUSH or step == 3):
                dx = 0.62 if p[0] > cx + 0.01 else -0.62 if p[0] < cx - 0.01 else 0
                dy = -0.44 if k == 4 else 0
                ax.text(p[0] + dx, p[1] + dy, f"hop {HOPS[k]}", ha="center", va="center", fontsize=13,
                        color=MUTED)
        ax.text(x0 + 0.3, 0.55, caption, fontsize=15, color=INK, va="center", linespacing=1.3)
    return fig


def strategies():
    for step in range(4):
        save(strategies_frame(step), f"strategies-step{step}.png")
    save(strategies_frame(3), "strategies-ring.png")


def architecture():
    """Slide 6, left 60%: controller, TCP ring, frame format."""
    w, h = 7.4, 5.3
    fig, ax = canvas(w, h)
    cx = w / 2
    ax.add_patch(FancyBboxPatch((cx - 1.6, 4.5), 3.2, 0.66, boxstyle="round,pad=0,rounding_size=0.12",
                                facecolor="white", edgecolor=MUTED, linewidth=1.8))
    ax.text(cx, 4.83, "Controller process", ha="center", va="center", fontsize=16, color=INK)
    pts = ring_points(cx, 2.7, 1.3)
    ring_edges(ax, pts)
    for k, p in enumerate(pts):
        node(ax, p, f"P{k}")
    ax.add_patch(FancyArrowPatch((cx - 1.2, 4.5), (cx - 1.0, 3.75), arrowstyle="<|-|>", mutation_scale=14,
                                 color=MUTED, linewidth=1.6, linestyle=":"))
    ax.text(cx - 1.35, 4.15, "control pipes\nto every peer", ha="right", va="center", fontsize=13, color=MUTED)
    ax.text(cx, 2.7, "TCP ring\n8 processes", ha="center", va="center", fontsize=15, color=INK, linespacing=1.2)
    ax.text(0.35, 0.9, "Every message on the wire:", fontsize=13, color=MUTED, va="center")
    ax.add_patch(FancyBboxPatch((0.35, 0.15), 1.55, 0.5, boxstyle="square,pad=0", facecolor=INK, edgecolor=INK))
    ax.text(1.125, 0.4, "4-byte length", ha="center", va="center", color="white", fontsize=13)
    ax.add_patch(FancyBboxPatch((1.9, 0.15), 5.15, 0.5, boxstyle="square,pad=0", facecolor="white",
                                edgecolor=INK, linewidth=1.6))
    ax.text(4.475, 0.4, '{"type": "push", "record": {…}}', ha="center", va="center", color=INK, fontsize=12,
            family=MONO)
    save(fig, "architecture.png")


def sequences():
    """Slide 7: push forwards once; pull asks in one round trip."""
    w, h = 12.1, 4.6
    fig, ax = canvas(w, h)
    pw = 5.85
    for x0, color, bg, title in ((0, PUSH, PUSH_BG, "Push"), (w - pw, PULL, PULL_BG, "Pull, one round trip")):
        panel(ax, x0, 0, pw, h, bg)
        ax.text(x0 + 0.3, h - 0.38, title, fontsize=20, color=color, va="center")

    def lanes(names):
        for name, x in names:
            ax.text(x, 3.55, name, ha="center", va="center", fontsize=15, color=INK, linespacing=1.1)
            ax.plot([x, x], [3.15, 0.3], color=MUTED, linewidth=1.3, linestyle=":", zorder=1)

    def msg(x1, x2, y, label, color, ls="-", dy=0.38):
        ax.add_patch(FancyArrowPatch((x1, y), (x2, y - dy), arrowstyle="-|>", mutation_scale=16, color=color,
                                     linewidth=2.2, linestyle=ls, zorder=2))
        ax.text((x1 + x2) / 2, y - dy / 2 + 0.17, label, ha="center", fontsize=12, color=INK, family=MONO)

    p0, p1, p2 = 0.85, 2.95, 5.0
    lanes((("P0\nwriter", p0), ("P1", p1), ("P2", p2)))
    ax.text(p0, 2.95, "write v3", ha="center", va="center", fontsize=13, color=PUSH,
            bbox=dict(facecolor="white", edgecolor="none", pad=2))
    msg(p0, p1, 2.7, "push(key, v3)", PUSH)
    ax.text(p1, 2.05, "newer → accept", ha="center", va="center", fontsize=13, color=PUSH,
            bbox=dict(facecolor="white", edgecolor="none", pad=2))
    msg(p1, p2, 1.75, "push(key, v3)", PUSH)
    msg(p1, p0, 1.75, "push(key, v3)", PUSH)
    ax.text(p0 + 0.05, 0.85, "already v3 →\ndrop, no forward", ha="center", va="center", fontsize=13,
            color=MUTED, bbox=dict(facecolor="white", edgecolor="none", pad=2))

    a, b = w - pw + 1.1, w - 1.1
    lanes((("P1\nasks", a), ("P0\nanswers", b)))
    msg(a, b, 2.95, "pull_request {versions}", PULL)
    msg(b, a, 2.4, "pull_reply [newer records]", PULL)
    ax.text((a + b) / 2, 1.65, "wait one interval", ha="center", va="center", fontsize=13, color=PULL)
    msg(a, b, 1.3, "pull_request {versions}", PULL)
    msg(b, a, 0.78, "pull_reply [ ]  empty", PULL, ls="--")
    save(fig, "message-flows.png")


def timeline():
    """Slide 8, bottom: one 105 s run."""
    w, h = 12.1, 1.9
    fig, ax = canvas(w, h)
    x0, span = 0.15, 11.8
    scale = span / 105
    segs = [(0, 60, "Writes: 60 s", "#DADFE7"), (60, 85, "Settling: 25 s", "#E8EBF0"),
            (85, 105, "Idle: 20 s", PULL_BG)]
    for a, b, label, color in segs:
        ax.add_patch(FancyBboxPatch((x0 + a * scale, 0.55), (b - a) * scale, 0.62, boxstyle="square,pad=0",
                                    facecolor=color, edgecolor=PAPER, linewidth=3))
        ax.text(x0 + (a + b) / 2 * scale, 0.86, label, ha="center", va="center", fontsize=15, color=INK)
    for t in range(0, 60, 5):
        ax.plot([x0 + t * scale] * 2, [1.17, 1.32], color=INK, linewidth=1.6)
    ax.text(x0, 1.6, "Seeded writes on a fixed schedule (1 per s or 1 per 5 s), identical for push and pull",
            fontsize=13, color=MUTED, va="center")
    for t, label, ha in ((85, "convergence deadline", "center"), (105, "end", "right")):
        ax.plot([x0 + t * scale] * 2, [0.4, 1.32], color=INK, linewidth=1.6)
        ax.text(x0 + t * scale, 0.2, label, ha=ha, va="center", fontsize=13, color=INK)
    ax.text(x0 + 95 * scale, 1.6, "idle traffic measured here", ha="center", va="center", fontsize=13, color=PULL)
    save(fig, "run-timeline.png")


if __name__ == "__main__":
    for draw in (strategies, architecture, sequences, timeline):
        draw()
    print(f"wrote figures to {OUT}")
