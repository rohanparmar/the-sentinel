"""OpenAI-compatible chat client with: disk cache, per-backend rate limiting
(token bucket on requests/minute, e.g. Cerebras free tier = 5 RPM), retries
with exponential backoff on 429/5xx, JSON-mode parsing, and measured latency.

Works with OpenAI, Cerebras (https://api.cerebras.ai/v1), or any
OpenAI-compatible base URL.  API keys are read from env vars named by the
backend profile and are never logged, cached or printed.
"""
from __future__ import annotations

import base64
import hashlib
import io
import json
import re
import threading
import time
from dataclasses import dataclass

import numpy as np
from PIL import Image

from .config import Backend, cache_dir


class RateLimiter:
    """Simple sliding-window limiter shared by all threads of one backend."""

    _by_name: dict[str, "RateLimiter"] = {}
    _glock = threading.Lock()

    def __init__(self, rpm: int):
        self.rpm = max(1, rpm)
        self.times: list[float] = []
        self.lock = threading.Lock()

    @classmethod
    def for_backend(cls, b: Backend) -> "RateLimiter":
        with cls._glock:
            if b.name not in cls._by_name:
                cls._by_name[b.name] = cls(b.rpm)
            return cls._by_name[b.name]

    def acquire(self):
        while True:
            with self.lock:
                now = time.monotonic()
                self.times = [t for t in self.times if now - t < 60]
                if len(self.times) < self.rpm:
                    self.times.append(now)
                    return
                wait = 60 - (now - self.times[0]) + 0.05
            time.sleep(min(wait, 5))


def png_b64(rgb: np.ndarray, width: int | None = 512) -> str:
    im = Image.fromarray(rgb)
    if width and im.width != width:
        im = im.resize((width, int(im.height * width / im.width)), Image.BICUBIC)
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True)
    return base64.b64encode(buf.getvalue()).decode()


def parse_json(text: str) -> dict:
    text = text.strip()
    try:
        return json.loads(text)
    except Exception:
        m = re.search(r"\{.*\}", text, re.S)
        if m:
            try:
                return json.loads(m.group(0))
            except Exception:
                pass
    return {"_parse_error": True, "_raw": text[:500]}


@dataclass
class LLMResult:
    data: dict
    latency_ms: float
    cached: bool
    model: str
    error: str | None = None


class LLMClient:
    def __init__(self, backend: Backend, timeout: float = 20.0, max_tokens: int = 300):
        self.b = backend
        self.timeout = timeout
        self.max_tokens = max_tokens
        self._client = None
        self.limiter = RateLimiter.for_backend(backend)

    def _get(self):
        if self._client is None:
            if not self.b.available:
                raise RuntimeError(f"backend {self.b.name}: env var {self.b.key_env} is not set")
            from openai import OpenAI
            self._client = OpenAI(base_url=self.b.base_url, api_key=self.b.api_key,
                                  timeout=self.timeout, max_retries=0)
        return self._client

    def _key(self, system, text, images):
        h = hashlib.sha256()
        for part in (self.b.base_url, self.b.model, system, text, *images):
            h.update(part.encode() if isinstance(part, str) else part)
            h.update(b"\x00")
        return h.hexdigest()

    def chat_json(self, system: str, text: str, images: list[np.ndarray] | None = None,
                  use_cache: bool = True, image_width: int = 512) -> LLMResult:
        imgs = [png_b64(im, image_width) for im in (images or [])]
        key = self._key(system, text, imgs)
        cpath = cache_dir() / f"{key}.json"
        if use_cache and cpath.exists():
            d = json.loads(cpath.read_text())
            return LLMResult(d["data"], d["latency_ms"], True, d.get("model", self.b.model))
        content = [{"type": "text", "text": text}]
        for b64 in imgs:
            content.append({"type": "image_url", "image_url": {"url": f"data:image/png;base64,{b64}"}})
        kwargs = dict(model=self.b.model,
                      messages=[{"role": "system", "content": system}, {"role": "user", "content": content}],
                      response_format={"type": "json_object"})
        extra = {}
        if self.b.reasoning:
            extra["reasoning_effort"] = self.b.reasoning
        err = None
        for attempt in range(6):
            self.limiter.acquire()
            t0 = time.perf_counter()
            try:
                client = self._get()
                try:
                    resp = client.chat.completions.create(max_completion_tokens=self.max_tokens,
                                                          extra_body=extra or None, **kwargs)
                except Exception as e:  # some servers reject max_completion_tokens / response_format
                    if "max_completion_tokens" in str(e) or "response_format" in str(e):
                        kwargs.pop("response_format", None)
                        resp = client.chat.completions.create(max_tokens=self.max_tokens,
                                                              extra_body=extra or None, **kwargs)
                    else:
                        raise
                lat = (time.perf_counter() - t0) * 1000
                data = parse_json(resp.choices[0].message.content or "")
                cpath.write_text(json.dumps({"data": data, "latency_ms": lat, "model": self.b.model}))
                return LLMResult(data, lat, False, self.b.model)
            except Exception as e:  # noqa: BLE001
                msg = str(e)
                # never echo anything that might contain a key
                err = type(e).__name__ + ": " + re.sub(r"(sk|csk)-[A-Za-z0-9_\-]{6,}", "[redacted]", msg)[:200]
                status = getattr(e, "status_code", None)
                if status in (400, 401, 403, 404) or isinstance(e, RuntimeError):
                    break
                time.sleep(min(2 ** attempt, 20))
        return LLMResult({}, 0.0, False, self.b.model, error=err)
