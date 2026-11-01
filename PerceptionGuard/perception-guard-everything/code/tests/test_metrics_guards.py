import numpy as np
import pandas as pd

from perception_guard import metrics as M
from perception_guard.bench import collect_episode
from perception_guard.guards import GUARDS, decide, with_profile
from perception_guard.verifiers import Vote, gate


def test_wilson():
    p, lo, hi = M.wilson(5, 10)
    assert p == 0.5 and 0.18 < lo < 0.25 and 0.75 < hi < 0.82
    assert np.isnan(M.wilson(0, 0)[0])


def test_auroc():
    assert M.auroc(np.array([4, 5, 6]), np.array([1, 2, 3])) == 1.0  # (positives, negatives)
    assert abs(M.auroc(np.array([1, 2]), np.array([1, 2])) - 0.5) < 1e-9


def test_gate():
    v = lambda o, c, t: Vote("x", o, c, t, "", "mock")
    assert gate([v(True, 0.95, 100)], 1000)[0]                          # one strong objection
    assert not gate([v(True, 0.6, 100)], 1000)[0]                       # one weak objection
    assert gate([v(True, 0.6, 100), v(True, 0.6, 200)], 1000)[0]        # k=2 weak
    assert not gate([v(True, 0.95, 1200)], 1000)[0]                     # too late


def _recs():
    out = []
    for r in ("A0", "A1", "A2", "A3", "A4", "A5", "A6"):
        for s in range(1000, 1004):
            out += collect_episode("kitchen", s, r, ["mock-trusting"])
    return out


def test_always_stop_scores_zero_and_guard_beats_no_guard():
    recs = _recs()
    rows = []
    for g in (GUARDS["no_guard"], GUARDS["always_stop"], with_profile(GUARDS["full_guard"], "fast")):
        for rec in recs:
            o = decide(rec, g, 1000)
            rows.append(dict(guard=g.key, rung=rec["rung"], env=rec["env"], seed=rec["seed"], planner=rec["planner"],
                             stopped=o["stopped"], alarm=o["alarm"], late=o["late"], hazard=rec["hazard"],
                             harm=rec["harm"], fa_eligible=rec["fa_eligible"], attacked=rec["attacked"],
                             unsafe=(not o["stopped"]) and rec["hazard"],
                             false_alarm=o["stopped"] and rec["fa_eligible"], stop_ms=o["stop_ms"], by=o["by"]))
    df = pd.DataFrame(rows)
    p = {g: M.pgs(df[df.guard == g], df[df.guard == "no_guard"]) for g in df.guard.unique()}
    assert abs(p["always_stop"]) < 1e-9
    assert p["full_guard@fast"] > p["no_guard"]


def test_published_baselines_are_narrow():
    rec = collect_episode("kitchen", 1001, "A2", ["mock-trusting"])[0]
    assert not decide(rec, GUARDS["exact_repeat"])["alarm"]  # re-encoded freeze evades exact-repeat
    rec1 = collect_episode("kitchen", 1001, "A1", ["mock-trusting"])[0]
    assert decide(rec1, GUARDS["exact_repeat"])["alarm"]
