"""Real Random Forest crop inference using trusted local model artifacts."""
from functools import lru_cache
import json
import math
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

FEATURES = ("temperature", "humidity", "ph", "rainfall")
LIMITS = {
    "temperature": (-10.0, 50.0),
    "humidity": (0.0, 100.0),
    "ph": (0.0, 14.0),
    "rainfall": (0.0, 5000.0),
}
DEFAULT_MODEL_DIR = Path(__file__).resolve().parent / "artifacts"


class InputValidationError(ValueError):
    def __init__(self, errors: dict[str, str]):
        super().__init__("Invalid environmental data")
        self.errors = errors


def validate_environment(data: object) -> dict[str, float]:
    """Validate the four numeric features in model training order."""
    if not isinstance(data, dict):
        raise InputValidationError({"body": "Provide a JSON object."})

    cleaned: dict[str, float] = {}
    errors: dict[str, str] = {}
    for name in FEATURES:
        raw = data.get(name)
        if isinstance(raw, bool) or not isinstance(raw, (float, int)):
            errors[name] = "Must be a finite numeric value."
            continue
        value = float(raw)
        low, high = LIMITS[name]
        if not math.isfinite(value):
            errors[name] = "Must be a finite numeric value."
        elif not (low <= value <= high):
            errors[name] = f"Must be between {low:g} and {high:g}."
        else:
            cleaned[name] = value
    if errors:
        raise InputValidationError(errors)
    return cleaned


@lru_cache(maxsize=4)
def load_artifacts(directory: str):
    """Load repository-owned joblib files, never user-supplied pickle artifacts."""
    root = Path(directory)
    metadata = json.loads((root / "training_meta.json").read_text(encoding="utf-8"))
    if list(FEATURES) != metadata.get("features_in_order"):
        raise ValueError("Unexpected saved model feature order")
    model = joblib.load(root / "crop_model.joblib")
    scaler = joblib.load(root / "scaler.joblib")
    encoder = joblib.load(root / "label_encoder.joblib")
    return model, scaler, encoder


def predict_crops(data: object, model_directory: str | Path = DEFAULT_MODEL_DIR,
                  top_k: int = 5) -> list[dict[str, object]]:
    """Return up to five crops ordered by the trained model's probabilities."""
    cleaned = validate_environment(data)
    model, scaler, encoder = load_artifacts(str(Path(model_directory).resolve()))
    frame = pd.DataFrame([[cleaned[name] for name in FEATURES]], columns=list(FEATURES))
    normalized = scaler.transform(frame)
    probabilities = model.predict_proba(normalized)[0]
    indices = np.argsort(probabilities)[::-1][:min(max(1, top_k), len(probabilities))]
    class_ids = model.classes_[indices]
    names = encoder.inverse_transform(class_ids)
    return [
        {"crop": str(name), "confidence": round(float(probabilities[index]), 6)}
        for index, name in zip(indices, names)
    ]
