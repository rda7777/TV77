export type CaucionCurrency = "ARS" | "USD" | "EXT";

export interface Caucion {
  symbol: string;
  currency: CaucionCurrency;
  /** Calendar days until the repo matures */
  days: number;
  /** YYYY-MM-DD */
  maturity: string;
  /** Rates are TNA in percent, as BYMA quotes them; 0 means no data */
  last: number;
  prevClose: number;
  bid: number;
  offer: number;
  high: number;
  low: number;
  vwap: number;
  /** Amount traded in the repo's currency */
  amount: number;
  trades: number;
}

export interface CaucionesResponse {
  /** ISO time the server fetched BYMA */
  fetchedAt: string;
  rows: Caucion[];
}

export const CURRENCY_LABEL: Record<CaucionCurrency, string> = {
  ARS: "Pesos",
  USD: "Dólar MEP",
  EXT: "Dólar cable",
};

/** Effective annual rate (%) for a TNA (%) placed for `days` and rolled over all year */
export function teaFromTna(tna: number, days: number): number {
  if (!(tna > 0) || !(days > 0)) return 0;
  return (Math.pow(1 + (tna / 100) * (days / 365), 365 / days) - 1) * 100;
}

/** The rate to show for a row: last trade, else today's average, else the previous close */
export function displayRate(c: Caucion): { rate: number; stale: boolean } {
  if (c.last > 0) return { rate: c.last, stale: false };
  if (c.vwap > 0) return { rate: c.vwap, stale: false };
  return { rate: c.prevClose, stale: true };
}

export function hasData(rows: Caucion[]): boolean {
  return rows.some((c) => c.last > 0 || c.vwap > 0 || c.prevClose > 0 || c.bid > 0 || c.offer > 0);
}

export async function fetchCauciones(): Promise<CaucionesResponse> {
  const res = await fetch("/api/cauciones", { cache: "no-store" });
  if (!res.ok) throw new Error(`cauciones ${res.status}`);
  return res.json();
}
