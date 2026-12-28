"""
Legacy backend entry point inside `SchemeFinder & SpamDetector/backend/`.

Delegates directly to the unified root `app.py` so running either entry point
exposes all Sanchaya Smart modules, APIs, and the PWA on a single server.
"""

from pathlib import Path
import sys

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app import app  # noqa: E402, F401


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
