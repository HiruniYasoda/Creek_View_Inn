import { NextResponse } from "next/server";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";
import { fetchFrontDeskBootstrap } from "@/lib/frontDeskServer";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, message: "Unauthorized staff session." },
      { status: 401 }
    );
  }

  try {
    const sb = getFrontDeskServerSupabase();
    const payload = await fetchFrontDeskBootstrap(sb);
    return NextResponse.json({
      ok: true,
      actor: auth.actorLabel,
      ...payload,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load Front Desk data.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
