"""FarmForward inference API. Run locally: python python-ML/api.py."""
import os
from pathlib import Path

from flask import Flask, jsonify, request
from model_service import DEFAULT_MODEL_DIR, InputValidationError, load_artifacts, predict_crops


def create_app(model_directory: str | Path | None = None) -> Flask:
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = 16 * 1024
    model_dir = Path(model_directory or os.getenv("FARMFORWARD_MODEL_DIR", DEFAULT_MODEL_DIR))
    allowed_origins = {
        origin.strip()
        for origin in os.getenv("FARMFORWARD_ALLOWED_ORIGINS", "").split(",")
        if origin.strip()
    }

    @app.after_request
    def allow_configured_origins(response):
        origin = request.headers.get("Origin")
        if origin in allowed_origins:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type"
            response.headers.add("Vary", "Origin")
        return response

    @app.get("/api/health")
    def health():
        try:
            model, _, _ = load_artifacts(str(model_dir.resolve()))
            return jsonify({"ok": True, "model": "RandomForestClassifier",
                            "class_count": len(model.classes_)})
        except Exception:
            app.logger.exception("FarmForward model unavailable")
            return jsonify({"ok": False, "error": "Model is unavailable."}), 503

    @app.post("/api/predict")
    def predict():
        payload = request.get_json(silent=True)
        try:
            predictions = predict_crops(payload, model_directory=model_dir)
        except InputValidationError as exc:
            return jsonify({"error": "Invalid environmental input", "details": exc.errors}), 400
        except Exception:
            app.logger.exception("FarmForward prediction failed")
            return jsonify({"error": "Model is unavailable."}), 503
        return jsonify({"predictions": predictions, "model": "RandomForestClassifier"})

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1",
            port=int(os.getenv("FARMFORWARD_API_PORT", "5001")), debug=False)
