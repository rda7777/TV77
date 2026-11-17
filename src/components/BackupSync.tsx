"use client";

import { useEffect, useRef, useState } from "react";
import { DatabaseBackup, X } from "lucide-react";
import { storageWasEmptyAtLoad, useChartStore, type WatchlistDoc } from "@/lib/store/chart-store";
import { assertBackup, BACKUP_RESTORED_EVENT, restoreBackup } from "@/lib/store/backup";

const DEBOUNCE_MS = 3000;
// Set while a wiped browser hasn't chosen between restoring and starting fresh, so a reload
// (which by then finds the default state saved) still keeps backups paused and asks again
const PENDING_KEY = "tv-backup-decision-pending";

function readPending() {
  if (typeof window === "undefined") return false;
  try {
    return storageWasEmptyAtLoad || localStorage.getItem(PENDING_KEY) === "1";
  } catch {
    return false;
  }
}

function setPending(on: boolean) {
  try {
    if (on) localStorage.setItem(PENDING_KEY, "1");
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    // storage blocked: the in-memory pause still covers this page load
  }
}

type Offer = {
  date: string;
  backup: { state: Record<string, unknown> };
  sections: number;
  symbols: number;
};

function describe(file: string, backup: { state: Record<string, unknown> }): Offer {
  const m = file.match(/(\d{4})-(\d{2})-(\d{2})/);
  const date = m ? `${m[3]}/${m[2]}/${m[1]}` : file;
  const lists = Array.isArray(backup.state.watchlists) ? (backup.state.watchlists as WatchlistDoc[]) : [];
  const sections = lists.flatMap((w) => w.sections ?? []);
  return {
    date,
    backup,
    sections: sections.length,
    symbols: sections.reduce((n, s) => n + (s.symbols?.length ?? 0), 0),
  };
}

/**
 * Mounted once near the app root. Whenever the saved state changes it sends a copy to
 * /api/backup, which writes it to the project's `backups` folder — browser cleaners wipe
 * localStorage, but not that folder. Only does anything when the app runs on localhost.
 *
 * If the page loaded with nothing saved (wiped storage, or another port) and a backup exists,
 * automatic backups pause and a banner offers that backup — otherwise the first click would
 * write the empty default watchlist over today's file and nobody would notice.
 */
export function BackupSync() {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const paused = useRef(false);
  const lastSent = useRef<string | null>(null);

  function resume() {
    paused.current = false;
    setPending(false);
  }

  // Wiped storage: look for a backup to offer; with none, there's nothing to protect
  useEffect(() => {
    if (!readPending()) return;
    paused.current = true;
    let cancelled = false;
    fetch("/api/backup")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { file: string | null; backup?: unknown } | null) => {
        if (cancelled) return;
        if (!data?.file) {
          resume();
          return;
        }
        try {
          assertBackup(data.backup);
          setPending(true);
          setOffer(describe(data.file, data.backup));
        } catch {
          resume();
        }
      })
      .catch(() => {
        // Not on localhost (no backup API): nothing to back up to either
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Importing a file from the watchlist menu also settles the question
  useEffect(() => {
    const onRestored = () => {
      setOffer(null);
      resume();
    };
    window.addEventListener(BACKUP_RESTORED_EVENT, onRestored);
    return () => window.removeEventListener(BACKUP_RESTORED_EVENT, onRestored);
  }, []);

  useEffect(() => {
    const key = useChartStore.persist.getOptions().name!;
    // Start from what's already saved, so merely opening the app doesn't rewrite today's backup
    lastSent.current = localStorage.getItem(key);
    let timer: ReturnType<typeof setTimeout> | undefined;

    const unsubscribe = useChartStore.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (paused.current) return;
        const raw = localStorage.getItem(key);
        if (!raw || raw === lastSent.current) return;
        lastSent.current = raw;
        fetch("/api/backup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: raw,
        }).catch(() => {});
      }, DEBOUNCE_MS);
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  if (!offer) return null;

  async function restore() {
    if (!offer) return;
    setBusy(true);
    setError(null);
    try {
      await restoreBackup(offer.backup);
    } catch {
      setError("No se pudo restaurar el respaldo.");
      setBusy(false);
    }
  }

  function startFresh() {
    setOffer(null);
    resume();
  }

  return (
    <div
      role="alertdialog"
      aria-labelledby="backup-offer-title"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-lg border border-tv-border bg-tv-panel p-4 text-sm text-tv-text shadow-xl"
    >
      <div className="flex items-start gap-3">
        <DatabaseBackup className="mt-0.5 h-5 w-5 shrink-0 text-tv-blue" />
        <div className="min-w-0 flex-1">
          <p id="backup-offer-title" className="font-semibold">
            No hay datos guardados en este navegador
          </p>
          <p className="mt-1 text-tv-text-muted">
            Encontré un respaldo del {offer.date} con {offer.sections} secciones y {offer.symbols}{" "}
            símbolos. El respaldo automático queda en pausa hasta que elijas.
          </p>
          {error && <p className="mt-1 text-tv-red">{error}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={restore}
              className="rounded bg-tv-blue px-3 py-1.5 font-medium text-white hover:opacity-90 disabled:opacity-60"
            >
              {busy ? "Restaurando…" : "Restaurar respaldo"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={startFresh}
              className="rounded border border-tv-border px-3 py-1.5 text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text"
            >
              Empezar de cero
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOffer(null)}
          aria-label="Ocultar aviso (el respaldo automático sigue en pausa)"
          title="Ocultar (el respaldo automático sigue en pausa)"
          className="rounded p-0.5 text-tv-text-dim hover:bg-tv-panel-hover hover:text-tv-text"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
