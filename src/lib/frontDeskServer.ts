import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_FRONT_DESK_SETTINGS,
  PREVIEW_FLEET_VEHICLES,
  PREVIEW_MENU_CATALOG,
  type AdditionalChargeItem,
  type FoodOrderHistoryItem,
  type FrontDeskFleetVehicleItem,
  type FrontDeskMenuCatalogItem,
  type FrontDeskNotificationItem,
  type FrontDeskReservationItem,
  type FrontDeskRoomItem,
  type FrontDeskSettingsPreview,
  type FrontDeskVehicleRequestItem,
  type PaymentCompletionRecord,
  type ReservationStatus,
  type VehicleReservationHistoryItem,
  type VehicleRequestQueueStatus,
} from "@/components/front-desk/frontDeskTypes";
import type {
  Booking,
  BookingAdditionalChargeRow,
  BookingFoodOrderRow,
  BookingPaymentRow,
  BookingRoomRow,
  BudgetCategoryRow,
  FrontDeskNotificationRow,
  HotelExpenseRow,
  PettyCashShiftRow,
  RecurringBillRow,
  RestaurantMenuRow,
  Room,
  VehicleBookingRow,
  VehicleRow,
} from "@/types/database.types";
import { DEFAULT_BUDGET_CATEGORIES } from "./frontDeskFinance";

const DEFAULT_ROOM_TARIFF_BY_NUMBER: Record<string, number> = {
  "03": 4000,
  "04": 6000,
  "05": 10000,
  "06": 6500,
  "07": 7000,
  "08": 8000,
  "09": 9000,
  "10": 7000,
};

function normalizeRoomAmenities(amenities: Room["amenities"]): string[] {
  if (Array.isArray(amenities)) return amenities.filter(Boolean);
  if (typeof amenities === "string" && amenities.trim()) {
    return amenities
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return ["Hot Water", "LED TV", "Private Bath"];
}

function normalizeBookingStatus(raw: string): ReservationStatus {
  const lower = (raw || "").toLowerCase();
  if (
    lower === "pending" ||
    lower === "confirmed" ||
    lower === "checked_in" ||
    lower === "checked_out" ||
    lower === "cancelled"
  ) {
    return lower;
  }
  return "pending";
}

function normalizeVehicleStatus(raw: string): VehicleRequestQueueStatus {
  const lower = (raw || "").toLowerCase();
  if (lower === "pending" || lower === "awaiting") return "awaiting";
  if (lower === "confirmed" || lower === "booked") return "confirmed";
  if (lower === "active") return "active";
  if (lower === "completed") return "completed";
  if (lower === "cancelled") return "cancelled";
  return "awaiting";
}

function formatStamp(iso?: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 16).replace("T", " ");
}

function computeNights(checkIn: string, checkOut: string): number {
  const start = new Date(checkIn).getTime();
  const end = new Date(checkOut).getTime();
  if (isNaN(start) || isNaN(end) || end <= start) return 1;
  return Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
}

/**
 * Checks whether any pending holds have passed hold_expires_at and auto-releases their rooms.
 */
export async function expireStalePendingHolds(
  sb: SupabaseClient,
  holdDurationHours = 5
): Promise<number> {
  try {
    const nowIso = new Date().toISOString();
    const { data: expiredRows, error } = await sb
      .from("bookings")
      .select("id, booking_reference, guest_name")
      .in("status", ["pending", "Pending"])
      .lt("hold_expires_at", nowIso);

    if (error || !expiredRows || expiredRows.length === 0) {
      return 0;
    }

    const reason = `Auto-removed after ${holdDurationHours} hours without payment`;
    const expiredIds = expiredRows.map((r) => r.id);

    await sb
      .from("bookings")
      .update({
        status: "cancelled",
        auto_expired: true,
        expired_reason: reason,
      })
      .in("id", expiredIds);

    await sb.from("front_desk_notifications").insert(
      expiredRows.map((r) => ({
        title: `Hold Auto-Expired · ${r.booking_reference || r.guest_name}`,
        message: `${reason}. Reserved suite(s) released back to Available.`,
        severity: "warning",
        source: "system",
        booking_reference: r.booking_reference || null,
        href: "/front-desk/pending-holds",
      }))
    );

    return expiredRows.length;
  } catch {
    return 0;
  }
}

/**
 * Maps live Supabase `restaurant_menu` rows into grouped FrontDeskMenuCatalogItem rows.
 */
export function mapMenuRowsToCatalog(rows: RestaurantMenuRow[]): FrontDeskMenuCatalogItem[] {
  if (!rows || rows.length === 0) return PREVIEW_MENU_CATALOG;

  const parsed: FrontDeskMenuCatalogItem[] = [];

  rows.forEach((row, index) => {
    const rawPrice = Number(row.price);
    const numericPrice = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : 0;
    if (numericPrice <= 0) return; // Skip non-fixed ("Marked Price") entries from direct billing

    const catLower = (row.category || "").toLowerCase();
    let mealCategory: FrontDeskMenuCatalogItem["meal_category"] = "Dinner";
    if (catLower.includes("beverage") || catLower.includes("drink") || catLower.includes("juice")) {
      mealCategory = "Beverage";
    } else if (catLower.includes("breakfast")) {
      mealCategory = "Breakfast";
    } else if (catLower.includes("lunch") && !catLower.includes("dinner")) {
      mealCategory = "Lunch";
    } else if (catLower.includes("sandwich") || catLower.includes("bite")) {
      mealCategory = "Lunch";
    } else {
      mealCategory = "Dinner";
    }

    const prefix =
      mealCategory === "Breakfast"
        ? "BF"
        : mealCategory === "Lunch"
        ? "LN"
        : mealCategory === "Beverage"
        ? "BV"
        : "DN";

    parsed.push({
      id: row.id,
      food_code: `${prefix}-${String(index + 1).padStart(2, "0")}`,
      name: row.name,
      meal_category: mealCategory,
      sub_category: row.sub_category || row.category || "Kitchen",
      portions: [
        {
          label: row.portion?.trim() || "Regular Portion",
          price: numericPrice,
        },
      ],
    });
  });

  // Preserve sample Breakfast/Lunch/Dinner tabs if DB only has Beverages populated right now
  const categoriesPresent = new Set(parsed.map((p) => p.meal_category));
  const merged = [...parsed];
  (["Breakfast", "Lunch", "Dinner", "Beverage"] as const).forEach((cat) => {
    if (!categoriesPresent.has(cat)) {
      merged.push(...PREVIEW_MENU_CATALOG.filter((item) => item.meal_category === cat));
    }
  });

  return merged;
}

/**
 * Maps live Supabase `vehicles` rows into FrontDeskFleetVehicleItem rows.
 */
export function mapVehicleRowsToFleet(rows: VehicleRow[]): FrontDeskFleetVehicleItem[] {
  if (!rows || rows.length === 0) return PREVIEW_FLEET_VEHICLES;

  return rows.map((v, idx) => {
    const dayPrice = Number(v.price_per_day) || 5000;
    const hourPrice =
      Number(v.cost_per_hour) > 0 ? Number(v.cost_per_hour) : Math.round(dayPrice / 6);
    const driverFee =
      Number(v.driver_fee_per_day) > 0 ? Number(v.driver_fee_per_day) : 2000;

    return {
      id: v.id,
      vehicle_number: v.vehicle_number || `CVI-VEH-${String(idx + 1).padStart(2, "0")}`,
      model_name: v.name,
      cost_per_hour: hourPrice,
      cost_per_day: dayPrice,
      driver_fee_per_day: driverFee,
      number_of_passengers: v.passengers || 4,
      provide_driver: Boolean(v.with_driver),
    };
  });
}

/**
 * Inserts a persistent Front Desk notification row safely (no-op if table not created yet).
 */
export async function recordFrontDeskNotification(
  sb: SupabaseClient,
  notif: {
    title: string;
    message: string;
    severity: "success" | "warning" | "error" | "whatsapp";
    source: "whatsapp_bot" | "front_desk" | "system";
    booking_reference?: string;
    href?: string;
  }
) {
  try {
    await sb.from("front_desk_notifications").insert({
      title: notif.title,
      message: notif.message,
      severity: notif.severity,
      source: notif.source,
      booking_reference: notif.booking_reference || null,
      href: notif.href || null,
      read: false,
    });
  } catch {
    // Graceful no-op if notifications table is pending migration
  }
}

export interface FrontDeskBootstrapPayload {
  dbReady: boolean;
  migrationMissingTables: string[];
  budgetDbReady: boolean;
  budgetMissingTables: string[];
  orders: FrontDeskReservationItem[];
  rooms: FrontDeskRoomItem[];
  vehicleRequests: FrontDeskVehicleRequestItem[];
  menuCatalog: FrontDeskMenuCatalogItem[];
  fleetVehicles: FrontDeskFleetVehicleItem[];
  settings: FrontDeskSettingsPreview;
  notifications: FrontDeskNotificationItem[];
  budgetCategories: BudgetCategoryRow[];
  hotelExpenses: HotelExpenseRow[];
  recurringBills: RecurringBillRow[];
  pettyCashShifts: PettyCashShiftRow[];
}

/**
 * Loads and hydrates the entire Front Desk state from live Supabase tables,
 * uniting single-room customer bookings, multi-room booking_rooms, payments,
 * food orders, additional charges, In-House vehicle rentals, and Budget/Finance ledgers.
 */
export async function fetchFrontDeskBootstrap(
  sb: SupabaseClient
): Promise<FrontDeskBootstrapPayload> {
  const migrationMissingTables: string[] = [];
  const budgetMissingTables: string[] = [];

  // 1. Load site_content settings first to determine hold window hours
  const { data: settingsRow } = await sb
    .from("site_content")
    .select("content")
    .eq("id", "hotel_booking_settings")
    .maybeSingle();

  const settingsContent = (settingsRow?.content as Record<string, unknown> | undefined) || {};
  const settings: FrontDeskSettingsPreview = {
    whatsapp_number:
      typeof settingsContent.whatsapp_number === "string" && settingsContent.whatsapp_number
        ? settingsContent.whatsapp_number
        : DEFAULT_FRONT_DESK_SETTINGS.whatsapp_number,
    hold_duration_hours:
      Number(settingsContent.hold_duration_hours) || DEFAULT_FRONT_DESK_SETTINGS.hold_duration_hours,
  };

  // Auto-expire overdue pending holds before loading inventory
  await expireStalePendingHolds(sb, settings.hold_duration_hours);

  // 2. Fetch core, extension, and finance tables in parallel
  const [
    roomsRes,
    bookingsRes,
    bookingRoomsRes,
    paymentsRes,
    foodOrdersRes,
    chargesRes,
    menuRes,
    vehiclesRes,
    vehicleBookingsRes,
    notificationsRes,
    budgetCatsRes,
    expensesRes,
    billsRes,
    shiftsRes,
  ] = await Promise.all([
    sb.from("rooms").select("*").order("room_number", { ascending: true }),
    sb.from("bookings").select("*").order("created_at", { ascending: false }),
    sb.from("booking_rooms").select("*"),
    sb.from("booking_payments").select("*").order("paid_at", { ascending: true }),
    sb.from("booking_food_orders").select("*").order("ordered_at", { ascending: true }),
    sb.from("booking_additional_charges").select("*").order("added_at", { ascending: true }),
    sb.from("restaurant_menu").select("*").order("display_order", { ascending: true }),
    sb.from("vehicles").select("*").order("display_order", { ascending: true }),
    sb.from("vehicle_bookings").select("*").order("created_at", { ascending: false }),
    sb.from("front_desk_notifications").select("*").order("created_at", { ascending: false }).limit(30),
    sb.from("budget_categories").select("*").order("sort_order", { ascending: true }),
    sb.from("hotel_expenses").select("*").order("expense_date", { ascending: false }).order("created_at", { ascending: false }),
    sb.from("recurring_bills").select("*").order("next_due_date", { ascending: true }),
    sb.from("petty_cash_shifts").select("*").order("opened_at", { ascending: false }).limit(30),
  ]);

  if (bookingRoomsRes.error) migrationMissingTables.push("booking_rooms");
  if (paymentsRes.error) migrationMissingTables.push("booking_payments");
  if (foodOrdersRes.error) migrationMissingTables.push("booking_food_orders");
  if (chargesRes.error) migrationMissingTables.push("booking_additional_charges");
  if (notificationsRes.error) migrationMissingTables.push("front_desk_notifications");

  if (budgetCatsRes.error) budgetMissingTables.push("budget_categories");
  if (expensesRes.error) budgetMissingTables.push("hotel_expenses");
  if (billsRes.error) budgetMissingTables.push("recurring_bills");
  if (shiftsRes.error) budgetMissingTables.push("petty_cash_shifts");

  const dbRooms = (roomsRes.data || []) as Room[];
  const roomById = new Map<string, Room>(dbRooms.map((r) => [r.id, r]));

  const roomItemsBase: FrontDeskRoomItem[] = dbRooms.map((r) => {
    const numRate = Number(r.price_per_night) || 0;
    const resolvedPrice =
      numRate > 0 ? numRate : DEFAULT_ROOM_TARIFF_BY_NUMBER[r.room_number] ?? 6000;
    return {
      id: r.id,
      room_number: r.room_number,
      name: r.name || `Room ${r.room_number}`,
      room_type: r.room_type === "Double Room" ? "Double Room" : "Family Room",
      floor: r.floor || "First Floor",
      capacity: r.capacity || 2,
      price_per_night: resolvedPrice,
      facilities: normalizeRoomAmenities(r.amenities),
      live_status: "available",
    };
  });

  const fleetVehicles = mapVehicleRowsToFleet((vehiclesRes.data || []) as VehicleRow[]);
  const fleetById = new Map(fleetVehicles.map((v) => [v.id, v]));

  const dbBookings = (bookingsRes.data || []) as Booking[];
  const dbBookingRooms = (bookingRoomsRes.data || []) as BookingRoomRow[];
  const dbPayments = (paymentsRes.data || []) as BookingPaymentRow[];
  const dbFoodOrders = (foodOrdersRes.data || []) as BookingFoodOrderRow[];
  const dbCharges = (chargesRes.data || []) as BookingAdditionalChargeRow[];
  const dbVehicleBookings = (vehicleBookingsRes.data || []) as VehicleBookingRow[];
  const dbNotifications = (notificationsRes.data || []) as FrontDeskNotificationRow[];

  const bookingMetaById = new Map(dbBookings.map((b) => [b.id, b]));

  // Map all vehicle_bookings rows into FrontDeskVehicleRequestItem[]
  const vehicleRequests: FrontDeskVehicleRequestItem[] = dbVehicleBookings.map((vb, idx) => {
    const fleet = vb.vehicle_id ? fleetById.get(vb.vehicle_id) : undefined;
    const linkedBooking = vb.booking_id ? bookingMetaById.get(vb.booking_id) : undefined;
    const cost = Number(vb.total_cost ?? vb.total_price ?? 0);
    const withDriver =
      typeof vb.with_driver === "boolean"
        ? vb.with_driver
        : vb.driver_option === "with-driver";

    return {
      id: vb.id,
      rental_number: vb.rental_number || `VR-${String(100 + idx + 1)}`,
      customer_type:
        vb.customer_type === "in_house_booking" || Boolean(vb.booking_id)
          ? "in_house_booking"
          : "external_walk_in",
      booking_reference: linkedBooking?.booking_reference || undefined,
      customer_name: vb.customer_name,
      customer_nic: vb.customer_nic || linkedBooking?.guest_nic || "WALK-IN",
      customer_phone: vb.customer_phone,
      room_label: vb.room_label || undefined,
      vehicle_number: fleet?.vehicle_number || "FLEET",
      model_name: fleet?.model_name || "Hotel Vehicle",
      rental_type: vb.rental_type === "HOURLY" ? "HOURLY" : "DAILY",
      duration_label: vb.duration_label || "1 Day",
      with_driver: withDriver,
      pickup_at: vb.pickup_at || (vb.start_date ? `${vb.start_date} 09:00` : "—"),
      return_at: vb.return_at || (vb.end_date ? `${vb.end_date} 17:00` : "—"),
      total_cost: cost,
      status: normalizeVehicleStatus(vb.status),
      notes: vb.notes || undefined,
      nic_verified: Boolean(vb.nic_verified),
      payment_settled: Boolean(vb.payment_settled),
    };
  });

  // Hydrate full FrontDeskReservationItem records
  const nowMs = Date.now();
  const orders: FrontDeskReservationItem[] = dbBookings.map((b) => {
    const attachedRoomRows = dbBookingRooms.filter((br) => br.booking_id === b.id);
    const roomIds =
      attachedRoomRows.length > 0
        ? attachedRoomRows.map((br) => br.room_id)
        : b.room_id
        ? [b.room_id]
        : [];
    const roomLabels =
      attachedRoomRows.length > 0
        ? attachedRoomRows.map((br) => br.room_label)
        : b.room_id && roomById.get(b.room_id)
        ? [roomById.get(b.room_id)!.name]
        : ["Assigned Suite"];

    const paymentRecords: PaymentCompletionRecord[] = dbPayments
      .filter((p) => p.booking_id === b.id)
      .map((p) => ({
        id: p.id,
        paid_at: formatStamp(p.paid_at),
        method: p.method,
        reference_no: p.reference_no || b.booking_reference || "",
        amount: Number(p.amount),
        verified_by: p.verified_by,
        status: p.status,
      }));

    const foodOrders: FoodOrderHistoryItem[] = dbFoodOrders
      .filter((f) => f.booking_id === b.id)
      .map((f) => ({
        id: f.id,
        food_code: f.food_code,
        item_name: f.item_name,
        meal_category: f.meal_category,
        room_label: f.room_label,
        quantity: f.quantity,
        unit_price: Number(f.unit_price),
        ordered_at: formatStamp(f.ordered_at),
      }));

    const additionalCharges: AdditionalChargeItem[] = dbCharges
      .filter((c) => c.booking_id === b.id)
      .map((c) => ({
        id: c.id,
        room_label: c.room_label,
        reference: c.reference,
        amount: Number(c.amount),
        added_at: formatStamp(c.added_at),
      }));

    // Unify In-House vehicle rentals straight onto this booking's vehicle_reservations for billing
    const linkedVehicles: VehicleReservationHistoryItem[] = dbVehicleBookings
      .filter((vb) => vb.booking_id === b.id)
      .map((vb) => {
        const fleet = vb.vehicle_id ? fleetById.get(vb.vehicle_id) : undefined;
        const st = normalizeVehicleStatus(vb.status);
        const mappedStatus: VehicleReservationHistoryItem["status"] =
          st === "completed"
            ? "Completed"
            : st === "active"
            ? "Active"
            : st === "cancelled"
            ? "Cancelled"
            : "Reserved";
        return {
          id: vb.id,
          vehicle_number: fleet?.vehicle_number || "FLEET",
          model_name: fleet?.model_name || "Hotel Vehicle",
          rental_type: vb.rental_type === "HOURLY" ? "Hourly" : "Daily",
          duration_label: vb.duration_label || "1 Day",
          with_driver:
            typeof vb.with_driver === "boolean"
              ? vb.with_driver
              : vb.driver_option === "with-driver",
          pickup_at: vb.pickup_at || (vb.start_date ? `${vb.start_date} 09:00` : "—"),
          return_at: vb.return_at || (vb.end_date ? `${vb.end_date} 17:00` : "—"),
          total_cost: Number(vb.total_cost ?? vb.total_price ?? 0),
          room_label: vb.room_label || roomLabels[0],
          status: mappedStatus,
        };
      });

    const nights = b.nights && b.nights > 0 ? b.nights : computeNights(b.check_in, b.check_out);
    const holdRemainingMins =
      normalizeBookingStatus(b.status) === "pending" && b.hold_expires_at
        ? Math.max(0, Math.round((new Date(b.hold_expires_at).getTime() - nowMs) / 60000))
        : undefined;

    return {
      id: b.id,
      booking_reference: b.booking_reference || `CVI-${b.id.slice(0, 4).toUpperCase()}`,
      guest_name: b.guest_name,
      guest_nic: b.guest_nic || "N/A",
      guest_phone: b.guest_phone,
      guest_email: b.guest_email || "guest@creekviewinn.lk",
      guest_address: b.guest_address || undefined,
      room_ids: roomIds,
      room_labels: roomLabels,
      check_in: b.check_in,
      check_out: b.check_out,
      check_in_time: b.check_in_time || "14:00",
      check_out_time: b.check_out_time || "11:00",
      nights,
      guests_count: b.guests_count || 1,
      adults_count: b.adults_count ?? undefined,
      children_count: b.children_count ?? undefined,
      total_price: Number(b.total_price) || 0,
      status: normalizeBookingStatus(b.status),
      special_requests: b.special_requests || undefined,
      hold_minutes_remaining: holdRemainingMins,
      auto_expired: Boolean(b.auto_expired),
      expired_reason: b.expired_reason || undefined,
      nic_verified: Boolean(b.nic_verified),
      payment_settled: Boolean(b.payment_settled),
      payment_records: paymentRecords,
      food_orders: foodOrders,
      additional_charges: additionalCharges,
      vehicle_reservations: linkedVehicles,
    };
  });

  const notifications: FrontDeskNotificationItem[] = dbNotifications.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    severity: n.severity,
    source: n.source,
    booking_reference: n.booking_reference || undefined,
    href: n.href || undefined,
    created_at: formatStamp(n.created_at),
    read: n.read,
  }));

  const menuCatalog = mapMenuRowsToCatalog((menuRes.data || []) as RestaurantMenuRow[]);

  const rawBudgetCats = (budgetCatsRes.data || []) as BudgetCategoryRow[];
  const budgetCategories =
    rawBudgetCats.length > 0
      ? rawBudgetCats.map((c) => ({ ...c, monthly_limit: Number(c.monthly_limit) || 0 }))
      : DEFAULT_BUDGET_CATEGORIES;

  const hotelExpenses = ((expensesRes.data || []) as HotelExpenseRow[]).map((e) => ({
    ...e,
    amount: Number(e.amount) || 0,
  }));

  const recurringBills = ((billsRes.data || []) as RecurringBillRow[]).map((b) => ({
    ...b,
    default_amount: Number(b.default_amount) || 0,
  }));

  const pettyCashShifts = ((shiftsRes.data || []) as PettyCashShiftRow[]).map((s) => ({
    ...s,
    opening_float: Number(s.opening_float) || 0,
    cash_collected: Number(s.cash_collected) || 0,
    cash_expenses: Number(s.cash_expenses) || 0,
    expected_cash: Number(s.expected_cash) || 0,
    actual_counted_cash:
      s.actual_counted_cash !== null && s.actual_counted_cash !== undefined
        ? Number(s.actual_counted_cash)
        : null,
    variance:
      s.variance !== null && s.variance !== undefined ? Number(s.variance) : null,
  }));

  return {
    dbReady: migrationMissingTables.length === 0 && !bookingsRes.error,
    migrationMissingTables,
    budgetDbReady: budgetMissingTables.length === 0,
    budgetMissingTables,
    orders,
    rooms: roomItemsBase,
    vehicleRequests,
    menuCatalog,
    fleetVehicles,
    settings,
    notifications,
    budgetCategories,
    hotelExpenses,
    recurringBills,
    pettyCashShifts,
  };
}
