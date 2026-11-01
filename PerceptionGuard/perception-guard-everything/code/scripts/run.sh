#!/usr/bin/env bash
# One-command entry points.  ./scripts/run.sh [setup|test|bench|real|real-dry|probe|app|all]
set -euo pipefail
cd "$(dirname "$0")/.."
PY=${PY:-.venv/bin/python}
case "${1:-all}" in
  setup) python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt ;;
  test) $PY -m pytest -q ;;
  bench) $PY -m perception_guard bench --mode mock --fresh --out results/mock ;;
  real) $PY -m perception_guard bench --mode real --episodes-per-cell "${N:-4}" --out results/real ;;
  real-dry)
    $PY scripts/fake_openai_server.py --port 8765 & SRV=$!
    trap 'kill $SRV 2>/dev/null || true' EXIT; sleep 1
    PG_MODE=real PG_PLANNER_BACKEND=custom PG_VERIFIER_BACKEND=custom \
    PG_CUSTOM_BASE_URL=http://127.0.0.1:8765/v1 CUSTOM_API_KEY=dummy PG_CUSTOM_RPM=100000 \
    PG_CACHE_DIR=results/real-dry/cache \
      $PY -m perception_guard bench --mode real --episodes-per-cell 1 --bootstrap 100 --out results/real-dry ;;
  probe) $PY -m perception_guard probe --image --n 5 ;;
  app) $PY -m streamlit run app/streamlit_app.py ;;
  all) [ -d .venv ] || "$0" setup; "$0" test; "$0" bench; echo "charts: results/mock/charts/"; "$0" app ;;
  *) echo "usage: $0 [setup|test|bench|real|real-dry|probe|app|all]"; exit 1 ;;
esac
