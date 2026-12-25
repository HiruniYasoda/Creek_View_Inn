import { NextRequest, NextResponse } from "next/server";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  const { id } = await ctx.params;

  try {
    const body = await req.json();
    const { room_label, reference, amount } = body as {
      room_label: string;
      reference: string;
      amount: number;
    };

    const cleanRef = reference?.trim();
    const safeAmount = Math.round(Number(amount) || 0);
    if (!cleanRef || safeAmount <= 0 || !room_label?.trim()) {
      return NextResponse.json(
        { ok: false, message: "Valid room label, reference, and positive amount are required." },
        { status: 400 }
      );
    }

    const sb = getFrontDeskServerSupabase();
    const { data: roomRow } = await sb
      .from("rooms")
      .select("id")
      .eq("name", room_label.trim())
      .maybeSingle();

    const { data, error } = await sb
      .from("booking_additional_charges")
      .insert({
        booking_id: id,
        room_id: roomRow?.id || null,
        room_label: room_label.trim(),
        reference: cleanRef,
        amount: safeAmount,
        added_by: auth.actorLabel,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, message: error?.message || "Failed to save additional charge." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      charge: data,
      message: `Added additional charge "${cleanRef}" (${safeAmount.toLocaleString()} LKR) to ${room_label.trim()}.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save additional charge.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  const { id } = await ctx.params;
  const chargeId = req.nextUrl.searchParams.get("chargeId");
  if (!chargeId) {
    return NextResponse.json({ ok: false, message: "Missing chargeId parameter." }, { status: 400 });
  }

  const sb = getFrontDeskServerSupabase();
  const { error } = await sb
    .from("booking_additional_charges")
    .delete()
    .eq("id", chargeId)
    .eq("booking_id", id);

  if (error) {
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    message: "Removed additional charge from room folio.",
  });
}
