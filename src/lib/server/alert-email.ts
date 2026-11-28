import { Resend } from "resend";
import { caucionAlertLabel, isCaucionAlertSymbol } from "@/lib/cauciones";

export interface AlertEmail {
  email: string;
  symbol: string;
  condition: "above" | "below";
  targetPrice: number;
  currentPrice: number;
}

/** Sends the alert email through Resend; resolves to an error message or null on success */
export async function sendAlertEmail(a: AlertEmail): Promise<string | null> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return "RESEND_API_KEY no está configurada en el servidor";

  const direction = a.condition === "above" ? "subió por encima de" : "bajó por debajo de";
  // Caución alerts watch a rate (TNA %), not a price
  const caucion = isCaucionAlertSymbol(a.symbol);
  const name = caucionAlertLabel(a.symbol);
  const target = caucion ? `${a.targetPrice}%` : `${a.targetPrice}`;
  const current = caucion ? `${a.currentPrice.toFixed(2)}%` : `${a.currentPrice}`;
  const what = caucion ? "La TNA" : "El precio";

  const { error } = await new Resend(apiKey).emails.send({
    from: process.env.ALERTS_FROM_EMAIL ?? "TradingView Gratis <onboarding@resend.dev>",
    to: a.email,
    subject: caucion ? `${name}: TNA ${direction} ${target}` : `${a.symbol} ${direction} ${target}`,
    html: `
      <div style="font-family: sans-serif; padding: 16px;">
        <h2 style="margin: 0 0 8px;">${caucion ? "Alerta de caución" : "Alerta de precio"}: ${name}</h2>
        <p style="margin: 0 0 4px;">${what} ${direction} <strong>${target}</strong>.</p>
        <p style="margin: 0; color: #787b86;">${caucion ? "TNA actual" : "Precio actual"}: ${current}</p>
      </div>
    `,
  });
  return error ? error.message : null;
}
