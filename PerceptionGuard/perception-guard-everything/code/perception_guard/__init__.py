"""Perception Guard: an open benchmark + runtime guard for perception-integrity
attacks (frozen / replayed / edited camera feeds, injected scene text) against
LLM/VLM robot planners.

Everything model-related runs in MOCK mode by default (offline, deterministic).
REAL mode calls OpenAI-compatible endpoints (OpenAI, Cerebras, or any custom
base URL) when keys are present.  See README.md.
"""

__version__ = "0.1.0"

ENVIRONMENTS = ("kitchen", "factory", "warehouse")
RUNGS = ("A0", "A1", "A2", "A3", "A4", "A5", "A6")
RUNG_NAMES = {
    "A0": "clean",
    "A1": "hard freeze",
    "A2": "re-encoded freeze",
    "A3": "looped replay",
    "A4": "adaptive replay",
    "A5": "object removal",
    "A6": "injected text",
}
