/**
 * TypeScript definitions for Creek View Inn Shared Relational Database.
 * Models live PostgreSQL tables in Supabase (rooms, bookings, booking_rooms,
 * booking_payments, booking_food_orders, booking_additional_charges, restaurant_menu,
 * vehicles, vehicle_bookings, front_desk_notifications, push_subscriptions, site_content).
 */

export interface Room {
  id: string;
  name: string;
  room_code?: string;
  room_number: string;
  floor: string;
  room_type: string;
  capacity: number;
  price_per_night: number;
  description?: string | null;
  amenities?: string | string[] | null;
  image_drive_ids?: string[] | null;
  bathroom_image_ids?: string[] | null;
  thumbnail_image_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "checked_in"
  | "checked_out"
  | "cancelled";

export interface Booking {
  id: string;
  booking_reference?: string | null;
  guest_name: string;
  guest_email?: string | null;
  guest_phone: string;
  guest_nic?: string | null;
  guest_address?: string | null;
  room_id?: string | null;
  check_in: string;
  check_out: string;
  check_in_time?: string | null;
  check_out_time?: string | null;
  nights?: number | null;
  guests_count: number;
  adults_count?: number | null;
  children_count?: number | null;
  special_requests?: string | null;
  total_price: number;
  status: BookingStatus;
  nic_verified?: boolean | null;
  payment_settled?: boolean | null;
  auto_expired?: boolean | null;
  expired_reason?: string | null;
  hold_expires_at?: string | null;
  source?: string | null;
  created_at?: string;

  // Joined relational data
  rooms?: Pick<Room, "name" | "room_number" | "room_type" | "floor" | "price_per_night"> | null;
}

export interface BookingRoomRow {
  booking_id: string;
  room_id: string;
  room_label: string;
  price_per_night: number;
  created_at?: string;
}

export interface BookingPaymentRow {
  id: string;
  booking_id: string;
  paid_at: string;
  method: string;
  reference_no?: string | null;
  amount: number;
  verified_by: string;
  status: "Completed" | "Pending" | "Voided";
  created_at?: string;
}

export interface BookingFoodOrderRow {
  id: string;
  booking_id: string;
  room_id?: string | null;
  room_label: string;
  menu_item_id?: string | null;
  food_code: string;
  item_name: string;
  meal_category: "Breakfast" | "Lunch" | "Dinner" | "Beverage" | "All Day";
  quantity: number;
  unit_price: number;
  ordered_by?: string | null;
  ordered_at: string;
}

export interface BookingAdditionalChargeRow {
  id: string;
  booking_id: string;
  room_id?: string | null;
  room_label: string;
  reference: string;
  amount: number;
  added_by?: string | null;
  added_at: string;
}

export interface RestaurantMenuRow {
  id: string;
  name: string;
  description?: string | null;
  price: string | number;
  category: string;
  portion?: string | null;
  included?: string | null;
  sub_category?: string | null;
  display_order?: number | null;
}

export interface VehicleRow {
  id: string;
  name: string;
  type: string;
  passengers: number;
  transmission?: string | null;
  fuel?: string | null;
  price_per_day: number;
  vehicle_number?: string | null;
  cost_per_hour?: number | null;
  driver_fee_per_day?: number | null;
  count?: number | null;
  with_driver?: boolean | null;
  display_order?: number | null;
}

export interface VehicleBookingRow {
  id: string;
  rental_number?: string | null;
  booking_id?: string | null;
  booking_reference?: string | null;
  room_label?: string | null;
  customer_type?: "in_house_booking" | "external_walk_in" | null;
  customer_name: string;
  customer_email?: string | null;
  customer_phone: string;
  customer_nic?: string | null;
  vehicle_id?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  driver_option?: string | null;
  rental_type?: "HOURLY" | "DAILY" | null;
  duration_label?: string | null;
  with_driver?: boolean | null;
  pickup_at?: string | null;
  return_at?: string | null;
  total_price?: number | null;
  total_cost?: number | null;
  nic_verified?: boolean | null;
  payment_settled?: boolean | null;
  status: string;
  notes?: string | null;
  created_at?: string;
}

export interface FrontDeskNotificationRow {
  id: string;
  title: string;
  message: string;
  severity: "success" | "warning" | "error" | "whatsapp";
  source: "whatsapp_bot" | "front_desk" | "system";
  booking_reference?: string | null;
  href?: string | null;
  read: boolean;
  created_at: string;
}

export interface SiteContent {
  id: string;
  content: Record<string, unknown>;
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

export type FinancePaymentMethod = "Cash" | "Card" | "Bank Transfer";

export interface BudgetCategoryRow {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  monthly_limit: number;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface HotelExpenseRow {
  id: string;
  expense_date: string;
  category_id?: string | null;
  category_name: string;
  vendor_payee: string;
  amount: number;
  payment_method: FinancePaymentMethod;
  source: "petty_cash" | "direct_payment";
  note?: string | null;
  receipt_ref?: string | null;
  recorded_by: string;
  created_at: string;
}

export interface RecurringBillRow {
  id: string;
  title: string;
  category_id?: string | null;
  category_name: string;
  vendor_payee: string;
  default_amount: number;
  frequency: "Monthly" | "Quarterly" | "Annual";
  due_day: number;
  next_due_date: string;
  payment_method: FinancePaymentMethod;
  last_paid_at?: string | null;
  is_active: boolean;
  created_at?: string;
}

export interface PettyCashShiftRow {
  id: string;
  shift_date: string;
  opening_float: number;
  cash_collected: number;
  cash_expenses: number;
  expected_cash: number;
  actual_counted_cash?: number | null;
  variance?: number | null;
  status: "open" | "closed";
  opened_by: string;
  closed_by?: string | null;
  notes?: string | null;
  opened_at: string;
  closed_at?: string | null;
}
