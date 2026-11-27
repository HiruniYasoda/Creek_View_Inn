/**
 * TypeScript definitions for Creek View Inn Shared Relational Database.
 * Accurately models the live PostgreSQL schema in Supabase (rooms, bookings, site_content).
 */

export interface Room {
  id: string;
  name: string;
  room_code?: string;
  room_number: string;
  floor: string;                  // e.g. 'Ground Floor', 'First Floor'
  room_type: string;              // e.g. 'Family Room', 'Double Room'
  capacity: number;               // Maximum guest capacity
  price_per_night: number;        // Rate in LKR
  description?: string;
  amenities?: string;             // Comma-separated or description
  image_drive_ids?: string[];     // Cloudinary / Unsplash image URLs
  bathroom_image_ids?: string[];
  thumbnail_image_id?: string;
  created_at?: string;
  updated_at?: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  booking_reference?: string;     // Unique alphanumeric human code, e.g. 'CVI-8492'
  guest_name: string;
  guest_email?: string;
  guest_phone: string;
  guest_nic?: string;             // National Identity Card / Passport for bank remark verification
  room_id?: string | null;        // Foreign key referencing rooms(id)
  check_in: string;               // YYYY-MM-DD
  check_out: string;              // YYYY-MM-DD
  guests_count: number;
  special_requests?: string;
  total_price: number;            // Total price in LKR
  status: BookingStatus;          // 'pending' (on hold), 'confirmed' (locked), 'cancelled'
  hold_expires_at?: string;       // ISO timestamp when temporary hold expires
  created_at?: string;

  // Joined relational data
  rooms?: Pick<Room, 'name' | 'room_number' | 'room_type' | 'floor' | 'price_per_night'> | null;
}

export interface SiteContent {
  id: string;                     // e.g. 'hotel_booking_settings', 'announcement_banner', 'bank_details'
  content: Record<string, any>;
  created_at?: string;
  updated_at?: string;
}

export interface BankAccountDetails {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
  branchCode?: string;
  logoUrl?: string;
}

export interface HotelBookingSettings {
  whatsapp_number: string;
  hold_duration_hours: number;
  bank_accounts: BankAccountDetails[];
}
