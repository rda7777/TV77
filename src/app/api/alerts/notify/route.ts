import { NextRequest, NextResponse } from "next/server";
import { sendAlertEmail, type AlertEmail } from "@/lib/server/alert-email";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as Partial<AlertEmail>;
  const { email, symbol, condition, targetPrice, currentPrice } = body;
  if (!email || !symbol || !condition || typeof targetPrice !== "number" || typeof currentPrice !== "number") {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const error = await sendAlertEmail({ email, symbol, condition, targetPrice, currentPrice });
  if (error) {
    const status = error.includes("RESEND_API_KEY") ? 500 : 502;
    return NextResponse.json({ error }, { status });
  }
  return NextResponse.json({ ok: true });
}
