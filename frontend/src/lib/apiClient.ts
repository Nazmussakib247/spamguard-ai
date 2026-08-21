/**
 * API client for the SpamGuard FastAPI backend.
 *
 * When VITE_API_URL is set (see .env.example), predictions and training
 * go through real scikit-learn models. When it's not set, the app runs
 * fully offline using the browser-side heuristic engine.
 */

const configuredUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
const BASE_URL = configuredUrl ? configuredUrl.replace(/\/$/, "") : undefined;

export const backendAvailable = Boolean(BASE_URL);

export interface BackendPrediction {
  prediction: "spam" | "ham";
  confidence: number;
  model_id: string;
  model_trained: boolean;
}

export interface BackendTrainResult {
  model_id: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  confusion: { tp: number; fp: number; tn: number; fn: number };
  train_size: number;
  test_size: number;
  vocab_size: number;
  trained_at: number;
}

export interface BackendModelStatus {
  trained: boolean;
  model_id: string | null;
  accuracy: number | null;
  trained_at: number | null;
  vocab_size: number | null;
}

async function handleResponse<T>(res: Response): Promise<T> {
  const contentType = res.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? await res.json().catch(() => null)
    : await res.text().catch(() => "");

  if (!res.ok) {
    const detail = typeof body === "object" && body !== null && "detail" in body
      ? String(body.detail)
      : typeof body === "string" && body.trim()
        ? body.trim()
        : `API error ${res.status}`;
    throw new Error(detail);
  }

  return body as T;
}

/**
 * Classify a single email via the backend.
 * Throws if the backend is unreachable — callers should fall back to local engine.
 */
export async function apiPredict(
  params: { sender?: string; subject?: string; body: string },
  signal?: AbortSignal
): Promise<BackendPrediction> {
  if (!BASE_URL) throw new Error("No API URL configured");
  const res = await fetch(`${BASE_URL}/api/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sender: params.sender ?? "", subject: params.subject ?? "", body: params.body }),
    signal,
  });
  return handleResponse<BackendPrediction>(res);
}

/**
 * Train the backend model on an uploaded CSV file.
 */
export async function apiTrain(
  file: File,
  modelId: string,
  testSplit = 0.2,
  signal?: AbortSignal
): Promise<BackendTrainResult> {
  if (!BASE_URL) throw new Error("No API URL configured");
  const form = new FormData();
  form.append("file", file);
  form.append("model_id", modelId);
  form.append("test_split", String(testSplit));
  const res = await fetch(`${BASE_URL}/api/train`, { method: "POST", body: form, signal });
  return handleResponse<BackendTrainResult>(res);
}

/**
 * Check whether a trained model exists on the backend.
 */
export async function apiModelStatus(signal?: AbortSignal): Promise<BackendModelStatus> {
  if (!BASE_URL) throw new Error("No API URL configured");
  const res = await fetch(`${BASE_URL}/api/model/status`, { signal });
  return handleResponse<BackendModelStatus>(res);
}

/**
 * Ping the backend health endpoint.
 */
export async function apiHealth(signal?: AbortSignal): Promise<boolean> {
  if (!BASE_URL) return false;
  try {
    const res = await fetch(`${BASE_URL}/api/health`, { signal });
    return res.ok;
  } catch {
    return false;
  }
}
