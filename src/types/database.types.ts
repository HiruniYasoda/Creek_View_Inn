/**
 * TypeScript definitions for Creek View Inn's Supabase Database tables.
 * These types match the PostgreSQL relational schema in Supabase.
 */

export interface Room {
  id: string;
  room_number: string;
  name: string;
  type: 'Single' | 'Double' | 'Suite' | 'Deluxe' | 'Creek View Villa';
  price_per_night: number;
  capacity: number;
  amenities: string[];
  image_urls: string[];
  description: string;
  is_available: boolean;
  created_at?: string;
}

export interface Guest {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  created_at?: string;
}

export interface Booking {
  id: string;
  room_id: string;
  guest_id: string;
  check_in_date: string; // ISO date string (YYYY-MM-DD)
  check_out_date: string; // ISO date string (YYYY-MM-DD)
  total_nights: number;
  total_price: number;
  status: 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';
  special_requests?: string;
  created_at?: string;
  // Joined relations
  room?: Room;
  guest?: Guest;
}
