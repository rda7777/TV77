import { NextRequest, NextResponse } from "next/server";
import { toYahooSymbol } from "@/lib/stocks/commodities";
import { fetchDollarQuote, getDollarInfo } from "@/lib/stocks/dollars";
import { parseRatio } from "@/lib/stocks/ratio";
import type { ExtendedQuote } from "@/lib/binance/types";

interface TradingPeriod {
  start: number;
  end: number;
}

interface YahooChartResult {
  chart: {
    result: Array<{
      meta: {
        symbol: string;
        regularMarketPrice: number;
        previousClose?: number;
        chartPreviousClose?: number;
        regularMarketDayHigh?: number;
        regularMarketDayLow?: number;
        regularMarketVolume?: number;
        /** Latest price including pre/post-market trades */
        fulldayPrice?: number;
        currentTradingPeriod?: { pre: TradingPeriod; regular: TradingPeriod; post: TradingPeriod };
      };
    }> | null;
    error: unknown;
  };
}

async function fetchOne(symbol: string) {
  const ratio = parseRatio(symbol);
  if (ratio) return fetchRatioQuote(symbol, ratio.base, ratio.quote);
  return fetchLeg(symbol);
}

/** base ÷ quote from both legs' quotes; the day's change compares against the ratio of previous closes */
async function fetchRatioQuote(symbol: string, baseSymbol: string, quoteSymbol: string) {
  const [base, quote] = await Promise.all([fetchLeg(baseSymbol), fetchLeg(quoteSymbol)]);
  if (!base || !quote || quote.lastPrice === 0 || quote.lowPrice === 0 || quote.highPrice === 0) return null;
  const lastPrice = base.lastPrice / quote.lastPrice;
  const quotePrev = quote.lastPrice - quote.priceChange;
  const prev = quotePrev === 0 ? lastPrice : (base.lastPrice - base.priceChange) / quotePrev;
  const priceChange = lastPrice - prev;
  return {
    symbol,
    lastPrice,
    priceChange,
    priceChangePercent: prev === 0 ? 0 : (priceChange / prev) * 100,
    highPrice: Math.max(lastPrice, base.highPrice / quote.highPrice),
    lowPrice: Math.min(lastPrice, base.lowPrice / quote.lowPrice),
    volume: 0,
    quoteVolume: 0,
  };
}

async function fetchLeg(symbol: string) {
  if (getDollarInfo(symbol)) return fetchDollarQuote(symbol);
  const yahooSymbol = toYahooSymbol(symbol);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    yahooSymbol,
  )}?interval=1d&range=1d`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = (await res.json()) as YahooChartResult;
  const meta = data.chart.result?.[0]?.meta;
  if (!meta) return null;

  const prevClose = meta.previousClose ?? meta.chartPreviousClose ?? meta.regularMarketPrice;
  const priceChange = meta.regularMarketPrice - prevClose;
  const priceChangePercent = prevClose === 0 ? 0 : (priceChange / prevClose) * 100;

  return {
    // Keep the friendly symbol (USOIL) rather than Yahoo's (CL=F) so it matches
    // what the watchlist/store keyed the request by.
    symbol,
    lastPrice: meta.regularMarketPrice,
    priceChange,
    priceChangePercent,
    highPrice: meta.regularMarketDayHigh ?? meta.regularMarketPrice,
    lowPrice: meta.regularMarketDayLow ?? meta.regularMarketPrice,
    volume: meta.regularMarketVolume ?? 0,
    quoteVolume: meta.regularMarketVolume ?? 0,
    extended: extendedQuote(meta.regularMarketPrice, meta.fulldayPrice, meta.currentTradingPeriod),
  };
}

/**
 * Pre-market / after-hours price, only while the regular session is closed. Before today's
 * regular open it's pre-market; after the close — and overnight until the next pre-market — the
 * latest price is the previous session's after-hours trade.
 */
function extendedQuote(
  regularPrice: number,
  fulldayPrice: number | undefined,
  periods: { pre: TradingPeriod; regular: TradingPeriod; post: TradingPeriod } | undefined,
): ExtendedQuote | undefined {
  if (fulldayPrice == null || !periods || regularPrice === 0) return undefined;
  if (fulldayPrice === regularPrice) return undefined;
  const now = Date.now() / 1000;
  const { pre, regular } = periods;
  if (now >= regular.start && now < regular.end) return undefined;
  const session = now >= pre.start && now < regular.start ? "pre" : "post";
  const change = fulldayPrice - regularPrice;
  return { session, price: fulldayPrice, change, changePercent: (change / regularPrice) * 100 };
}

export async function GET(req: NextRequest) {
  const symbolsParam = req.nextUrl.searchParams.get("symbols");
  if (!symbolsParam) {
    return NextResponse.json({ error: "missing symbols" }, { status: 400 });
  }
  const symbols = symbolsParam.split(",").map((s) => s.trim()).filter(Boolean);

  const quotes = await Promise.all(symbols.map(fetchOne));
  return NextResponse.json(quotes.filter((q) => q !== null));
}
