import seedData from "./seedData.json";

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "https://finvest-ai-backend.onrender.com").replace(/\/$/, "");

export function getSeedSnapshot(): any {
  return seedData;
}

export async function apiGet<T>(path: string, timeoutMs = 15000): Promise<T | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${API_BASE}${path}`, {
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function apiPost<T>(path: string, body: any, timeoutMs = 15000): Promise<T | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function postAssistantQuery(query: string, geminiApiKey = ""): Promise<any> {
  return apiPost("/api/assistant", { query, gemini_api_key: geminiApiKey }, 20000);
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
