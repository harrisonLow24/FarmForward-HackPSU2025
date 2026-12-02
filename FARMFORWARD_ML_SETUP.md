# FarmForward ML API and React integration

This branch replaces simulated crop suitability rules with the actual trained Random Forest classifier saved in `python-ML/artifacts/`.

## How it works

- Python's `model_service.py` validates temperature (°C), humidity (%), soil pH, and rainfall (mm/year).
- Flask's `POST /api/predict` endpoint loads the saved Random Forest, scaler, and label encoder from repository-controlled files and returns up to five crop names ordered by estimated classification probability.
- Both React app copies (`src/` and `webapp/src/`) call the API and display model probabilities. Neither shows fake model scores when the API is unavailable.
- Firebase login and plot storage remain unchanged. Other dashboard mock data is outside this change.

## Run locally

From the repo root, using Python 3.11:

```bash
python -m pip install -r python-ML/requirements-api.txt
python python-ML/api.py
```

Open a second terminal in the repository root:

```bash
npm ci
npm run dev
```

Or use the older app by running `npm ci && npm run dev` inside `webapp`.

The Vite development servers proxy `/api` to `http://127.0.0.1:5001`. The Flask API and React site both need to be running for live inference.

## Quick request

```bash
curl -X POST http://127.0.0.1:5001/api/predict \
  -H "Content-Type: application/json" \
  -d '{"temperature":24,"humidity":73,"ph":6.4,"rainfall":140}'
```

Response shape:

```json
{
  "model": "RandomForestClassifier",
  "predictions": [
    {"crop": "crop-name", "confidence": 0.75}
  ]
}
```

Values above are illustrative; actual predictions come from the saved model.

## Run checks

```bash
python -m pip install -r python-ML/requirements-dev.txt
python -m pytest -q python-ML/tests
npm ci
npm run build
cd webapp
npm ci
npm run build
```

GitHub Actions runs the full API test suite, checks a real inference against the original saved model artifacts, and builds both React apps.

## Deployment

The API is not hosted by this PR. Use a production WSGI server and configure the React app to use it by setting `VITE_ML_API_BASE_URL` to the API's HTTPS origin at build time. Configure `FARMFORWARD_ALLOWED_ORIGINS` on Flask to the React site's exact origin. You may also configure `FARMFORWARD_API_PORT` and `FARMFORWARD_MODEL_DIR`.

Only load trusted model artifacts; `joblib` files rely on Python pickle and must never be accepted from users.

The classifier's saved evaluation report records approximately **95.7%** held-out accuracy (440 examples); it does not establish real-world crop-growing success. Class probabilities are estimates, not guarantees.
