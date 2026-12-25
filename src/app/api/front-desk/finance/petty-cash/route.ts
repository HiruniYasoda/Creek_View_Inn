import { NextRequest, NextResponse } from "next/server";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";
import { recordFrontDeskNotification } from "@/lib/frontDeskServer";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const openingFloat = Math.max(0, Math.round(Number(body.opening_float) || 0));
    const shiftDate =
      typeof body.shift_date === "string" && body.shift_date
        ? body.shift_date
        : new Date().toISOString().slice(0, 10);

    const sb = getFrontDeskServerSupabase();

    // Prevent duplicate open shifts
    const { data: openShifts } = await sb
      .from("petty_cash_shifts")
      .select("id")
      .eq("status", "open");

    if (openShifts && openShifts.length > 0) {
      return NextResponse.json(
        { ok: false, message: "An open cash shift already exists. Close it before opening a new one." },
        { status: 409 }
      );
    }

    const { data, error } = await sb
      .from("petty_cash_shifts")
      .insert({
        shift_date: shiftDate,
        opening_float: openingFloat,
        cash_collected: 0,
        cash_expenses: 0,
        expected_cash: openingFloat,
        status: "open",
        opened_by: auth.actorLabel,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, message: error?.message || "Failed to open cash shift." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      shift: {
        ...data,
        opening_float: Number(data.opening_float) || 0,
        expected_cash: Number(data.expected_cash) || 0,
      },
      message: `Opened cash drawer shift for ${shiftDate} with float ${openingFloat.toLocaleString()} LKR.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to open shift.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      id,
      cash_collected,
      cash_expenses,
      actual_counted_cash,
      notes,
    } = body as {
      id: string;
      cash_collected: number;
      cash_expenses: number;
      actual_counted_cash: number;
      notes?: string;
    };

    if (!id) {
      return NextResponse.json({ ok: false, message: "Missing shift ID." }, { status: 400 });
    }

    const sb = getFrontDeskServerSupabase();
    const { data: shift, error: loadErr } = await sb
      .from("petty_cash_shifts")
      .select("*")
      .eq("id", id)
      .single();

    if (loadErr || !shift) {
      return NextResponse.json({ ok: false, message: "Shift record not found." }, { status: 404 });
    }
    if (shift.status === "closed") {
      return NextResponse.json({ ok: false, message: "Shift is already closed." }, { status: 400 });
    }

    const openFloat = Number(shift.opening_float) || 0;
    const collected = Math.max(0, Math.round(Number(cash_collected) || 0));
    const expenses = Math.max(0, Math.round(Number(cash_expenses) || 0));
    const expected = openFloat + collected - expenses;
    const counted = Math.max(0, Math.round(Number(actual_counted_cash) || 0));
    const variance = counted - expected;

    const { error: updErr } = await sb
      .from("petty_cash_shifts")
      .update({
        cash_collected: collected,
        cash_expenses: expenses,
        expected_cash: expected,
        actual_counted_cash: counted,
        variance,
        status: "closed",
        closed_by: auth.actorLabel,
        closed_at: new Date().toISOString(),
        notes: notes?.trim() || null,
      })
      .eq("id", id);

    if (updErr) {
      return NextResponse.json({ ok: false, message: updErr.message }, { status: 500 });
    }

    await recordFrontDeskNotification(sb, {
      title: `Cash Shift Closed · ${shift.shift_date}`,
      message: `Expected: ${expected.toLocaleString()} LKR · Counted: ${counted.toLocaleString()} LKR · Variance: ${
        variance === 0 ? "Exact (0 LKR)" : `${variance > 0 ? "+" : ""}${variance.toLocaleString()} LKR`
      }.`,
      severity: variance < 0 ? "warning" : "success",
      source: "front_desk",
      href: "/front-desk/budget/petty-cash",
    });

    return NextResponse.json({
      ok: true,
      message: `Closed shift for ${shift.shift_date}. Expected ${expected.toLocaleString()} LKR vs Counted ${counted.toLocaleString()} LKR (${
        variance === 0 ? "Balanced" : `${variance > 0 ? "+" : ""}${variance.toLocaleString()} LKR`
      }).`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to close shift.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
