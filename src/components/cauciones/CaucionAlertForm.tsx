"use client";

import { useState } from "react";
import { Bell, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAlertsStore, type AlertCondition } from "@/lib/store/alerts-store";
import {
  caucionAlertLabel,
  caucionAlertSymbol,
  parseCaucionAlertSymbol,
  type CaucionCurrency,
} from "@/lib/cauciones";

interface Props {
  currency: CaucionCurrency;
  days: string;
  onDaysChange: (days: string) => void;
}

/** Create and list TNA alerts for the currency shown in the cauciones panel */
export function CaucionAlertForm({ currency, days, onDaysChange }: Props) {
  const alerts = useAlertsStore((s) => s.alerts);
  const addAlert = useAlertsStore((s) => s.addAlert);
  const removeAlert = useAlertsStore((s) => s.removeAlert);

  const [condition, setCondition] = useState<AlertCondition>("above");
  const [rate, setRate] = useState("");
  // Most people alert to the same address every time
  const [email, setEmail] = useState(() => alerts.at(-1)?.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);

  const mine = alerts.filter((a) => parseCaucionAlertSymbol(a.symbol)?.currency === currency);

  function submit() {
    const d = Number(days);
    const tna = parseFloat(rate.replace(",", "."));
    if (!Number.isInteger(d) || d < 1 || d > 365) return setError("Plazo inválido (1 a 365 días).");
    if (isNaN(tna) || tna <= 0) return setError("TNA inválida.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Email inválido.");
    addAlert({
      symbol: caucionAlertSymbol(currency, d),
      condition,
      targetPrice: tna,
      email: email.trim(),
    });
    setRate("");
    setError(null);
    setCreated(true);
  }

  return (
    <div className="flex flex-col gap-2 border-t border-tv-border pt-3">
      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-tv-text-muted">
        <Bell className="h-3 w-3" />
        Alerta de tasa
      </span>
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
        <Button size="sm" onClick={submit} className="h-8 bg-tv-blue hover:bg-tv-blue/90">
          Crear
        </Button>
      </div>
      {error ? (
        <p className="text-xs text-tv-red">{error}</p>
      ) : (
        <p className="text-[10px] text-tv-text-dim">
          {created ? "Alerta creada. " : ""}
          Compara con el plazo más corto de al menos esos días (1 = la caución más corta, aunque
          un viernes sea a 3). Solo dispara con operaciones del día y mientras la app esté abierta
          en alguna pestaña.
        </p>
      )}

      {mine.length > 0 && (
        <div className="flex max-h-28 flex-col gap-0.5 overflow-y-auto">
          {mine.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between rounded px-2 py-1 text-xs hover:bg-tv-panel-hover"
            >
              <span className="text-tv-text">
                {caucionAlertLabel(a.symbol)} · TNA {a.condition === "above" ? "≥" : "≤"}{" "}
                {a.targetPrice}%
                <span className="text-tv-text-muted">
                  {" "}
                  · {a.email}
                  {a.triggeredAt ? " · disparada" : ""}
                </span>
              </span>
              <button
                onClick={() => removeAlert(a.id)}
                className="rounded p-1 text-tv-text-muted hover:bg-tv-bg hover:text-tv-red"
                aria-label={`Eliminar alerta de ${caucionAlertLabel(a.symbol)}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
