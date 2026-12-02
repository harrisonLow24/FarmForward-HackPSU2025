/** Crop recommendations served by the Python Random Forest, not TypeScript rules. */
export interface MLParameters {
  temperature: number;
  humidity: number;
  ph: number;
  rainfall: number;
}
export interface CropPrediction {
  crop: string;
  confidence: number;
}
interface PredictionResponse {
  predictions?: CropPrediction[];
  error?: string;
  details?: Record<string, string>;
}
export function validateMLParameters(params: Partial<MLParameters>): string[] {
  const limits: Array<[keyof MLParameters, number, number]> = [
    ['temperature', -10, 50], ['humidity', 0, 100], ['ph', 0, 14], ['rainfall', 0, 5000],
  ];
  return limits.flatMap(([key, min, max]) => {
    const value = params[key];
    return typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max
      ? [`${key} must be a finite number between ${min} and ${max}`] : [];
  });
}
export async function getCropRecommendations(params: MLParameters, signal?: AbortSignal): Promise<CropPrediction[]> {
  const errors = validateMLParameters(params);
  if (errors.length) throw new Error(errors.join('; '));
  const apiBase = (import.meta.env.VITE_ML_API_BASE_URL || '').replace(/\/$/, '');
  let response: Response;
  try {
    response = await fetch(`${apiBase}/api/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('Cannot connect to the ML API. Make sure the Python server is running.');
  }
  const data = (await response.json().catch(() => null)) as PredictionResponse | null;
  if (!response.ok) {
    const details = data?.details ? Object.values(data.details).join('; ') : undefined;
    throw new Error(details || data?.error || `Prediction request failed (${response.status})`);
  }
  if (!data || !Array.isArray(data.predictions)) throw new Error('Invalid prediction response.');
  for (const prediction of data.predictions) {
    if (typeof prediction.crop !== 'string' ||
        typeof prediction.confidence !== 'number' ||
        !Number.isFinite(prediction.confidence) ||
        prediction.confidence < 0 || prediction.confidence > 1) {
      throw new Error('Invalid crop predictions returned by server.');
    }
  }
  return data.predictions;
}
