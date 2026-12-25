/**
 * Front-end UI types and preview fixtures for the Creek View Inn Front Desk Portal.
 * These structures align with the shared Supabase schema so backend queries can be wired
 * directly once the front-end UI is confirmed.
 */

export type RoomLiveStatus = "available" | "pending_hold" | "occupied";

export interface FrontDeskRoomItem {
  id: string;
  room_number: string;
  name: string;
  room_type: "Double Room" | "Family Room";
  floor: string;
  capacity: number;
  price_per_night: number;
  facilities: string[];
  live_status: RoomLiveStatus;
  current_guest?: string;
  current_ref?: string;
}

export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "checked_in"
  | "cancelled"
  | "checked_out";

export interface ManualBookPayload {
  roomIds: string[];
  guestName: string;
  guestNic: string;
  guestPhone: string;
  guestEmail?: string;
  checkIn: string;
  checkOut: string;
  guestsCount?: number;
  paidAmount?: number;
  paymentMethod?: "Cash" | "Card" | "Bank Transfer";
  specialRequests?: string;
  actionType: "hold" | "book";
  paymentCollected?: boolean;
}

export interface PaymentCompletionRecord {
  id: string;
  paid_at: string;
  method: string;
  reference_no: string;
  amount: number;
  verified_by: string;
  status: "Completed" | "Pending" | "Voided";
}

export interface FoodOrderHistoryItem {
  id: string;
  food_code: string;
  item_name: string;
  meal_category: "Breakfast" | "Lunch" | "Dinner" | "Beverage" | "All Day";
  room_label: string;
  quantity: number;
  unit_price: number;
  ordered_at: string;
}

export interface VehicleReservationHistoryItem {
  id: string;
  vehicle_number: string;
  model_name: string;
  rental_type: "Hourly" | "Daily";
  duration_label: string;
  with_driver: boolean;
  pickup_at: string;
  return_at: string;
  total_cost: number;
  room_label?: string;
  status: "Completed" | "Active" | "Reserved" | "Cancelled";
}

export interface AdditionalChargeItem {
  id: string;
  room_label: string;
  reference: string;
  amount: number;
  added_at: string;
}

export interface FoodPortionOption {
  label: string;
  price: number;
}

export interface FrontDeskMenuCatalogItem {
  id: string;
  food_code: string;
  name: string;
  meal_category: "Breakfast" | "Lunch" | "Dinner" | "Beverage";
  sub_category: string;
  portions: FoodPortionOption[];
}

export interface FrontDeskFleetVehicleItem {
  id: string;
  vehicle_number: string;
  model_name: string;
  cost_per_hour: number;
  cost_per_day: number;
  driver_fee_per_day: number;
  number_of_passengers: number;
  provide_driver: boolean;
}

export type VehicleRequestQueueStatus =
  | "awaiting"
  | "confirmed"
  | "active"
  | "completed"
  | "cancelled";

export interface FrontDeskVehicleRequestItem {
  id: string;
  rental_number: string;
  customer_type: "in_house_booking" | "external_walk_in";
  booking_reference?: string;
  customer_name: string;
  customer_nic: string;
  customer_phone: string;
  room_label?: string;
  vehicle_number: string;
  model_name: string;
  rental_type: "HOURLY" | "DAILY";
  duration_label: string;
  with_driver: boolean;
  pickup_at: string;
  return_at: string;
  total_cost: number;
  status: VehicleRequestQueueStatus;
  notes?: string;
  nic_verified?: boolean;
  payment_settled?: boolean;
}

export interface CreateVehicleRequestPayload {
  customer_type: "in_house_booking" | "external_walk_in";
  booking_reference?: string;
  room_label?: string;
  customer_name: string;
  customer_nic: string;
  customer_phone: string;
  vehicle_number: string;
  model_name: string;
  rental_type: "HOURLY" | "DAILY";
  duration_label: string;
  with_driver: boolean;
  pickup_at: string;
  return_at: string;
  total_cost: number;
  notes?: string;
  confirmImmediately?: boolean;
  paymentCollected?: boolean;
}

export interface FrontDeskReservationItem {
  id: string;
  booking_reference: string;
  guest_name: string;
  guest_nic: string;
  guest_phone: string;
  guest_email: string;
  guest_address?: string;
  room_ids: string[];
  room_labels: string[];
  check_in: string;
  check_out: string;
  check_in_time?: string;
  check_out_time?: string;
  nights: number;
  guests_count: number;
  adults_count?: number;
  children_count?: number;
  total_price: number;
  status: ReservationStatus;
  special_requests?: string;
  /** Offset in minutes from initial client load for clean UI countdown previews */
  hold_minutes_remaining?: number;
  /** True when the 5-hour timer lapsed and the system automatically freed the rooms */
  auto_expired?: boolean;
  /** Human-readable system release explanation shown in Expired Requests drawer */
  expired_reason?: string;
  /** Detailed legal / audit history sub-records attached to the stay */
  payment_records?: PaymentCompletionRecord[];
  food_orders?: FoodOrderHistoryItem[];
  vehicle_reservations?: VehicleReservationHistoryItem[];
  additional_charges?: AdditionalChargeItem[];
  /** True once arrival officer has scanned/verified physical NIC or Passport at reception */
  nic_verified?: boolean;
  /** Explicit payment settlement flag; false when confirmed without collecting money */
  payment_settled?: boolean;
}

export interface FrontDeskSettingsPreview {
  whatsapp_number: string;
  hold_duration_hours: number;
}

export type NotificationSeverity = "success" | "warning" | "error" | "whatsapp";

export interface FrontDeskNotificationItem {
  id: string;
  title: string;
  message: string;
  severity: NotificationSeverity;
  source: "whatsapp_bot" | "front_desk" | "system";
  booking_reference?: string;
  href?: string;
  created_at: string;
  read: boolean;
}

// Default hotel booking settings shown in UI until connected to live site_content row
export const DEFAULT_FRONT_DESK_SETTINGS: FrontDeskSettingsPreview = {
  whatsapp_number: "+94765235639",
  hold_duration_hours: 5,
};

// Preview suite inventory matching the 8 real Creek View Inn rooms (Rooms 03 - 10)
export const PREVIEW_FRONT_DESK_ROOMS: FrontDeskRoomItem[] = [
  {
    id: "room-03",
    room_number: "03",
    name: "Room 03",
    room_type: "Family Room",
    floor: "Ground Floor",
    capacity: 4,
    price_per_night: 4000,
    facilities: ["Hot Water", "LED TV", "Ensuite Bath", "Mountain Breeze"],
    live_status: "pending_hold",
    current_guest: "Kasun Perera",
    current_ref: "CVI-8492",
  },
  {
    id: "room-04",
    room_number: "04",
    name: "Room 04",
    room_type: "Double Room",
    floor: "First Floor",
    capacity: 2,
    price_per_night: 6000,
    facilities: ["Hot Water", "LED TV", "Kettle", "Private Balcony"],
    live_status: "pending_hold",
    current_guest: "Kasun Perera",
    current_ref: "CVI-8492",
  },
  {
    id: "room-05",
    room_number: "05",
    name: "Room 05",
    room_type: "Family Room",
    floor: "First Floor",
    capacity: 4,
    price_per_night: 10000,
    facilities: ["Hot Water", "LED TV", "Kettle", "Private Balcony"],
    live_status: "occupied",
    current_guest: "Nimali Fernando",
    current_ref: "CVI-7910",
  },
  {
    id: "room-06",
    room_number: "06",
    name: "Room 06",
    room_type: "Double Room",
    floor: "First Floor",
    capacity: 2,
    price_per_night: 6500,
    facilities: ["Hot Water", "LED TV", "Kettle", "Private Balcony"],
    live_status: "available",
  },
  {
    id: "room-07",
    room_number: "07",
    name: "Room 07",
    room_type: "Double Room",
    floor: "First Floor",
    capacity: 2,
    price_per_night: 7000,
    facilities: ["Hot Water", "LED TV", "Kettle", "Private Balcony"],
    live_status: "pending_hold",
    current_guest: "Tharushi Wickramasinghe",
    current_ref: "CVI-8514",
  },
  {
    id: "room-08",
    room_number: "08",
    name: "Room 08",
    room_type: "Family Room",
    floor: "First Floor",
    capacity: 4,
    price_per_night: 8000,
    facilities: ["Hot Water", "LED TV", "Kettle", "Private Balcony"],
    live_status: "occupied",
    current_guest: "David Miller",
    current_ref: "CVI-8104",
  },
  {
    id: "room-09",
    room_number: "09",
    name: "Room 09",
    room_type: "Family Room",
    floor: "Second Floor",
    capacity: 4,
    price_per_night: 9000,
    facilities: ["Hot Water", "LED TV", "Kettle", "Scenic Highland Window"],
    live_status: "pending_hold",
    current_guest: "Tharushi Wickramasinghe",
    current_ref: "CVI-8514",
  },
  {
    id: "room-10",
    room_number: "10",
    name: "Room 10",
    room_type: "Double Room",
    floor: "Second Floor",
    capacity: 2,
    price_per_night: 7000,
    facilities: ["Hot Water", "LED TV", "Kettle", "Quiet Top Floor"],
    live_status: "available",
  },
];

// Preview reservation queue covering active holds, confirmed stays, and expired/cancelled records
export const PREVIEW_RESERVATIONS: FrontDeskReservationItem[] = [
  {
    id: "res-1",
    booking_reference: "CVI-8492",
    guest_name: "Kasun Perera",
    guest_nic: "199412304567",
    guest_phone: "+94771234567",
    guest_email: "kasun.p@example.com",
    guest_address: "42 Temple Road, Maharagama, Colombo",
    room_ids: ["room-03", "room-04"],
    room_labels: ["Room 03", "Room 04"],
    check_in: "2026-12-03",
    check_out: "2026-12-05",
    check_in_time: "14:00",
    check_out_time: "11:00",
    nights: 2,
    guests_count: 5,
    adults_count: 3,
    children_count: 2,
    total_price: 41000,
    status: "pending",
    special_requests: "Early check-in if ready, bank ref entered with NIC",
    hold_minutes_remaining: 265,
    payment_records: [
      {
        id: "pay-1",
        paid_at: "2026-12-03 10:15",
        method: "Bank Transfer (Commercial Bank)",
        reference_no: "199412304567",
        amount: 20500,
        verified_by: "Pending Front Desk Check",
        status: "Pending",
      },
    ],
    food_orders: [
      {
        id: "fd-1",
        food_code: "BF-01",
        item_name: "Sri Lankan Traditional Breakfast Platter",
        meal_category: "Breakfast",
        room_label: "Room 03",
        quantity: 3,
        unit_price: 1500,
        ordered_at: "Pre-ordered for 2026-12-04 08:00",
      },
    ],
    vehicle_reservations: [
      {
        id: "vh-1",
        vehicle_number: "WP-CAD-4418",
        model_name: "KDH Luxury Van",
        rental_type: "Daily",
        duration_label: "1 Day (Horton Plains Tour)",
        with_driver: true,
        pickup_at: "2026-12-04 05:30",
        return_at: "2026-12-04 16:00",
        total_cost: 15500,
        status: "Reserved",
      },
    ],
  },
  {
    id: "res-2",
    booking_reference: "CVI-8501",
    guest_name: "Dilshan Silva",
    guest_nic: "962451890V",
    guest_phone: "+94719876543",
    guest_email: "dilshan.s@example.com",
    guest_address: "18/B Peradeniya Road, Kandy",
    room_ids: ["room-03"],
    room_labels: ["Room 03"],
    check_in: "2026-12-04",
    check_out: "2026-12-06",
    check_in_time: "14:00",
    check_out_time: "11:00",
    nights: 2,
    guests_count: 4,
    adults_count: 4,
    children_count: 0,
    total_price: 24000,
    status: "pending",
    special_requests: "Paid via Sampath online transfer, phone used as remark",
    hold_minutes_remaining: 42,
    payment_records: [
      {
        id: "pay-2",
        paid_at: "2026-12-04 09:40",
        method: "Sampath Vishwa Online Transfer",
        reference_no: "+94719876543",
        amount: 24000,
        verified_by: "Awaiting Verification",
        status: "Pending",
      },
    ],
    food_orders: [],
    vehicle_reservations: [],
  },
  {
    id: "res-6",
    booking_reference: "CVI-8514",
    guest_name: "Tharushi Wickramasinghe",
    guest_nic: "986140552V",
    guest_phone: "+94778899001",
    guest_email: "tharushi.w@example.com",
    guest_address: "77 Flower Road, Colombo 07",
    room_ids: ["room-07", "room-09"],
    room_labels: ["Room 07", "Room 09"],
    check_in: "2026-12-05",
    check_out: "2026-12-07",
    check_in_time: "14:00",
    check_out_time: "11:00",
    nights: 2,
    guests_count: 4,
    adults_count: 2,
    children_count: 2,
    total_price: 35000,
    status: "pending",
    special_requests: "Family trip, bank slip sent via WhatsApp",
    hold_minutes_remaining: 175,
    payment_records: [
      {
        id: "pay-6",
        paid_at: "2026-12-04 11:20",
        method: "WhatsApp Deposit Slip (BOC)",
        reference_no: "986140552V",
        amount: 17500,
        verified_by: "Pending Slip Match",
        status: "Pending",
      },
    ],
    food_orders: [
      {
        id: "fd-6a",
        food_code: "DN-02",
        item_name: "Creek Grill BBQ Chicken Platter",
        meal_category: "Dinner",
        room_label: "Room 07",
        quantity: 2,
        unit_price: 3200,
        ordered_at: "Pre-ordered for 2026-12-05 19:30",
      },
    ],
    vehicle_reservations: [],
  },
  {
    id: "res-3",
    booking_reference: "CVI-8310",
    guest_name: "Amaya Jayawardena",
    guest_nic: "916782341V",
    guest_phone: "+94764443322",
    guest_email: "amaya.j@example.com",
    guest_address: "105 Galle Road, Mount Lavinia",
    room_ids: ["room-06"],
    room_labels: ["Room 06"],
    check_in: "2026-12-02",
    check_out: "2026-12-03",
    check_in_time: "14:00",
    check_out_time: "11:00",
    nights: 1,
    guests_count: 2,
    adults_count: 2,
    children_count: 0,
    total_price: 8500,
    status: "cancelled",
    auto_expired: true,
    expired_reason: "Auto-removed after 5 hours without payment · Room 06 freed",
    special_requests: "No receipt received within 5h window",
    payment_records: [],
    food_orders: [],
    vehicle_reservations: [],
  },
  {
    id: "res-7",
    booking_reference: "CVI-8295",
    guest_name: "Rohan De Silva",
    guest_nic: "198904512388",
    guest_phone: "+94712223344",
    guest_email: "rohan.ds@example.com",
    guest_address: "29 Hill Street, Dehiwala",
    room_ids: ["room-06", "room-10"],
    room_labels: ["Room 06", "Room 10"],
    check_in: "2026-12-03",
    check_out: "2026-12-05",
    check_in_time: "14:00",
    check_out_time: "11:00",
    nights: 2,
    guests_count: 6,
    adults_count: 4,
    children_count: 2,
    total_price: 43000,
    status: "cancelled",
    auto_expired: true,
    expired_reason: "Auto-removed after 5 hours without payment · Rooms 06, 10 freed",
    special_requests: "Pending hold timed out automatically",
    payment_records: [],
    food_orders: [],
    vehicle_reservations: [],
  },
  {
    id: "res-4",
    booking_reference: "CVI-7910",
    guest_name: "Nimali Fernando",
    guest_nic: "885120987V",
    guest_phone: "+94775551234",
    guest_email: "nimali.f@example.com",
    guest_address: "14 Lake Crescent, Kurunegala",
    room_ids: ["room-05"],
    room_labels: ["Room 05"],
    check_in: "2026-12-01",
    check_out: "2026-12-03",
    check_in_time: "13:30",
    check_out_time: "11:00",
    nights: 2,
    guests_count: 3,
    adults_count: 2,
    children_count: 1,
    total_price: 20000,
    status: "checked_in",
    special_requests: "Heater requested in room",
    payment_records: [
      {
        id: "pay-4a",
        paid_at: "2026-11-30 16:45",
        method: "Bank Transfer (Commercial Bank)",
        reference_no: "885120987V",
        amount: 20000,
        verified_by: "Front Desk Officer",
        status: "Completed",
      },
    ],
    food_orders: [
      {
        id: "fd-4a",
        food_code: "BF-01",
        item_name: "Sri Lankan String Hoppers & Curry",
        meal_category: "Breakfast",
        room_label: "Room 05",
        quantity: 3,
        unit_price: 1200,
        ordered_at: "2026-12-02 08:15",
      },
      {
        id: "fd-4b",
        food_code: "DN-04",
        item_name: "Hot Pot Vegetable Rice & Devilled Chicken",
        meal_category: "Dinner",
        room_label: "Room 05",
        quantity: 2,
        unit_price: 2250,
        ordered_at: "2026-12-02 19:45",
      },
      {
        id: "fd-4c",
        food_code: "BV-02",
        item_name: "Ceylon Ginger Tea Pot",
        meal_category: "Beverage",
        room_label: "Room 05",
        quantity: 2,
        unit_price: 750,
        ordered_at: "2026-12-02 16:30",
      },
    ],
    vehicle_reservations: [
      {
        id: "vh-4a",
        vehicle_number: "CP-CAA-7721",
        model_name: "Toyota Prius Hybrid",
        rental_type: "Daily",
        duration_label: "1 Day (Gregory Lake & Ambewela)",
        with_driver: true,
        pickup_at: "2026-12-02 09:00",
        return_at: "2026-12-02 17:30",
        total_cost: 9500,
        status: "Completed",
      },
    ],
  },
  {
    id: "res-5",
    booking_reference: "CVI-8104",
    guest_name: "David Miller",
    guest_nic: "P89421045",
    guest_phone: "+447700900123",
    guest_email: "d.miller@example.co.uk",
    guest_address: "18 Kensington Gardens, London, UK (Passport Verified)",
    room_ids: ["room-08"],
    room_labels: ["Room 08"],
    check_in: "2026-12-01",
    check_out: "2026-12-02",
    check_in_time: "14:15",
    check_out_time: "10:45",
    nights: 1,
    guests_count: 4,
    adults_count: 4,
    children_count: 0,
    total_price: 8000,
    status: "confirmed",
    payment_records: [
      {
        id: "pay-5a",
        paid_at: "2026-12-01 14:15",
        method: "Card Terminal (Visa)",
        reference_no: "AUTH-810499",
        amount: 8000,
        verified_by: "Front Desk Officer",
        status: "Completed",
      },
    ],
    food_orders: [
      {
        id: "fd-5a",
        food_code: "LN-03",
        item_name: "Club Sandwich Deluxe & Fresh Lime",
        meal_category: "Lunch",
        room_label: "Room 08",
        quantity: 4,
        unit_price: 2100,
        ordered_at: "2026-12-01 15:10",
      },
    ],
    vehicle_reservations: [
      {
        id: "vh-5a",
        vehicle_number: "CP-ABA-3390",
        model_name: "Bajaj RE Tuk Tuk",
        rental_type: "Hourly",
        duration_label: "4 Hours (Tea Factory Excursion)",
        with_driver: true,
        pickup_at: "2026-12-01 15:30",
        return_at: "2026-12-01 19:30",
        total_cost: 3200,
        status: "Completed",
      },
    ],
  },
  {
    id: "res-8",
    booking_reference: "CVI-8112",
    guest_name: "Sandun Bandara",
    guest_nic: "199208415233",
    guest_phone: "+94773344556",
    guest_email: "sandun.b@example.com",
    guest_address: "31 Peradeniya Junction, Kandy",
    room_ids: ["room-10"],
    room_labels: ["Room 10"],
    check_in: "2026-12-26",
    check_out: "2026-12-27",
    check_in_time: "14:00",
    check_out_time: "11:00",
    nights: 1,
    guests_count: 2,
    adults_count: 2,
    children_count: 0,
    total_price: 7000,
    status: "confirmed",
    payment_settled: false,
    special_requests: "Pay-on-arrival confirmed booking (No advance payment collected yet)",
    payment_records: [],
    food_orders: [],
    vehicle_reservations: [],
  },
];

/**
 * Shared conflict detector comparing a target reservation against all active confirmed
 * and pending holds for overlapping room IDs and overlapping stay dates.
 */
export function findOrderConflicts(
  target: FrontDeskReservationItem,
  allOrders: FrontDeskReservationItem[]
) {
  const competingHolds: FrontDeskReservationItem[] = [];
  const confirmedConflicts: FrontDeskReservationItem[] = [];

  allOrders.forEach((other) => {
    if (other.id === target.id || other.status === "cancelled" || other.status === "checked_out") {
      return;
    }

    const datesOverlap = target.check_in < other.check_out && target.check_out > other.check_in;
    if (!datesOverlap) return;

    const roomsOverlap = target.room_ids.some((rid) => other.room_ids.includes(rid));
    if (!roomsOverlap) return;

    if (other.status === "confirmed" || other.status === "checked_in") {
      confirmedConflicts.push(other);
    } else if (other.status === "pending") {
      competingHolds.push(other);
    }
  });

  return { competingHolds, confirmedConflicts };
}

// Preview Front Desk vehicle rental queue (linked in-house guests + external walk-in requests)
export const PREVIEW_VEHICLE_REQUESTS: FrontDeskVehicleRequestItem[] = [
  {
    id: "vr-req-1",
    rental_number: "VR-2026-104",
    customer_type: "in_house_booking",
    booking_reference: "CVI-8492",
    customer_name: "Kasun Perera",
    customer_nic: "199412304567",
    customer_phone: "+94771234567",
    room_label: "Room 03 & Room 04",
    vehicle_number: "WP-CAD-4418",
    model_name: "KDH Luxury Van",
    rental_type: "DAILY",
    duration_label: "1 Day (Horton Plains Tour)",
    with_driver: true,
    pickup_at: "2026-12-04 05:30",
    return_at: "2026-12-04 16:00",
    total_cost: 15500,
    status: "awaiting",
    payment_settled: false,
    notes: "Early morning sunrise departure · Driver confirmation requested",
  },
  {
    id: "vr-req-2",
    rental_number: "VR-2026-105",
    customer_type: "external_walk_in",
    customer_name: "Ruvindu Gamage",
    customer_nic: "931180442V",
    customer_phone: "+94769911220",
    vehicle_number: "CP-CAA-7721",
    model_name: "Toyota Prius Hybrid",
    rental_type: "DAILY",
    duration_label: "2 Days (Nuwara Eliya Sightseeing)",
    with_driver: false,
    pickup_at: "2026-12-05 09:00",
    return_at: "2026-12-07 09:00",
    total_cost: 19000,
    status: "awaiting",
    payment_settled: false,
    notes: "Driving license copy verified at desk · Awaiting deposit slip",
  },
  {
    id: "vr-req-3",
    rental_number: "VR-2026-101",
    customer_type: "in_house_booking",
    booking_reference: "CVI-7910",
    customer_name: "Nimali Fernando",
    customer_nic: "885120987V",
    customer_phone: "+94775551234",
    room_label: "Room 05",
    vehicle_number: "CP-ABA-3390",
    model_name: "Bajaj RE Tuk Tuk",
    rental_type: "HOURLY",
    duration_label: "3 Hours (Evening Town Visit)",
    with_driver: true,
    pickup_at: "2026-12-02 15:00",
    return_at: "2026-12-02 18:00",
    total_cost: 2400,
    status: "active",
    payment_settled: false,
    notes: "Dispatched from hotel gate",
  },
  {
    id: "vr-req-4",
    rental_number: "VR-2026-098",
    customer_type: "in_house_booking",
    booking_reference: "CVI-8104",
    customer_name: "David Miller",
    customer_nic: "P89421045",
    customer_phone: "+447700900123",
    room_label: "Room 08",
    vehicle_number: "CP-ABA-3390",
    model_name: "Bajaj RE Tuk Tuk",
    rental_type: "HOURLY",
    duration_label: "4 Hours (Tea Factory Excursion)",
    with_driver: true,
    pickup_at: "2026-12-01 15:30",
    return_at: "2026-12-01 19:30",
    total_cost: 3200,
    status: "completed",
    nic_verified: true,
    payment_settled: true,
  },
];

// Starter food menu catalog structured by Meal Type with per-portion pricing (synced with DB later)
export const PREVIEW_MENU_CATALOG: FrontDeskMenuCatalogItem[] = [
  {
    id: "menu-bf-1",
    food_code: "BF-01",
    name: "Sri Lankan Traditional Breakfast (String Hoppers & Curry)",
    meal_category: "Breakfast",
    sub_category: "Sri Lankan Morning",
    portions: [
      { label: "Regular (1 Person)", price: 1200 },
      { label: "Family Platter (3-4 Persons)", price: 3400 },
    ],
  },
  {
    id: "menu-bf-2",
    food_code: "BF-02",
    name: "Creek View Signature English Breakfast",
    meal_category: "Breakfast",
    sub_category: "Continental",
    portions: [
      { label: "Standard Plate", price: 1800 },
      { label: "Deluxe Double Eggs & Sausages", price: 2450 },
    ],
  },
  {
    id: "menu-ln-1",
    food_code: "LN-01",
    name: "Traditional Clay-Pot Rice & Curry Feast",
    meal_category: "Lunch",
    sub_category: "Local Specials",
    portions: [
      { label: "Veg / Egg (Regular)", price: 1400 },
      { label: "Chicken Curry (Regular)", price: 1950 },
      { label: "Chicken / Fish Sharing Pot (3 Persons)", price: 4800 },
    ],
  },
  {
    id: "menu-ln-2",
    food_code: "LN-03",
    name: "Club Sandwich Deluxe & Seasoned Fries",
    meal_category: "Lunch",
    sub_category: "Light & Western",
    portions: [
      { label: "Half Portion", price: 1250 },
      { label: "Full Decker Set", price: 2100 },
    ],
  },
  {
    id: "menu-dn-1",
    food_code: "DN-01",
    name: "Hot Pot Vegetable Fried Rice & Devilled Chicken",
    meal_category: "Dinner",
    sub_category: "Wok & Devilled",
    portions: [
      { label: "Small (1 Person)", price: 1650 },
      { label: "Regular (2 Persons)", price: 2250 },
      { label: "Large Family Bowl (4 Persons)", price: 4200 },
    ],
  },
  {
    id: "menu-dn-2",
    food_code: "DN-02",
    name: "Creek Grill BBQ Chicken Platter",
    meal_category: "Dinner",
    sub_category: "Highland BBQ",
    portions: [
      { label: "Quarter Leg + Fries", price: 1950 },
      { label: "Half Chicken Sizzler", price: 3200 },
      { label: "Full Grill Platter", price: 5900 },
    ],
  },
  {
    id: "menu-dn-3",
    food_code: "DN-03",
    name: "Devilled Chicken & Cheese Kottu",
    meal_category: "Dinner",
    sub_category: "Sri Lankan Night",
    portions: [
      { label: "Regular Portion", price: 1850 },
      { label: "Full Large Portion", price: 3100 },
    ],
  },
  {
    id: "menu-bv-1",
    food_code: "BV-01",
    name: "Spiced Ceylon Ginger Tea",
    meal_category: "Beverage",
    sub_category: "Hot Beverages",
    portions: [
      { label: "Single Cup", price: 400 },
      { label: "Tea Pot (4 Cups)", price: 750 },
    ],
  },
  {
    id: "menu-bv-2",
    food_code: "BV-02",
    name: "Fresh Lime & Mint Cooler",
    meal_category: "Beverage",
    sub_category: "Fresh Juices",
    portions: [
      { label: "Tall Glass", price: 650 },
      { label: "Pitcher / Jug (1L)", price: 1600 },
    ],
  },
];

// Starter fleet vehicles for attaching transport directly to in-house guest stays
export const PREVIEW_FLEET_VEHICLES: FrontDeskFleetVehicleItem[] = [
  {
    id: "veh-1",
    vehicle_number: "CP-CAA-7721",
    model_name: "Toyota Prius Hybrid",
    cost_per_hour: 1800,
    cost_per_day: 9500,
    driver_fee_per_day: 2500,
    number_of_passengers: 4,
    provide_driver: true,
  },
  {
    id: "veh-2",
    vehicle_number: "WP-CAD-4418",
    model_name: "KDH Luxury Van",
    cost_per_hour: 2800,
    cost_per_day: 15500,
    driver_fee_per_day: 3000,
    number_of_passengers: 9,
    provide_driver: true,
  },
  {
    id: "veh-3",
    vehicle_number: "CP-ABA-3390",
    model_name: "Bajaj RE Tuk Tuk",
    cost_per_hour: 800,
    cost_per_day: 4500,
    driver_fee_per_day: 1200,
    number_of_passengers: 3,
    provide_driver: true,
  },
  {
    id: "veh-4",
    vehicle_number: "CP-CBE-8821",
    model_name: "Suzuki Wagon R",
    cost_per_hour: 1300,
    cost_per_day: 7000,
    driver_fee_per_day: 2000,
    number_of_passengers: 4,
    provide_driver: false,
  },
];
