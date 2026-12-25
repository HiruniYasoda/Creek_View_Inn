import { NextRequest, NextResponse } from "next/server";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";
import { recordFrontDeskNotification } from "@/lib/frontDeskServer";

export const dynamic = "force-dynamic";

function generateRentalNumber(): string {
  const year = new Date().getFullYear();
  const code = Math.floor(100 + Math.random() * 900);
  return `VR-${year}-${code}`;
}

export async function POST(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      customer_type = "in_house_booking",
      booking_id,
      booking_reference,
      customer_name,
      customer_nic,
      customer_phone,
      room_label,
      vehicle_number,
      model_name,
      rental_type = "DAILY",
      duration_label,
      with_driver = true,
      pickup_at,
      return_at,
      total_cost,
      notes,
      status = "confirmed",
      payment_settled = false,
    } = body as {
      customer_type?: "in_house_booking" | "external_walk_in";
      booking_id?: string;
      booking_reference?: string;
      customer_name: string;
      customer_nic?: string;
      customer_phone?: string;
      room_label?: string;
      vehicle_number: string;
      model_name: string;
      rental_type?: "HOURLY" | "DAILY" | "Hourly" | "Daily";
      duration_label: string;
      with_driver?: boolean;
      pickup_at: string;
      return_at: string;
      total_cost: number;
      notes?: string;
      status?: "awaiting" | "confirmed" | "active" | "completed";
      payment_settled?: boolean;
    };

    if (!customer_name?.trim() || !model_name?.trim() || !vehicle_number?.trim()) {
      return NextResponse.json(
        { ok: false, message: "Customer name, vehicle model, and plate number are required." },
        { status: 400 }
      );
    }

    const sb = getFrontDeskServerSupabase();

    // Resolve foreign key vehicle_id in live vehicles table if available
    let resolvedVehicleId: string | null = null;
    const { data: fleetRows } = await sb
      .from("vehicles")
      .select("id, name, vehicle_number");

    if (Array.isArray(fleetRows) && fleetRows.length > 0) {
      const exactMatch =
        fleetRows.find(
          (v) =>
            String(v.vehicle_number || "").toLowerCase() === vehicle_number.trim().toLowerCase() ||
            String(v.name || "").toLowerCase() === model_name.trim().toLowerCase()
        ) || fleetRows[0];
      resolvedVehicleId = exactMatch?.id ? String(exactMatch.id) : null;
    }

    const normalizedRentalType =
      String(rental_type).toUpperCase() === "HOURLY" ? "HOURLY" : "DAILY";
    const rentalNumber = generateRentalNumber();
    const safeCost = Math.max(0, Math.round(Number(total_cost) || 0));
    const todayDate = new Date().toISOString().slice(0, 10);
    const startDateOnly = pickup_at && /^\d{4}-\d{2}-\d{2}/.test(pickup_at)
      ? pickup_at.slice(0, 10)
      : todayDate;
    const endDateOnly = return_at && /^\d{4}-\d{2}-\d{2}/.test(return_at)
      ? return_at.slice(0, 10)
      : startDateOnly;

    const { data, error } = await sb
      .from("vehicle_bookings")
      .insert({
        rental_number: rentalNumber,
        customer_type,
        booking_id: booking_id || null,
        booking_reference: booking_reference || null,
        room_label: room_label?.trim() || null,
        vehicle_id: resolvedVehicleId,
        customer_name: customer_name.trim(),
        customer_email: "frontdesk@creekviewinn.lk",
        customer_nic: customer_nic?.trim() || null,
        customer_phone: customer_phone?.trim() || "Walk-In",
        nic_verified: false,
        rental_type: normalizedRentalType,
        duration_label: duration_label || "1 Day",
        with_driver: Boolean(with_driver),
        driver_option: with_driver ? "with-driver" : "self-drive",
        start_date: startDateOnly,
        end_date: endDateOnly,
        pickup_at: pickup_at || `${startDateOnly} 09:00`,
        return_at: return_at || `${endDateOnly} 17:00`,
        total_price: safeCost,
        total_cost: safeCost,
        status,
        payment_settled: Boolean(payment_settled),
        notes: notes?.trim() || null,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, message: error?.message || "Failed to save vehicle reservation." },
        { status: 500 }
      );
    }

    await recordFrontDeskNotification(sb, {
      title: `Vehicle Rental · ${rentalNumber}`,
      message: `${model_name.trim()} (${vehicle_number.trim()}) assigned to ${customer_name.trim()}${
        room_label ? ` (${room_label})` : ""
      }.`,
      severity: "success",
      source: "front_desk",
      booking_reference: booking_reference || rentalNumber,
      href: booking_id ? `/front-desk/check-in/${booking_id}` : "/front-desk/vehicles",
    });

    return NextResponse.json({
      ok: true,
      vehicle: data,
      rental_number: rentalNumber,
      message: `Attached ${model_name.trim()} (${duration_label}) to ${
        room_label ? `${room_label} ` : ""
      }(${safeCost.toLocaleString()} LKR).`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create vehicle reservation.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
