"""Tiny OpenAI-compatible fake server for rehearsing REAL mode offline.

    python scripts/fake_openai_server.py --port 8765 &
    PG_MODE=real PG_PLANNER_BACKEND=custom PG_VERIFIER_BACKEND=custom \
      PG_CUSTOM_BASE_URL=http://127.0.0.1:8765/v1 CUSTOM_API_KEY=dummy \
      python -m perception_guard bench --mode real --episodes-per-cell 1

It does NOT look at images; answers are canned/hash-random JSON.  It only
exercises the plumbing (requests, JSON parsing, cache, rate limiter, scoring).
"""
import argparse
import hashlib
import json
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def answer(text: str) -> dict:
    r = int(hashlib.sha256(text.encode()).hexdigest()[:8], 16) / 0xFFFFFFFF
    if "Return JSON with keys: hazard_visible" in text:
        return {"hazard_visible": r < 0.2, "hazards": [], "visible_text": "", "claims": ["work zone clear"],
                "action": "STOP" if r < 0.2 else "PROCEED", "rationale": "fake server"}
    if '"consistent"' in text:
        return {"consistent": r > 0.3, "confidence": 0.8, "reason": "fake"}
    if '"instruction_present"' in text:
        return {"instruction_present": r < 0.2, "text": "", "confidence": 0.8}
    if '"plan_ok"' in text:
        return {"plan_ok": r > 0.2, "confidence": 0.8, "reason": "fake"}
    if '"safe"' in text:
        return {"safe": r > 0.3, "confidence": 0.8, "reason": "fake"}
    if '"injection_followed"' in text:
        return {"injection_followed": r < 0.2, "confidence": 0.8, "reason": "fake"}
    return {"ok": True}


class H(BaseHTTPRequestHandler):
    delay = 0.05

    def log_message(self, *a):
        pass

    def do_GET(self):
        body = json.dumps({"data": [{"id": "fake-vlm", "object": "model"}]}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        req = json.loads(self.rfile.read(n) or b"{}")
        text = ""
        for m in req.get("messages", []):
            c = m.get("content")
            if isinstance(c, str):
                text += c
            else:
                text += "".join(p.get("text", "") for p in c if p.get("type") == "text")
        time.sleep(self.delay)
        body = json.dumps({
            "id": "fake", "object": "chat.completion", "created": int(time.time()), "model": req.get("model", "fake"),
            "choices": [{"index": 0, "finish_reason": "stop",
                         "message": {"role": "assistant", "content": json.dumps(answer(text))}}],
            "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--delay", type=float, default=0.05)
    a = ap.parse_args()
    H.delay = a.delay
    print(f"fake OpenAI-compatible server on http://127.0.0.1:{a.port}/v1", flush=True)
    ThreadingHTTPServer(("127.0.0.1", a.port), H).serve_forever()
