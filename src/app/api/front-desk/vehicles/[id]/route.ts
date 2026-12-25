import { NextRequest, NextResponse } from "next/server";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";
import { recordFrontDeskNotification } from "@/lib/frontDeskServer";

export const dynamic = "force-dynamic";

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
    const { data: target, error: loadErr } = await sb
      .from("vehicle_bookings")
      .select("*")
      .eq("id", id)
      .single();

    if (loadErr || !target) {
      return NextResponse.json({ ok: false, message: "Vehicle request not found." }, { status: 404 });
    }

    const rentalLabel = String(target.rental_number || id);

    if (action === "verify_nic") {
      const cleanNic = typeof body.verifiedNic === "string" ? body.verifiedNic.trim() : "";
      const nextNic = cleanNic || target.customer_nic || "";
      const { error } = await sb
        .from("vehicle_bookings")
        .update({ nic_verified: true, customer_nic: nextNic })
        .eq("id", id);

      if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 500 });

      return NextResponse.json({
        ok: true,
        message: `NIC / License verified for ${target.customer_name} (${nextNic}).`,
      });
    }

    if (action === "confirm") {
      const paymentCollected = body.paymentCollected !== false;
      const isPaid = Boolean(target.payment_settled) || paymentCollected;
      const { error } = await sb
        .from("vehicle_bookings")
        .update({ status: "confirmed", payment_settled: isPaid })
        .eq("id", id);

      if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 500 });

      await recordFrontDeskNotification(sb, {
        title: `Vehicle Confirmed · ${rentalLabel}`,
        message: `${target.customer_name} vehicle confirmed (${isPaid ? "Payment Verified" : "Awaiting Payment"}).`,
        severity: isPaid ? "success" : "warning",
        source: "front_desk",
        booking_reference: String(target.booking_reference || rentalLabel),
        href: "/front-desk/vehicles",
      });

      return NextResponse.json({
        ok: true,
        message: `Vehicle reservation ${rentalLabel} confirmed ${
          isPaid ? "(Payment Verified)" : "(Without Payment — Awaiting Payment)"
        }.`,
      });
    }

    if (action === "dispatch") {
      const { error } = await sb
        .from("vehicle_bookings")
        .update({ status: "active" })
        .eq("id", id);

      if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 500 });

      return NextResponse.json({
        ok: true,
        message: `Vehicle ${rentalLabel} marked Active / Dispatched.`,
      });
    }

    if (action === "complete") {
      const paymentCollected = body.paymentCollected !== false;
      const isPaid = Boolean(target.payment_settled) || paymentCollected;
      const { error } = await sb
        .from("vehicle_bookings")
        .update({ status: "completed", payment_settled: isPaid })
        .eq("id", id);

      if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 500 });

      return NextResponse.json({
        ok: true,
        message: `Vehicle rental ${rentalLabel} marked Completed${
          isPaid ? " & Payment Settled" : " (Checked In Unpaid — Awaiting Payment)"
        }.`,
      });
    }

    if (action === "cancel") {
      const { error } = await sb
        .from("vehicle_bookings")
        .update({ status: "cancelled" })
        .eq("id", id);

      if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 500 });

      return NextResponse.json({
        ok: true,
        message: `Vehicle request ${rentalLabel} cancelled.`,
      });
    }

    if (action === "edit") {
      const safeCost = Math.max(0, Math.round(Number(body.total_cost) || 0));
      let resolvedVehicleId = target.vehicle_id;

      if (body.vehicle_number || body.model_name) {
        const { data: fleetRows } = await sb
          .from("vehicles")
          .select("id, vehicle_number, model_name");
        const matched = (fleetRows ?? []).find(
          (v) =>
            String(v.vehicle_number || "").toLowerCase() === String(body.vehicle_number || "").toLowerCase() ||
            String(v.model_name || "").toLowerCase() === String(body.model_name || "").toLowerCase()
        );
        if (matched?.id) resolvedVehicleId = matched.id;
      }

      const nextSettled =
        safeCost > Number(target.total_cost || 0) ? false : Boolean(target.payment_settled);

      const { error } = await sb
        .from("vehicle_bookings")
        .update({
          customer_name: body.customer_name?.trim() || target.customer_name,
          customer_phone: body.customer_phone?.trim() || target.customer_phone,
          vehicle_id: resolvedVehicleId,
          rental_type: body.rental_type === "HOURLY" ? "HOURLY" : "DAILY",
          duration_label: body.duration_label || target.duration_label,
          with_driver: body.with_driver !== undefined ? Boolean(body.with_driver) : target.with_driver,
          start_date: body.pickup_at || target.start_date,
          end_date: body.return_at || target.end_date,
          total_cost: safeCost,
          notes: body.notes !== undefined ? body.notes : target.notes,
          payment_settled: nextSettled,
        })
        .eq("id", id);

      if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 500 });

      return NextResponse.json({
        ok: true,
        message: `Updated ${rentalLabel}: ${body.model_name || ""} (${body.duration_label || ""}) · ${safeCost.toLocaleString()} LKR.`,
      });
    }

    return NextResponse.json({ ok: false, message: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update vehicle rental.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  const { id } = await ctx.params;
  const sb = getFrontDeskServerSupabase();
  const { error } = await sb.from("vehicle_bookings").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    message: "Removed vehicle rental record.",
  });
}
