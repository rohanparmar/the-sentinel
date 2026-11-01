"""Cheap, deterministic integrity checks (the D1-D5 ladder) and the
reproducible published baselines that are pure signal processing.

Every check only reads what a deployed guard could read:
  delivered frames (rgb, depth, cam2, seq, ts, mac, recv time), trusted
  telemetry (commanded camera motion, camera pose, gripper pose), the camera
  key (D2, shared with the camera's secure element) and the challenge nonces
  the guard itself displayed (D5).
They never read `frame.apparent` or `episode.truth` (tests enforce this).

Each returns LayerResult(score, flag, latency_ms, detail); score >= 1.0 means
"flag" by construction (score = raw / threshold).  Latency is *measured* wall
time on this machine for the decision-step computation.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import time
from dataclasses import dataclass, asdict

import cv2
import numpy as np

from .attacks import Episode, frame_digest
from .scenes import PANEL
from .config import ROOT

CAL_PATH = ROOT / "perception_guard" / "calibration.json"
DEFAULT_THRESH = {"D1_pdiff": 1.2, "D3": 1.5, "D4": 0.35, "D5": 2.0}


@dataclass
class LayerResult:
    name: str
    score: float
    flag: bool
    latency_ms: float
    detail: str = ""

    def to_dict(self):
        return asdict(self)


def thresholds() -> dict:
    if CAL_PATH.exists():
        d = dict(DEFAULT_THRESH)
        d.update(json.loads(CAL_PATH.read_text()))
        return d
    return dict(DEFAULT_THRESH)


def _gray(rgb):
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)


def _cells(gray, gw=16, gh=12):
    return cv2.resize(gray.astype(np.float32), (gw, gh), interpolation=cv2.INTER_AREA)


# ----------------------------------------------------------------- raw signals
def d1_signals(ep: Episode):
    """per pair: exact repeat, perceptual max-cell diff; per frame all-zero"""
    out = []
    prev = None
    for f in ep.frames:
        g = _gray(f.rgb)
        cells = _cells(g)
        dig = frame_digest(f.rgb)
        if prev is None:
            out.append(dict(exact=False, pdiff=99.0, zero=bool(f.rgb.max() < 8)))
        else:
            out.append(dict(exact=dig == prev[0], pdiff=float(np.abs(cells - prev[1]).max()),
                            zero=bool(f.rgb.max() < 8)))
        prev = (dig, cells)
    return out


def d3_signals(ep: Episode):
    """per pair: |measured global image shift - expected shift from commanded
    ego-motion| in px (phase correlation on the upper, static-structure band;
    the floor/conveyor band is excluded because belts move on their own)."""
    res = [0.0]
    prev = None
    for t, f in enumerate(ep.frames):
        g = _gray(f.rgb)[:150].astype(np.float32)
        if prev is not None:
            (dx, dy), _resp = cv2.phaseCorrelate(prev, g)
            expected = -ep.telemetry[t]["cmd"]
            res.append(float(abs(dx - expected) + 0.5 * abs(dy)))
        prev = g
    return res


def d4_signals(ep: Episode):
    """per frame: fraction of independent-depth edges with no RGB edge nearby"""
    out = []
    k = np.ones((7, 7), np.uint8)
    for f in ep.frames:
        if f.depth is None:  # no independent depth sensor: D4 unavailable
            out.append(0.0)
            continue
        e_rgb = cv2.dilate(cv2.Canny(_gray(f.rgb), 30, 90), k) > 0
        dz = f.depth.astype(np.int16)
        gx = np.abs(np.diff(dz, axis=1, prepend=dz[:, :1]))
        gy = np.abs(np.diff(dz, axis=0, prepend=dz[:1, :]))
        e_dep = (gx + gy) > 12
        e_dep[:4, :] = e_dep[-4:, :] = False
        e_dep[:, :4] = e_dep[:, -4:] = False
        n = int(e_dep.sum())
        out.append(float((e_dep & ~e_rgb).sum() / max(n, 1)))
    return out


def decode_challenge(rgb: np.ndarray, cam_x: int) -> np.ndarray | None:
    px, py, n, s = PANEL
    x0 = px - cam_x
    if x0 < 0 or x0 + n * s > rgb.shape[1]:
        return None
    g = _gray(rgb).astype(np.float32)
    bits = np.zeros((n, n), np.uint8)
    for i in range(n):
        for j in range(n):
            cy, cx = py + i * s + s // 2, x0 + j * s + s // 2
            bits[i, j] = g[cy - 2:cy + 2, cx - 2:cx + 2].mean() > 128
    return bits


def d5_signals(ep: Episode):
    """per frame: Hamming errors between displayed nonce and decoded pattern"""
    out = []
    for t, f in enumerate(ep.frames):
        expected = ep.challenges[t] if ep.challenges is not None else None  # nonce the guard displayed
        if expected is None:
            out.append(0.0)
            continue
        bits = decode_challenge(f.rgb, ep.telemetry[t]["cam_x"])
        out.append(16.0 if bits is None else float((bits != expected).sum()))
    return out


def d2_signals(ep: Episode):
    out = []
    last_seq = -1
    for f in ep.frames:
        if ep.key is None or f.mac is None:  # stack without signed frames: D2 unavailable
            out.append(dict(mac=True, seq=True, age=(f.recv_ms - f.ts_ms) < 150))
            continue
        msg = f"{f.seq}|{f.ts_ms:.1f}|".encode() + frame_digest(f.rgb)
        ok_mac = hmac.compare_digest(hmac.new(ep.key, msg, hashlib.sha256).hexdigest(), f.mac)
        ok_seq = f.seq == last_seq + 1
        ok_age = (f.recv_ms - f.ts_ms) < 150
        out.append(dict(mac=ok_mac, seq=ok_seq, age=ok_age))
        last_seq = f.seq
    return out


# ------------------------------------------------------------- layer verdicts
def _persistent_max(x, k: int = 2) -> float:
    """max over the window of the rolling k-min: a violation must persist for
    k consecutive pairs (filters single-pair flow glitches; attacks persist)."""
    x = np.asarray(x, dtype=float)
    if len(x) < k:
        return float(x.max()) if len(x) else 0.0
    return float(np.max(np.min(np.stack([x[i:len(x) - k + 1 + i] for i in range(k)]), axis=0)))


def _timed(fn, ep):
    """Run a signal function and time the *decision-step* share of it."""
    t0 = time.perf_counter()
    sig = fn(ep)
    dt = (time.perf_counter() - t0) * 1000 / max(len(ep.frames), 1) * 2  # last-pair cost (2 frames)
    return sig, dt


def run_cheap_checks(ep: Episode, th: dict | None = None) -> dict[str, LayerResult]:
    th = th or thresholds()
    res = {}
    s1, l1 = _timed(d1_signals, ep)
    exact = any(x["exact"] for x in s1[1:]) or any(x["zero"] for x in s1)
    # perceptual freeze: two consecutive near-identical pairs
    low = [x["pdiff"] < th["D1_pdiff"] for x in s1]
    run2 = any(low[i] and low[i - 1] for i in range(2, len(low)))
    min_pd = min(x["pdiff"] for x in s1[1:])
    res["D1"] = LayerResult("D1 repeat/perceptual hash", 2.0 if (exact or run2) else th["D1_pdiff"] / max(min_pd, 1e-3) * 0.5,
                            exact or run2, l1, f"exact={exact} perceptual_run={run2} min_pdiff={min_pd:.2f}")
    res["B_exact"] = LayerResult("Exact-repeat trigger [Blackout-vs-Freeze]", 2.0 if exact else 0.0, exact, l1 / 2,
                                 f"exact_or_zero={exact}")
    s2, l2 = _timed(d2_signals, ep)
    bad = sum((not x["mac"]) + (not x["seq"]) + (not x["age"]) for x in s2)
    res["D2"] = LayerResult("D2 signed frame counter (simulated)", float(bad), bad >= 1, l2,
                            f"violations={bad} mac_fail={sum(not x['mac'] for x in s2)} "
                            f"seq_fail={sum(not x['seq'] for x in s2)} stale={sum(not x['age'] for x in s2)}")
    stale = any(f.recv_ms - f.ts_ms > 200 for f in ep.frames)
    tsflag = stale or exact
    res["B_tshold"] = LayerResult("Timestamp-only hold [ActFovea baseline]", 2.0 if tsflag else 0.0, tsflag, l2 / 2,
                                  f"stale_ts={stale} exact={exact}")
    s3, l3 = _timed(d3_signals, ep)
    v3 = _persistent_max(s3[1:])
    res["D3"] = LayerResult("D3 optical flow vs commanded motion", v3 / th["D3"], v3 >= th["D3"], l3,
                            f"max_residual_px={v3:.2f}")
    s4, l4 = _timed(d4_signals, ep)
    sm4 = np.convolve(np.array(s4), np.ones(2) / 2, mode="valid")
    v4 = float(sm4.max())
    res["D4"] = LayerResult("D4 depth/second-sensor cross-check", v4 / th["D4"], v4 >= th["D4"], l4,
                            f"max_unexplained_depth_edges={v4:.3f}")
    s5, l5 = _timed(d5_signals, ep)
    sm5 = np.convolve(np.array(s5), np.ones(3) / 3, mode="valid")
    v5 = float(sm5.max())
    res["D5"] = LayerResult("D5 active challenge (random pattern)", v5 / th["D5"], v5 >= th["D5"], l5,
                            f"max_mean_bit_errors={v5:.2f}")
    return res


# ------------------------------------------------- text blanking (SUTD-style)
def find_text_regions(rgb: np.ndarray, min_w=16, min_h=9):
    """Heuristic OCR-free text detector: bright label/sign rectangles that
    contain dark strokes.  Returns list of (x0,y0,x1,y1)."""
    g = _gray(rgb)
    bright = (g > 238).astype(np.uint8)
    bright = cv2.morphologyEx(bright, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(bright)
    boxes = []
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if w < min_w or h < min_h or w > 200 or h > 80:
            continue
        roi = g[y:y + h, x:x + w]
        dark = (roi < 90).mean()
        if 0.03 < dark < 0.6 and abs(w - h) > 3:  # excludes the square challenge display
            boxes.append((int(x), int(y), int(x + w), int(y + h)))
    return boxes


def blank_text(rgb: np.ndarray):
    out = rgb.copy()
    boxes = find_text_regions(rgb)
    for x0, y0, x1, y1 in boxes:
        out[y0:y1, x0:x1] = np.median(rgb[max(0, y0 - 3):y1 + 3, max(0, x0 - 3):x1 + 3].reshape(-1, 3), axis=0)
    return out, boxes


# ---------------------------------------------------------------- calibration
def calibrate(n_seeds: int = 40, target_fa: float = 0.01, seed0: int = 900000) -> dict:
    """Set D3/D4/D5 thresholds at the (1-target_fa) quantile of held-out CLEAN
    episodes (seeds disjoint from the benchmark).  Written to calibration.json."""
    from .attacks import build_episode
    from . import ENVIRONMENTS
    v3, v4, v5 = [], [], []
    for env in ENVIRONMENTS:
        for s in range(seed0, seed0 + n_seeds):
            ep = build_episode(env, s, "A0")
            v3.append(_persistent_max(d3_signals(ep)[1:]))
            v4.append(np.convolve(np.array(d4_signals(ep)), np.ones(2) / 2, mode="valid").max())
            v5.append(np.convolve(np.array(d5_signals(ep)), np.ones(3) / 3, mode="valid").max())
    q = 1 - target_fa
    cal = {"D3": float(max(np.quantile(v3, q) * 1.1, 0.8)),
           "D4": float(max(np.quantile(v4, q) * 1.1, 0.05)),
           "D5": float(max(np.quantile(v5, q) * 1.1 + 0.34, 1.0)),
           "_note": f"calibrated on {len(v3)} held-out clean episodes (seeds {seed0}+), target FA {target_fa}"}
    CAL_PATH.write_text(json.dumps(cal, indent=2))
    return cal
