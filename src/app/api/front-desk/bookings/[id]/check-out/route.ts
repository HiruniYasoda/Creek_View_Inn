import { NextRequest, NextResponse } from "next/server";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";
import { fetchFrontDeskBootstrap, recordFrontDeskNotification } from "@/lib/frontDeskServer";
import { computeCheckoutBreakdown } from "@/lib/frontDeskCheckout";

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
    const includeServiceCharge = Boolean(body.includeServiceCharge);
    const discountAmount = Math.max(0, Math.round(Number(body.discountAmount) || 0));
    const discountReason = typeof body.discountReason === "string" ? body.discountReason : "";
    const paymentMethod =
      typeof body.paymentMethod === "string" && body.paymentMethod
        ? body.paymentMethod
        : "Cash at Front Desk";
    const settlementNote = typeof body.settlementNote === "string" ? body.settlementNote : "";
    const paymentCollected = body.paymentCollected !== false;
    const roomId = typeof body.roomId === "string" ? body.roomId : "";

    const sb = getFrontDeskServerSupabase();
    const bootstrap = await fetchFrontDeskBootstrap(sb);
    if (!bootstrap.dbReady) {
      return NextResponse.json(
        { ok: false, message: "Database migration required before checkout persistence." },
        { status: 503 }
      );
    }

    const target = bootstrap.orders.find((o) => o.id === id);
    if (!target) {
      return NextResponse.json({ ok: false, message: "Booking not found." }, { status: 404 });
    }
    if (target.status !== "confirmed" && target.status !== "checked_in") {
      return NextResponse.json(
        { ok: false, message: "Only active stays or confirmed reservations can be checked out." },
        { status: 400 }
      );
    }

    const breakdown = computeCheckoutBreakdown(
      target,
      bootstrap.rooms,
      includeServiceCharge,
      undefined,
      discountAmount
    );

    // Partial / Single-Suite Release
    if (roomId) {
      if (target.room_ids.length <= 1) {
        return NextResponse.json(
          { ok: false, message: "Only one suite remains; use full booking check-out." },
          { status: 400 }
        );
      }
      const roomIdx = target.room_ids.indexOf(roomId);
      if (roomIdx === -1) {
        return NextResponse.json({ ok: false, message: "Suite not found in booking." }, { status: 404 });
      }

      const releasedRoomLabel = target.room_labels[roomIdx] || roomId;
      const roomBreakdown = breakdown.perRoomBreakdowns.find((r) => r.roomId === roomId);
      const roomShareBase = roomBreakdown?.roomBaseTotal ?? 0;

      const remainingRoomIds = target.room_ids.filter((rid) => rid !== roomId);
      const serviceTag = includeServiceCharge ? "+10% Service Charge" : "No Service Charge";
      const paymentTag = paymentCollected ? "Paid" : "Released Without Payment";
      const partialNote = `[Partial Check-Out (${releasedRoomLabel} Released): ${paymentTag} · ${serviceTag}]`;

      await sb
        .from("booking_rooms")
        .delete()
        .eq("booking_id", id)
        .eq("room_id", roomId);

      // Clean food/additional entries tied strictly to that suite after optional settlement record
      const partialSettlementAmount =
        roomBreakdown?.roomSubtotal ?? roomShareBase;
      if (paymentCollected && partialSettlementAmount > 0) {
        await sb.from("booking_payments").insert({
          booking_id: id,
          method: "Partial Suite Check-Out Settlement",
          reference_no: `CO-${target.booking_reference}-${releasedRoomLabel.replace(/\s+/g, "")}`,
          amount: partialSettlementAmount,
          verified_by: auth.actorLabel,
          status: "Completed",
        });
      }

      await sb
        .from("booking_food_orders")
        .delete()
        .eq("booking_id", id)
        .eq("room_label", releasedRoomLabel);

      await sb
        .from("booking_additional_charges")
        .delete()
        .eq("booking_id", id)
        .eq("room_label", releasedRoomLabel);

      const nextBasePrice = Math.max(0, target.total_price - roomShareBase);
      const { error: updErr } = await sb
        .from("bookings")
        .update({
          room_id: remainingRoomIds[0],
          total_price: nextBasePrice,
          special_requests: `${target.special_requests ? `${target.special_requests} · ` : ""}${partialNote}`,
        })
        .eq("id", id);

      if (updErr) {
        return NextResponse.json({ ok: false, message: updErr.message }, { status: 500 });
      }

      await recordFrontDeskNotification(sb, {
        title: `Partial Release · ${target.booking_reference}`,
        message: `${releasedRoomLabel} checked out and returned to inventory (${paymentTag}).`,
        severity: paymentCollected ? "success" : "warning",
        source: "front_desk",
        booking_reference: target.booking_reference,
        href: `/front-desk/check-out/${id}`,
      });

      return NextResponse.json({
        ok: true,
        message: `${releasedRoomLabel} released from ${target.booking_reference} (${paymentTag}). Remaining room(s) stay checked in.`,
      });
    }

    // Full Booking Check-Out
    const serviceTag = includeServiceCharge ? "+10% Service Charge" : "No Service Charge";
    const discountTag =
      breakdown.discountAmount > 0
        ? ` · Discount: -${breakdown.discountAmount.toLocaleString()} LKR${
            discountReason.trim() ? ` (${discountReason.trim()})` : ""
          }`
        : "";
    const noteSuffix = settlementNote.trim() ? ` (${settlementNote.trim()})` : "";
    const paymentTag = paymentCollected ? "Paid" : "Checked Out Without Payment";

    if (paymentCollected && breakdown.netPayableAtCheckout > 0) {
      await sb.from("booking_payments").insert({
        booking_id: id,
        method: paymentMethod,
        reference_no: `CO-${target.booking_reference}`,
        amount: breakdown.netPayableAtCheckout,
        verified_by: auth.actorLabel,
        status: "Completed",
      });
    }

    const totalEarned =
      breakdown.alreadyPaidTotal + (paymentCollected ? breakdown.netPayableAtCheckout : 0);
    const isPaid = Boolean(target.payment_settled) || paymentCollected;
    const { error: checkoutErr } = await sb
      .from("bookings")
      .update({
        status: "checked_out",
        payment_settled: isPaid,
        special_requests: `${
          target.special_requests ? `${target.special_requests} · ` : ""
        }[Checked Out: ${paymentTag} · ${serviceTag}${discountTag} · Total Earned: ${totalEarned.toLocaleString()} LKR${noteSuffix}]`,
      })
      .eq("id", id);

    if (checkoutErr) {
      return NextResponse.json({ ok: false, message: checkoutErr.message }, { status: 500 });
    }

    // Close linked in-house vehicle rentals on check-out
    await sb
      .from("vehicle_bookings")
      .update({
        status: "completed",
        ...(paymentCollected ? { payment_settled: true } : {}),
      })
      .eq("booking_id", id)
      .in("status", ["awaiting", "confirmed", "active"]);

    await recordFrontDeskNotification(sb, {
      title: `Guest Checked Out · ${target.booking_reference}`,
      message: `${target.guest_name} (${target.room_labels.join(", ")}) — ${paymentTag}.`,
      severity: isPaid ? "success" : "warning",
      source: "front_desk",
      booking_reference: target.booking_reference,
      href: `/front-desk/reservations/${id}`,
    });

    return NextResponse.json({
      ok: true,
      message: `${
        isPaid ? "Check-out confirmed" : "Checked out without payment"
      } for ${target.guest_name} (${target.booking_reference}) — ${target.room_labels.join(
        ", "
      )} released to Available.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to complete check-out.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
