import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { caucionAlertLabel, isCaucionAlertSymbol } from "@/lib/cauciones";

interface NotifyBody {
  email: string;
  symbol: string;
  condition: "above" | "below";
  targetPrice: number;
  currentPrice: number;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "RESEND_API_KEY no está configurada en el servidor" },
      { status: 500 },
    );
  }

  const body = (await req.json()) as Partial<NotifyBody>;
  const { email, symbol, condition, targetPrice, currentPrice } = body;
  if (!email || !symbol || !condition || typeof targetPrice !== "number" || typeof currentPrice !== "number") {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const direction = condition === "above" ? "subió por encima de" : "bajó por debajo de";
  const resend = new Resend(apiKey);

  // Caución alerts watch a rate (TNA %), not a price
  const caucion = isCaucionAlertSymbol(symbol);
  const name = caucionAlertLabel(symbol);
  const target = caucion ? `${targetPrice}%` : `${targetPrice}`;
  const current = caucion ? `${currentPrice.toFixed(2)}%` : `${currentPrice}`;
  const what = caucion ? "La TNA" : "El precio";

  const { error } = await resend.emails.send({
    from: process.env.ALERTS_FROM_EMAIL ?? "TradingView Gratis <onboarding@resend.dev>",
    to: email,
    subject: caucion ? `${name}: TNA ${direction} ${target}` : `${symbol} ${direction} ${target}`,
    html: `
      <div style="font-family: sans-serif; padding: 16px;">
        <h2 style="margin: 0 0 8px;">${caucion ? "Alerta de caución" : "Alerta de precio"}: ${name}</h2>
        <p style="margin: 0 0 4px;">${what} ${direction} <strong>${target}</strong>.</p>
        <p style="margin: 0; color: #787b86;">${caucion ? "TNA actual" : "Precio actual"}: ${current}</p>
      </div>
    `,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
