import { NextRequest, NextResponse } from "next/server";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";
import { recordFrontDeskNotification } from "@/lib/frontDeskServer";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  const sb = getFrontDeskServerSupabase();
  const { data, error } = await sb
    .from("front_desk_notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) {
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, notifications: data ?? [] });
}

export async function PATCH(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = body.action as string;
    const sb = getFrontDeskServerSupabase();

    if (action === "mark_read" && body.id) {
      const { error } = await sb
        .from("front_desk_notifications")
        .update({ read: true })
        .eq("id", String(body.id));

      if (error) {
        return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "mark_all_read") {
      const { error } = await sb
        .from("front_desk_notifications")
        .update({ read: true })
        .eq("read", false);

      if (error) {
        return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "create") {
      await recordFrontDeskNotification(sb, {
        title: String(body.title || "Front Desk Alert"),
        message: String(body.message || ""),
        severity: body.severity || "info",
        source: body.source || "front_desk",
        booking_reference: body.booking_reference,
        href: body.href,
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, message: "Unsupported notification action." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update notifications.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
