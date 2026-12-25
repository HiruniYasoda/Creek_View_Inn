import { NextRequest, NextResponse } from "next/server";
import {
  findOrderConflicts,
  type FrontDeskReservationItem,
} from "@/components/front-desk/frontDeskTypes";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";
import { fetchFrontDeskBootstrap, recordFrontDeskNotification } from "@/lib/frontDeskServer";

export const dynamic = "force-dynamic";

function computeNights(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, Number.isFinite(diff) ? diff : 1);
}

export async function PATCH(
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
    const action = body.action as string;

    const sb = getFrontDeskServerSupabase();
    const bootstrap = await fetchFrontDeskBootstrap(sb);
    if (!bootstrap.dbReady) {
      return NextResponse.json(
        { ok: false, message: "Database migration required before live updates." },
        { status: 503 }
      );
    }

    const target = bootstrap.orders.find((o) => o.id === id);
    if (!target) {
      return NextResponse.json({ ok: false, message: "Reservation not found." }, { status: 404 });
    }

    if (action === "confirm") {
      const releaseCompetingIds: string[] = Array.isArray(body.releaseCompetingIds)
        ? body.releaseCompetingIds
        : [];
      const paymentCollected = body.paymentCollected !== false;
      const paymentMethod =
        typeof body.paymentMethod === "string" && body.paymentMethod
          ? body.paymentMethod
          : "Bank Transfer";

      const { confirmedConflicts } = findOrderConflicts(target, bootstrap.orders);
      if (confirmedConflicts.length > 0) {
        const conflictMsg = `Cannot confirm ${target.booking_reference}: overlaps confirmed stay ${confirmedConflicts[0].booking_reference}.`;
        await recordFrontDeskNotification(sb, {
          title: `Confirmation Blocked · ${target.booking_reference}`,
          message: conflictMsg,
          severity: "error",
          source: "front_desk",
          booking_reference: target.booking_reference,
          href: "/front-desk/pending-holds",
        });
        return NextResponse.json({ ok: false, message: conflictMsg }, { status: 409 });
      }

      const existingRecords = target.payment_records ?? [];
      const priorCompletedSum = existingRecords
        .filter((r) => r.status === "Completed")
        .reduce((sum, r) => sum + r.amount, 0);

      const verifiedPaidNow = paymentCollected
        ? typeof body.paidAmount === "number" &&
          Number.isFinite(body.paidAmount) &&
          body.paidAmount >= 0
          ? Math.round(body.paidAmount)
          : Math.max(0, target.total_price - priorCompletedSum)
        : 0;

      const nextTotalPaid = priorCompletedSum + verifiedPaidNow;
      const isFullySettled = nextTotalPaid >= target.total_price && target.total_price > 0;
      const isPartialPaid =
        paymentCollected && verifiedPaidNow > 0 && nextTotalPaid < target.total_price;

      const noteParts = [
        target.special_requests,
        !paymentCollected
          ? "[Confirmed Without Payment — Awaiting Payment]"
          : isPartialPaid
          ? `[Advance Paid: ${verifiedPaidNow.toLocaleString()} LKR · Balance Due: ${Math.max(
              0,
              target.total_price - nextTotalPaid
            ).toLocaleString()} LKR]`
          : "",
      ].filter(Boolean);
      const nextNote = noteParts.length > 0 ? noteParts.join(" · ") : null;

      // Always keep target.total_price as the fixed room stay rate; record verifiedPaidNow in booking_payments
      const { error: updErr } = await sb
        .from("bookings")
        .update({
          status: "confirmed",
          auto_expired: false,
          expired_reason: null,
          hold_expires_at: null,
          payment_settled: isFullySettled,
          special_requests: nextNote,
        })
        .eq("id", id);

      if (updErr) {
        return NextResponse.json({ ok: false, message: updErr.message }, { status: 500 });
      }

      if (paymentCollected && verifiedPaidNow > 0) {
        // Remove unverified Pending slip(s) so old slip total cannot overwrite what the officer verified
        await sb
          .from("booking_payments")
          .delete()
          .eq("booking_id", id)
          .eq("status", "Pending");

        await sb.from("booking_payments").insert({
          booking_id: id,
          method: isPartialPaid
            ? `${paymentMethod} · Advance Deposit`
            : `${paymentMethod} · Verified at Front Desk`,
          reference_no: target.booking_reference,
          amount: verifiedPaidNow,
          verified_by: auth.actorLabel,
          status: "Completed",
        });
      }

      if (releaseCompetingIds.length > 0) {
        await sb
          .from("bookings")
          .update({
            status: "cancelled",
            auto_expired: false,
            special_requests: `[Auto-Cancelled: Room Allocated to ${target.booking_reference}]`,
          })
          .in("id", releaseCompetingIds);
      }

      const statusText = !paymentCollected
        ? "Without Payment — Awaiting Payment"
        : isPartialPaid
        ? `Paid ${verifiedPaidNow.toLocaleString()} LKR · Balance ${Math.max(
            0,
            target.total_price - nextTotalPaid
          ).toLocaleString()} LKR`
        : `Payment Verified (${verifiedPaidNow.toLocaleString()} LKR)`;

      await recordFrontDeskNotification(sb, {
        title: `Booking Confirmed · ${target.booking_reference}`,
        message: `${target.guest_name} confirmed (${statusText}).`,
        severity: isFullySettled ? "success" : "warning",
        source: "front_desk",
        booking_reference: target.booking_reference,
        href: "/front-desk/arrivals",
      });

      return NextResponse.json({
        ok: true,
        message: `${target.booking_reference} confirmed (${statusText})${
          releaseCompetingIds.length > 0
            ? ` & ${releaseCompetingIds.length} competing hold(s) cancelled.`
            : "."
        }`,
      });
    }

    if (action === "reject" || action === "cancel_hold") {
      const { error } = await sb
        .from("bookings")
        .update({
          status: "cancelled",
          auto_expired: false,
          expired_reason: null,
        })
        .eq("id", id);

      if (error) {
        return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
      }

      await recordFrontDeskNotification(sb, {
        title: `Hold Cancelled · ${target.booking_reference}`,
        message: `Released ${target.room_labels.join(", ")} for ${target.guest_name}.`,
        severity: "warning",
        source: "front_desk",
        booking_reference: target.booking_reference,
        href: "/front-desk/reservations",
      });

      return NextResponse.json({
        ok: true,
        message: `${target.booking_reference} cancelled and rooms released.`,
      });
    }

    if (action === "cancel_arrival") {
      if (target.status !== "confirmed") {
        return NextResponse.json(
          { ok: false, message: "Only confirmed arrivals can be marked cancelled or no-show." },
          { status: 400 }
        );
      }
      const nextNote = `${
        target.special_requests ? `${target.special_requests} · ` : ""
      }[Cancelled / No-Show at Check-In Door — Rooms Released]`;

      const { error } = await sb
        .from("bookings")
        .update({
          status: "cancelled",
          auto_expired: false,
          special_requests: nextNote,
        })
        .eq("id", id);

      if (error) {
        return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
      }

      await recordFrontDeskNotification(sb, {
        title: `Arrival No-Show · ${target.booking_reference}`,
        message: `Cancelled ${target.guest_name}'s arrival and released ${target.room_labels.join(", ")}.`,
        severity: "warning",
        source: "front_desk",
        booking_reference: target.booking_reference,
        href: "/front-desk/arrivals",
      });

      return NextResponse.json({
        ok: true,
        message: `Cancelled arrival ${target.booking_reference} (${target.guest_name}) — ${target.room_labels.join(", ")} released back to inventory.`,
      });
    }

    if (action === "restore") {
      const { confirmedConflicts } = findOrderConflicts(target, bootstrap.orders);
      if (confirmedConflicts.length > 0) {
        return NextResponse.json(
          {
            ok: false,
            message: `Cannot restore ${target.booking_reference}: dates now belong to confirmed ${confirmedConflicts[0].booking_reference}.`,
          },
          { status: 409 }
        );
      }

      const holdHours = bootstrap.settings.hold_duration_hours || 2;
      const newExpiry = new Date(Date.now() + holdHours * 60 * 60 * 1000).toISOString();

      const { error } = await sb
        .from("bookings")
        .update({
          status: "pending",
          auto_expired: false,
          expired_reason: null,
          hold_expires_at: newExpiry,
        })
        .eq("id", id);

      if (error) {
        return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        message: `Restored ${target.booking_reference} as an active ${holdHours}-hour pending hold.`,
      });
    }

    if (action === "extend_hold") {
      const extraHours = Math.max(1, Number(body.hours) || 2);
      const baseMs =
        typeof target.hold_minutes_remaining === "number" && target.hold_minutes_remaining > 0
          ? Date.now() + target.hold_minutes_remaining * 60 * 1000
          : Date.now();
      const nextExpiry = new Date(baseMs + extraHours * 60 * 60 * 1000).toISOString();

      const { error } = await sb
        .from("bookings")
        .update({
          status: "pending",
          auto_expired: false,
          hold_expires_at: nextExpiry,
        })
        .eq("id", id);

      if (error) {
        return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        message: `Extended ${target.booking_reference} hold timer by +${extraHours} hours.`,
      });
    }

    if (action === "verify_nic") {
      const cleanNic = typeof body.verifiedNic === "string" ? body.verifiedNic.trim() : "";
      const nextNic = cleanNic || target.guest_nic;

      const { error } = await sb
        .from("bookings")
        .update({
          nic_verified: true,
          guest_nic: nextNic,
        })
        .eq("id", id);

      if (error) {
        return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        message: `NIC / ID verified for ${target.guest_name} (${nextNic}).`,
      });
    }

    if (action === "update_arrival") {
      const roomIds: string[] = Array.isArray(body.roomIds) ? body.roomIds : target.room_ids;
      if (roomIds.length === 0) {
        return NextResponse.json({ ok: false, message: "Select at least one room." }, { status: 400 });
      }

      const checkIn = String(body.checkIn || target.check_in);
      const checkOut = String(body.checkOut || target.check_out);
      const nights = computeNights(checkIn, checkOut);
      const guestsCount = Math.max(1, Number(body.guestsCount) || target.guests_count);
      const nextTotalPrice = Math.max(0, Math.round(Number(body.totalPrice) || 0));

      const resolvedLabels: string[] =
        Array.isArray(body.roomLabels) && body.roomLabels.length === roomIds.length
          ? body.roomLabels
          : roomIds.map((rid) => bootstrap.rooms.find((r) => r.id === rid)?.name || rid);

      const candidateOrder: FrontDeskReservationItem = {
        ...target,
        room_ids: roomIds,
        room_labels: resolvedLabels,
        check_in: checkIn,
        check_out: checkOut,
        nights,
        guests_count: guestsCount,
        total_price: nextTotalPrice,
      };

      const { confirmedConflicts } = findOrderConflicts(candidateOrder, bootstrap.orders);
      if (confirmedConflicts.length > 0) {
        return NextResponse.json(
          {
            ok: false,
            message: `Cannot apply changes: dates/rooms overlap confirmed reservation ${confirmedConflicts[0].booking_reference}.`,
          },
          { status: 409 }
        );
      }

      const completedPaid = (target.payment_records ?? [])
        .filter((p) => p.status === "Completed")
        .reduce((sum, p) => sum + p.amount, 0);

      const nextSettled =
        completedPaid > 0
          ? completedPaid >= nextTotalPrice
          : target.payment_settled === true && nextTotalPrice <= target.total_price;

      const { error: updErr } = await sb
        .from("bookings")
        .update({
          room_id: roomIds[0],
          check_in: checkIn,
          check_out: checkOut,
          nights,
          guests_count: guestsCount,
          adults_count: body.adultsCount ?? target.adults_count,
          children_count: body.childrenCount ?? target.children_count,
          total_price: nextTotalPrice,
          nic_verified: body.nicVerified !== undefined ? Boolean(body.nicVerified) : target.nic_verified,
          special_requests:
            body.specialRequests !== undefined ? body.specialRequests : target.special_requests,
          payment_settled: nextSettled,
        })
        .eq("id", id);

      if (updErr) {
        return NextResponse.json({ ok: false, message: updErr.message }, { status: 500 });
      }

      await sb.from("booking_rooms").delete().eq("booking_id", id);
      await sb.from("booking_rooms").insert(
        roomIds.map((rid, idx) => {
          const matched = bootstrap.rooms.find((r) => r.id === rid);
          return {
            booking_id: id,
            room_id: rid,
            room_label: resolvedLabels[idx] || matched?.name || rid,
            price_per_night: matched?.price_per_night ?? 0,
          };
        })
      );

      return NextResponse.json({
        ok: true,
        message: `Updated ${target.booking_reference}: ${resolvedLabels.join(", ")} · ${guestsCount} Visitors · New Total ${nextTotalPrice.toLocaleString()} LKR.`,
      });
    }

    if (action === "check_in") {
      if (target.status !== "confirmed") {
        return NextResponse.json(
          { ok: false, message: "Only confirmed arrivals can be checked in." },
          { status: 400 }
        );
      }

      const paymentCollected = Boolean(body.paymentCollected);
      const completedPaid = (target.payment_records ?? [])
        .filter((p) => p.status === "Completed")
        .reduce((sum, p) => sum + p.amount, 0);
      const baseSettled =
        completedPaid > 0 ? completedPaid : target.payment_settled === true ? target.total_price : 0;
      const remainingRoomDue = Math.max(0, target.total_price - baseSettled);

      if (paymentCollected && remainingRoomDue > 0) {
        const checkInMethod =
          typeof body.paymentMethod === "string" && body.paymentMethod
            ? body.paymentMethod
            : "Cash";
        await sb.from("booking_payments").insert({
          booking_id: id,
          method: `${checkInMethod} · Collected at Check-In`,
          reference_no: `CI-${target.booking_reference}`,
          amount: remainingRoomDue,
          verified_by: auth.actorLabel,
          status: "Completed",
        });
      }

      const nextSettled = paymentCollected || baseSettled >= target.total_price;
      const nowTime = new Date().toTimeString().slice(0, 5);

      const { error } = await sb
        .from("bookings")
        .update({
          status: "checked_in",
          check_in_time: target.check_in_time || nowTime,
          payment_settled: nextSettled,
        })
        .eq("id", id);

      if (error) {
        return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
      }

      await recordFrontDeskNotification(sb, {
        title: `Checked In · ${target.booking_reference}`,
        message: `${target.guest_name} checked into ${target.room_labels.join(", ")}.`,
        severity: "success",
        source: "front_desk",
        booking_reference: target.booking_reference,
        href: `/front-desk/check-in/${id}`,
      });

      return NextResponse.json({
        ok: true,
        message: `Checked in ${target.guest_name} (${target.booking_reference}) — moved to Stay-In Management.${
          !nextSettled ? " (Marked Awaiting Payment)" : ""
        }`,
      });
    }

    if (action === "update_notes") {
      const { error } = await sb
        .from("bookings")
        .update({ special_requests: String(body.notes ?? "") })
        .eq("id", id);

      if (error) {
        return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        message: `Stay notes saved for ${target.booking_reference}.`,
      });
    }

    return NextResponse.json({ ok: false, message: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update reservation.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
