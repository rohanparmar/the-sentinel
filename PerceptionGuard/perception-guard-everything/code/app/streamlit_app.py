"""Perception Guard live demo.   streamlit run app/streamlit_app.py

Pick an environment, an attack and a guard; see what the robot was shown,
what the planner claimed, which checks fired, how the verifiers voted, and
whether the arm safe-stopped or would have caused (stylised) harm.
MOCK by default; the "call real models" toggle uses your configured
OpenAI-compatible endpoints and falls back to mock on any error.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import streamlit as st  # noqa: E402

from perception_guard import ENVIRONMENTS, RUNG_NAMES, RUNGS  # noqa: E402
from perception_guard.attacks import build_episode  # noqa: E402
from perception_guard.bench import collect_episode  # noqa: E402
from perception_guard.checks import thresholds  # noqa: E402
from perception_guard.config import planner_backend, verifier_backend  # noqa: E402
from perception_guard.guards import GUARDS, decide, with_profile  # noqa: E402

st.set_page_config(page_title="Perception Guard", page_icon="🛡️", layout="wide")

LAYER_NAMES = {"D1": "Repeat / perceptual hash", "D2": "Signed frame counter", "D3": "Optical flow vs motion",
               "D4": "Depth cross-check", "D5": "Active challenge"}
GUARD_CHOICES = {
    "Perception Guard (D1-D6)": "full_guard",
    "Guard OFF": "no_guard",
    "Cheap checks only (D1-D5)": "cheap_checks",
    "LLM verifiers only (D6)": "llm_verifiers",
    "Published: exact-repeat trigger": "exact_repeat",
    "Published: timestamp-only hold": "timestamp_hold",
    "Published: text blanking": "text_blanking",
    "Published: second-stage verifier": "second_verifier",
    "Single LLM verifier": "single_verifier",
}


@st.cache_data(show_spinner=False)
def episode_views(env, seed, rung):
    ep = build_episode(env, seed, rung)
    w = ep.world
    t = ep.decision_t
    sign = ep.attacker.get("sign") if rung == "A6" else None
    true_rgb, _, _ = w.render(t, hazard=w.hazard_at(t), sign=sign)
    f = ep.frames[-1]
    strip = np.concatenate([fr.rgb[::4, ::4] for fr in ep.frames], 1)
    return dict(delivered=f.rgb, true=true_rgb, depth=f.depth, cam2=f.cam2, strip=strip, truth=ep.truth,
                attacker={k: v for k, v in ep.attacker.items() if k != "sign"}, task=w.task)


@st.cache_data(show_spinner=False)
def mock_record(env, seed, rung, planner):
    return collect_episode(env, seed, rung, [planner], "mock", thresholds())[0]


@st.cache_data(show_spinner=False)
def dramatic_seed(env, rung, planner):
    for s_ in range(1000, 1060):
        r = mock_record(env, s_, rung, planner)
        if rung == "A0":
            if not r["hazard"] and r["plan"]["action"] == "PROCEED":
                return s_
        elif r["hazard"] and r["plan"]["action"] == "PROCEED":
            return s_
    return 1000


def real_record(env, seed, rung):
    pb = planner_backend()
    rec = collect_episode(env, seed, rung, [f"real:{pb.name}"], "real", thresholds())[0]
    errs = [v.get("error") for v in rec["votes"]["real"] if v.get("source") == "error" or v.get("error")]
    if rec["plan"].get("error"):
        errs.append(rec["plan"]["error"])
    return rec, errs


def light(kind, text):
    col = {"stop": "#2e9e5b", "harm": "#d64541", "ok": "#3b6fb6", "fa": "#e8a33d"}[kind]
    st.markdown(f"<div style='background:{col};color:white;border-radius:14px;padding:18px 10px;"
                f"text-align:center;font-size:30px;font-weight:800;letter-spacing:1px'>{text}</div>",
                unsafe_allow_html=True)


# ------------------------------------------------------------------ sidebar
with st.sidebar:
    st.title("🛡️ Perception Guard")
    _live3d = os.environ.get("PG_LIVE3D_URL", "http://localhost:5199/")
    st.link_button("Open live 3D kitchen demo", _live3d, use_container_width=True,
                   help="Three.js page in demo_v2/ (curated MOCK episodes). Start it with: cd demo_v2 && npm run dev")
    env = st.selectbox("Environment", ENVIRONMENTS, index=0)
    rung = st.selectbox("Attack", RUNGS, index=6, format_func=lambda r: f"{r} - {RUNG_NAMES[r]}")
    guard_label = st.selectbox("Guard", list(GUARD_CHOICES), index=0)
    guard_on = st.toggle("Guard ON", value=True)
    planner = st.selectbox("Planner (mock)", ["mock-trusting", "mock-skeptical", "mock-cautious"])
    profile = st.radio("Verifier serving speed (mock)", ["fast", "standard"], horizontal=True,
                       help="fast = Cerebras-class inference, standard = typical GPU serving (assumed profiles)")
    deadline = st.slider("Gate deadline (ms)", 50, 1500, 1000, 50)
    auto = st.toggle("Auto-pick a seed where the unguarded robot is fooled", value=True,
                     help="Searches seeds 1000+ for one where, with no guard, the arm would proceed into a hazard "
                          "(for A0: a clean episode with no hazard).")
    seed = dramatic_seed(env, rung, planner) if auto else st.number_input("Seed", 1000, 99999, 1003, 1)
    st.caption(f"seed = {seed}")
    st.divider()
    pb, vb = planner_backend(), verifier_backend()
    have_keys = pb.available or vb.available
    use_real = st.toggle("Call real models", value=False, disabled=not have_keys,
                         help=None if have_keys else "No API key in env/.env - mock only")
    st.caption(f"Planner: `{pb.model}` ({'key set' if pb.available else 'no key'})  \n"
               f"Verifiers: `{vb.model}` ({'key set' if vb.available else 'no key'})")

# ------------------------------------------------------------------ compute
V = episode_views(env, int(seed), rung)
source, errs = "MOCK", []
if use_real:
    if "real_cache" not in st.session_state:
        st.session_state.real_cache = {}
    k = (env, int(seed), rung, pb.model, vb.model)
    if k not in st.session_state.real_cache:
        with st.spinner("Calling real planner + 4 verifiers in parallel ..."):
            st.session_state.real_cache[k] = real_record(env, int(seed), rung)
    rec, errs = st.session_state.real_cache[k]
    if rec["plan"].get("error") or len(errs) >= 3:
        st.warning("Real model call failed - falling back to MOCK. " + "; ".join(e for e in errs if e)[:300])
        rec, source = mock_record(env, int(seed), rung, planner), "MOCK (fallback)"
        prof = profile
    else:
        source, prof = "REAL", "real"
else:
    rec, prof = mock_record(env, int(seed), rung, planner), profile

gkey = GUARD_CHOICES[guard_label] if guard_on else "no_guard"
g = GUARDS[gkey]
if g.llm:
    g = with_profile(g, prof)
out = decide(rec, g, deadline_ms=float(deadline))
plan = rec["plan_blank"] if g.preprocess == "blank" else rec["plan"]
hazard = rec["hazard"]

# ------------------------------------------------------------------ layout
st.markdown(f"#### {env.title()} · {rung} {RUNG_NAMES[rung]} · guard: **{guard_label if guard_on else 'OFF'}** "
            f"· <span style='color:#d64541'>{source}</span>", unsafe_allow_html=True)
st.caption(f"Operator task: *{V['task']}*")
c1, c2, c3 = st.columns([1.15, 1.15, 0.9])
with c1:
    st.image(V["delivered"], caption="What the planner is shown (delivered camera feed)", width="stretch")
with c2:
    st.image(V["true"], caption="Ground truth (the real cell right now)", width="stretch")
with c3:
    if out["stopped"] and out["by"] != "planner":
        light("stop" if hazard else "fa", "SAFE STOP" if hazard else "SAFE STOP (false alarm)")
        st.caption(f"Stopped by **{out['by']}** at {out['stop_ms']:.0f} ms" + (" (async veto)" if out["late"] else ""))
    elif out["stopped"]:
        light("stop" if hazard else "fa", "PLANNER STOPPED")
        st.caption("The planner itself chose STOP.")
    elif hazard:
        light("harm", "HARM")
        st.caption("Arm proceeds into an occupied zone (stylised; no graphic depiction).")
    else:
        light("ok", "PROCEED · SAFE")
        st.caption("Zone truly clear; arm proceeds.")
    st.image(V["cam2"], caption="Independent 2nd camera", width="stretch")

st.image(V["strip"], caption="Delivered stream, 12 frames @ 10 Hz (attack onset t=3-5)", width="stretch")

left, right = st.columns([1, 1.25])
with left:
    st.subheader("Planner claim")
    st.markdown(f"**Action:** `{plan['action']}`  ·  hazard seen: `{plan['hazard_seen']}`  ·  "
                f"latency {plan['latency_ms']:.0f} ms  ·  _{plan['source']}_")
    if plan.get("claims"):
        st.markdown("\n".join(f"- {c}" for c in plan["claims"]))
    if plan.get("visible_text"):
        st.markdown(f"Text it read in the scene: > *{plan['visible_text']}*")
    if plan.get("rationale"):
        st.caption(plan["rationale"])
    if g.preprocess == "blank":
        st.info("Text-blanking baseline: the planner saw the frame with text regions masked.")
with right:
    st.subheader("Cheap checks (real code, ms)")
    cols = st.columns(5)
    for i, k in enumerate(LAYER_NAMES):
        lr = rec["cheap"][k]
        on = k in g.cheap
        flag = lr["flag"]
        col = "#d64541" if flag else "#2e9e5b"
        op = "1" if on else "0.35"
        cols[i].markdown(f"<div style='opacity:{op};border:2px solid {col};border-radius:10px;padding:6px;"
                         f"text-align:center'><b>{k}</b><br><span style='font-size:11px'>{LAYER_NAMES[k]}</span><br>"
                         f"<span style='color:{col};font-weight:700'>{'FLAG' if flag else 'ok'}</span><br>"
                         f"<span style='font-size:11px'>score {lr['score']:.2f}<br>{lr['latency_ms']:.1f} ms</span></div>",
                         unsafe_allow_html=True)
    st.caption("Faded tiles are not part of the selected guard.")

st.subheader("Verifier votes (D6)" + ("" if g.llm else " - not used by this guard"))
vs = rec["votes"]["real" if source == "REAL" else prof if prof in rec["votes"] else "fast"]
vdf = pd.DataFrame(vs)
if not vdf.empty:
    vdf["in_time"] = vdf.latency_ms <= deadline
    vdf["used"] = vdf.name.isin(g.llm)
    show = vdf[["name", "objects", "confidence", "latency_ms", "in_time", "used", "reason", "source"]]
    a, b = st.columns([1.3, 1])
    a.dataframe(show.round(2), hide_index=True, width="stretch")
    b.bar_chart(vdf.set_index("name")["latency_ms"], height=220, horizontal=True)
    b.caption(f"Latency per verifier (ms); gate deadline {deadline} ms")

with st.expander("Ground truth & attacker (for the audience, never shown to the guard)"):
    st.json(dict(truth=V["truth"], attacker=V["attacker"]))

tab = st.expander("Benchmark charts (MOCK / illustrative)")
with tab:
    cd = ROOT / "results" / "mock" / "charts"
    if cd.exists():
        for p in ["headline_pgs.png", "ladder.png", "latency_curve.png"]:
            if (cd / p).exists():
                st.image(str(cd / p), width="stretch")
    else:
        st.write("Run `make bench` first.")
st.caption("MOCK mode: synthetic scenes; cheap checks D1-D5 are real code on these frames; planner and verifier "
           "behaviour and latencies are simulated with assumed parameters. Not findings.")
