"use client";

import { useEffect, useMemo, useState } from "react";
import { create } from "zustand";
import { Bell, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CaucionAlertForm } from "@/components/cauciones/CaucionAlertForm";
import {
  CURRENCY_LABEL,
  displayRate,
  fetchCauciones,
  hasData,
  teaFromTna,
  type Caucion,
  type CaucionCurrency,
} from "@/lib/cauciones";
import { formatVolume } from "@/lib/format";
import { cn } from "@/lib/utils";

export const useCaucionesDialog = create<{ open: boolean; setOpen: (v: boolean) => void }>(
  (set) => ({ open: false, setOpen: (open) => set({ open }) }),
);

const REFRESH_MS = 20_000;
const SNAPSHOT_KEY = "cauciones-ultimo-dato";
const CURRENCIES: CaucionCurrency[] = ["ARS", "USD", "EXT"];

// BYMA blanks every rate once the session closes (and over the weekend), so the last rows that
// carried data are kept in this browser to show something meaningful until the next session.
type Snapshot = Partial<Record<CaucionCurrency, { fetchedAt: string; rows: Caucion[] }>>;

function readSnapshot(): Snapshot {
  try {
    return JSON.parse(localStorage.getItem(SNAPSHOT_KEY) ?? "{}") as Snapshot;
  } catch {
    return {};
  }
}

function writeSnapshot(s: Snapshot) {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(s));
  } catch {
    // storage blocked or full: the live view still works
  }
}

const pct = (n: number) => (n > 0 ? `${n.toFixed(2)}%` : "—");

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y.slice(2)}`;
}

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CaucionesDialog() {
  const open = useCaucionesDialog((s) => s.open);
  const setOpen = useCaucionesDialog((s) => s.setOpen);
  const [currency, setCurrency] = useState<CaucionCurrency>("ARS");
  const [live, setLive] = useState<{ fetchedAt: string; rows: Caucion[] } | null>(null);
  // Only rendered while the dialog is open, which never happens during SSR
  const [snapshot, setSnapshot] = useState<Snapshot>(() =>
    typeof window === "undefined" ? {} : readSnapshot(),
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [alertDays, setAlertDays] = useState("1");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const load = () => {
      setLoading(true);
      fetchCauciones()
        .then((res) => {
          if (cancelled) return;
          setLive(res);
          setError(null);
          const next = readSnapshot();
          let changed = false;
          for (const c of CURRENCIES) {
            const rows = res.rows.filter((r) => r.currency === c);
            if (hasData(rows)) {
              next[c] = { fetchedAt: res.fetchedAt, rows };
              changed = true;
            }
          }
          if (changed) {
            writeSnapshot(next);
            setSnapshot(next);
          }
        })
        .catch(() => !cancelled && setError("No se pudo consultar BYMA."))
        .finally(() => !cancelled && setLoading(false));
    };

    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [open]);

  const liveRows = useMemo(
    () => live?.rows.filter((r) => r.currency === currency) ?? [],
    [live, currency],
  );
  const liveHasData = hasData(liveRows);
  const saved = snapshot[currency];
  const view = liveHasData ? { fetchedAt: live!.fetchedAt, rows: liveRows } : saved;
  const fromSnapshot = !liveHasData && !!saved;

  const shortest = Math.min(...(view?.rows ?? []).map((r) => r.days));
  // Long maturities rarely trade; hide rows without any quote unless asked
  const rows = (view?.rows ?? []).filter(
    (r) => showAll || r.last > 0 || r.vwap > 0 || r.prevClose > 0 || r.bid > 0 || r.offer > 0,
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] grid-rows-[auto_auto_1fr_auto_auto] bg-tv-panel sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            Cauciones BYMA
            <RefreshCw
              className={cn("h-3.5 w-3.5 text-tv-text-dim", loading && "animate-spin")}
              aria-hidden
            />
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded border border-tv-border p-0.5">
            {CURRENCIES.map((c) => (
              <button
                key={c}
                onClick={() => setCurrency(c)}
                className={cn(
                  "rounded px-2.5 py-1 text-xs",
                  currency === c
                    ? "bg-tv-blue text-white"
                    : "text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text",
                )}
              >
                {CURRENCY_LABEL[c]}
              </button>
            ))}
          </div>
          <label className="ml-auto flex items-center gap-1.5 text-xs text-tv-text-muted">
            <input
              type="checkbox"
              checked={showAll}
              onChange={(e) => setShowAll(e.target.checked)}
            />
            Mostrar plazos sin cotización
          </label>
        </div>

        <div className="min-h-0 overflow-auto rounded border border-tv-border">
          <table className="w-full text-xs tabular-nums">
            <thead className="sticky top-0 bg-tv-panel text-tv-text-muted">
              <tr className="border-b border-tv-border">
                <th className="px-2 py-1.5 text-left font-medium">Plazo</th>
                <th className="px-2 py-1.5 text-left font-medium">Vence</th>
                <th className="px-2 py-1.5 text-right font-medium">TNA</th>
                <th className="px-2 py-1.5 text-right font-medium">TEA</th>
                <th className="hidden px-2 py-1.5 text-right font-medium sm:table-cell">
                  Compra
                </th>
                <th className="hidden px-2 py-1.5 text-right font-medium sm:table-cell">
                  Venta
                </th>
                <th className="hidden px-2 py-1.5 text-right font-medium md:table-cell">
                  Máx / Mín
                </th>
                <th className="hidden px-2 py-1.5 text-right font-medium md:table-cell">
                  Cierre ant.
                </th>
                <th className="px-2 py-1.5 text-right font-medium">Monto</th>
                <th className="w-7 px-1 py-1.5">
                  <span className="sr-only">Alerta</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const { rate, stale } = displayRate(r);
                const diff = r.last > 0 && r.prevClose > 0 ? r.last - r.prevClose : 0;
                return (
                  <tr
                    key={r.symbol}
                    className={cn(
                      "border-b border-tv-border/50 hover:bg-tv-panel-hover",
                      i === 0 && "bg-tv-blue/10",
                    )}
                  >
                    <td className="px-2 py-1.5 text-tv-text">
                      {r.days} {r.days === 1 ? "día" : "días"}
                    </td>
                    <td className="px-2 py-1.5 text-tv-text-muted">{formatDate(r.maturity)}</td>
                    <td
                      className={cn(
                        "px-2 py-1.5 text-right font-medium",
                        stale ? "text-tv-text-muted" : "text-tv-text",
                      )}
                      title={stale ? "Sin operaciones hoy: cierre anterior" : undefined}
                    >
                      {pct(rate)}
                      {diff !== 0 && (
                        <span
                          className={cn(
                            "ml-1 text-[10px]",
                            diff > 0 ? "text-tv-green" : "text-tv-red",
                          )}
                        >
                          {diff > 0 ? "▲" : "▼"}
                          {Math.abs(diff).toFixed(2)}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-right text-tv-text-muted">
                      {pct(teaFromTna(rate, r.days))}
                    </td>
                    <td className="hidden px-2 py-1.5 text-right text-tv-green sm:table-cell">
                      {pct(r.bid)}
                    </td>
                    <td className="hidden px-2 py-1.5 text-right text-tv-red sm:table-cell">
                      {pct(r.offer)}
                    </td>
                    <td className="hidden px-2 py-1.5 text-right text-tv-text-muted md:table-cell">
                      {r.high > 0 ? `${r.high.toFixed(2)} / ${r.low.toFixed(2)}` : "—"}
                    </td>
                    <td className="hidden px-2 py-1.5 text-right text-tv-text-muted md:table-cell">
                      {pct(r.prevClose)}
                    </td>
                    <td className="px-2 py-1.5 text-right text-tv-text-muted">
                      {r.amount > 0 ? formatVolume(r.amount) : "—"}
                    </td>
                    <td className="px-1 py-1.5 text-center">
                      <button
                        // The shortest row is "1 día" for alerts even when it spans a weekend
                        onClick={() => setAlertDays(String(r.days === shortest ? 1 : r.days))}
                        title="Crear alerta para este plazo"
                        aria-label={`Crear alerta para ${r.days} días`}
                        className="rounded p-0.5 text-tv-text-dim hover:bg-tv-bg hover:text-tv-blue"
                      >
                        <Bell className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={10}className="px-2 py-6 text-center text-tv-text-muted">
                    {error ??
                      (live
                        ? "BYMA no tiene tasas ahora (mercado cerrado). Cuando abra la rueda se guarda el último dato para verlo después."
                        : "Cargando…")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <CaucionAlertForm currency={currency} days={alertDays} onDaysChange={setAlertDays} />

        <p className="text-[10px] text-tv-text-dim">
          {fromSnapshot && saved
            ? `Mercado cerrado · último dato guardado: ${formatWhen(saved.fetchedAt)}. `
            : live
              ? `Actualizado ${formatWhen(live.fetchedAt)} · se refresca cada 20 s. `
              : ""}
          Fuente: BYMA Open Data (datos con demora). TEA calculada renovando al mismo plazo.
          {error && live ? ` ${error}` : ""}
        </p>
      </DialogContent>
    </Dialog>
  );
}
