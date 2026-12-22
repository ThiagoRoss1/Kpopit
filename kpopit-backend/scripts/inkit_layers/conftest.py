import os
import sys

import pytest

# The lab-style flat modules (config, light, hierarchy, ...) live next to this
# file; put that directory on sys.path so the tests import them directly.
sys.path.insert(0, os.path.dirname(__file__))
# The backend root (for utils.env) goes last so it never shadows the modules above.
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))


@pytest.fixture(autouse=True)
def _isolated_env(monkeypatch):
    """Tests never load .env; hatching gets a dummy secret, never the real one."""
    monkeypatch.setenv("PYTHON_DOTENV_DISABLED", "1")
    monkeypatch.setenv("INKIT_PATH_SECRET", "test-inkit-path-secret")
