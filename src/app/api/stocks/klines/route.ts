import { NextRequest, NextResponse } from "next/server";
import { toYahooSymbol } from "@/lib/stocks/commodities";
import { fetchDollarKlines, getDollarInfo } from "@/lib/stocks/dollars";
import { divideCandles, parseRatio } from "@/lib/stocks/ratio";

interface YahooChartResult {
  chart: {
    result: Array<{
      meta: {
        regularMarketTime?: number;
        regularMarketPrice?: number;
        regularMarketDayHigh?: number;
        regularMarketDayLow?: number;
        currentTradingPeriod?: { regular?: { end?: number } };
      };
      timestamp: number[];
      indicators: {
        quote: Array<{
          open: (number | null)[];
          high: (number | null)[];
          low: (number | null)[];
          close: (number | null)[];
          volume: (number | null)[];
        }>;
      };
    }> | null;
    error: unknown;
  };
}

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol");
  const interval = req.nextUrl.searchParams.get("interval") ?? "1d";
  const range = req.nextUrl.searchParams.get("range") ?? "1y";

  if (!symbol) {
    return NextResponse.json({ error: "missing symbol" }, { status: 400 });
  }

  const ratio = parseRatio(symbol);
  if (ratio) {
    const [base, quote] = await Promise.all([
      loadCandles(ratio.base, interval, range),
      loadCandles(ratio.quote, interval, range),
    ]);
    if (!base.ok) return base.error;
    if (!quote.ok) return quote.error;
    return NextResponse.json(divideCandles(base.candles, quote.candles, interval));
  }

  const result = await loadCandles(symbol, interval, range);
  return result.ok ? NextResponse.json(result.candles) : result.error;
}

type LoadResult = { ok: true; candles: Kline[] } | { ok: false; error: NextResponse };

async function loadCandles(symbol: string, interval: string, range: string): Promise<LoadResult> {
  const fail = (error: string, status: number): LoadResult => ({
    ok: false,
    error: NextResponse.json({ error: `${symbol}: ${error}` }, { status }),
  });

  if (getDollarInfo(symbol)) {
    const candles = await fetchDollarKlines(symbol, interval);
    if (!candles) return fail("dollar data unavailable", 502);
    return { ok: true, candles };
  }

  const yahooSymbol = toYahooSymbol(symbol);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    yahooSymbol,
  )}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}`;

  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    cache: "no-store",
  });
  if (!res.ok) return fail(`yahoo ${res.status}`, 502);

  const data = (await res.json()) as YahooChartResult;
  const result = data.chart.result?.[0];
  if (!result) return fail("no data", 404);

  const { meta, timestamp, indicators } = result;
  const quote = indicators.quote[0];
  fillPendingLastBar(quote, meta);
  const candles = timestamp
    .map((t, i) => ({
      time: t,
      open: quote.open[i],
      high: quote.high[i],
      low: quote.low[i],
      close: quote.close[i],
      // Indices (^VIX, ^MERV…) often report no volume — keep the candle, just with 0 volume
      volume: quote.volume[i] ?? 0,
    }))
    .filter(
      (c): c is { time: number; open: number; high: number; low: number; close: number; volume: number } =>
        c.open !== null && c.high !== null && c.low !== null && c.close !== null,
    );

  mergeLiveTick(candles, meta.regularMarketTime, meta.currentTradingPeriod?.regular?.end);

  return { ok: true, candles };
}

/**
 * After the close Yahoo often publishes today's daily/weekly bar with open/high/low/volume
 * but a null close until its end-of-day job runs, so the filter would drop today's candle.
 * Complete it from the session's last regular-market price.
 */
function fillPendingLastBar(
  quote: NonNullable<YahooChartResult["chart"]["result"]>[number]["indicators"]["quote"][number],
  meta: { regularMarketPrice?: number; regularMarketDayHigh?: number; regularMarketDayLow?: number },
) {
  const i = quote.close.length - 1;
  const price = meta.regularMarketPrice;
  if (i < 0 || quote.close[i] !== null || quote.open[i] === null || price === undefined) return;
  quote.close[i] = price;
  quote.high[i] ??= Math.max(quote.open[i]!, meta.regularMarketDayHigh ?? price, price);
  quote.low[i] ??= Math.min(quote.open[i]!, meta.regularMarketDayLow ?? price, price);
}

type Kline = { time: number; open: number; high: number; low: number; close: number; volume: number };

/**
 * During market hours Yahoo appends a live point stamped with the last trade time
 * (e.g. 19:58:40) instead of the bar's open time. Its timestamp changes on every request,
 * so the chart would add a new flat candle on each poll. Fold it into the bar it belongs to.
 * After the close it instead appends the closing print stamped exactly at the session end
 * (16:00:00 ET, 0 volume), which would show as an extra flat candle past the close.
 */
function mergeLiveTick(
  candles: Kline[],
  regularMarketTime: number | undefined,
  regularEnd: number | undefined,
) {
  if (candles.length < 3) return;
  const tick = candles[candles.length - 1];
  const afterClose = regularEnd !== undefined && tick.time >= regularEnd;
  if (tick.time !== regularMarketTime && !afterClose) return;
  const bar = candles[candles.length - 2];
  // Smallest recent bar spacing ≈ the interval (weekends/overnight gaps only make it bigger)
  let step = Infinity;
  for (let i = Math.max(1, candles.length - 6); i < candles.length - 1; i++) {
    step = Math.min(step, candles[i].time - candles[i - 1].time);
  }
  // A point past the session end never opens a bar — it closes the session's last one
  if (!afterClose && tick.time - bar.time >= step) {
    // Tick opens a bar Yahoo hasn't published yet — stamp it with that bar's open time
    candles[candles.length - 1] = {
      ...tick,
      time: bar.time + Math.floor((tick.time - bar.time) / step) * step,
    };
    return;
  }
  candles[candles.length - 2] = {
    ...bar,
    high: Math.max(bar.high, tick.high),
    low: Math.min(bar.low, tick.low),
    close: tick.close,
    // Intraday ticks carry 0 volume; on weekly/monthly the tick is today's session,
    // which the bar doesn't include yet
    volume: bar.volume + tick.volume,
  };
  candles.pop();
}
