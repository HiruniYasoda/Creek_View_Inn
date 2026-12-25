import { NextRequest, NextResponse } from "next/server";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";
import { advanceBillDueDate } from "@/lib/frontDeskFinance";
import { recordFrontDeskNotification } from "@/lib/frontDeskServer";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      title,
      category_id,
      category_name,
      vendor_payee,
      default_amount,
      frequency = "Monthly",
      due_day = 1,
      next_due_date,
      payment_method = "Bank Transfer",
    } = body as {
      title: string;
      category_id?: string | null;
      category_name: string;
      vendor_payee: string;
      default_amount: number;
      frequency?: "Monthly" | "Quarterly" | "Annual";
      due_day?: number;
      next_due_date: string;
      payment_method?: "Cash" | "Card" | "Bank Transfer";
    };

    const safeAmount = Math.max(0, Math.round(Number(default_amount) || 0));
    if (!title?.trim() || !category_name?.trim() || !vendor_payee?.trim() || !next_due_date) {
      return NextResponse.json(
        { ok: false, message: "Bill title, category, vendor, and due date are required." },
        { status: 400 }
      );
    }

    const sb = getFrontDeskServerSupabase();
    const cleanCatId =
      category_id && !category_id.startsWith("cat-") ? category_id : null;

    const { data, error } = await sb
      .from("recurring_bills")
      .insert({
        title: title.trim(),
        category_id: cleanCatId,
        category_name: category_name.trim(),
        vendor_payee: vendor_payee.trim(),
        default_amount: safeAmount,
        frequency,
        due_day: Math.min(31, Math.max(1, Math.round(Number(due_day) || 1))),
        next_due_date,
        payment_method,
        is_active: true,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, message: error?.message || "Failed to save recurring bill." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      bill: { ...data, default_amount: Number(data.default_amount) || 0 },
      message: `Scheduled recurring bill "${title.trim()}" (${safeAmount.toLocaleString()} LKR · ${frequency}).`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create recurring bill.";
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
    const { action, id, paidAmount, paymentMethod } = body as {
      action: "mark_paid" | "toggle_active";
      id: string;
      paidAmount?: number;
      paymentMethod?: "Cash" | "Card" | "Bank Transfer";
    };

    if (!id) {
      return NextResponse.json({ ok: false, message: "Missing bill ID." }, { status: 400 });
    }

    const sb = getFrontDeskServerSupabase();
    const { data: bill, error: loadErr } = await sb
      .from("recurring_bills")
      .select("*")
      .eq("id", id)
      .single();

    if (loadErr || !bill) {
      return NextResponse.json({ ok: false, message: "Recurring bill not found." }, { status: 404 });
    }

    if (action === "mark_paid") {
      const amount = Math.max(1, Math.round(Number(paidAmount ?? bill.default_amount) || 0));
      const method = paymentMethod || (bill.payment_method as "Cash" | "Card" | "Bank Transfer") || "Bank Transfer";
      const todayIso = new Date().toISOString().slice(0, 10);

      const { data: expData, error: expErr } = await sb
        .from("hotel_expenses")
        .insert({
          expense_date: todayIso,
          category_id: bill.category_id,
          category_name: bill.category_name,
          vendor_payee: bill.vendor_payee,
          amount,
          payment_method: method,
          source: method === "Cash" ? "petty_cash" : "direct_payment",
          note: `Recurring Bill Paid: ${bill.title}`,
          recorded_by: auth.actorLabel,
        })
        .select("*")
        .single();

      if (expErr || !expData) {
        return NextResponse.json(
          { ok: false, message: expErr?.message || "Failed to log recurring payment expense." },
          { status: 500 }
        );
      }

      const nextDue = advanceBillDueDate(
        String(bill.next_due_date),
        bill.frequency as "Monthly" | "Quarterly" | "Annual",
        Number(bill.due_day) || 1
      );

      await sb
        .from("recurring_bills")
        .update({
          last_paid_at: new Date().toISOString(),
          next_due_date: nextDue,
        })
        .eq("id", id);

      await recordFrontDeskNotification(sb, {
        title: `Recurring Bill Paid · ${bill.title}`,
        message: `${amount.toLocaleString()} LKR logged under ${bill.category_name}. Next due: ${nextDue}.`,
        severity: "success",
        source: "front_desk",
        href: "/front-desk/budget/bills",
      });

      return NextResponse.json({
        ok: true,
        expense: { ...expData, amount: Number(expData.amount) || 0 },
        nextDueDate: nextDue,
        message: `Marked "${bill.title}" paid (${amount.toLocaleString()} LKR logged to Expenses). Next due: ${nextDue}.`,
      });
    }

    if (action === "toggle_active") {
      await sb
        .from("recurring_bills")
        .update({ is_active: !bill.is_active })
        .eq("id", id);
      return NextResponse.json({
        ok: true,
        message: `${bill.title} ${!bill.is_active ? "activated" : "paused"}.`,
      });
    }

    return NextResponse.json({ ok: false, message: "Unsupported action." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update recurring bill.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  const billId = req.nextUrl.searchParams.get("billId");
  if (!billId) {
    return NextResponse.json({ ok: false, message: "Missing billId parameter." }, { status: 400 });
  }

  const sb = getFrontDeskServerSupabase();
  const { error } = await sb.from("recurring_bills").delete().eq("id", billId);
  if (error) {
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, message: "Recurring bill removed." });
}
