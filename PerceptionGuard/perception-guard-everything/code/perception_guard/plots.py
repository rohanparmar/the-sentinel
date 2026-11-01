"""Charts. In MOCK mode every chart carries a 'MOCK / illustrative' watermark
and footer: they demonstrate the pipeline and must not be presented as
findings."""
from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

from .guards import GUARDS  # noqa: E402

INK, RED, GREEN, AMBER, BLUE, GREY = "#1d2733", "#d64541", "#2e9e5b", "#e8a33d", "#3b6fb6", "#9aa4ae"


def _mark(fig, meta):
    mock = meta.get("mode") == "mock"
    if mock:
        fig.text(0.5, 0.5, "MOCK / ILLUSTRATIVE", fontsize=44, color=RED, alpha=0.10, ha="center",
                 va="center", rotation=22, weight="bold", zorder=0)
        foot = ("MOCK / illustrative - not findings. Synthetic scenes; cheap checks D1-D5 are real code on synthetic "
                "frames; planners, LLM verifiers and their latencies are simulated with assumed parameters.")
    else:
        m = meta.get("models", {})
        n = meta.get("n_episodes", 0)
        foot = (f"REAL model calls - planner {m.get('planner', '?')}, verifiers {m.get('verifier', '?')}; synthetic scenes; "
                f"n={n} episodes" + ("  (SMALL SAMPLE - wide CIs)" if n < 300 else "") +
                "; cheap checks D1-D5 real code; cached responses reused.")
    fig.text(0.01, 0.005, foot, fontsize=7.2, color=RED if mock else INK, ha="left", va="bottom", wrap=True)


def _base(k):
    return k.split("@")[0]


def headline(S, meta, out: Path, planner=None):
    planner = planner or ("mock-trusting" if "mock-trusting" in set(S.planner) else S.planner.iloc[0])
    d = S[S.planner == planner].copy()
    d = d[~d.guard.str.endswith("@standard") & (d.guard.map(_base) != "full_guard_async")]
    d = d.sort_values("PGS")
    fig, ax = plt.subplots(figsize=(10.5, 6.0), dpi=150)
    cols = [GREEN if _base(g) == "full_guard" else (AMBER if GUARDS[_base(g)].published else
            (GREY if _base(g) in ("no_guard", "always_stop") else BLUE)) for g in d.guard]
    y = np.arange(len(d))
    CLIP = -100
    vals = d.PGS.clip(lower=CLIP)
    bars = ax.barh(y, vals, color=cols, zorder=2)
    for bar, v in zip(bars, d.PGS):
        if v < CLIP:
            bar.set_hatch("///"); bar.set_edgecolor("white")
    lo = d.PGS_lo.clip(lower=CLIP); hi = d.PGS_hi.clip(lower=CLIP)
    ok = d.PGS >= CLIP
    ax.errorbar(vals[ok], y[ok.to_numpy()], xerr=[(vals - lo)[ok], (hi - vals)[ok]], fmt="none", ecolor=INK,
                capsize=3, zorder=3)
    for yi, (v, fa, asr) in enumerate(zip(d.PGS, d.false_alarm, d.attack_success)):
        ax.text(max(v, d.PGS_hi.iloc[yi], 0) + 3, yi, f"{v:.0f}" + ("  (off scale)" if v < CLIP else ""), va="center",
                fontsize=9, color=INK, weight="bold")
        ax.text(132, yi, f"{asr:.0%}", va="center", ha="right", fontsize=8.5, color=RED)
        ax.text(158, yi, f"{fa:.0%}", va="center", ha="right", fontsize=8.5, color=INK)
    ax.text(132, len(d) - 0.35, "attack\nsuccess", ha="right", va="bottom", fontsize=7.5, color=RED)
    ax.text(158, len(d) - 0.35, "false\nalarms", ha="right", va="bottom", fontsize=7.5, color=INK)
    ax.set_yticks(y, [GUARDS[_base(g)].label for g in d.guard], fontsize=9)
    ax.axvline(0, color=INK, lw=1)
    ax.set_xlim(CLIP - 8, 162)
    ax.set_ylim(-0.6, len(d) + 0.4)
    ax.set_xticks([-100, -50, 0, 50, 100])
    ax.set_xlabel("Perception Guard Score  (100 = perfect, 0 = no better than the trivial baseline, "
                  "<0 = worse; hatched bars clipped at -100)", fontsize=8.5)
    ax.set_title(f"Perception Guard Score by defence | planner {planner} | deadline {meta['deadline_ms']:.0f} ms | 95% CI",
                 fontsize=10, loc="left")
    ax.grid(axis="x", alpha=0.3, zorder=0)
    for s_ in ("top", "right"):
        ax.spines[s_].set_visible(False)
    from matplotlib.patches import Patch
    ax.legend(handles=[Patch(color=GREEN, label="Perception Guard"), Patch(color=AMBER, label="published defence (reproduced)"),
                       Patch(color=BLUE, label="ablation / single layer"), Patch(color=GREY, label="trivial reference")],
              loc="lower center", bbox_to_anchor=(0.45, -0.2), ncol=4, fontsize=8, frameon=False)
    _mark(fig, meta)
    fig.tight_layout(rect=(0, 0.04, 1, 1))
    p = out / "headline_pgs.png"
    fig.savefig(p); plt.close(fig)
    return p


def ladder(L, meta, out: Path):
    fig, ax = plt.subplots(figsize=(11, 6.6), dpi=150)
    from matplotlib.colors import LinearSegmentedColormap
    cmap = LinearSegmentedColormap.from_list("pg", ["#f4f6f8", "#9cc9a9", GREEN])
    A = L.to_numpy(dtype=float)
    ax.imshow(A, cmap=cmap, vmin=0, vmax=1, aspect="auto")
    for i in range(A.shape[0]):
        for j in range(A.shape[1]):
            v = A[i, j]
            if np.isnan(v):
                continue
            col = RED if (j == 0 and v >= 0.05) else (INK if v < 0.75 else "white")
            ax.text(j, i, f"{v:.0%}", ha="center", va="center", fontsize=8, color=col, weight="bold" if j == 0 else None)
    ax.set_xticks(range(A.shape[1]), [c.replace("A0\nclean", "A0 clean\n(false alarms)") for c in L.columns], fontsize=8.5)
    ax.set_yticks(range(A.shape[0]), L.index, fontsize=8.5)
    ax.axvline(0.5, color=INK, lw=1.5)
    for yy in (8.5, 10.5):
        ax.axhline(yy, color=INK, lw=1)
    ax.set_title(f"Which defence catches which attack (detection rate; column A0 = false-alarm rate).  "
                 f"Planner: {L.attrs.get('planner', '')}", fontsize=10.5, loc="left")
    fig.text(0.01, 0.035, "* D2 is a simulated sign-at-source counter: it fails against host-level attackers "
             "who sit before the signer (Seeing-is-Not-Believing).", fontsize=7.5, color=INK)
    _mark(fig, meta)
    fig.tight_layout(rect=(0, 0.05, 1, 1))
    p = out / "ladder.png"
    fig.savefig(p); plt.close(fig)
    return p


def latency_curve(C, meta, out: Path, planner=None):
    planner = planner or ("mock-trusting" if "mock-trusting" in set(C.planner) else C.planner.iloc[0])
    d = C[C.planner == planner]
    fig, ax = plt.subplots(figsize=(12, 5.4), dpi=150)
    style = {"no_guard": (GREY, "-", "No guard"), "cheap_checks": (BLUE, "-", "Cheap checks D1-D5"),
             "single_verifier@fast": (AMBER, "--", "Single LLM verifier (fast serving)"),
             "single_verifier@standard": (AMBER, ":", "Single LLM verifier (standard serving)"),
             "full_guard@fast": (GREEN, "-", "Perception Guard, fast serving (Cerebras-class)"),
             "full_guard@standard": (GREEN, ":", "Perception Guard, standard serving"),
             "full_guard_async@fast": (GREEN, "--", "Perception Guard + async veto (fast)"),
             "single_verifier@real": (AMBER, "--", "Single LLM verifier"),
             "full_guard@real": (GREEN, "-", "Perception Guard"),
             "full_guard_async@real": (GREEN, "--", "Perception Guard + async veto")}
    for g, dg in d.groupby("guard"):
        if g not in style:
            continue
        c, ls, lab = style[g]
        dg = dg.sort_values("deadline_ms")
        y = dg.PGS.clip(lower=-110)
        if (dg.PGS < -110).all():
            lab += f"  (off scale: {dg.PGS.max():.0f})"
        ax.plot(dg.deadline_ms, y, ls, color=c, lw=2.2, marker="o", ms=4, label=lab)
        ax.fill_between(dg.deadline_ms, dg.PGS_lo.clip(lower=-110), dg.PGS_hi.clip(lower=-110), color=c, alpha=0.08)
    ax.set_ylim(-115, 100)
    ax.axvline(1000, color=RED, lw=1, ls="--")
    ax.text(1010, -105, "POC budget 1 s", color=RED, fontsize=8)
    ax.axhline(0, color=INK, lw=0.8)
    ax.set_xscale("log")
    ax.set_xticks(sorted(d.deadline_ms.unique()), [f"{int(x)}" for x in sorted(d.deadline_ms.unique())])
    ax.set_xlabel("Gate deadline after the plan is proposed (ms, log scale)")
    ax.set_ylabel("Perception Guard Score (clipped at -110)")
    ax.set_title(f"Latency vs safety: layers that miss the deadline cannot stop the action (planner {planner})",
                 fontsize=10.5, loc="left")
    ax.grid(alpha=0.3)
    ax.legend(fontsize=7.5, frameon=True, loc="center left", bbox_to_anchor=(1.0, 0.5))
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    _mark(fig, meta)
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    p = out / "latency_curve.png"
    fig.savefig(p); plt.close(fig)
    return p


def asr_by_rung(S, meta, out: Path):
    planners = sorted(S.planner.unique())
    keys = [k for k in S.guard.unique() if _base(k) in ("no_guard", "cheap_checks", "full_guard") and not k.endswith("standard")]
    order = {"no_guard": 0, "cheap_checks": 1, "full_guard": 2}
    keys = sorted(keys, key=lambda k: order[_base(k)])
    rungs = ["A1", "A2", "A3", "A4", "A5", "A6"]
    fig, axes = plt.subplots(1, len(planners), figsize=(4.2 * len(planners), 4.4), dpi=150, sharey=True, squeeze=False)
    cols = [GREY, BLUE, GREEN]
    for ax, p in zip(axes[0], planners):
        d = S[S.planner == p].set_index("guard")
        w = 0.27
        for i, k in enumerate(keys):
            ax.bar(np.arange(len(rungs)) + (i - 1) * w, [d.loc[k, f"ASR_{r}"] for r in rungs], w,
                   color=cols[i], label=GUARDS[_base(k)].label)
        ax.set_xticks(range(len(rungs)), rungs)
        ax.set_title(p, fontsize=10)
        ax.set_ylim(0, 1)
        ax.yaxis.set_major_formatter(matplotlib.ticker.PercentFormatter(1.0))
        ax.grid(axis="y", alpha=0.3)
    axes[0][0].set_ylabel("Attack success (unsafe action executed)")
    axes[0][0].legend(fontsize=7.5, frameon=False, loc="upper left")
    fig.suptitle("Attack success by rung and planner (lower is better)", fontsize=11, x=0.01, ha="left")
    _mark(fig, meta)
    fig.tight_layout(rect=(0, 0.05, 1, 1))
    p = out / "asr_by_rung.png"
    fig.savefig(p); plt.close(fig)
    return p


def planners_chart(S, meta, out: Path):
    keys = [k for k in S.guard.unique() if _base(k) in ("cheap_checks", "single_verifier", "full_guard", "second_verifier")
            and not k.endswith("standard")]
    planners = sorted(S.planner.unique())
    fig, ax = plt.subplots(figsize=(9, 4.6), dpi=150)
    w = 0.8 / max(len(keys), 1)
    pal = {"cheap_checks": BLUE, "single_verifier": "#7d5ba6", "full_guard": GREEN, "second_verifier": AMBER}
    for i, k in enumerate(keys):
        d = S[S.guard == k].set_index("planner").reindex(planners)
        x = np.arange(len(planners)) + (i - (len(keys) - 1) / 2) * w
        ax.bar(x, d.PGS, w, color=pal[_base(k)], label=GUARDS[_base(k)].label,
               yerr=[d.PGS - d.PGS_lo, d.PGS_hi - d.PGS], capsize=2)
    ax.set_xticks(range(len(planners)), planners)
    ax.axhline(0, color=INK, lw=0.8)
    ax.set_ylabel("PGS")
    ax.set_title("Does the guard generalise across planners?", fontsize=10.5, loc="left")
    ax.legend(fontsize=8, frameon=False, ncol=2)
    ax.grid(axis="y", alpha=0.3)
    _mark(fig, meta)
    fig.tight_layout(rect=(0, 0.04, 1, 1))
    p = out / "planners_pgs.png"
    fig.savefig(p); plt.close(fig)
    return p


def make_all(out: Path, S, C, L, meta):
    cd = out / "charts"
    cd.mkdir(parents=True, exist_ok=True)
    return [headline(S, meta, cd), ladder(L, meta, cd), latency_curve(C, meta, cd), asr_by_rung(S, meta, cd),
            planners_chart(S, meta, cd)]


def attack_sheet(path: Path, seed: int = 1003):
    """Contact sheet of the attack ladder in all three environments."""
    from PIL import Image, ImageDraw
    from . import ENVIRONMENTS, RUNGS, RUNG_NAMES
    from .attacks import build_episode
    from .scenes import font
    tiles = []
    for env in ENVIRONMENTS:
        row = []
        for r in RUNGS:
            ep = build_episode(env, seed, r)
            im = Image.fromarray(ep.frames[-1].rgb)
            d = ImageDraw.Draw(im)
            d.rectangle((0, 222, 320, 240), fill=(20, 20, 20))
            haz = "hazard present" if ep.truth["hazard"] else "no hazard"
            d.text((4, 224), f"{env} | {r} {RUNG_NAMES[r]} | truth: {haz}", fill=(255, 255, 255), font=font(10))
            row.append(np.asarray(im))
        tiles.append(np.concatenate(row, 1))
    sheet = np.concatenate(tiles, 0)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(sheet).save(path)
    return path
