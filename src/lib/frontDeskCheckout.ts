import type {
  FoodOrderHistoryItem,
  FrontDeskReservationItem,
  FrontDeskRoomItem,
  PaymentCompletionRecord,
  VehicleReservationHistoryItem,
} from "@/components/front-desk/frontDeskTypes";

export const DEFAULT_SERVICE_CHARGE_RATE = 0.1;

export interface RoomCheckoutBreakdown {
  roomId: string;
  roomName: string;
  roomType: string;
  floor: string;
  nightlyRate: number;
  nights: number;
  roomBaseTotal: number;
  roomFormulaReason: string;
  foodOrders: FoodOrderHistoryItem[];
  foodTotal: number;
  roomSubtotal: number;
  subtotalReason: string;
}

export interface OrderCheckoutBreakdown {
  perRoomBreakdowns: RoomCheckoutBreakdown[];
  roomsTotal: number;
  foodTotal: number;
  activeVehicles: VehicleReservationHistoryItem[];
  vehicleTotal: number;
  chargeableSubtotal: number;
  serviceChargeIncluded: boolean;
  serviceChargePercent: number;
  serviceChargeAmount: number;
  serviceChargeReason: string;
  grandTotal: number;
  alreadyPaidRecords: PaymentCompletionRecord[];
  alreadyPaidTotal: number;
  netPayableAtCheckout: number;
}

export interface CheckOutSettlementPayload {
  includeServiceCharge: boolean;
  serviceChargeAmount: number;
  netPaidNow: number;
  paymentMethod?: string;
  note?: string;
}

/**
 * Computes itemized per-room stay + food totals, vehicle extras, optional service charge,
 * confirmation-stage paid amounts, and net payable balance at guest check-out.
 */
export function computeCheckoutBreakdown(
  order: FrontDeskReservationItem,
  allRooms: FrontDeskRoomItem[],
  includeServiceCharge: boolean,
  serviceChargeRate = DEFAULT_SERVICE_CHARGE_RATE
): OrderCheckoutBreakdown {
  const nights = Math.max(1, order.nights || 1);
  const allFoodOrders = order.food_orders ?? [];
  const roomNameSet = new Set(order.room_labels);

  // Build per-room breakdown explaining both nightly math and room-specific food orders
  const perRoomBreakdowns: RoomCheckoutBreakdown[] = order.room_ids.map((rid, idx) => {
    const matchedRoom = allRooms.find((r) => r.id === rid);
    const roomName = matchedRoom?.name || order.room_labels[idx] || `Room ${idx + 1}`;
    const nightlyRate =
      matchedRoom?.price_per_night ??
      Math.round(order.total_price / Math.max(1, order.room_ids.length) / nights);
    const roomBaseTotal = nightlyRate * nights;

    const attachedFood = allFoodOrders.filter((f) => {
      if (f.room_label === roomName) return true;
      // Attach any unmapped food item onto the first included suite so totals stay exact
      return idx === 0 && !roomNameSet.has(f.room_label);
    });

    const foodTotal = attachedFood.reduce((sum, f) => sum + f.quantity * f.unit_price, 0);
    const roomSubtotal = roomBaseTotal + foodTotal;

    const nightLabel = nights === 1 ? "Night" : "Nights";
    const roomFormulaReason = `${nightlyRate.toLocaleString()} LKR / night × ${nights} ${nightLabel} = ${roomBaseTotal.toLocaleString()} LKR`;
    const subtotalReason =
      foodTotal > 0
        ? `Room Stay (${roomBaseTotal.toLocaleString()} LKR) + ${attachedFood.length} Food Order(s) (${foodTotal.toLocaleString()} LKR)`
        : `Room Stay (${roomBaseTotal.toLocaleString()} LKR) + No Food Orders`;

    return {
      roomId: rid,
      roomName,
      roomType: matchedRoom?.room_type || "Resort Suite",
      floor: matchedRoom?.floor || "Inn Wing",
      nightlyRate,
      nights,
      roomBaseTotal,
      roomFormulaReason,
      foodOrders: attachedFood,
      foodTotal,
      roomSubtotal,
      subtotalReason,
    };
  });

  const roomsTotal =
    perRoomBreakdowns.length > 0
      ? perRoomBreakdowns.reduce((sum, r) => sum + r.roomBaseTotal, 0)
      : order.total_price;
  const foodTotal = perRoomBreakdowns.reduce((sum, r) => sum + r.foodTotal, 0);

  const activeVehicles = (order.vehicle_reservations ?? []).filter(
    (v) => v.status !== "Cancelled"
  );
  const vehicleTotal = activeVehicles.reduce((sum, v) => sum + v.total_cost, 0);

  const chargeableSubtotal = roomsTotal + foodTotal + vehicleTotal;
  const serviceChargePercent = Math.round(serviceChargeRate * 100);
  const serviceChargeAmount = includeServiceCharge
    ? Math.round(chargeableSubtotal * serviceChargeRate)
    : 0;

  const serviceChargeReason = includeServiceCharge
    ? `${serviceChargePercent}% Service Charge × ${chargeableSubtotal.toLocaleString()} LKR = ${serviceChargeAmount.toLocaleString()} LKR`
    : `Service Charge toggled OFF (${serviceChargePercent}% not applied)`;

  const grandTotal = chargeableSubtotal + serviceChargeAmount;

  // Completed payments recorded when booking was confirmed (with clean fallback for direct confirms)
  const completedFromRecords = (order.payment_records ?? []).filter(
    (p) => p.status === "Completed"
  );

  const alreadyPaidRecords: PaymentCompletionRecord[] =
    completedFromRecords.length > 0
      ? completedFromRecords
      : order.status === "confirmed" || order.status === "checked_in" || order.status === "checked_out"
      ? [
          {
            id: `confirm-paid-${order.id}`,
            paid_at: order.check_in,
            method: "Paid on Booking Confirmation",
            reference_no: order.booking_reference,
            amount: order.total_price,
            verified_by: "Front Desk Officer",
            status: "Completed",
          },
        ]
      : [];

  const alreadyPaidTotal = alreadyPaidRecords.reduce((sum, p) => sum + p.amount, 0);
  const netPayableAtCheckout = Math.max(0, grandTotal - alreadyPaidTotal);

  return {
    perRoomBreakdowns,
    roomsTotal,
    foodTotal,
    activeVehicles,
    vehicleTotal,
    chargeableSubtotal,
    serviceChargeIncluded: includeServiceCharge,
    serviceChargePercent,
    serviceChargeAmount,
    serviceChargeReason,
    grandTotal,
    alreadyPaidRecords,
    alreadyPaidTotal,
    netPayableAtCheckout,
  };
}
