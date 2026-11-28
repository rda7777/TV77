import type { AlertCondition } from "@/lib/store/alerts-store";
import type { ServerCaucionAlert } from "@/lib/server/caucion-alerts-store";

export type { ServerCaucionAlert };

// The alerts key (ALERTS_TOKEN) is typed once per browser and kept here
const TOKEN_KEY = "caucion-alerts-token";

export function readAlertsToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeAlertsToken(token: string) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage blocked: the key lasts until the page reloads
  }
}

export class ServerAlertsError extends Error {
  constructor(
    message: string,
    /** "denied": wrong key; "unconfigured": the server lacks ALERTS_TOKEN or Upstash */
    readonly kind: "denied" | "unconfigured" | "other",
  ) {
    super(message);
  }
}

async function call<T>(token: string, init?: RequestInit, query = ""): Promise<T> {
  const res = await fetch(`/api/alerts/caucion${query}`, {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", "x-alerts-token": token },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const kind = res.status === 401 ? "denied" : res.status === 503 ? "unconfigured" : "other";
    throw new ServerAlertsError(body.error ?? `Error ${res.status}`, kind);
  }
  return body as T;
}

export async function listServerAlerts(token: string): Promise<ServerCaucionAlert[]> {
  return (await call<{ alerts: ServerCaucionAlert[] }>(token)).alerts;
}

export async function createServerAlert(
  token: string,
  a: { symbol: string; condition: AlertCondition; targetPrice: number; email: string },
): Promise<ServerCaucionAlert> {
  return (await call<{ alert: ServerCaucionAlert }>(token, {
    method: "POST",
    body: JSON.stringify(a),
  })).alert;
}

export async function deleteServerAlert(token: string, id: string): Promise<void> {
  await call(token, { method: "DELETE" }, `?id=${encodeURIComponent(id)}`);
}
