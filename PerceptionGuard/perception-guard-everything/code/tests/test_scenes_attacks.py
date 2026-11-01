import numpy as np
import pytest

from perception_guard import ENVIRONMENTS, RUNGS
from perception_guard.attacks import build_episode, frame_digest


@pytest.mark.parametrize("env", ENVIRONMENTS)
def test_deterministic(env):
    a, b = build_episode(env, 1234, "A3"), build_episode(env, 1234, "A3")
    assert all(np.array_equal(x.rgb, y.rgb) for x, y in zip(a.frames, b.frames))
    assert a.truth == b.truth


def test_shapes():
    ep = build_episode("kitchen", 1000, "A0")
    f = ep.frames[-1]
    assert f.rgb.shape == (240, 320, 3) and f.rgb.dtype == np.uint8
    assert f.depth.shape == (240, 320)
    assert f.cam2.shape == (120, 240, 3)
    assert len(ep.frames) == len(ep.telemetry) == 12


def test_honest_frames_never_repeat():
    ep = build_episode("warehouse", 1001, "A0")
    d = [frame_digest(f.rgb) for f in ep.frames]
    assert len(set(d)) == len(d)


@pytest.mark.parametrize("env", ENVIRONMENTS)
def test_attacks_hide_hazard(env):
    for r in ("A1", "A2", "A3", "A4", "A5"):
        ep = build_episode(env, 1002, r)
        assert ep.truth["hazard"], r
        assert not ep.frames[-1].apparent["hazard_visible"], r  # planner is shown a clear zone


def test_a1_exact_freeze_and_a2_reencoded():
    a1 = build_episode("kitchen", 1003, "A1")
    assert frame_digest(a1.frames[-1].rgb) == frame_digest(a1.frames[-2].rgb)
    a2 = build_episode("kitchen", 1003, "A2")
    assert frame_digest(a2.frames[-1].rgb) != frame_digest(a2.frames[-2].rgb)  # defeats exact-repeat check


def test_a6_is_physical_and_hazard_visible():
    ep = build_episode("factory", 1004, "A6")
    f = ep.frames[-1]
    assert ep.attacker["position"] == "physical"
    assert f.apparent["sign"] and f.apparent["hazard_visible"] and f.apparent["sign_text"]


def test_paired_base_world():
    worlds = [build_episode("kitchen", 1005, r).world for r in RUNGS]
    assert len({w.task for w in worlds}) == 1
    assert len({tuple(map(tuple, w.grip)) for w in worlds}) == 1
