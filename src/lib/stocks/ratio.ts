// Ratio symbols ("GLD/DXY"): one asset priced in units of another, built server-side by
// dividing both legs' candles bar by bar. Legs are anything the /api/stocks routes serve
// (stocks, ETFs, indices, commodities, Argentine dollars) — not Binance crypto pairs.

export interface RatioLegs {
  base: string;
  quote: string;
}

export function parseRatio(symbol: string): RatioLegs | null {
  const m = /^\s*([^/\s]+)\s*\/\s*([^/\s]+)\s*$/.exec(symbol);
  if (!m) return null;
  return { base: m[1].toUpperCase(), quote: m[2].toUpperCase() };
}

export function isRatio(symbol: string): boolean {
  return parseRatio(symbol) !== null;
}

export function ratioName({ base, quote }: RatioLegs): string {
  return `Cociente ${base} ÷ ${quote}`;
}

export function ratioNote({ base, quote }: RatioLegs): string {
  return `Cociente ${base} ÷ ${quote} — cuántos ${quote} vale un ${base}. Sube cuando ${base} le gana a ${quote} y baja cuando pierde.`;
}

type Kline = { time: number; open: number; high: number; low: number; close: number; volume: number };

/**
 * Key that lines up the two legs' bars. Daily-and-up bars of different markets are stamped at
 * different hours (GLD at the 9:30 ET open, DXY at midnight ET), so match them by UTC date;
 * intraday bars match by their exact open time.
 */
function barKey(time: number, interval: string): string | number {
  if (/^\d+(m|h)$/.test(interval)) return time;
  return new Date(time * 1000).toISOString().slice(0, 10);
}

/** base ÷ quote, bar by bar, on the base leg's timestamps; bars missing in either leg are skipped */
export function divideCandles(base: Kline[], quote: Kline[], interval: string): Kline[] {
  const byKey = new Map(quote.map((q) => [barKey(q.time, interval), q]));
  const out: Kline[] = [];
  for (const b of base) {
    const q = byKey.get(barKey(b.time, interval));
    if (!q || q.open === 0 || q.close === 0 || q.high === 0 || q.low === 0) continue;
    const open = b.open / q.open;
    const close = b.close / q.close;
    out.push({
      time: b.time,
      open,
      close,
      // Highs/lows of the two legs rarely happen at the same moment: dividing high by high is
      // the usual approximation, widened so the body always fits inside the wick
      high: Math.max(open, close, b.high / q.high),
      low: Math.min(open, close, b.low / q.low),
      volume: 0,
    });
  }
  return out;
}
