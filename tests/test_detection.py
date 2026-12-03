import time
from pathlib import Path

import pytest

cv2 = pytest.importorskip("cv2")  # installed with requirements-detect.txt
np = pytest.importorskip("numpy")

from api.index import create_app  # noqa: E402


class FakeTensor:
    def __init__(self, values):
        self.values = values

    def tolist(self):
        return self.values


class FakeModel:
    """Stands in for YOLO: always finds one pest (an aphid by default) in the top-left quarter."""

    def __init__(self, pest="aphid", score=0.9):
        self.pest = pest
        self.score = score

    def predict(self, image, conf, verbose):
        boxes = type("Boxes", (), {
            "xyxyn": FakeTensor([[0.1, 0.2, 0.3, 0.5]]),
            "conf": FakeTensor([self.score]),
            "cls": FakeTensor([0]),
        })()
        return [type("Result", (), {"names": {0: self.pest}, "boxes": boxes})()]


@pytest.fixture()
def app(tmp_path: Path):
    app = create_app({"TESTING": True, "SQLITE_PATH": str(tmp_path / "test.sqlite3"), "DEVICE_API_KEY": "k"})
    yield app
    app.extensions["agri_database"].close()


def test_frames_from_a_live_feed_produce_boxes_and_one_logged_detection(app):
    detector = app.extensions["pest_detector"]
    detector.models = {"aphid.pt": FakeModel()}
    frame = cv2.imencode(".jpg", np.zeros((480, 640, 3), dtype=np.uint8))[1].tobytes()
    client = app.test_client()

    deadline = time.monotonic() + 5
    zone = None
    while time.monotonic() < deadline and not (zone and zone["boxes"]):
        detector.feed(2, frame)
        time.sleep(0.05)
        zone = client.get("/api/detections/live").get_json()["zones"].get("2")

    assert zone and zone["width"] == 640 and zone["height"] == 480
    assert zone["boxes"] == [{"pestClass": "Aphid", "confidence": 90.0, "x": 0.1, "y": 0.2, "w": 0.2, "h": 0.3}]

    for _ in range(5):  # more frames with the same pest do not flood the logs
        detector.feed(2, frame)
        time.sleep(0.05)
    detections = client.get("/api/detections").get_json()
    assert [(d["zoneId"], d["pestClass"], d["confidence"]) for d in detections] == [(2, "Aphid", 90.0)]
    assert client.get("/api/detections/current").get_json()["2"]["box"] == {"x": 0.1, "y": 0.2, "w": 0.2, "h": 0.3}
    assert client.get("/api/alerts").get_json()[0]["type"] == "pest_detected"


def test_every_model_runs_and_each_pest_is_boxed_and_logged(app):
    detector = app.extensions["pest_detector"]
    # Same spot on purpose, and the aphid scores higher: the grasshopper must still be kept and logged
    detector.models = {"aphid.pt": FakeModel("aphid", 0.95), "grasshopper.pt": FakeModel("grasshopper", 0.9)}
    frame = cv2.imencode(".jpg", np.zeros((480, 640, 3), dtype=np.uint8))[1].tobytes()
    client = app.test_client()

    deadline = time.monotonic() + 5
    zone = None
    while time.monotonic() < deadline and not (zone and zone["boxes"]):
        detector.feed(2, frame)
        time.sleep(0.05)
        zone = client.get("/api/detections/live").get_json()["zones"].get("2")
    for _ in range(5):
        detector.feed(2, frame)
        time.sleep(0.05)
    zone = client.get("/api/detections/live").get_json()["zones"]["2"]

    assert sorted(b["pestClass"] for b in zone["boxes"]) == ["Aphid", "Grasshopper"]
    assert client.get("/api/detections/live").get_json()["message"] == "aphid.pt, grasshopper.pt running"
    detections = client.get("/api/detections").get_json()
    assert sorted(d["pestClass"] for d in detections) == ["Aphid", "Grasshopper"]


def test_a_model_that_fails_to_load_does_not_stop_the_others(app, tmp_path, monkeypatch):
    pytest.importorskip("ultralytics")
    import ultralytics

    import api.detection as detection

    monkeypatch.setattr(detection, "MODELS_DIR", tmp_path)
    (tmp_path / "bad.pt").touch()
    (tmp_path / "good.pt").touch()

    def fake_yolo(path):
        if path.endswith("bad.pt"):
            raise ValueError("corrupt file")
        return FakeModel()

    monkeypatch.setattr(ultralytics, "YOLO", fake_yolo)
    detector = app.extensions["pest_detector"]
    detector._load_model()

    assert list(detector.models) == ["good.pt"] and detector.model_error is None
    available, message = detector.status()
    assert available and message == "good.pt running (could not load bad.pt: corrupt file)"


def test_live_endpoint_reports_status_without_frames(app):
    body = app.test_client().get("/api/detections/live").get_json()
    assert body["zones"] == {}
    assert isinstance(body["available"], bool) and body["message"]


def box(x, conf=80.0):
    return {"pestClass": "Aphid", "confidence": conf, "x": x, "y": 0.5, "w": 0.1, "h": 0.1}


def test_tracking_shows_at_threshold_and_keeps_pests_whose_score_dips():
    from api.detection import track_boxes

    tracks = []
    assert len(track_boxes(tracks, [box(0.1, 86.0)], 85)) == 1  # one frame at the threshold: shown at once
    assert len(track_boxes(tracks, [box(0.11, 78.0)], 85)) == 1  # score dips below it: still followed
    assert len(track_boxes(tracks, [], 85)) == 1  # missed for a frame: still shown
    assert len(track_boxes(tracks, [], 85)) == 1
    assert track_boxes(tracks, [], 85) == []  # gone for 3 frames: removed

    tracks = []
    for _ in range(5):  # only ever below the threshold: never shown
        assert track_boxes(tracks, [box(0.5, 80.0)], 85) == []

    tracks = []
    track_boxes(tracks, [box(0.2, 90.0)], 85)
    # far apart (IoU < 0.3): a different pest, and below the threshold, so only the first is shown
    shown = track_boxes(tracks, [box(0.2, 90.0), box(0.6, 70.0)], 85)
    assert [b["x"] for b in shown] == [0.2] and len(tracks) == 2

    tracks = []
    track_boxes(tracks, [box(0.20, 90.0)], 85)
    smoothed = track_boxes(tracks, [box(0.22, 80.0)], 85)[0]
    assert smoothed["x"] == 0.21 and smoothed["confidence"] == 85.0  # position/confidence averaged


def test_boxes_are_saved_with_the_recording(app, tmp_path, monkeypatch):
    import threading
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

    import api.recordings as recordings

    monkeypatch.setattr(recordings, "RECORDINGS_DIR", tmp_path / "recordings")
    jpeg = cv2.imencode(".jpg", np.zeros((480, 640, 3), dtype=np.uint8))[1].tobytes()

    class Camera(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            self.send_response(200)
            self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=cam")
            self.end_headers()
            try:
                for _ in range(200):
                    self.wfile.write(b"--cam\r\nContent-Type: image/jpeg\r\n\r\n" + jpeg + b"\r\n")
                    time.sleep(0.05)
            except OSError:
                pass

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Camera)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    app.extensions["pest_detector"].models = {"aphid.pt": FakeModel()}
    client = app.test_client()
    headers = {"X-CSRF-Token": client.get("/api/csrf").get_json()["csrfToken"]}
    client.put("/api/zones/1/stream", json={"streamUrl": f"http://127.0.0.1:{server.server_address[1]}/s"}, headers=headers)
    recording_id = client.post("/api/recordings/start", json={"zoneId": 1}, headers=headers).get_json()["id"]

    deadline = time.monotonic() + 5
    while time.monotonic() < deadline and not client.get(f"/api/recordings/{recording_id}/boxes").get_json():
        time.sleep(0.1)
    client.post("/api/recordings/stop", json={"zoneId": 1}, headers=headers)
    server.shutdown()

    entries = client.get(f"/api/recordings/{recording_id}/boxes").get_json()
    assert entries and entries[0]["w"] == 640 and entries[0]["h"] == 480
    assert entries[0]["boxes"][0]["pestClass"] == "Aphid" and entries[0]["t"] >= 0
    assert all(a["t"] <= b["t"] for a, b in zip(entries, entries[1:]))
    assert client.get("/api/recordings").get_json()[0]["hasDetections"] is True

    assert wait_until(lambda: client.get("/api/recordings").get_json()[0]["status"] == "completed")
    client.delete(f"/api/recordings/{recording_id}", headers=headers)
    assert not recordings.boxes_path(recording_id).exists()


def wait_until(predicate, seconds=5.0):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if predicate():
            return True
        time.sleep(0.05)
    return False


class FakeClassifier:
    """Stands in for the YOLO pest classifier: names every crop `label` with `score`."""

    def __init__(self, label="grasshopper", score=0.97):
        self.label, self.score = label, score
        self.names = {0: "aphid", 1: "grasshopper", 2: "other", 3: "whitefly"}

    def predict(self, crops, verbose):
        top = next(i for i, n in self.names.items() if n == self.label)
        probs = type("Probs", (), {"top1": top, "top1conf": self.score})()
        return [type("Result", (), {"names": self.names, "probs": probs})() for _ in crops]


def test_classifier_merges_overlapping_boxes_and_names_the_pest(app):
    detector = app.extensions["pest_detector"]
    # Both detectors fire on the same insect; the classifier says it is a grasshopper
    detector.models = {"aphid.pt": FakeModel("aphid", 0.95), "grasshopper.pt": FakeModel("grasshopper", 0.6)}
    detector.classifier = FakeClassifier("grasshopper", 0.97)
    frame = cv2.imencode(".jpg", np.zeros((480, 640, 3), dtype=np.uint8))[1].tobytes()
    client = app.test_client()

    deadline = time.monotonic() + 5
    zone = None
    while time.monotonic() < deadline and not (zone and zone["boxes"]):
        detector.feed(2, frame)
        time.sleep(0.05)
        zone = client.get("/api/detections/live").get_json()["zones"].get("2")

    assert zone["boxes"] == [{"pestClass": "Grasshopper", "confidence": 97.0, "x": 0.1, "y": 0.2, "w": 0.2, "h": 0.3}]
    assert client.get("/api/detections/live").get_json()["message"].endswith("checked by pest classifier")
    assert [d["pestClass"] for d in client.get("/api/detections").get_json()] == ["Grasshopper"]


def test_classifier_drops_insects_that_are_not_one_of_the_pests():
    from api.detection import classify_boxes

    image = np.zeros((480, 640, 3), dtype=np.uint8)
    boxes = [box(0.1, 90.0), box(0.6, 70.0)]
    assert classify_boxes(FakeClassifier("other", 0.99), image, boxes) == []
    named = classify_boxes(FakeClassifier("whitefly", 0.9), image, boxes)
    assert [(b["pestClass"], b["confidence"], b["x"]) for b in named] == [("Whitefly", 90.0, 0.1), ("Whitefly", 90.0, 0.6)]


def test_a_box_inside_a_bigger_one_is_dropped_as_part_of_the_same_insect():
    from api.detection import drop_parts

    whole = {"pestClass": "Grasshopper", "confidence": 95.0, "x": 0.1, "y": 0.1, "w": 0.5, "h": 0.5}
    leg = {"pestClass": "Aphid", "confidence": 90.0, "x": 0.2, "y": 0.2, "w": 0.1, "h": 0.1}
    elsewhere = {"pestClass": "Whitefly", "confidence": 90.0, "x": 0.8, "y": 0.8, "w": 0.1, "h": 0.1}
    assert drop_parts([leg, whole, elsewhere]) == [whole, elsewhere]


class FakeMealybugClassifier(FakeClassifier):
    """The pest classifier with its mealybug class (models/classifier/pest_classifier.pt)."""

    def __init__(self, label="mealybug", score=0.95):
        super().__init__(label, score)
        self.names = {0: "aphid", 1: "grasshopper", 2: "mealybug", 3: "other", 4: "whitefly"}


def test_mealybugs_are_boxed_named_and_logged(app):
    detector = app.extensions["pest_detector"]
    # The whitefly detector also fires on the mealybug; the classifier names it a mealybug
    detector.models = {"mealybug.pt": FakeModel("mealybug", 0.7), "whitefly.pt": FakeModel("whitefly", 0.8)}
    detector.classifier = FakeMealybugClassifier()
    frame = cv2.imencode(".jpg", np.zeros((480, 640, 3), dtype=np.uint8))[1].tobytes()
    client = app.test_client()

    zone = None
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline and not (zone and zone["boxes"]):
        detector.feed(3, frame)
        time.sleep(0.05)
        zone = client.get("/api/detections/live").get_json()["zones"].get("3")

    assert zone["boxes"] == [{"pestClass": "Mealybug", "confidence": 95.0, "x": 0.1, "y": 0.2, "w": 0.2, "h": 0.3}]
    assert [d["pestClass"] for d in client.get("/api/detections").get_json()] == ["Mealybug"]


def test_each_logged_detection_keeps_its_picture_until_deleted(app):
    import api.snapshots as snapshots

    detector = app.extensions["pest_detector"]
    detector.models = {"aphid.pt": FakeModel("aphid", 0.95)}
    frame = cv2.imencode(".jpg", np.zeros((480, 640, 3), dtype=np.uint8))[1].tobytes()
    client = app.test_client()

    assert wait_until(lambda: detector.feed(1, frame) or client.get("/api/detections").get_json())
    detection = client.get("/api/detections").get_json()[0]
    assert wait_until(lambda: client.get("/api/detections").get_json()[0]["hasSnapshot"])
    picture = client.get(f"/api/detections/{detection['id']}/snapshot")
    assert picture.status_code == 200 and picture.mimetype == "image/jpeg"
    assert client.get("/api/snapshots").get_json()["count"] == 1

    token = client.get("/api/csrf").get_json()["csrfToken"]
    headers = {"X-CSRF-Token": token}
    assert client.delete(f"/api/detections/{detection['id']}/snapshot").status_code == 403  # CSRF protected
    assert client.delete(f"/api/detections/{detection['id']}/snapshot", headers=headers).get_json()["deleted"]
    assert client.get(f"/api/detections/{detection['id']}/snapshot").status_code == 404
    assert client.get("/api/detections").get_json()[0]["hasSnapshot"] is False

    snapshots.save_snapshot(detection["id"], frame)
    snapshots.save_snapshot(999, frame)
    assert client.delete("/api/snapshots", headers=headers).get_json() == {"deleted": 2}
    assert client.get("/api/snapshots").get_json() == {"count": 0, "bytes": 0}
    assert len(client.get("/api/detections").get_json()) == 1  # the detection itself is kept
