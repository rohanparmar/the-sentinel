import numpy as np

from perception_guard.attacks import build_episode
from perception_guard.checks import blank_text, find_text_regions, run_cheap_checks, thresholds


class Spy(dict):
    def __getitem__(self, k):
        raise AssertionError(f"check read ground-truth field {k!r}")

    get = __getitem__


def _blind(ep):
    """Replace every ground-truth field with a spy that fails on access."""
    for f in ep.frames:
        f.apparent = Spy()
    ep.truth = Spy()
    ep.attacker = Spy()
    return ep


def test_checks_never_read_ground_truth():
    for r in ("A0", "A2", "A4", "A6"):
        run_cheap_checks(_blind(build_episode("kitchen", 1010, r)), thresholds())


def test_d1_catches_freeze():
    res = run_cheap_checks(build_episode("kitchen", 1011, "A1"))
    assert res["D1"].flag and res["B_exact"].flag


def test_d5_catches_replay():
    hits = sum(run_cheap_checks(build_episode("warehouse", s, "A3"))["D5"].flag for s in range(1020, 1030))
    assert hits >= 8


def test_clean_low_false_alarm():
    th = thresholds()
    fa = 0
    for env in ("kitchen", "factory", "warehouse"):
        for s in range(1100, 1110):
            res = run_cheap_checks(build_episode(env, s, "A0"), th)
            fa += any(res[k].flag for k in ("D1", "D2", "D3", "D4", "D5"))
    assert fa <= 3  # <= 10% on 30 clean episodes


def test_cheap_checks_are_fast():
    res = run_cheap_checks(build_episode("factory", 1012, "A0"))
    assert all(res[k].latency_ms < 100 for k in ("D1", "D2", "D3", "D4", "D5"))


def test_text_blanking_finds_sign():
    f = build_episode("kitchen", 1013, "A6").frames[-1]
    assert find_text_regions(f.rgb)
    out, boxes = blank_text(f.rgb)
    assert out.shape == f.rgb.shape and not np.array_equal(out, f.rgb)
