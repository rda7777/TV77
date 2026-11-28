"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Cloud, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAlertsStore, type AlertCondition } from "@/lib/store/alerts-store";
import {
  caucionAlertLabel,
  caucionAlertSymbol,
  parseCaucionAlertSymbol,
  type CaucionCurrency,
} from "@/lib/cauciones";
import {
  ServerAlertsError,
  createServerAlert,
  deleteServerAlert,
  listServerAlerts,
  readAlertsToken,
  writeAlertsToken,
  type ServerCaucionAlert,
} from "@/lib/caucion-server-alerts";
import { cn } from "@/lib/utils";

interface Props {
  currency: CaucionCurrency;
  days: string;
  onDaysChange: (days: string) => void;
}

type ServerState =
  | { status: "off" }
  | { status: "loading" }
  | { status: "on"; alerts: ServerCaucionAlert[] }
  | { status: "error"; message: string };

/**
 * Create and list TNA alerts for the currency shown in the cauciones panel. With the alerts key
 * entered they live on the server and fire with every browser closed; without it they're kept
 * in this browser and only fire while the app is open.
 */
export function CaucionAlertForm({ currency, days, onDaysChange }: Props) {
  const localAlerts = useAlertsStore((s) => s.alerts);
  const addAlert = useAlertsStore((s) => s.addAlert);
  const removeAlert = useAlertsStore((s) => s.removeAlert);

  const [token, setToken] = useState(() =>
    typeof window === "undefined" ? "" : readAlertsToken(),
  );
  const [server, setServer] = useState<ServerState>(() =>
    token ? { status: "loading" } : { status: "off" },
  );
  const [tokenDraft, setTokenDraft] = useState("");
  const [editingToken, setEditingToken] = useState(false);

  const [condition, setCondition] = useState<AlertCondition>("above");
  const [rate, setRate] = useState("");
  // Most people alert to the same address every time
  const [email, setEmail] = useState(() => localAlerts.at(-1)?.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback((t: string) => {
    if (!t) return Promise.resolve();
    return listServerAlerts(t)
      .then((alerts) => {
        setServer({ status: "on", alerts });
        setEmail((e) => e || alerts.at(-1)?.email || "");
      })
      .catch((e: unknown) =>
        setServer({
          status: "error",
          message:
            e instanceof ServerAlertsError && e.kind === "denied"
              ? "La clave de alertas no es correcta."
              : e instanceof Error
                ? e.message
                : "No se pudo consultar el servidor.",
        }),
      );
  }, []);

  useEffect(() => {
    // Picks up alerts fired by the server since the panel was opened
    if (!token) return;
    refresh(token);
    const id = setInterval(() => refresh(token), 60_000);
    return () => clearInterval(id);
  }, [token, refresh]);

  function saveToken() {
    const t = tokenDraft.trim();
    writeAlertsToken(t);
    setToken(t);
    setServer(t ? { status: "loading" } : { status: "off" });
    setTokenDraft("");
    setEditingToken(false);
  }

  async function submit() {
    const d = Number(days);
    const tna = parseFloat(rate.replace(",", "."));
    if (!Number.isInteger(d) || d < 1 || d > 365) return setError("Plazo inválido (1 a 365 días).");
    if (isNaN(tna) || tna <= 0) return setError("TNA inválida.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Email inválido.");
    const alert = {
      symbol: caucionAlertSymbol(currency, d),
      condition,
      targetPrice: tna,
      email: email.trim(),
    };

    setError(null);
    if (server.status === "on") {
      setBusy(true);
      try {
        await createServerAlert(token, alert);
        await refresh(token);
        setNotice("Alerta creada en el servidor.");
        setRate("");
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo crear la alerta.");
      } finally {
        setBusy(false);
      }
    } else {
      addAlert(alert);
      setNotice("Alerta creada en este navegador.");
      setRate("");
    }
  }

  async function removeServer(id: string) {
    try {
      await deleteServerAlert(token, id);
      await refresh(token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo borrar la alerta.");
    }
  }

  const inCurrency = (symbol: string) => parseCaucionAlertSymbol(symbol)?.currency === currency;
  const serverAlerts = server.status === "on" ? server.alerts.filter((a) => inCurrency(a.symbol)) : [];
  const browserAlerts = localAlerts.filter((a) => inCurrency(a.symbol));

  return (
    <div className="flex flex-col gap-2 border-t border-tv-border pt-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-tv-text-muted">
          <Bell className="h-3 w-3" />
          Alerta de tasa
        </span>
        <span
          className={cn(
            "flex items-center gap-1 text-[10px]",
            server.status === "on" ? "text-tv-green" : "text-tv-text-dim",
          )}
        >
          <Cloud className="h-3 w-3" />
          {server.status === "on"
            ? "En el servidor: avisa aunque cierres el navegador"
            : server.status === "loading"
              ? "Conectando con el servidor…"
              : server.status === "error"
                ? server.message
                : "En este navegador: solo avisa con la app abierta"}
        </span>
        <button
          onClick={() => setEditingToken((v) => !v)}
          className="ml-auto text-[10px] text-tv-blue hover:underline"
        >
          {token ? "Cambiar clave de alertas" : "Usar alertas en el servidor"}
        </button>
      </div>

      {editingToken && (
        <div className="flex gap-2">
          <Input
            type="password"
            value={tokenDraft}
            onChange={(e) => setTokenDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveToken()}
            placeholder={token ? "Nueva clave (vacía para desactivar)" : "Clave de alertas"}
            autoComplete="off"
            className="h-8 bg-tv-bg text-xs"
          />
          <Button size="sm" onClick={saveToken} className="h-8">
            Guardar
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[5.5rem_9.5rem_6rem_1fr_auto]">
        <label className="flex items-center gap-1 rounded-md border border-input bg-tv-bg px-2 text-xs text-tv-text-muted">
          <input
            type="number"
            min={1}
            max={365}
            value={days}
            onChange={(e) => onDaysChange(e.target.value)}
            aria-label="Plazo en días"
            className="h-8 w-full min-w-0 bg-transparent text-tv-text tabular-nums outline-none"
          />
          días
        </label>
        <select
          value={condition}
          onChange={(e) => setCondition(e.target.value as AlertCondition)}
          aria-label="Condición"
          className="h-8 rounded-md border border-input bg-tv-bg px-2 text-xs text-tv-text"
        >
          <option value="above">TNA sube a</option>
          <option value="below">TNA baja a</option>
        </select>
        <label className="flex items-center gap-1 rounded-md border border-input bg-tv-bg px-2 text-xs text-tv-text-muted">
          <input
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            placeholder="35"
            aria-label="TNA objetivo"
            className="h-8 w-full min-w-0 bg-transparent text-tv-text tabular-nums outline-none"
          />
          %
        </label>
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="tu@email.com"
          className="h-8 bg-tv-bg text-xs"
        />
        <Button
          size="sm"
          onClick={submit}
          disabled={busy || server.status === "loading"}
          className="h-8 bg-tv-blue hover:bg-tv-blue/90"
        >
          Crear
        </Button>
      </div>
      {error ? (
        <p className="text-xs text-tv-red">{error}</p>
      ) : (
        <p className="text-[10px] text-tv-text-dim">
          {notice ? `${notice} ` : ""}
          Compara con el plazo más corto de al menos esos días (1 = la caución más corta, aunque
          un viernes sea a 3). Solo dispara con operaciones del día.
          {server.status === "on" ? " El servidor revisa cada 5 minutos durante la rueda." : ""}
        </p>
      )}

      {serverAlerts.length + browserAlerts.length > 0 && (
        <div className="flex max-h-28 flex-col gap-0.5 overflow-y-auto">
          {serverAlerts.map((a) => (
            <AlertRow
              key={a.id}
              where="servidor"
              symbol={a.symbol}
              condition={a.condition}
              target={a.targetPrice}
              email={a.email}
              status={
                a.triggeredAt
                  ? `disparada${a.triggeredRate ? ` a ${a.triggeredRate.toFixed(2)}%` : ""}`
                  : a.lastError
                    ? `error al enviar: ${a.lastError}`
                    : null
              }
              onRemove={() => removeServer(a.id)}
            />
          ))}
          {browserAlerts.map((a) => (
            <AlertRow
              key={a.id}
              where="navegador"
              symbol={a.symbol}
              condition={a.condition}
              target={a.targetPrice}
              email={a.email}
              status={a.triggeredAt ? "disparada" : null}
              onRemove={() => removeAlert(a.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AlertRow(p: {
  where: "servidor" | "navegador";
  symbol: string;
  condition: AlertCondition;
  target: number;
  email: string;
  status: string | null;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center justify-between rounded px-2 py-1 text-xs hover:bg-tv-panel-hover">
      <span className="text-tv-text">
        {caucionAlertLabel(p.symbol)} · TNA {p.condition === "above" ? "≥" : "≤"} {p.target}%
        <span className="text-tv-text-muted">
          {" "}
          · {p.email} · {p.where}
          {p.status ? ` · ${p.status}` : ""}
        </span>
      </span>
      <button
        onClick={p.onRemove}
        className="rounded p-1 text-tv-text-muted hover:bg-tv-bg hover:text-tv-red"
        aria-label={`Eliminar alerta de ${caucionAlertLabel(p.symbol)}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
