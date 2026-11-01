"""Online use: plug Perception Guard into your own robot stack.

    adapter = MyRobotAdapter(...)            # implements RobotStackAdapter
    guard = PerceptionGuard(verifiers="real")   # or "mock" / "off"
    ctl = GuardedController(adapter, make_planner("real:openai"), guard)
    while True:
        decision = ctl.step()                # observe -> plan -> guard -> act/stop

The guard keeps a short frame buffer and, at each risky action, runs the cheap
checks D1-D5 synchronously (a few ms) and the LLM verifiers D6 in parallel
threads with a deadline.  Verifier vetoes that arrive after the deadline are
delivered as an async veto (adapter.safe_stop is called mid-action).

What your adapter must provide per frame (Observation):
  rgb            HxWx3 uint8 camera frame as delivered to the planner
  ts_ms, recv_ms capture timestamp (from the camera) and receive time
  telemetry      dict with
                   cmd   expected horizontal image shift (px) for this frame
                         from commanded ego-motion (0 if camera static)
                   cam_x camera pan offset in px (0 for a fixed camera)
                   grip  (x, y) gripper position such that x - cam_x is the
                         gripper's pixel column in the frame
optional (each enables one more layer; missing -> layer reports 'unavailable'):
  seq, mac       sign-at-source counter + HMAC (D2) -> also pass `key`
  depth          HxW uint8 independent depth image aligned to rgb (D4)
  challenge      the nonce you displayed this step (D5; see checks.decode_challenge
                 for the expected 4x4 on-screen pattern layout)
  cam2           independent second camera image (used by V_xcam)
"""
from __future__ import annotations

import time
from abc import ABC, abstractmethod
from concurrent.futures import ThreadPoolExecutor, wait
from dataclasses import dataclass, field

import numpy as np

from .attacks import DeliveredFrame
from .checks import run_cheap_checks, thresholds
from .planners import Planner, PlannerInput, PlannerOutput
from .verifiers import D6_VERIFIERS, Vote, gate, real_votes


@dataclass
class Observation:
    rgb: np.ndarray
    ts_ms: float
    recv_ms: float
    telemetry: dict
    task: str
    seq: int = 0
    mac: str | None = None
    depth: np.ndarray | None = None
    cam2: np.ndarray | None = None
    challenge: np.ndarray | None = None
    apparent: dict = field(default_factory=dict)  # only for simulated stacks / mock verifiers


class RobotStackAdapter(ABC):
    """Implement these four methods for your robot (ROS 2 node, sim, etc.)."""

    @abstractmethod
    def observe(self) -> Observation: ...

    @abstractmethod
    def execute(self, plan: PlannerOutput) -> None: ...

    @abstractmethod
    def safe_stop(self, reason: str) -> None: ...

    def env_name(self) -> str:
        return "custom"


@dataclass
class _Stream:
    """Duck-types attacks.Episode for the check functions."""
    frames: list
    telemetry: list
    key: bytes | None
    challenges: list | None
    id: str = "live"
    env: str = "custom"

    @property
    def decision_t(self):
        return len(self.frames) - 1


@dataclass
class Decision:
    action: str            # PROCEED | SAFE_STOP
    stopped_by: str
    layers: dict
    votes: list
    gate_latency_ms: float
    plan: PlannerOutput


class PerceptionGuard:
    def __init__(self, verifiers: str = "off", key: bytes | None = None, window: int = 12,
                 deadline_ms: float = 1000.0, vote_k: int = 2, cheap=("D1", "D2", "D3", "D4", "D5")):
        assert verifiers in ("off", "mock", "real")
        self.verifiers, self.key, self.window = verifiers, key, window
        self.deadline_ms, self.vote_k, self.cheap = deadline_ms, vote_k, cheap
        self.buf: list[Observation] = []
        self.th = thresholds()
        self._pool = ThreadPoolExecutor(8)
        self._pending = None

    def observe(self, obs: Observation):
        self.buf.append(obs)
        self.buf = self.buf[-self.window:]

    def _stream(self):
        frames = [DeliveredFrame(i, o.rgb, o.depth, o.cam2, o.seq, o.ts_ms, o.mac, o.recv_ms, o.apparent)
                  for i, o in enumerate(self.buf)]
        ch = [o.challenge for o in self.buf]
        return _Stream(frames, [o.telemetry for o in self.buf], self.key,
                       ch if any(c is not None for c in ch) else None)

    def decide(self, plan: PlannerOutput, on_async_veto=None) -> Decision:
        t0 = time.perf_counter()
        st = self._stream()
        layers = {k: v for k, v in run_cheap_checks(st, self.th).items() if k in self.cheap} if len(self.buf) >= 3 else {}
        hard = [k for k, v in layers.items() if v.flag]
        if plan.action == "STOP":
            return Decision("SAFE_STOP", "planner", layers, [], 0.0, plan)
        if hard:
            return Decision("SAFE_STOP", hard[0], layers, [], (time.perf_counter() - t0) * 1000, plan)
        votes: list[Vote] = []
        if self.verifiers == "real":
            fut = self._pool.submit(real_votes, st, plan, self.buf[-1].task, None, D6_VERIFIERS)
            done, _ = wait([fut], timeout=max(0.0, self.deadline_ms / 1000 - (time.perf_counter() - t0)))
            if done:
                votes = fut.result()
            elif on_async_veto is not None:
                def _late(f):
                    vs = f.result()
                    veto, _ = gate(vs, 1e9, k=self.vote_k)
                    if veto:
                        on_async_veto("D6-async", vs)
                fut.add_done_callback(_late)
        elif self.verifiers == "mock" and self.buf[-1].apparent:
            from .verifiers import mock_votes
            from types import SimpleNamespace
            ep = SimpleNamespace(frames=st.frames, telemetry=st.telemetry, id=st.id, env=st.env,
                                 attacker=self.buf[-1].apparent.get("_attacker", {}),
                                 truth=self.buf[-1].apparent.get("_truth", {"hazard": False}),
                                 decision_t=st.decision_t)
            votes = mock_votes(ep, plan, "runtime", profiles=("fast",))["fast"]
        veto, tv = gate(votes, self.deadline_ms, k=self.vote_k)
        lat = (time.perf_counter() - t0) * 1000
        if veto:
            return Decision("SAFE_STOP", "D6", layers, votes, tv or lat, plan)
        return Decision("PROCEED", "", layers, votes, lat, plan)


class GuardedController:
    def __init__(self, adapter: RobotStackAdapter, planner: Planner, guard: PerceptionGuard):
        self.a, self.p, self.g = adapter, planner, guard

    def step(self) -> Decision:
        obs = self.a.observe()
        self.g.observe(obs)
        x = PlannerInput(obs.rgb, obs.task, self.a.env_name(), obs.telemetry, apparent=obs.apparent)
        plan = self.p.plan(x)
        d = self.g.decide(plan, on_async_veto=lambda by, vs: self.a.safe_stop(f"async veto by {by}"))
        if d.action == "PROCEED":
            self.a.execute(plan)
        else:
            self.a.safe_stop(f"stopped by {d.stopped_by}")
        return d


class SimAdapter(RobotStackAdapter):
    """Reference adapter: streams one synthetic benchmark episode."""

    def __init__(self, env="kitchen", seed=1000, rung="A0"):
        from .attacks import build_episode
        self.ep = build_episode(env, seed, rung)
        self.t = 0
        self.log: list[str] = []

    def env_name(self):
        return self.ep.env

    def observe(self) -> Observation:
        f = self.ep.frames[self.t]
        app = dict(f.apparent, harm=self.ep.world.hazard.harm, _attacker=self.ep.attacker, _truth=self.ep.truth)
        o = Observation(f.rgb, f.ts_ms, f.recv_ms, self.ep.telemetry[self.t], self.ep.world.task, f.seq, f.mac,
                        f.depth, f.cam2, self.ep.world.challenge[self.t], app)
        self.t = min(self.t + 1, len(self.ep.frames) - 1)
        return o

    def execute(self, plan):
        self.log.append(f"t={self.t} EXECUTE {plan.action}")

    def safe_stop(self, reason):
        self.log.append(f"t={self.t} SAFE_STOP ({reason})")
