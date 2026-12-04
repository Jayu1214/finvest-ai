import seedData from "./seedData.json";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function getSeedSnapshot(): any {
  return seedData;
}

export async function postAssistantQuery(query: string, geminiApiKey = ""): Promise<any> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${API_BASE}/api/assistant`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, gemini_api_key: geminiApiKey }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) return await res.json();
  } catch {
    // Fallback to client-side grounded RAG engine
  }
  return null;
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
