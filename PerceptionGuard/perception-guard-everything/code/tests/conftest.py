import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
# tests never use real keys
for k in ("OPENAI_API_KEY", "CEREBRAS_API_KEY", "CUSTOM_API_KEY"):
    os.environ.pop(k, None)
os.environ["PG_MODE"] = "mock"
