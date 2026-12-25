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
    const { name, description, monthly_limit } = body as {
      name: string;
      description?: string;
      monthly_limit: number;
    };

    if (!name?.trim()) {
      return NextResponse.json({ ok: false, message: "Category name is required." }, { status: 400 });
    }

    const safeLimit = Math.max(0, Math.round(Number(monthly_limit) || 0));
    const slug = `${name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`;

    const sb = getFrontDeskServerSupabase();
    const { data, error } = await sb
      .from("budget_categories")
      .insert({
        slug,
        name: name.trim(),
        description: description?.trim() || null,
        monthly_limit: safeLimit,
        sort_order: 20,
        is_active: true,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, message: error?.message || "Failed to add category." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      category: { ...data, monthly_limit: Number(data.monthly_limit) || 0 },
      message: `Added category "${name.trim()}" (${safeLimit.toLocaleString()} LKR cap).`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create category.";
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
    const { id, monthly_limit, name, description } = body as {
      id: string;
      monthly_limit: number;
      name?: string;
      description?: string;
    };

    if (!id) {
      return NextResponse.json({ ok: false, message: "Missing category ID." }, { status: 400 });
    }

    const safeLimit = Math.max(0, Math.round(Number(monthly_limit) || 0));
    const sb = getFrontDeskServerSupabase();
    const { error } = await sb
      .from("budget_categories")
      .update({
        monthly_limit: safeLimit,
        ...(name?.trim() ? { name: name.trim() } : {}),
        ...(description !== undefined ? { description: description?.trim() || null } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      message: `Updated monthly budget cap to ${safeLimit.toLocaleString()} LKR.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update budget limit.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
