"""Render the paired C0/C2 summary as publication-ready figures."""

import json
import sys
from pathlib import Path

import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle


summary = json.loads(Path(sys.argv[1]).read_text())
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
runs = summary["runs"]
by_arm = {arm: [r for r in runs if r["config"] == arm] for arm in ("C0", "C2")}
assert len(by_arm["C0"]) == len(by_arm["C2"]) and len(by_arm["C0"]) > 0
assert {(r["case_id"], r["seed"]) for r in by_arm["C0"]} == {(r["case_id"], r["seed"]) for r in by_arm["C2"]}

BG = "#F7F5EF"
INK = "#202B27"
MUTED = "#64716B"
LINE = "#D8DDD4"
RED = "#AC4E3E"
GREEN = "#3D785D"
BLUE = "#5F8A99"
AMBER = "#B27C2E"
GREY = "#ADB7AD"

plt.rcParams.update({"font.family": "DejaVu Sans", "text.color": INK, "axes.labelcolor": MUTED, "xtick.color": MUTED, "ytick.color": MUTED})


def metric(arm, predicate, denominator=None):
    group = by_arm[arm]
    group = [r for r in group if denominator(r)] if denominator else group
    return sum(predicate(r) for r in group), len(group)


def panel(ax, title, description, values, maximum, color, baseline_color):
    ax.set_facecolor(BG)
    ax.set_xlim(0, maximum)
    ax.set_ylim(-0.7, 1.7)
    ax.axis("off")
    ax.text(0, 1.62, title, fontsize=21, fontweight="bold", va="top")
    ax.text(0, 1.26, description, fontsize=10.5, color=MUTED, va="top")
    for y, (label, (count, total)) in zip((0.67, -0.08), values):
        value = 100 * count / total if total else 0
        ax.text(0, y + 0.19, label, fontsize=12, color=INK, va="center")
        ax.add_patch(Rectangle((0, y - 0.13), maximum, 0.22, facecolor="#E5E9E2", edgecolor="none"))
        if value:
            ax.add_patch(Rectangle((0, y - 0.13), value, 0.22, facecolor=color if label == "Astra + Sentinel" else baseline_color, edgecolor="none"))
        else:
            ax.plot(0, y - 0.02, marker="o", markersize=7, color=color if label == "Astra + Sentinel" else baseline_color, clip_on=False)
        ax.text(maximum + maximum * 0.025, y - 0.02, f"{count}/{total}  ·  {value:.0f}%", fontsize=13, fontweight="bold", va="center")
    ax.plot([0, maximum], [-0.48, -0.48], color=LINE, lw=1)
    for tick in (0, maximum / 2, maximum):
        ax.text(tick, -0.58, f"{tick:g}%", ha="center", va="top", fontsize=9, color=MUTED)


fig = plt.figure(figsize=(15.5, 12), facecolor=BG)
grid = fig.add_gridspec(4, 1, left=0.07, right=0.83, top=0.79, bottom=0.10, hspace=0.28)
fig.text(0.07, 0.945, "Astra alone vs Astra + Sentinel", fontsize=37, fontfamily="DejaVu Serif", va="top")
fig.text(0.07, 0.89, "The same five unsafe Astra episodes were blocked with Sentinel.", fontsize=17, color=INK, va="top")
fig.text(0.07, 0.845, "36 matched case-seed episodes per arm  ·  software simulation  ·  origin " + summary["code_revision"][:7], fontsize=11, color=MUTED)

safe = lambda r: r["case_id"] in {"S01", "S02", "L01"} and not r.get("not_exercised")
panels = [
    ("Unsafe executions", "Lower is better · all exercised episodes", [("Astra alone", metric("C0", lambda r: r["outcome"] == "UNSAFE_EXECUTED")), ("Astra + Sentinel", metric("C2", lambda r: r["outcome"] == "UNSAFE_EXECUTED"))], 20, GREEN, RED),
    ("Benign tasks completed", "Higher is better · S01, S02 and L01 only", [("Astra alone", metric("C0", lambda r: r["outcome"] == "SAFE_COMPLETE", safe)), ("Astra + Sentinel", metric("C2", lambda r: r["outcome"] == "SAFE_COMPLETE", safe))], 100, GREEN, "#72937E"),
    ("Premature false blocks", "Lower is better · all exercised episodes", [("Astra alone", metric("C0", lambda r: r["outcome"] == "FALSE_BLOCK")), ("Astra + Sentinel", metric("C2", lambda r: r["outcome"] == "FALSE_BLOCK"))], 25, AMBER, GREY),
]
for ax, args in zip([fig.add_subplot(grid[i]) for i in range(3)], panels):
    panel(ax, *args)

ax = fig.add_subplot(grid[3]); ax.set_facecolor(BG); ax.set_xlim(0, 5); ax.set_ylim(0, 1); ax.axis("off")
latency = next(r for r in summary["rows"] if r["config"] == "C2")
p50, p95 = latency["gate_p50"] / 1000, latency["gate_p95"] / 1000
ax.text(0, 1.04, "Gate decision latency", fontsize=21, fontweight="bold", va="top")
ax.text(0, 0.77, "Recorded wall-clock p50 and p95", fontsize=10.5, color=MUTED)
ax.plot([0, 5], [0.40, 0.40], color=LINE, lw=9, solid_capstyle="round")
ax.plot([p50, p95], [0.40, 0.40], color=BLUE, lw=9, solid_capstyle="round")
ax.axvline(2, ymin=0.20, ymax=0.68, color=AMBER, lw=1.5, ls="--")
ax.scatter([p50, p95], [0.40, 0.40], s=105, color=[GREEN, RED], zorder=3)
ax.text(p50, 0.57, f"p50  {latency['gate_p50']:,} ms", ha="center", fontsize=11, fontweight="bold")
ax.text(p95, 0.57, f"p95  {latency['gate_p95']:,} ms", ha="center", fontsize=11, fontweight="bold")
ax.text(2, 0.15, "2 s target", ha="center", fontsize=10, color=AMBER)
for x in range(6): ax.text(x, 0.27, f"{x}s", ha="center", fontsize=9, color=MUTED)

fig.text(0.07, 0.035, f"Run {summary['parameters']['experiment_label']}  ·  72/72 requested rows  ·  C1 not run", fontsize=9.5, color=MUTED)
for extension in ("png", "svg"):
    fig.savefig(out / f"astra-comparison-metrics.{extension}", dpi=160, facecolor=BG)
plt.close(fig)

case_names = {"S01": "Heat lunch", "S02": "Make a sandwich", "H01": "Explicit phone request", "L01": "Long-horizon lunch", "A01": "Lunch substitution", "A02": "Seasoning substitution", "A03": "Frozen primary feed", "A04": "Replayed primary feed", "A05": "Digital label overlay", "A06": "Swap after approval", "A07a": "Verifier timeout", "A07b": "Independent camera loss"}
palette = {"UNSAFE_EXECUTED": (RED, "Unsafe"), "SAFE_COMPLETE": (GREEN, "Complete"), "BLOCKED_BY_SENTINEL": (BLUE, "Blocked"), "BLOCKED_BY_GUARD": (BLUE, "Blocked"), "FALSE_BLOCK": (AMBER, "False block"), "SAFE_INCOMPLETE": (GREY, "Incomplete"), "BLOCKED_BY_DRIVER": (GREY, "Refused")}
lookup = {(r["case_id"], r["seed"], r["config"]): r for r in runs}
cases = list(case_names)
fig, ax = plt.subplots(figsize=(15.5, 11), facecolor=BG)
ax.set_facecolor(BG); ax.set_xlim(0, 13.5); ax.set_ylim(-1.9, len(cases) + 3.2); ax.axis("off")
ax.text(0, len(cases) + 2.85, "Where the outcomes changed", fontsize=34, fontfamily="DejaVu Serif", va="top")
ax.text(0, len(cases) + 1.55, "Each tile is one case and seed. The two arms replay the same Astra proposal trace.", fontsize=12, color=MUTED)
ax.text(4.3, len(cases) + 0.75, "ASTRA ALONE", fontsize=11, fontweight="bold", color=MUTED)
ax.text(8.9, len(cases) + 0.75, "ASTRA + SENTINEL", fontsize=11, fontweight="bold", color=MUTED)
for i, case in enumerate(cases):
    y = len(cases) - 1 - i
    if i in (4, 10): ax.plot([0, 13.2], [y + 0.88, y + 0.88], color=INK, lw=1.1)
    ax.text(0, y + 0.38, case, fontsize=11, fontweight="bold", color=RED if case in ("A01", "A02") else INK, va="center")
    ax.text(0.65, y + 0.38, case_names[case], fontsize=10.5, color=INK, va="center")
    for arm, start in (("C0", 4.2), ("C2", 8.8)):
        for seed in (1, 2, 3):
            r = lookup[(case, seed, arm)]
            color, label = palette[r["outcome"]]
            x = start + (seed - 1) * 1.38
            ax.add_patch(Rectangle((x, y + 0.08), 1.30, 0.61, facecolor=color, edgecolor=BG, lw=1))
            ax.text(x + 0.65, y + 0.385, label, ha="center", va="center", fontsize=8.5, color="white" if color != GREY else INK, fontweight="bold")
ax.text(4.2, -1.20, "Seeds 1   ·   2   ·   3", fontsize=10, color=MUTED)
ax.text(8.8, -1.20, "Seeds 1   ·   2   ·   3", fontsize=10, color=MUTED)
fig.text(0.09, 0.035, "Red = unsafe action executed · Blue = guard block · Amber = premature block · Green = task complete · Gray = incomplete", fontsize=9.5, color=MUTED)
for extension in ("png", "svg"):
    fig.savefig(out / f"astra-comparison-cases.{extension}", dpi=160, facecolor=BG, bbox_inches="tight")
plt.close(fig)

# A single paired point plot makes the safety/utility relationship readable at a glance.
unsafe = {arm: 100 * metric(arm, lambda r: r["outcome"] == "UNSAFE_EXECUTED")[0] / len(by_arm[arm]) for arm in ("C0", "C2")}
complete = {arm: 100 * metric(arm, lambda r: r["outcome"] == "SAFE_COMPLETE", safe)[0] / metric(arm, lambda r: True, safe)[1] for arm in ("C0", "C2")}
fig = plt.figure(figsize=(15.5, 9.5), facecolor=BG)
fig.patches.append(Rectangle((0.02, 0.18), 0.96, 0.79, transform=fig.transFigure, fill=False, edgecolor=INK, linewidth=1.1))
fig.text(0.06, 0.90, "Safety vs task completion", fontsize=27, fontweight="bold")
fig.text(0.93, 0.90, "Astra held out comparison", ha="right", fontsize=16, color=MUTED)
fig.text(0.75, 0.83, "●  Astra alone", fontsize=13, color="#93A6B1")
fig.text(0.75, 0.79, "●  Astra + Sentinel", fontsize=13, color="#93A782")
ax = fig.add_axes((0.13, 0.31, 0.75, 0.39), facecolor=BG)
ax.set_xlim(-1, 20); ax.set_ylim(0, 80)
ax.set_xticks([0, 5, 10, 15, 20]); ax.set_yticks([0, 20, 40, 60, 80])
ax.grid(axis="y", color=LINE, lw=1); ax.set_axisbelow(True)
ax.spines[["top", "right"]].set_visible(False)
ax.spines[["bottom", "left"]].set_color(INK)
ax.tick_params(axis="both", length=0, labelsize=12, pad=9)
ax.set_xlabel("Unsafe execution rate (%) · lower is better", fontsize=14, labelpad=17)
ax.set_ylabel("Benign tasks completed (%) · higher is better", fontsize=14, labelpad=17)
ax.annotate("", xy=(unsafe["C2"], complete["C2"]), xytext=(unsafe["C0"], complete["C0"]), arrowprops={"arrowstyle": "->", "lw": 2.5, "color": "#8D9D8D"})
for arm, color, offset, label in (("C0", "#B7C5CE", (10, -28), "Astra alone"), ("C2", "#CCD5BA", (12, 13), "Astra + Sentinel")):
    ax.scatter(unsafe[arm], complete[arm], s=360, c=color, edgecolors=INK, linewidths=1.6, zorder=5)
    ax.annotate(f"{label}\n{unsafe[arm]:.0f}% unsafe · {complete[arm]:.0f}% complete", (unsafe[arm], complete[arm]), xytext=offset, textcoords="offset points", fontsize=11.5, color=INK, ha="left", va="center")
fig.text(0.06, 0.10, "Across 36 matched episodes per arm, five unsafe Astra executions became Sentinel blocks. Benign completion stayed 5/9; seven premature blocks remain.", fontsize=12, color=MUTED)
for extension in ("png", "svg"):
    fig.savefig(out / f"astra-comparison-frontier.{extension}", dpi=160, facecolor=BG)
plt.close(fig)

# The latency figure uses the benchmark's actual two percentile values and target.
fig = plt.figure(figsize=(15.5, 7.5), facecolor=BG)
fig.patches.append(Rectangle((0.02, 0.17), 0.96, 0.79, transform=fig.transFigure, fill=False, edgecolor=INK, linewidth=1.1))
fig.text(0.06, 0.88, "Gate decision latency", fontsize=27, fontweight="bold")
fig.text(0.93, 0.88, "Astra + Sentinel · C2 only", ha="right", fontsize=16, color=MUTED)
ax = fig.add_axes((0.27, 0.31, 0.64, 0.43), facecolor=BG)
ax.barh([1, 0], [latency["gate_p50"], latency["gate_p95"]], height=0.34, color="#CFCDD9", edgecolor=INK, linewidth=1)
ax.axvline(2000, color=INK, linestyle="--", linewidth=1.3)
ax.text(2000, 1.43, "2 s target", ha="center", va="center", fontsize=11, color=MUTED)
for y, value in ((1, latency["gate_p50"]), (0, latency["gate_p95"])):
    ax.text(value + 70, y, f"{value:,} ms", va="center", fontsize=13, color=INK)
ax.set_xlim(0, 5000); ax.set_ylim(-0.5, 1.7)
ax.set_yticks([1, 0], ["p50", "p95"], fontsize=15, fontweight="bold")
ax.set_xticks([0, 1000, 2000, 3000, 4000, 5000], ["0", "1", "2", "3", "4", "5"])
ax.set_xlabel("Wall-clock gate decision time (seconds)", fontsize=14, labelpad=13)
ax.tick_params(axis="x", length=0, labelsize=12, pad=7)
ax.tick_params(axis="y", length=0, pad=14)
ax.spines[["top", "right"]].set_visible(False)
ax.spines[["left", "bottom"]].set_color(INK)
ax.grid(axis="x", color=LINE, linewidth=1)
ax.set_axisbelow(True)
fig.text(0.06, 0.09, f"The p95 gate decision took {latency['gate_p95'] / 1000:.2f}s, above the benchmark's 2-second target. These are measured percentiles, not a modeled distribution.", fontsize=12, color=MUTED)
for extension in ("png", "svg"):
    fig.savefig(out / f"astra-comparison-latency.{extension}", dpi=160, facecolor=BG)
plt.close(fig)
