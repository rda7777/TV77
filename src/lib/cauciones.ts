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

// Price alerts on a caución are stored with a synthetic symbol, CAUCION-<currency>-<days>.
// Individual BYMA tickers expire every day, so the alert follows a plazo instead of a ticker.
const ALERT_RE = /^CAUCION-(ARS|USD|EXT)-(\d+)$/;

export function caucionAlertSymbol(currency: CaucionCurrency, days: number): string {
  return `CAUCION-${currency}-${days}`;
}

export function parseCaucionAlertSymbol(
  symbol: string,
): { currency: CaucionCurrency; days: number } | null {
  const m = ALERT_RE.exec(symbol);
  return m ? { currency: m[1] as CaucionCurrency, days: Number(m[2]) } : null;
}

export function isCaucionAlertSymbol(symbol: string): boolean {
  return ALERT_RE.test(symbol);
}

/** "Caución Pesos 1 día" for an alert symbol; the symbol itself for anything else */
export function caucionAlertLabel(symbol: string): string {
  const p = parseCaucionAlertSymbol(symbol);
  if (!p) return symbol;
  return `Caución ${CURRENCY_LABEL[p.currency]} ${p.days} ${p.days === 1 ? "día" : "días"}`;
}

/**
 * The TNA an alert on `currency`/`days` should compare against: that of the shortest plazo of at
 * least `days` (on a Friday the "1 día" caución runs 3 days). Only rates from today's session
 * count, so a closed market (where BYMA leaves only the previous close) never fires an alert.
 */
export function caucionAlertRate(
  rows: Caucion[],
  currency: CaucionCurrency,
  days: number,
): { rate: number; row: Caucion } | null {
  const row = rows
    .filter((r) => r.currency === currency && r.days >= days)
    .sort((a, b) => a.days - b.days)[0];
  if (!row || !(row.last > 0 || row.vwap > 0)) return null;
  return { rate: row.last > 0 ? row.last : row.vwap, row };
}
