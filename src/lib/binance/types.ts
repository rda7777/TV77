export type Timeframe =
  | "1m"
  | "3m"
  | "5m"
  | "15m"
  | "30m"
  | "1h"
  | "2h"
  | "4h"
  | "6h"
  | "8h"
  | "12h"
  | "1d"
  | "3d"
  | "1w"
  | "1M";

export interface Candle {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  isFinal?: boolean; // true when kline closes (WS only)
}

export interface Ticker24h {
  symbol: string;
  lastPrice: number;
  priceChange: number;
  priceChangePercent: number;
  highPrice: number;
  lowPrice: number;
  volume: number;
  quoteVolume: number;
  /** Stocks only: latest pre-market / after-hours trade, present while the regular session is closed */
  extended?: ExtendedQuote;
}

export interface ExtendedQuote {
  session: "pre" | "post";
  price: number;
  /** vs. the regular-session close (lastPrice) */
  change: number;
  changePercent: number;
  /** Shares traded in this pre-market / after-hours session (US stocks, from Nasdaq), when known */
  volume?: number;
}

export interface SymbolInfo {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  status: string;
}
