PY ?= .venv/bin/python
.PHONY: setup test bench bench-quick real real-dry probe backends app sheet episode calibrate clean

setup:            ## create venv + install deps
	python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt

test:             ## run the test suite (offline)
	$(PY) -m pytest -q

bench:            ## full MOCK benchmark: 1,050 episodes x 3 mock planners + charts (~30 s)
	$(PY) -m perception_guard bench --mode mock --fresh --out results/mock

bench-quick:      ## small MOCK run for a smoke test
	$(PY) -m perception_guard bench --mode mock --fresh --episodes-per-cell 5 --bootstrap 200 --out results/mock-quick

real:             ## REAL benchmark (needs keys in .env); resumable, cached, rate-limited
	$(PY) -m perception_guard bench --mode real --episodes-per-cell $${N:-4} --out results/real

real-dry:         ## rehearse REAL mode against the bundled fake OpenAI-compatible server
	./scripts/run.sh real-dry

probe:            ## latency probe of configured endpoints (run on venue wifi)
	$(PY) -m perception_guard probe --image --n 5

backends:         ## show configured backends (keys shown only as set/MISSING)
	$(PY) -m perception_guard backends

app:              ## live demo
	$(PY) -m streamlit run app/streamlit_app.py

sheet:            ## attack contact sheet image
	$(PY) -m perception_guard sheet

episode:          ## one episode through the runtime guard, e.g. make episode RUNG=A4
	$(PY) -m perception_guard episode --rung $${RUNG:-A6}

calibrate:
	$(PY) -m perception_guard calibrate

clean:
	rm -rf results/mock-quick results/real-dry results/cache .pytest_cache
