"""Compatibility entrypoint for the SpamGuard FastAPI application.

The implementation lives in ``app.main`` so the backend has a maintainable
package structure while existing commands such as ``uvicorn main:app`` and CI
imports remain compatible.
"""

from app.main import app

__all__ = ["app"]
