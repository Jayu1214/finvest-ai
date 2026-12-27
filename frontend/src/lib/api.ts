import seedData from "./seedData.json";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "https://finvest-ai-backend.onrender.com";

const _cache = new Map<string, { ts: number; data: any }>();

export function getSeedSnapshot(): any {
  return seedData;
}

export async function apiGet<T = any>(path: string, timeoutMs = 15000): Promise<T | null> {
  const now = Date.now();
  const hit = _cache.get(path);
  if (hit && now - hit.ts < 30000) return hit.data as T;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${API_BASE}${path}`, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      _cache.set(path, { ts: now, data });
      return data as T;
    }
  } catch {}
  return null;
}

export async function apiPost<T = any>(path: string, body: any, timeoutMs = 18000): Promise<T | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) return (await res.json()) as T;
  } catch {}
  return null;
}

export async function fetchWithCache<T = any>(
  path: string,
  ttlMs = 30000,
  timeoutMs = 15000
): Promise<T | null> {
  const now = Date.now();
  const hit = _cache.get(path);
  if (hit && now - hit.ts < ttlMs) return hit.data as T;
  return apiGet<T>(path, timeoutMs);
}

export async function postAssistantQuery(query: string, geminiApiKey = ""): Promise<any> {
  return apiPost("/api/assistant", { query, gemini_api_key: geminiApiKey }, 15000);
}

export function formatINR(val: number, decimals = 2): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return "₹" + Number(val).toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function formatPct(val: number): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  const sign = val > 0 ? "+" : "";
  return `${sign}${Number(val).toFixed(2)}%`;
}
