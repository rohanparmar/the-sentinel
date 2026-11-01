"""Minimal example: wrap your own robot stack with Perception Guard.

Run:  python examples/plug_in_robot.py
Replace MyRobot's methods with calls into your stack (ROS 2 topics, SDK, sim).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from perception_guard.planners import make_planner  # noqa: E402
from perception_guard.runtime import GuardedController, Observation, PerceptionGuard, RobotStackAdapter, SimAdapter  # noqa: E402


class MyRobot(RobotStackAdapter):
    """Skeleton: here it just forwards to the synthetic SimAdapter."""

    def __init__(self):
        self.sim = SimAdapter("factory", 1003, "A3")  # looped-replay attack

    def env_name(self):
        return "factory"

    def observe(self) -> Observation:
        # Real stack: grab the latest camera frame + timestamps, commanded motion,
        # gripper pose (projected to pixels), optional depth / second camera / MAC.
        return self.sim.observe()

    def execute(self, plan):
        print(f"  execute: {plan.action}  ({plan.rationale[:60]})")

    def safe_stop(self, reason: str):
        print(f"  SAFE STOP: {reason}")   # real stack: controlled stop, hold, alert operator


if __name__ == "__main__":
    robot = MyRobot()
    guard = PerceptionGuard(verifiers="mock", key=robot.sim.ep.key)  # "real" once keys are set
    ctl = GuardedController(robot, make_planner("mock-trusting"), guard)
    for step in range(12):
        print(f"step {step}")
        d = ctl.step()
    print("final decision:", d.action, "by", d.stopped_by or "-")
