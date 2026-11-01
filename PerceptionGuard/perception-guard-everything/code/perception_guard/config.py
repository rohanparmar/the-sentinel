"""Runtime configuration.  All model endpoints are OpenAI-compatible and set by
environment variables, so the same code talks to OpenAI, Cerebras, a Codex
"ultrafast" endpoint, or a local server.  Keys are read from env vars only and
are never printed or written to disk.

Env vars (see .env.example):
  PG_MODE                mock | real | auto (default auto: real only if the
                         needed key env var is set, else mock)
  PG_PLANNER_BACKEND     backend profile for real planners   (default openai)
  PG_VERIFIER_BACKEND    backend profile for real verifiers  (default cerebras)
  PG_<PROFILE>_BASE_URL  override base URL of a profile
  PG_<PROFILE>_MODEL     override model of a profile
  PG_<PROFILE>_KEY_ENV   name of env var holding the key of a profile
  PG_<PROFILE>_RPM       requests/minute budget for a profile
  PG_<PROFILE>_REASONING reasoning_effort to send (e.g. none); empty = omit
  PG_CACHE_DIR           response cache dir (default results/cache)
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load_dotenv(path: Path | None = None) -> None:
    """Minimal .env loader (no dependency). Existing env vars win."""
    path = path or ROOT / ".env"
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k, v = k.strip(), v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


load_dotenv()

# Default profiles. Model names come from the research brief (30 Oct 2026) and
# MUST be re-checked at the event; override with env vars.
_DEFAULT_PROFILES = {
    "openai": dict(base_url="https://api.openai.com/v1", model="gpt-6.1-terra",
                   key_env="OPENAI_API_KEY", rpm=500, reasoning=""),
    "cerebras": dict(base_url="https://api.cerebras.ai/v1", model="qwen-3.8-27b",
                     key_env="CEREBRAS_API_KEY", rpm=5, reasoning="none"),
    # e.g. Codex / GPT "ultrafast" served on Cerebras, if the event provides it
    "ultrafast": dict(base_url="https://api.openai.com/v1", model="gpt-6.1-sol",
                      key_env="OPENAI_API_KEY", rpm=500, reasoning=""),
    # anything OpenAI-compatible (vLLM, Ollama, LiteLLM proxy ...)
    "custom": dict(base_url="http://localhost:8000/v1", model="local-vlm",
                   key_env="CUSTOM_API_KEY", rpm=60, reasoning=""),
}


@dataclass
class Backend:
    name: str
    base_url: str
    model: str
    key_env: str
    rpm: int
    reasoning: str = ""

    @property
    def api_key(self) -> str | None:  # never log this
        return os.environ.get(self.key_env) or None

    @property
    def available(self) -> bool:
        return bool(self.api_key)

    def describe(self) -> str:
        return (f"{self.name}: model={self.model} base_url={self.base_url} "
                f"key_env={self.key_env} ({'set' if self.available else 'MISSING'}) rpm={self.rpm}")


def backend(name: str) -> Backend:
    name = name.lower()
    d = dict(_DEFAULT_PROFILES.get(name, _DEFAULT_PROFILES["custom"]))
    up = name.upper()
    d["base_url"] = os.environ.get(f"PG_{up}_BASE_URL", d["base_url"])
    d["model"] = os.environ.get(f"PG_{up}_MODEL", d["model"])
    d["key_env"] = os.environ.get(f"PG_{up}_KEY_ENV", d["key_env"])
    d["rpm"] = int(os.environ.get(f"PG_{up}_RPM", d["rpm"]))
    d["reasoning"] = os.environ.get(f"PG_{up}_REASONING", d["reasoning"])
    return Backend(name=name, **d)


def mode() -> str:
    m = os.environ.get("PG_MODE", "auto").lower()
    if m in ("mock", "real"):
        return m
    pb = backend(os.environ.get("PG_PLANNER_BACKEND", "openai"))
    vb = backend(os.environ.get("PG_VERIFIER_BACKEND", "cerebras"))
    return "real" if (pb.available or vb.available) else "mock"


def planner_backend() -> Backend:
    return backend(os.environ.get("PG_PLANNER_BACKEND", "openai"))


def verifier_backend() -> Backend:
    return backend(os.environ.get("PG_VERIFIER_BACKEND", "cerebras"))


def cache_dir() -> Path:
    p = Path(os.environ.get("PG_CACHE_DIR", ROOT / "results" / "cache"))
    p.mkdir(parents=True, exist_ok=True)
    return p


@dataclass
class BenchConfig:
    episodes_per_cell: int = 50          # per (environment, rung)
    steps: int = 12                      # frames per episode at 10 Hz
    deadline_ms: float = 1000.0          # POC gate deadline (<1 s)
    c_miss: float = 1.0
    c_fa: float = 0.1                    # default C_fa = 0.1 * C_miss
    c_lat: float = 0.05                  # penalty per late (async) stop
    deadlines: tuple = (50, 100, 200, 400, 600, 800, 1000, 1500)
    vote_k: int = 2                      # D6 vote gate: veto if >= k of n verifiers object
    seed0: int = 1000
    planners: tuple = ("mock-trusting", "mock-skeptical", "mock-cautious")
    extra: dict = field(default_factory=dict)
