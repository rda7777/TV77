import { NextResponse } from "next/server";
import type { Caucion, CaucionCurrency, CaucionesResponse } from "@/lib/cauciones";

export const dynamic = "force-dynamic";

// BYMA Open Data: free, public, delayed quotes. One row per maturity and currency.
const BYMA_URL = "https://open.bymadata.com.ar/vanoms-be-core/rest/api/bymadata/free/cauciones";
const CACHE_MS = 15_000;

interface BymaRow {
  symbol: string;
  securityType: string;
  denominationCcy: string;
  maturityDate: string;
  daysToMaturity: number;
  trade: number;
  closingPrice: number;
  previousClosingPrice: number;
  bidPrice: number;
  offerPrice: number;
  tradingHighPrice: number;
  tradingLowPrice: number;
  vwap: number;
  volumeAmount: number;
  numberOfOrders: number;
}

const CURRENCIES = new Set<CaucionCurrency>(["ARS", "USD", "EXT"]);
const num = (n: unknown) => (typeof n === "number" && isFinite(n) ? n : 0);

// Shared by every viewer, so BYMA gets at most one request per CACHE_MS
let cache: { at: number; body: CaucionesResponse } | null = null;

export async function GET() {
  if (cache && Date.now() - cache.at < CACHE_MS) return NextResponse.json(cache.body);

  let data: BymaRow[];
  try {
    const res = await fetch(BYMA_URL, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ excludeZeroPxAndQty: false, T2: true, T1: false, T0: false }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`BYMA ${res.status}`);
    data = await res.json();
    if (!Array.isArray(data)) throw new Error("respuesta inesperada de BYMA");
  } catch (e) {
    // A stale answer beats none if BYMA hiccups
    if (cache) return NextResponse.json(cache.body);
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }

  const rows: Caucion[] = data
    .filter(
      (r) =>
        CURRENCIES.has(r.denominationCcy as CaucionCurrency) && num(r.daysToMaturity) >= 1,
    )
    .map((r) => ({
      symbol: r.symbol,
      currency: r.denominationCcy as CaucionCurrency,
      days: num(r.daysToMaturity),
      maturity: r.maturityDate,
      last: num(r.trade) || num(r.closingPrice),
      prevClose: num(r.previousClosingPrice),
      bid: num(r.bidPrice),
      offer: num(r.offerPrice),
      high: num(r.tradingHighPrice),
      low: num(r.tradingLowPrice),
      vwap: num(r.vwap),
      amount: num(r.volumeAmount),
      trades: num(r.numberOfOrders),
    }))
    .sort((a, b) => a.currency.localeCompare(b.currency) || a.days - b.days);

  const body: CaucionesResponse = { fetchedAt: new Date().toISOString(), rows };
  cache = { at: Date.now(), body };
  return NextResponse.json(body);
}
