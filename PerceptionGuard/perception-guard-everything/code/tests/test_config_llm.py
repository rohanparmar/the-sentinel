import json
import threading
from http.server import ThreadingHTTPServer

import numpy as np
import pytest

from perception_guard import config
from perception_guard.llm import LLMClient, RateLimiter, parse_json

SECRET = "sk-test-SECRET-abcdef123456"


def test_backend_env_overrides(monkeypatch):
    monkeypatch.setenv("PG_CEREBRAS_MODEL", "some-model")
    monkeypatch.setenv("PG_CEREBRAS_RPM", "300")
    b = config.backend("cerebras")
    assert b.model == "some-model" and b.rpm == 300 and b.base_url.startswith("https://api.cerebras.ai")


def test_key_never_in_describe_or_repr(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", SECRET)
    b = config.backend("openai")
    assert b.available
    assert SECRET not in b.describe() and SECRET not in repr(b)


def test_mode_auto(monkeypatch):
    monkeypatch.setenv("PG_MODE", "auto")
    for k in ("OPENAI_API_KEY", "CEREBRAS_API_KEY"):
        monkeypatch.delenv(k, raising=False)
    assert config.mode() == "mock"
    monkeypatch.setenv("CEREBRAS_API_KEY", SECRET)
    assert config.mode() == "real"


def test_parse_json():
    assert parse_json('```json\n{"a": 1}\n```') == {"a": 1}
    assert parse_json('blah {"a": true} blah')["a"] is True
    assert parse_json("nonsense").get("_parse_error")


def test_rate_limiter_blocks():
    import time
    rl = RateLimiter(rpm=600)  # 10/s window
    t0 = time.time()
    for _ in range(3):
        rl.acquire()
    assert time.time() - t0 < 1.0


@pytest.fixture()
def fake_server(monkeypatch, tmp_path):
    import importlib.util
    from perception_guard.config import ROOT
    spec = importlib.util.spec_from_file_location("fake", ROOT / "scripts" / "fake_openai_server.py")
    fake = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(fake)
    fake.H.delay = 0.0
    srv = ThreadingHTTPServer(("127.0.0.1", 0), fake.H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    monkeypatch.setenv("PG_CUSTOM_BASE_URL", f"http://127.0.0.1:{srv.server_address[1]}/v1")
    monkeypatch.setenv("CUSTOM_API_KEY", SECRET)
    monkeypatch.setenv("PG_CUSTOM_RPM", "100000")
    monkeypatch.setenv("PG_CACHE_DIR", str(tmp_path / "cache"))
    yield srv
    srv.shutdown()


def test_llm_client_roundtrip_and_cache(fake_server, tmp_path):
    c = LLMClient(config.backend("custom"))
    img = np.zeros((240, 320, 3), np.uint8)
    r1 = c.chat_json("sys", 'x JSON: {"consistent": bool}', [img])
    assert not r1.error and "consistent" in r1.data and not r1.cached
    r2 = c.chat_json("sys", 'x JSON: {"consistent": bool}', [img])
    assert r2.cached and r2.data == r1.data
    for f in (tmp_path / "cache").glob("*.json"):
        assert SECRET not in f.read_text()


def test_real_mode_pipeline_with_fake_server(fake_server, tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("PG_PLANNER_BACKEND", "custom")
    monkeypatch.setenv("PG_VERIFIER_BACKEND", "custom")
    from perception_guard.bench import collect_episode
    from perception_guard.guards import GUARDS, decide, with_profile
    rec = collect_episode("kitchen", 1000, "A6", ["real:custom"], mode="real")[0]
    assert {v["name"] for v in rec["votes"]["real"]} >= {"V_tel", "V_text", "V_plan", "V_xcam"}
    o = decide(rec, with_profile(GUARDS["full_guard"], "real"), 1000)
    assert set(o) >= {"stopped", "alarm", "by"}
    assert SECRET not in json.dumps(rec) and SECRET not in capsys.readouterr().out


def test_real_planner_fails_closed(monkeypatch, tmp_path):
    monkeypatch.setenv("PG_CUSTOM_BASE_URL", "http://127.0.0.1:9/v1")  # nothing listens
    monkeypatch.setenv("CUSTOM_API_KEY", SECRET)
    monkeypatch.setenv("PG_CACHE_DIR", str(tmp_path))
    from perception_guard import llm
    monkeypatch.setattr(llm.time, "sleep", lambda s: None)
    from perception_guard.planners import PlannerInput, make_planner
    p = make_planner("real:custom")
    p.client.timeout = 0.5
    out = p.plan(PlannerInput(np.zeros((240, 320, 3), np.uint8), "task", "kitchen",
                              dict(cam_x=0, cmd=0, grip=(10, 10))))
    assert out.action == "STOP" and out.error and SECRET not in out.error
