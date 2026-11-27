import { supabase } from "./supabase";

export interface BankAccountInfo {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
  branchCode?: string;
}

export interface HotelBookingSettings {
  whatsapp_number: string;
  hold_duration_hours: number;
  bank_accounts: BankAccountInfo[];
}

export const DEFAULT_BOOKING_SETTINGS: HotelBookingSettings = {
  whatsapp_number: "+94765235639",
  hold_duration_hours: 5,
  bank_accounts: [
    {
      id: "sampath",
      bankName: "Sampath Bank PLC",
      accountName: "Creek View Inn (Pvt) Ltd",
      accountNumber: "0135 1002 9481",
      branch: "Nuwara Eliya",
      branchCode: "123"
    },
    {
      id: "commercial",
      bankName: "Commercial Bank of Ceylon PLC",
      accountName: "Creek View Inn (Pvt) Ltd",
      accountNumber: "1009 5236 4101",
      branch: "Nuwara Eliya",
      branchCode: "456"
    }
  ]
};

/**
 * Fetch dynamic hotel booking settings from Supabase site_content, or return defaults.
 */
export async function getHotelBookingSettings(): Promise<HotelBookingSettings> {
  try {
    const { data, error } = await supabase
      .from("site_content")
      .select("content")
      .eq("id", "hotel_booking_settings")
      .single();

    if (!error && data?.content) {
      return {
        whatsapp_number: data.content.whatsapp_number || DEFAULT_BOOKING_SETTINGS.whatsapp_number,
        hold_duration_hours: Number(data.content.hold_duration_hours) || DEFAULT_BOOKING_SETTINGS.hold_duration_hours,
        bank_accounts: Array.isArray(data.content.bank_accounts) && data.content.bank_accounts.length > 0
          ? data.content.bank_accounts
          : DEFAULT_BOOKING_SETTINGS.bank_accounts
      };
    }
  } catch (err) {
    console.warn("Could not load hotel_booking_settings, using defaults.", err);
  }

  return DEFAULT_BOOKING_SETTINGS;
}

/**
 * Save updated hotel booking settings (WhatsApp number, hold hours, bank info) to Supabase.
 */
export async function saveHotelBookingSettings(settings: Partial<HotelBookingSettings>): Promise<{ success: boolean; error?: string }> {
  try {
    const current = await getHotelBookingSettings();
    const updated: HotelBookingSettings = {
      ...current,
      ...settings
    };

    const { error } = await supabase
      .from("site_content")
      .upsert({
        id: "hotel_booking_settings",
        content: updated,
        updated_at: new Date().toISOString()
      });

    if (error) throw error;
    return { success: true };
  } catch (err: any) {
    console.error("Error saving hotel booking settings:", err);
    return { success: false, error: err.message || "Failed to save settings." };
  }
}

/**
 * Generates an official, human-friendly booking reference like CVI-7842
 */
export function generateBookingReference(): string {
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `CVI-${randomNum}`;
}

/**
 * Calculates hold expiry ISO string based on duration hours
 */
export function calculateHoldExpiryDate(hours: number = 5): string {
  const expiry = new Date();
  expiry.setHours(expiry.getHours() + hours);
  return expiry.toISOString();
}

/**
 * Builds standard pre-filled WhatsApp link for receipt submission
 */
export function buildWhatsAppReceiptLink(
  whatsappNumber: string,
  reference: string,
  roomsDescription: string,
  guestNic: string
): string {
  const cleanNumber = whatsappNumber.replace(/[^0-9]/g, "");
  const message = `Hello Creek View Inn, I have reserved ${roomsDescription} (Ref: ${reference}). My NIC/Passport: ${guestNic || "N/A"}. Here is my bank transfer receipt.`;
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}
