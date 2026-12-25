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

function generateBookingRef(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `CVI-${num}`;
}

export async function POST(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      guest_name,
      guest_nic,
      guest_phone,
      guest_email,
      guest_address,
      room_ids,
      room_labels,
      check_in,
      check_out,
      adults_count,
      children_count,
      total_price,
      paid_amount,
      payment_method = "Cash",
      special_requests,
      mode = "confirm",
      payment_collected = false,
    } = body as {
      guest_name: string;
      guest_nic: string;
      guest_phone: string;
      guest_email?: string;
      guest_address?: string;
      room_ids: string[];
      room_labels?: string[];
      check_in: string;
      check_out: string;
      adults_count?: number;
      children_count?: number;
      total_price: number;
      paid_amount?: number;
      payment_method?: "Cash" | "Card" | "Bank Transfer";
      special_requests?: string;
      mode?: "hold" | "confirm";
      payment_collected?: boolean;
    };

    if (!guest_name?.trim() || !guest_nic?.trim() || !guest_phone?.trim()) {
      return NextResponse.json(
        { ok: false, message: "Guest name, NIC/passport, and phone are required." },
        { status: 400 }
      );
    }
    if (!Array.isArray(room_ids) || room_ids.length === 0 || !check_in || !check_out) {
      return NextResponse.json(
        { ok: false, message: "At least one room and valid check-in/check-out dates are required." },
        { status: 400 }
      );
    }

    const sb = getFrontDeskServerSupabase();
    const bootstrap = await fetchFrontDeskBootstrap(sb);
    if (!bootstrap.dbReady) {
      return NextResponse.json(
        {
          ok: false,
          message: "Database migration has not been executed yet. Run supabase_front_desk_migration.sql first.",
        },
        { status: 503 }
      );
    }

    const nights = computeNights(check_in, check_out);
    const adults = Math.max(1, Number(adults_count) || 1);
    const children = Math.max(0, Number(children_count) || 0);
    const guestsCount = adults + children;

    const resolvedLabels =
      Array.isArray(room_labels) && room_labels.length === room_ids.length
        ? room_labels
        : room_ids.map((rid) => bootstrap.rooms.find((r) => r.id === rid)?.name || rid);

    const candidateOrder: FrontDeskReservationItem = {
      id: `candidate-${Date.now()}`,
      booking_reference: "NEW",
      guest_name: guest_name.trim(),
      guest_nic: guest_nic.trim(),
      guest_phone: guest_phone.trim(),
      guest_email: guest_email?.trim() || "",
      room_ids,
      room_labels: resolvedLabels,
      check_in,
      check_out,
      nights,
      guests_count: guestsCount,
      adults_count: adults,
      children_count: children,
      total_price: Math.max(0, Number(total_price) || 0),
      status: mode === "confirm" ? "confirmed" : "pending",
    };

    const { confirmedConflicts } = findOrderConflicts(candidateOrder, bootstrap.orders);
    if (confirmedConflicts.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          message: `Dates overlap existing confirmed booking ${confirmedConflicts[0].booking_reference}.`,
        },
        { status: 409 }
      );
    }

    const bookingReference = generateBookingRef();
    const holdHours = bootstrap.settings.hold_duration_hours || 2;
    const holdExpiresAt =
      mode === "hold"
        ? new Date(Date.now() + holdHours * 60 * 60 * 1000).toISOString()
        : null;

    const isPaid = Boolean(payment_collected);
    const totalRoomPrice = Math.max(0, Number(total_price) || 0);
    const collectedAmount = isPaid
      ? typeof paid_amount === "number" && Number.isFinite(paid_amount) && paid_amount >= 0
        ? Math.round(paid_amount)
        : totalRoomPrice
      : 0;
    const isFullySettled = isPaid && collectedAmount >= totalRoomPrice && totalRoomPrice > 0;
    const isPartialPaid = isPaid && collectedAmount > 0 && collectedAmount < totalRoomPrice;

    const baseNote = special_requests?.trim() || "";
    const statusTag =
      mode === "confirm" && !isPaid
        ? "[Confirmed Without Payment — Awaiting Payment]"
        : isPartialPaid
        ? `[Advance Paid: ${collectedAmount.toLocaleString()} LKR · Balance Due: ${(
            totalRoomPrice - collectedAmount
          ).toLocaleString()} LKR]`
        : "";
    const finalNote = [baseNote, statusTag].filter(Boolean).join(" · ");

    const { data: insertedBooking, error: insertError } = await sb
      .from("bookings")
      .insert({
        room_id: room_ids[0],
        booking_reference: bookingReference,
        guest_name: guest_name.trim(),
        guest_nic: guest_nic.trim(),
        guest_phone: guest_phone.trim(),
        guest_email: guest_email?.trim() || "walkin@creekviewinn.lk",
        guest_address: guest_address?.trim() || null,
        check_in,
        check_out,
        check_in_time: "14:00",
        check_out_time: "11:00",
        nights,
        guests_count: guestsCount,
        adults_count: adults,
        children_count: children,
        total_price: totalRoomPrice,
        status: mode === "confirm" ? "confirmed" : "pending",
        payment_settled: isFullySettled,
        nic_verified: false,
        hold_expires_at: holdExpiresAt,
        auto_expired: false,
        special_requests: finalNote || null,
        source: "front_desk",
      })
      .select("id")
      .single();

    if (insertError || !insertedBooking) {
      return NextResponse.json(
        { ok: false, message: insertError?.message || "Failed to save booking." },
        { status: 500 }
      );
    }

    const bookingId = insertedBooking.id as string;

    const roomRows = room_ids.map((rid, idx) => {
      const matched = bootstrap.rooms.find((r) => r.id === rid);
      return {
        booking_id: bookingId,
        room_id: rid,
        room_label: resolvedLabels[idx] || matched?.name || rid,
        price_per_night: matched?.price_per_night ?? 0,
      };
    });

    const { error: roomsError } = await sb.from("booking_rooms").insert(roomRows);
    if (roomsError) {
      return NextResponse.json(
        { ok: false, message: `Booking created (${bookingReference}), but failed to link rooms: ${roomsError.message}` },
        { status: 500 }
      );
    }

    if (isPaid && collectedAmount > 0) {
      const channelPrefix = payment_method || "Cash";
      await sb.from("booking_payments").insert({
        booking_id: bookingId,
        method:
          isPartialPaid
            ? `${channelPrefix} · Advance Deposit`
            : mode === "hold"
            ? `${channelPrefix} · Walk-In Hold Deposit`
            : `${channelPrefix} · Front Desk Payment`,
        reference_no: bookingReference,
        amount: collectedAmount,
        verified_by: auth.actorLabel,
        status: "Completed",
      });
    }

    await recordFrontDeskNotification(sb, {
      title:
        mode === "confirm"
          ? `Confirmed Booking · ${bookingReference}`
          : `New Pending Hold · ${bookingReference}`,
      message: `${guest_name.trim()} (${resolvedLabels.join(", ")}) from ${check_in} to ${check_out}.`,
      severity: mode === "confirm" ? "success" : "warning",
      source: "front_desk",
      booking_reference: bookingReference,
      href: mode === "confirm" ? "/front-desk/arrivals" : "/front-desk/pending-holds",
    });

    return NextResponse.json({
      ok: true,
      bookingId,
      booking_reference: bookingReference,
      message: `${mode === "confirm" ? "Confirmed walk-in booking" : "Placed manual hold"} ${bookingReference} for ${guest_name.trim()}.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create booking.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { action?: string; roomId?: string };
    if (body.action !== "cancel_room_active" || !body.roomId) {
      return NextResponse.json({ ok: false, message: "Unsupported batch action." }, { status: 400 });
    }

    const sb = getFrontDeskServerSupabase();
    const bootstrap = await fetchFrontDeskBootstrap(sb);
    const suite = bootstrap.rooms.find((r) => r.id === body.roomId);

    const matchingIds = bootstrap.orders
      .filter(
        (o) =>
          (o.status === "pending" || o.status === "confirmed" || o.status === "checked_in") &&
          o.room_ids.includes(body.roomId!)
      )
      .map((o) => o.id);

    if (matchingIds.length === 0) {
      return NextResponse.json(
        { ok: false, message: `No active reservations found for ${suite?.name || "this suite"}.` },
        { status: 404 }
      );
    }

    const { error } = await sb
      .from("bookings")
      .update({
        status: "cancelled",
        auto_expired: false,
        special_requests: `[Cancelled via ${suite?.name || "Room"} Inspect]`,
      })
      .in("id", matchingIds);

    if (error) {
      return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
    }

    await recordFrontDeskNotification(sb, {
      title: `Room Reservations Cancelled · ${suite?.name || "Suite"}`,
      message: `Cancelled ${matchingIds.length} active reservation(s) via room inspection.`,
      severity: "warning",
      source: "front_desk",
      href: "/front-desk#quick-availability",
    });

    return NextResponse.json({
      ok: true,
      message: `Cancelled ${matchingIds.length} reservation(s) for ${suite?.name || "Suite"} — room is now Available.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to run batch action.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
