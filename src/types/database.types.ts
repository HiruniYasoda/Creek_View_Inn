/**
 * TypeScript definitions for Creek View Inn Hospitality & Vehicle Rental Management System.
 * Matches the PostgreSQL relational schema in Supabase.
 */

export interface Guest {
  id: string;
  nic: string;                    // National Identity Card / Passport
  full_name: string;
  phone: string;
  email?: string;
  address?: string;
  vehicle_numbers?: string[];     // License plate numbers registered to the guest
  created_at?: string;
}

export interface Room {
  id: string;
  room_number: string;
  name: string;
  floor: string;                  // 'Ground Floor', '1st Floor', '2nd Floor'
  room_price: number;             // Price per night
  capacity: number;               // Number of guests
  facilities: string[];           // Amenities / Facilities
  image_urls?: string[];
  description?: string;
  is_available: boolean;
  created_at?: string;
}

export type MealTime = 'Breakfast' | 'Lunch' | 'Dinner' | 'All Day' | 'Beverage';

export interface Food {
  id: string;
  food_code: string;              // e.g. 'BF-01', 'LN-02'
  food_name: string;
  price: number;
  available_for: MealTime;
  is_available: boolean;
  created_at?: string;
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';

export interface Booking {
  id: string;
  booking_number: string;         // Human-friendly reference: 'BK-2026-001'
  guest_id: string;
  check_in_date: string;          // YYYY-MM-DD
  check_in_time: string;          // HH:mm:ss
  check_out_date: string;         // YYYY-MM-DD
  check_out_time: string;         // HH:mm:ss
  number_of_adults: number;
  number_of_children: number;
  province?: string;              // Travel origin province
  district?: string;              // Travel origin district
  advance_payment: number;
  total_room_cost: number;
  total_food_cost: number;
  final_amount: number;           // (room_cost + food_cost) - advance_payment
  status: BookingStatus;
  notes?: string;                 // Special notes / requests
  created_at?: string;

  // Populated relations
  guest?: Guest;
  booked_rooms?: BookingRoom[];
  food_orders?: BookingFoodOrder[];
  vehicle_rentals?: VehicleRental[];
}

// Junction table: uses composite key (booking_id, room_id)
export interface BookingRoom {
  booking_id: string;
  room_id: string;
  price_per_night: number;
  created_at?: string;
  room?: Room;
}

export interface BookingFoodOrder {
  id: string;
  booking_id: string;             // Maps to overall booking bill
  room_id: string;                // Specific room for delivery
  food_id: string;
  quantity: number;
  unit_price: number;
  order_time?: string;
  room?: Room;
  food?: Food;
}

// ==========================================
// VEHICLE RENTAL SYSTEM TYPES
// ==========================================

export interface Vehicle {
  id: string;
  vehicle_number: string;         // Plate: 'WP-CAB-1234'
  model_name: string;             // 'Toyota Prius', 'KDH Van'
  cost_per_hour: number;
  cost_per_day: number;
  number_of_passengers: number;
  provide_driver: boolean;
  is_available: boolean;
  created_at?: string;
}

export interface RentalCustomer {
  id: string;
  nic_or_passport: string;
  full_name: string;
  phone: string;
  email?: string;
  address?: string;
  driving_license_number?: string;
  emergency_contact_phone?: string;
  created_at?: string;
}

export type RentalType = 'HOURLY' | 'DAILY';
export type RentalStatus = 'BOOKED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface VehicleRental {
  id: string;
  rental_number: string;          // 'VR-2026-001'
  vehicle_id: string;
  booking_id?: string | null;     // Non-null if booked by an in-house hotel guest
  rental_customer_id?: string | null; // Non-null if rented by a stranger/external customer
  rental_type: RentalType;
  start_time: string;
  end_time: string;
  duration: number;               // In hours or days
  rate_applied: number;
  with_driver: boolean;
  driver_fee: number;
  advance_payment: number;
  total_cost: number;
  status: RentalStatus;
  notes?: string;
  created_at?: string;

  // Populated relations
  vehicle?: Vehicle;
  booking?: Booking;
  rental_customer?: RentalCustomer;
}
