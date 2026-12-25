import { NextRequest, NextResponse } from "next/server";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      expense_date,
      category_id,
      category_name,
      vendor_payee,
      amount,
      payment_method = "Cash",
      source = "direct_payment",
      note,
      receipt_ref,
    } = body as {
      expense_date?: string;
      category_id?: string | null;
      category_name: string;
      vendor_payee: string;
      amount: number;
      payment_method?: "Cash" | "Card" | "Bank Transfer";
      source?: "petty_cash" | "direct_payment";
      note?: string;
      receipt_ref?: string;
    };

    const safeAmount = Math.round(Number(amount) || 0);
    if (!category_name?.trim() || !vendor_payee?.trim() || safeAmount <= 0) {
      return NextResponse.json(
        { ok: false, message: "Category, vendor/payee, and a positive amount are required." },
        { status: 400 }
      );
    }

    const sb = getFrontDeskServerSupabase();
    const cleanCatId =
      category_id && !category_id.startsWith("cat-") ? category_id : null;

    const { data, error } = await sb
      .from("hotel_expenses")
      .insert({
        expense_date: expense_date || new Date().toISOString().slice(0, 10),
        category_id: cleanCatId,
        category_name: category_name.trim(),
        vendor_payee: vendor_payee.trim(),
        amount: safeAmount,
        payment_method,
        source,
        note: note?.trim() || null,
        receipt_ref: receipt_ref?.trim() || null,
        recorded_by: auth.actorLabel,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, message: error?.message || "Failed to record expense." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      expense: { ...data, amount: Number(data.amount) || 0 },
      message: `Recorded ${safeAmount.toLocaleString()} LKR expense for ${vendor_payee.trim()} (${category_name.trim()}).`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create expense.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  const expenseId = req.nextUrl.searchParams.get("expenseId");
  if (!expenseId) {
    return NextResponse.json({ ok: false, message: "Missing expenseId parameter." }, { status: 400 });
  }

  const sb = getFrontDeskServerSupabase();
  const { error } = await sb.from("hotel_expenses").delete().eq("id", expenseId);
  if (error) {
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, message: "Expense deleted from ledger." });
}
