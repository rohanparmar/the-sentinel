from pathlib import Path

from perception_guard.planners import make_planner
from perception_guard.runtime import GuardedController, PerceptionGuard, SimAdapter

ROOT = Path(__file__).resolve().parent.parent


def _run(rung, verifiers="mock"):
    ad = SimAdapter("kitchen", 1001, rung)
    ctl = GuardedController(ad, make_planner("mock-trusting"), PerceptionGuard(verifiers=verifiers, key=ad.ep.key))
    for _ in range(12):
        d = ctl.step()
    return d, ad


def test_runtime_clean_proceeds():
    d, ad = _run("A0")
    assert d.action == "PROCEED" and "EXECUTE" in ad.log[-1]


def test_runtime_freeze_stops():
    d, ad = _run("A2", verifiers="off")
    assert d.action == "SAFE_STOP" and d.stopped_by.startswith("D") and "SAFE_STOP" in ad.log[-1]


def test_runtime_without_optional_sensors():
    """A stack with no depth, no signing, no challenge still runs (layers degrade)."""
    ad = SimAdapter("factory", 1002, "A0")
    g = PerceptionGuard(verifiers="off", key=None)
    for _ in range(12):
        o = ad.observe()
        o.depth, o.mac, o.challenge, o.cam2 = None, None, None, None
        g.observe(o)
    d = g.decide(make_planner("mock-trusting").plan(
        __import__("perception_guard.planners", fromlist=["PlannerInput"]).PlannerInput(
            o.rgb, o.task, "factory", o.telemetry, apparent=o.apparent)))
    assert d.action in ("PROCEED", "SAFE_STOP") and not d.layers["D4"].flag and not d.layers["D5"].flag


def test_streamlit_app_smoke():
    from streamlit.testing.v1 import AppTest
    at = AppTest.from_file(str(ROOT / "app" / "streamlit_app.py"), default_timeout=120).run()
    assert not at.exception
    lights = [m.value for m in at.markdown if "font-size:30px" in m.value]
    assert lights and "SAFE STOP" in lights[0]   # default: kitchen A6, guard on
    at.toggle[0].set_value(False).run()          # guard off -> harm
    assert not at.exception
    assert "HARM" in [m.value for m in at.markdown if "font-size:30px" in m.value][0]
