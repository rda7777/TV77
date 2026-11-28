import { NextRequest, NextResponse } from "next/server";
import { caucionAlertRate, parseCaucionAlertSymbol } from "@/lib/cauciones";
import { getCauciones } from "@/lib/server/byma-cauciones";
import { sendAlertEmail } from "@/lib/server/alert-email";
import { checkToken, getStore } from "@/lib/server/caucion-alerts-store";

export const dynamic = "force-dynamic";

/**
 * Checks every pending server-side caución alert against BYMA and emails the ones that hit.
 * Called every few minutes during the trading session by the GitHub Actions workflow
 * (.github/workflows/caucion-alerts.yml), so alerts fire with no browser open.
 */
async function run(req: NextRequest) {
  const auth = checkToken(req.headers.get("x-alerts-token"));
  if (auth !== "ok") {
    return NextResponse.json(
      { error: auth === "missing-config" ? "ALERTS_TOKEN no configurada" : "No autorizado" },
      { status: auth === "missing-config" ? 503 : 401 },
    );
  }
  const store = getStore();
  if (!store) return NextResponse.json({ error: "Upstash no configurado" }, { status: 503 });

  const pending = (await store.all()).filter((a) => !a.triggeredAt);
  if (pending.length === 0) return NextResponse.json({ pending: 0, fired: 0 });

  let rows;
  try {
    rows = (await getCauciones()).rows;
  } catch (e) {
    return NextResponse.json({ error: `BYMA: ${String(e)}` }, { status: 502 });
  }

  let fired = 0;
  const errors: string[] = [];
  for (const a of pending) {
    const p = parseCaucionAlertSymbol(a.symbol);
    const hit = p && caucionAlertRate(rows, p.currency, p.days);
    if (!hit) continue;
    const met = a.condition === "above" ? hit.rate >= a.targetPrice : hit.rate <= a.targetPrice;
    if (!met) continue;

    const error = await sendAlertEmail({ ...a, currentPrice: hit.rate });
    if (error) {
      // Stays pending, so the next run retries
      errors.push(error);
      await store.put({ ...a, lastError: error });
      continue;
    }
    fired++;
    await store.put({
      ...a,
      triggeredAt: Date.now(),
      triggeredRate: hit.rate,
      lastError: undefined,
    });
  }

  return NextResponse.json({ pending: pending.length, fired, errors });
}

export const GET = run;
export const POST = run;
