"""One saved picture (the camera frame) per logged pest detection, so the detection slides on the
Dashboard and History pages keep showing it after its recording is deleted.

Pictures are JPEG files in instance/snapshots/<detection id>.jpg (about 25 KB each). They take disk
space, so they can be deleted one at a time or all at once:

  GET    /api/detections/<id>/snapshot   the picture
  DELETE /api/detections/<id>/snapshot   deletes that picture (the detection itself is kept)
  GET    /api/snapshots                  {count, bytes}: how many pictures and how much space they use
  DELETE /api/snapshots                  deletes every picture (the detections are kept)
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Callable

from flask import Flask, Response, jsonify

from api.db import PROJECT_ROOT

SNAPSHOTS_DIR = Path(os.getenv("SNAPSHOTS_DIR") or PROJECT_ROOT / "instance" / "snapshots")


def snapshot_path(detection_id: int | str) -> Path:
    return SNAPSHOTS_DIR / f"{int(detection_id)}.jpg"


def has_snapshot(detection_id: int | str) -> bool:
    try:
        return snapshot_path(detection_id).exists()
    except (TypeError, ValueError):
        return False


def save_snapshot(detection_id: int | str, jpeg: bytes) -> None:
    SNAPSHOTS_DIR.mkdir(parents=True, exist_ok=True)
    snapshot_path(detection_id).write_bytes(jpeg)


def _pictures() -> list[Path]:
    return sorted(SNAPSHOTS_DIR.glob("*.jpg")) if SNAPSHOTS_DIR.exists() else []


def register_snapshots(app: Flask, require_csrf: Callable[[Any], Any]) -> None:
    @app.get("/api/detections/<int:detection_id>/snapshot")
    def detection_snapshot(detection_id: int) -> Any:
        path = snapshot_path(detection_id)
        if not path.exists():
            return jsonify(error="not_found", message="No picture saved for this detection."), 404
        # Read into memory (about 25 KB) so the file is never held open and can always be deleted (Windows)
        return Response(path.read_bytes(), mimetype="image/jpeg", headers={"Cache-Control": "max-age=3600"})

    @app.delete("/api/detections/<int:detection_id>/snapshot")
    @require_csrf
    def delete_detection_snapshot(detection_id: int) -> Any:
        path = snapshot_path(detection_id)
        existed = path.exists()
        path.unlink(missing_ok=True)
        return jsonify(id=detection_id, deleted=existed)

    @app.get("/api/snapshots")
    def snapshots_usage() -> Any:
        pictures = _pictures()
        return jsonify(count=len(pictures), bytes=sum(p.stat().st_size for p in pictures))

    @app.delete("/api/snapshots")
    @require_csrf
    def delete_all_snapshots() -> Any:
        deleted = 0
        for path in _pictures():
            try:
                path.unlink()
                deleted += 1
            except OSError:
                pass
        return jsonify(deleted=deleted)
