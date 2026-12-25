import { NextRequest, NextResponse } from "next/server";
import { getFrontDeskServerSupabase, verifyFrontDeskStaffSession } from "@/lib/frontDeskAuth";
import { DEFAULT_BOOKING_SETTINGS, type HotelBookingSettings } from "@/lib/bookingSettings";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest) {
  const auth = await verifyFrontDeskStaffSession();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, message: "Unauthorized staff session." }, { status: 401 });
  }

  try {
    const partial = (await req.json()) as Partial<HotelBookingSettings>;
    const sb = getFrontDeskServerSupabase();

    const { data: existing } = await sb
      .from("site_content")
      .select("content")
      .eq("id", "hotel_booking_settings")
      .maybeSingle();

    const merged: HotelBookingSettings = {
      ...DEFAULT_BOOKING_SETTINGS,
      ...((existing?.content as Partial<HotelBookingSettings> | null) ?? {}),
      ...partial,
    };

    const { error } = await sb
      .from("site_content")
      .upsert({
        id: "hotel_booking_settings",
        content: merged,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      settings: merged,
      message: "Booking & Front Desk rules saved to Supabase.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save booking settings.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
