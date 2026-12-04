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

export type ReservationStatus = "pending" | "confirmed" | "cancelled" | "checked_out";

export interface ManualBookPayload {
  roomIds: string[];
  guestName: string;
  guestNic: string;
  guestPhone: string;
  guestEmail?: string;
  checkIn: string;
  checkOut: string;
  guestsCount?: number;
  specialRequests?: string;
  actionType: "hold" | "book";
}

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
  /** True when the 5-hour timer lapsed and the system automatically freed the rooms */
  auto_expired?: boolean;
  /** Human-readable system release explanation shown in Expired Requests drawer */
  expired_reason?: string;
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

// Preview reservation queue covering 3 active holds (order-wise), 2 auto-expired holds (5h+), and confirmed stays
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
    special_requests: "Early check-in if ready, bank ref entered with NIC",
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
    special_requests: "Paid via Sampath online transfer, phone used as remark",
    hold_minutes_remaining: 42,
  },
  {
    id: "res-6",
    booking_reference: "CVI-8514",
    guest_name: "Tharushi Wickramasinghe",
    guest_nic: "986140552V",
    guest_phone: "+94778899001",
    guest_email: "tharushi.w@example.com",
    room_ids: ["room-07", "room-09"],
    room_labels: ["Room 07", "Room 09"],
    check_in: "2026-12-05",
    check_out: "2026-12-07",
    nights: 2,
    guests_count: 4,
    total_price: 35000,
    status: "pending",
    special_requests: "Family trip, bank slip sent via WhatsApp",
    hold_minutes_remaining: 175,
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
    status: "cancelled",
    auto_expired: true,
    expired_reason: "Auto-removed after 5 hours without payment · Room 06 freed",
    special_requests: "No receipt received within 5h window",
  },
  {
    id: "res-7",
    booking_reference: "CVI-8295",
    guest_name: "Rohan De Silva",
    guest_nic: "198904512388",
    guest_phone: "+94712223344",
    guest_email: "rohan.ds@example.com",
    room_ids: ["room-06", "room-10"],
    room_labels: ["Room 06", "Room 10"],
    check_in: "2026-12-03",
    check_out: "2026-12-05",
    nights: 2,
    guests_count: 6,
    total_price: 43000,
    status: "cancelled",
    auto_expired: true,
    expired_reason: "Auto-removed after 5 hours without payment · Rooms 06, 10 freed",
    special_requests: "Pending hold timed out automatically",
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

    if (other.status === "confirmed") {
      confirmedConflicts.push(other);
    } else if (other.status === "pending") {
      competingHolds.push(other);
    }
  });

  return { competingHolds, confirmedConflicts };
}
