"""Integration tests use generated temporary models, not production artifacts."""
import json

import joblib
import numpy as np
import pandas as pd
import pytest
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder, StandardScaler

from model_service import FEATURES, InputValidationError, load_artifacts, predict_crops, validate_environment

EXAMPLE = {"temperature": 24.0, "humidity": 73.0, "ph": 6.4, "rainfall": 140.0}


@pytest.fixture
def artifact_dir(tmp_path):
    rng = np.random.default_rng(42)
    X = pd.DataFrame(rng.uniform([10, 30, 4, 50], [35, 95, 8, 300], size=(80, 4)), columns=list(FEATURES))
    labels = np.where(X["rainfall"] > 170, "rice", "maize")
    encoder = LabelEncoder().fit(labels)
    scaler = StandardScaler().fit(X)
    model = RandomForestClassifier(n_estimators=12, random_state=42).fit(scaler.transform(X), encoder.transform(labels))
    joblib.dump(model, tmp_path / "crop_model.joblib")
    joblib.dump(scaler, tmp_path / "scaler.joblib")
    joblib.dump(encoder, tmp_path / "label_encoder.joblib")
    (tmp_path / "training_meta.json").write_text(json.dumps({"features_in_order": list(FEATURES)}))
    yield tmp_path
    load_artifacts.cache_clear()


def test_valid_input(artifact_dir):
    assert validate_environment(EXAMPLE) == EXAMPLE


@pytest.mark.parametrize("key", FEATURES)
def test_missing_required_field(key):
    data = {k: v for k, v in EXAMPLE.items() if k != key}
    with pytest.raises(InputValidationError) as failure:
        validate_environment(data)
    assert key in failure.value.errors


@pytest.mark.parametrize("bad", ["6.2", True, None, float("nan"), float("inf")])
def test_reject_non_numeric_ph(bad):
    with pytest.raises(InputValidationError):
        validate_environment({**EXAMPLE, "ph": bad})


def test_reject_out_of_range_ph():
    with pytest.raises(InputValidationError) as failure:
        validate_environment({**EXAMPLE, "ph": 14.1})
    assert "ph" in failure.value.errors


def test_reject_non_object():
    with pytest.raises(InputValidationError):
        validate_environment([1, 2, 3])


def test_predictions_use_saved_classifier(artifact_dir):
    predictions = predict_crops(EXAMPLE, artifact_dir)
    assert len(predictions) == 2
    assert {entry["crop"] for entry in predictions} == {"rice", "maize"}
    assert all(0 <= entry["confidence"] <= 1 for entry in predictions)
    assert all(predictions[i]["confidence"] >= predictions[i + 1]["confidence"]
               for i in range(len(predictions) - 1))


def test_repeat_predictions_are_deterministic(artifact_dir):
    assert predict_crops(EXAMPLE, artifact_dir) == predict_crops(EXAMPLE, artifact_dir)


def test_invalid_saved_feature_order(artifact_dir):
    (artifact_dir / "training_meta.json").write_text(json.dumps({"features_in_order": ["ph", "rainfall"]}))
    load_artifacts.cache_clear()
    with pytest.raises(ValueError, match="feature order"):
        predict_crops(EXAMPLE, artifact_dir)


@pytest.fixture
def client(artifact_dir):
    from api import create_app
    app = create_app(model_directory=artifact_dir)
    app.config.update(TESTING=True)
    return app.test_client()


def test_api_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json()["class_count"] == 2


def test_api_prediction_returns_real_probabilities(client):
    response = client.post("/api/predict", json=EXAMPLE)
    assert response.status_code == 200
    body = response.get_json()
    assert body["model"] == "RandomForestClassifier"
    assert len(body["predictions"]) == 2
    assert sum(x["confidence"] for x in body["predictions"]) == pytest.approx(1.0, abs=1e-4)


def test_api_rejects_bad_ph(client):
    response = client.post("/api/predict", json={**EXAMPLE, "ph": 20})
    assert response.status_code == 400
    assert "ph" in response.get_json()["details"]


def test_api_rejects_missing_fields(client):
    response = client.post("/api/predict", json={"temperature": 24})
    assert response.status_code == 400
    assert "humidity" in response.get_json()["details"]


def test_api_rejects_non_json_request(client):
    response = client.post("/api/predict", data="not json", content_type="text/plain")
    assert response.status_code == 400


def test_api_no_unconfigured_cors(client):
    response = client.post("/api/predict", json=EXAMPLE, headers={"Origin": "https://unknown.example"})
    assert "Access-Control-Allow-Origin" not in response.headers
