import { NextResponse } from "next/server";
import { getCauciones } from "@/lib/server/byma-cauciones";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getCauciones());
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
