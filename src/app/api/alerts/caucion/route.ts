import { NextRequest, NextResponse } from "next/server";
import { parseCaucionAlertSymbol } from "@/lib/cauciones";
import { checkToken, getStore, newAlert } from "@/lib/server/caucion-alerts-store";

export const dynamic = "force-dynamic";

// Caución alerts kept on the server (Upstash). The browser panel lists, creates and deletes
// them here; /api/alerts/caucion/check fires them.

function guard(req: NextRequest) {
  const auth = checkToken(req.headers.get("x-alerts-token"));
  if (auth === "missing-config") {
    return NextResponse.json(
      { error: "ALERTS_TOKEN no está configurada en el servidor", configured: false },
      { status: 503 },
    );
  }
  if (auth === "denied") {
    return NextResponse.json({ error: "Clave de alertas incorrecta" }, { status: 401 });
  }
  const store = getStore();
  if (!store) {
    return NextResponse.json(
      { error: "Falta conectar Upstash Redis en Vercel", configured: false },
      { status: 503 },
    );
  }
  return store;
}

export async function GET(req: NextRequest) {
  const store = guard(req);
  if (store instanceof NextResponse) return store;
  return NextResponse.json({ alerts: await store.all() });
}

export async function POST(req: NextRequest) {
  const store = guard(req);
  if (store instanceof NextResponse) return store;

  const body = await req.json().catch(() => null);
  const { symbol, condition, targetPrice, email } = body ?? {};
  const parsed = typeof symbol === "string" ? parseCaucionAlertSymbol(symbol) : null;
  if (
    !parsed ||
    parsed.days < 1 ||
    parsed.days > 365 ||
    (condition !== "above" && condition !== "below") ||
    typeof targetPrice !== "number" ||
    !(targetPrice > 0) ||
    typeof email !== "string" ||
    !/^\S+@\S+\.\S+$/.test(email)
  ) {
    return NextResponse.json({ error: "Alerta inválida" }, { status: 400 });
  }

  const alert = newAlert({ symbol, condition, targetPrice, email: email.trim() });
  await store.put(alert);
  return NextResponse.json({ alert });
}

export async function DELETE(req: NextRequest) {
  const store = guard(req);
  if (store instanceof NextResponse) return store;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Falta id" }, { status: 400 });
  await store.remove(id);
  return NextResponse.json({ ok: true });
}
