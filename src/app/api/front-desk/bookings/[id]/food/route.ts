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
    const { food_code, item_name, meal_category, room_label, quantity, unit_price } = body as {
      food_code?: string;
      item_name: string;
      meal_category: "Breakfast" | "Lunch" | "Dinner" | "Beverage";
      room_label: string;
      quantity: number;
      unit_price: number;
    };

    if (!item_name?.trim() || !room_label?.trim()) {
      return NextResponse.json(
        { ok: false, message: "Food item name and room label are required." },
        { status: 400 }
      );
    }

    const sb = getFrontDeskServerSupabase();
    const safeQty = Math.max(1, Math.round(Number(quantity) || 1));
    const safeUnitPrice = Math.max(0, Number(unit_price) || 0);

    // Resolve optional relational room_id & menu_item_id FKs
    const { data: roomRow } = await sb
      .from("rooms")
      .select("id")
      .eq("name", room_label.trim())
      .maybeSingle();

    const { data, error } = await sb
      .from("booking_food_orders")
      .insert({
        booking_id: id,
        room_id: roomRow?.id || null,
        food_code: food_code?.trim() || "MENU",
        item_name: item_name.trim(),
        meal_category: meal_category || "Dinner",
        room_label: room_label.trim(),
        quantity: safeQty,
        unit_price: safeUnitPrice,
        ordered_by: auth.actorLabel,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, message: error?.message || "Failed to add food order." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      item: data,
      message: `Added ${safeQty} × ${item_name.trim()} (${room_label.trim()}) to folio.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save food order.";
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
  const foodId = req.nextUrl.searchParams.get("foodId");
  if (!foodId) {
    return NextResponse.json({ ok: false, message: "Missing foodId parameter." }, { status: 400 });
  }

  const sb = getFrontDeskServerSupabase();
  const { error } = await sb
    .from("booking_food_orders")
    .delete()
    .eq("id", foodId)
    .eq("booking_id", id);

  if (error) {
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    message: "Removed food item from stay folio.",
  });
}
