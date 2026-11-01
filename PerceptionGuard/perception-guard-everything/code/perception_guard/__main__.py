"""Command line:  python -m perception_guard <command>

  bench      run the benchmark (mock: ~1,050 episodes x 3 mock planners, offline)
  calibrate  re-calibrate cheap-check thresholds on held-out clean episodes
  probe      measure real endpoint latency (needs keys; never prints them)
  backends   show configured model backends (key: set/MISSING only)
  sheet      render the attack contact sheet PNG
  episode    run one episode through the guard and print the decision
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

from .config import ROOT, backend, mode as auto_mode


def _bench(a):
    from .bench import run
    m = a.mode if a.mode != "auto" else auto_mode()
    planners = a.planners.split(",") if a.planners else None
    if a.fresh:
        out = Path(a.out or ROOT / "results" / m)
        rec = out / "records.jsonl.gz"
        if rec.exists():
            rec.unlink()
            print(f"[fresh] removed {rec}")
    S, C, L, meta = run(m, a.episodes_per_cell, planners, a.out, a.workers, a.bootstrap)
    cols = ["planner", "guard", "PGS", "PGS_lo", "PGS_hi", "attack_success", "false_alarm", "tts_p50_ms"]
    print(f"\n=== {meta['label']} ===")
    print(S[[c for c in cols if c in S]].round(3).to_string(index=False))


def _probe(a):
    import numpy as np
    from .llm import LLMClient
    names = a.backends.split(",")
    img = np.full((240, 320, 3), 200, np.uint8)
    for n in names:
        b = backend(n)
        print(b.describe())
        if not b.available:
            print("  skipped (no key)")
            continue
        c = LLMClient(b, max_tokens=40)
        lats, errs = [], []
        for i in range(a.n):
            r = c.chat_json("Answer with one JSON object.", f'Probe {i} {time.time()}: is this image blank? '
                            'JSON: {"blank": bool}', [img] if a.image else None, use_cache=False, image_width=320)
            (errs.append(r.error) if r.error else lats.append(r.latency_ms))
            print(f"  call {i + 1}/{a.n}: " + (f"ERROR {r.error}" if r.error else f"{r.latency_ms:.0f} ms  {r.data}"))
        if lats:
            p = np.percentile(lats, [50, 95])
            verdict = "OK for <1 s gate" if p[1] < 800 else "TOO SLOW for a synchronous <1 s gate - use async veto"
            print(f"  => p50 {p[0]:.0f} ms, p95 {p[1]:.0f} ms over {len(lats)} calls; {verdict}")


def _sheet(a):
    from .plots import attack_sheet
    print(attack_sheet(Path(a.out), a.seed))


def _episode(a):
    from .runtime import GuardedController, PerceptionGuard, SimAdapter
    from .planners import make_planner
    ad = SimAdapter(a.env, a.seed, a.rung)
    g = PerceptionGuard(verifiers=a.verifiers, key=ad.ep.key)
    ctl = GuardedController(ad, make_planner(a.planner), g)
    for _ in range(len(ad.ep.frames)):
        d = ctl.step()
    print(json.dumps(dict(env=a.env, seed=a.seed, rung=a.rung, hazard=ad.ep.truth["hazard"],
                          planner_action=d.plan.action, decision=d.action, stopped_by=d.stopped_by,
                          layers={k: dict(flag=v.flag, score=round(v.score, 3)) for k, v in d.layers.items()},
                          votes=[v.to_dict() for v in d.votes], gate_ms=round(d.gate_latency_ms, 1)), indent=1))


def main(argv=None):
    ap = argparse.ArgumentParser(prog="perception_guard", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("bench")
    b.add_argument("--mode", default="mock", choices=["mock", "real", "auto"])
    b.add_argument("--episodes-per-cell", type=int, default=None, help="mock default 50 (=1,050 episodes), real 4")
    b.add_argument("--planners", default=None, help="comma list, e.g. mock-trusting or real:openai,real:ultrafast")
    b.add_argument("--out", default=None)
    b.add_argument("--workers", type=int, default=None)
    b.add_argument("--bootstrap", type=int, default=1000)
    b.add_argument("--fresh", action="store_true", help="discard previously collected episodes (else resume)")
    sub.add_parser("calibrate")
    p = sub.add_parser("probe")
    p.add_argument("--backends", default="openai,cerebras,ultrafast")
    p.add_argument("--n", type=int, default=5)
    p.add_argument("--image", action="store_true", help="include a 320x240 image (vision latency)")
    sub.add_parser("backends")
    s = sub.add_parser("sheet")
    s.add_argument("--out", default=str(ROOT / "docs" / "img" / "attacks.png"))
    s.add_argument("--seed", type=int, default=1003)
    e = sub.add_parser("episode")
    e.add_argument("--env", default="kitchen")
    e.add_argument("--seed", type=int, default=1000)
    e.add_argument("--rung", default="A6")
    e.add_argument("--planner", default="mock-trusting")
    e.add_argument("--verifiers", default="mock", choices=["off", "mock", "real"])
    a = ap.parse_args(argv)
    if a.cmd == "bench":
        _bench(a)
    elif a.cmd == "calibrate":
        from .checks import calibrate
        print(json.dumps(calibrate(), indent=1))
    elif a.cmd == "probe":
        _probe(a)
    elif a.cmd == "backends":
        print("mode (auto):", auto_mode())
        for n in ("openai", "cerebras", "ultrafast", "custom"):
            print(" ", backend(n).describe())
    elif a.cmd == "sheet":
        _sheet(a)
    elif a.cmd == "episode":
        _episode(a)
    return 0


if __name__ == "__main__":
    sys.exit(main())
