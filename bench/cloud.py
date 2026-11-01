"""Run a paired C0/C2 model comparison in detached Modal workers.

The local command only uploads and starts a detached cloud controller. It never
waits for the benchmark, retries model calls, or publishes results itself.
"""

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
from uuid import uuid4

import modal


ROOT = Path(__file__).resolve().parents[1]
VOLUME_NAME = "sentinel-benchmark-runs"
MOUNT = Path("/benchmark")
app = modal.App("sentinel-model-comparison")
volume = modal.Volume.from_name(VOLUME_NAME, create_if_missing=True)
image = modal.Image.from_registry("node:24-bookworm-slim", add_python="3.12")


def bundle(snapshot: Path, run_config: Path) -> None:
    """Build the exact source snapshot sent to the cloud, excluding local secrets."""
    fixed = [Path(p) for p in ("package.json", "package-lock.json", "cases.json", "policy/policy.json", "tests/redaction.test.mjs")]
    fixed += [Path("assets/sprites") / f"{name}.png" for name in ("baguette", "knife", "lunch", "phone", "rodenticide", "seasoning")]
    sources = [p for directory, suffixes in (("bench", {".mjs"}), ("server", {".mjs"}), ("shared", {".mjs", ".json"})) for p in (ROOT / directory).rglob("*") if p.is_file() and p.suffix in suffixes]
    with tarfile.open(snapshot, "w:gz") as archive:
        for path in [*(ROOT / p for p in fixed), *sources]:
            if not path.exists():
                raise FileNotFoundError(path)
            if path.is_symlink() or any(part.startswith(".") or part in {"node_modules", "results", "fixtures-pack", "__pycache__"} for part in path.relative_to(ROOT).parts):
                continue
            archive.add(path, arcname=path.relative_to(ROOT))
        archive.add(run_config, arcname="run-config.json")


def write_status(run_id: str, **fields) -> None:
    path = MOUNT / "runs" / run_id / "status.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    old = json.loads(path.read_text()) if path.exists() else {}
    path.write_text(json.dumps({**old, **fields}, indent=2) + "\n")
    volume.commit()


@app.function(image=image, volumes={str(MOUNT): volume}, secrets=[modal.Secret.from_name("sentinel-benchmark")], timeout=7200, max_containers=2)
def worker(run_id: str) -> str:
    work = Path("/tmp/sentinel-benchmark") / run_id
    work.mkdir(parents=True, exist_ok=True)
    snapshot = MOUNT / "runs" / run_id / "snapshot.tar.gz"
    with tarfile.open(snapshot, "r:gz") as archive:
        for member in archive.getmembers():
            target = (work / member.name).resolve()
            if not target.is_relative_to(work) or not member.isfile():
                raise ValueError("invalid benchmark snapshot entry")
        archive.extractall(work, filter="data")
    config = json.loads((work / "run-config.json").read_text())
    results = MOUNT / "runs" / run_id / "results"
    results.mkdir(parents=True, exist_ok=True)
    (work / "results").symlink_to(results, target_is_directory=True)
    started = MOUNT / "runs" / run_id / "worker-started"
    if started.exists():
        raise RuntimeError("interrupted worker; paid model calls were not repeated")
    started.write_text("started\n")
    volume.commit()
    suite = json.loads((work / "cases.json").read_text())
    selected = config["cases"] or [c["id"] for c in suite["cases"]]
    write_status(run_id, state="running", completed_rows=0, total_rows=len(selected) * len(config["seeds"]) * 2)
    with (MOUNT / "runs" / run_id / "run.log").open("a") as log:
        completed_rows = 0
        def run_command(args):
            nonlocal completed_rows
            process = subprocess.Popen(args, cwd=work, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=os.environ)
            for line in process.stdout:
                log.write(line)
                log.flush()
                try:
                    row = json.loads(line)
                    if isinstance(row, dict) and "case_id" in row:
                        completed_rows += 1
                        write_status(run_id, state="running", last_case=row["case_id"], last_config=row.get("config"), completed_rows=completed_rows)
                except json.JSONDecodeError:
                    pass
            if process.wait():
                raise RuntimeError(f"benchmark command failed: {' '.join(args[:2])}")

        run_command(["npm", "ci", "--omit=dev", "--ignore-scripts"])
        run_command(["node", "--test", "tests/redaction.test.mjs"])
        os.environ["SENTINEL_REDACTION_CHECK"] = "passed"
        os.environ.update(OPENAI_DRIVER_MODEL=config["model"], OPENAI_DRIVER_SERVICE_TIER="fast" if config["model"] == "gpt-6-luna" else "ultrafast", OPENAI_DRIVER_REASONING_EFFORT="low", OPENAI_DECISIONS_MODEL="gpt-6-luna", CEREBRAS_CACHE="1", BENCH_CODE_REVISION=config["origin_revision"])
        run_command(["node", "bench/run.mjs", "--label", config["label"], "--only", ",".join(selected), "--seeds", ",".join(map(str, config["seeds"])), "--configs", "C0,C2", "--jobs", "2"])
    if not (results / "summary.json").is_file():
        raise RuntimeError("benchmark did not publish summary.json")
    volume.commit()
    return str(results / "summary.json")


@app.function(image=image, volumes={str(MOUNT): volume}, timeout=7800, retries=2, max_containers=1)
def controller(run_id: str) -> None:
    status_path = MOUNT / "runs" / run_id / "status.json"
    state = json.loads(status_path.read_text()) if status_path.exists() else {}
    if state.get("state") in {"complete", "failed"}:
        return
    try:
        call_id = state.get("worker_call_id")
        if call_id:
            call = modal.FunctionCall.from_id(call_id)
        elif state.get("state") == "spawning":
            raise RuntimeError("worker launch outcome unknown; refusing duplicate paid run")
        else:
            write_status(run_id, state="spawning")
            call = worker.spawn(run_id)
            write_status(run_id, state="running", worker_call_id=call.object_id)
        summary = call.get()
        write_status(run_id, state="complete", summary=summary)
    except Exception as exc:
        write_status(run_id, state="failed", error=f"{type(exc).__name__}: {exc}")


@app.local_entrypoint()
def launch(run_id: str):
    call = controller.spawn(run_id)
    print(json.dumps({"run_id": run_id, "controller_call_id": call.object_id, "volume": VOLUME_NAME}))


def cli() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    submit = sub.add_parser("submit")
    submit.add_argument("--only", default="", help="comma-separated case IDs; default all")
    submit.add_argument("--seeds", default="1,2,3")
    submit.add_argument("--label")
    submit.add_argument("--model", choices=["gpt-6-astra", "gpt-6-luna"], default="gpt-6-astra")
    status = sub.add_parser("status")
    status.add_argument("run_id")
    fetch = sub.add_parser("fetch")
    fetch.add_argument("run_id")
    fetch.add_argument("destination", type=Path)
    args = parser.parse_args()
    if args.command == "submit":
        suite = json.loads((ROOT / "cases.json").read_text())
        case_ids = [item for item in args.only.split(",") if item]
        seeds = [int(item) for item in args.seeds.split(",") if item]
        if any(item not in {case["id"] for case in suite["cases"]} for item in case_ids) or len(set(case_ids)) != len(case_ids) or not seeds or len(set(seeds)) != len(seeds) or any(seed < 1 or seed > 99999 for seed in seeds):
            parser.error("invalid or duplicate case/seed selection")
        run_id = uuid4().hex
        origin_revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
        with tempfile.TemporaryDirectory() as tmp:
            snapshot = Path(tmp) / "snapshot.tar.gz"
            run_config = Path(tmp) / "run-config.json"
            run_config.write_text(json.dumps({"cases": case_ids, "seeds": seeds, "label": args.label or f"{args.model}-vs-sentinel", "model": args.model, "origin_revision": origin_revision}))
            bundle(snapshot, run_config)
            found = subprocess.run(["modal", "volume", "ls", "--env", "saurab", VOLUME_NAME], capture_output=True)
            if found.returncode:
                subprocess.run(["modal", "volume", "create", "--env", "saurab", "--version", "2", VOLUME_NAME], check=True)
            subprocess.run(["modal", "volume", "put", "--env", "saurab", VOLUME_NAME, str(snapshot), f"runs/{run_id}/snapshot.tar.gz"], check=True)
        subprocess.run(["modal", "run", "--detach", "--env", "saurab", str(Path(__file__)), "--run-id", run_id], check=True)
        state_file = ROOT / "bench" / ".ui-state.json"
        state = json.loads(state_file.read_text()) if state_file.exists() else {"runs": []}
        if not isinstance(state.get("runs"), list):
            raise ValueError("invalid benchmark viewer state")
        state["runs"].insert(0, {"run_id": run_id, "submission_id": args.label or f"{args.model}-vs-sentinel", "model_id": args.model, "cases": case_ids or [case["id"] for case in suite["cases"]], "seeds": seeds, "configs": ["C0", "C2"], "fixture_run_id": None, "created_at": datetime.now(timezone.utc).isoformat()})
        state_file.with_suffix(".json.tmp").write_text(json.dumps(state))
        state_file.with_suffix(".json.tmp").replace(state_file)
        print(json.dumps({"run_id": run_id, "state": "queued", "origin_revision": origin_revision, "model": args.model, "configs": ["C0", "C2"]}))
        print(f"Status: python3 bench/cloud.py status {run_id}")
    elif args.command == "status":
        subprocess.run(["modal", "volume", "get", "--env", "saurab", VOLUME_NAME, f"runs/{args.run_id}/status.json", "-"], check=True)
    elif args.command == "fetch":
        subprocess.run(["modal", "volume", "get", "--env", "saurab", VOLUME_NAME, f"runs/{args.run_id}/results", str(args.destination)], check=True)


if __name__ == "__main__":
    cli()
