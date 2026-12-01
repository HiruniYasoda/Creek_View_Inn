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
  live_status: RoomLiveStatus;
  current_guest?: string;
  current_ref?: string;
}

export type ReservationStatus = "pending" | "confirmed" | "cancelled";

export interface FrontDeskReservationItem {
  id: string;
  booking_reference: string;
  guest_name: string;
  guest_nic: string;
  guest_phone: string;
  guest_email: string;
  room_ids: string[];
  room_labels: string[];
  check_in: string;
  check_out: string;
  nights: number;
  guests_count: number;
  total_price: number;
  status: ReservationStatus;
  special_requests?: string;
  /** Offset in minutes from initial client load for clean UI countdown previews */
  hold_minutes_remaining?: number;
}

export interface FrontDeskSettingsPreview {
  whatsapp_number: string;
  hold_duration_hours: number;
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
    price_per_night: 12000,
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
    price_per_night: 8500,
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
    price_per_night: 12500,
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
    price_per_night: 8500,
    live_status: "available",
  },
  {
    id: "room-07",
    room_number: "07",
    name: "Room 07",
    room_type: "Double Room",
    floor: "First Floor",
    capacity: 2,
    price_per_night: 8500,
    live_status: "available",
  },
  {
    id: "room-08",
    room_number: "08",
    name: "Room 08",
    room_type: "Family Room",
    floor: "Second Floor",
    capacity: 4,
    price_per_night: 13000,
    live_status: "occupied",
    current_guest: "David Miller",
    current_ref: "CVI-8104",
  },
  {
    id: "room-09",
    room_number: "09",
    name: "Room 09",
    room_type: "Double Room",
    floor: "Second Floor",
    capacity: 2,
    price_per_night: 9000,
    live_status: "available",
  },
  {
    id: "room-10",
    room_number: "10",
    name: "Room 10",
    room_type: "Family Room",
    floor: "Second Floor",
    capacity: 4,
    price_per_night: 13000,
    live_status: "available",
  },
];

// Preview reservation queue covering normal holds, competing holds, expired holds, and confirmed stays
export const PREVIEW_RESERVATIONS: FrontDeskReservationItem[] = [
  {
    id: "res-1",
    booking_reference: "CVI-8492",
    guest_name: "Kasun Perera",
    guest_nic: "199412304567",
    guest_phone: "+94771234567",
    guest_email: "kasun.p@example.com",
    room_ids: ["room-03", "room-04"],
    room_labels: ["Room 03", "Room 04"],
    check_in: "2026-12-03",
    check_out: "2026-12-05",
    nights: 2,
    guests_count: 5,
    total_price: 41000,
    status: "pending",
    special_requests: "Early check-in if ready, bank ref with NIC",
    hold_minutes_remaining: 265,
  },
  {
    id: "res-2",
    booking_reference: "CVI-8501",
    guest_name: "Dilshan Silva",
    guest_nic: "962451890V",
    guest_phone: "+94719876543",
    guest_email: "dilshan.s@example.com",
    room_ids: ["room-03"],
    room_labels: ["Room 03"],
    check_in: "2026-12-04",
    check_out: "2026-12-06",
    nights: 2,
    guests_count: 4,
    total_price: 24000,
    status: "pending",
    special_requests: "Paid via Sampath online transfer, phone as remark",
    hold_minutes_remaining: 42,
  },
  {
    id: "res-3",
    booking_reference: "CVI-8310",
    guest_name: "Amaya Jayawardena",
    guest_nic: "916782341V",
    guest_phone: "+94764443322",
    guest_email: "amaya.j@example.com",
    room_ids: ["room-06"],
    room_labels: ["Room 06"],
    check_in: "2026-12-02",
    check_out: "2026-12-03",
    nights: 1,
    guests_count: 2,
    total_price: 8500,
    status: "pending",
    special_requests: "No receipt received yet",
    hold_minutes_remaining: -18,
  },
  {
    id: "res-4",
    booking_reference: "CVI-7910",
    guest_name: "Nimali Fernando",
    guest_nic: "885120987V",
    guest_phone: "+94775551234",
    guest_email: "nimali.f@example.com",
    room_ids: ["room-05"],
    room_labels: ["Room 05"],
    check_in: "2026-12-01",
    check_out: "2026-12-03",
    nights: 2,
    guests_count: 3,
    total_price: 25000,
    status: "confirmed",
    special_requests: "Heater requested in room",
  },
  {
    id: "res-5",
    booking_reference: "CVI-8104",
    guest_name: "David Miller",
    guest_nic: "P89421045",
    guest_phone: "+447700900123",
    guest_email: "d.miller@example.co.uk",
    room_ids: ["room-08"],
    room_labels: ["Room 08"],
    check_in: "2026-12-01",
    check_out: "2026-12-02",
    nights: 1,
    guests_count: 4,
    total_price: 13000,
    status: "confirmed",
  },
];
