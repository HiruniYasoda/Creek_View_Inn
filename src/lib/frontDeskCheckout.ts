import type {
  AdditionalChargeItem,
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
  additionalCharges: AdditionalChargeItem[];
  additionalTotal: number;
  roomSubtotal: number;
  subtotalReason: string;
}

export interface OrderCheckoutBreakdown {
  perRoomBreakdowns: RoomCheckoutBreakdown[];
  roomsTotal: number;
  foodTotal: number;
  additionalChargesTotal: number;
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
  paymentCollected?: boolean;
}

/**
 * Computes whether a stay's room base charge is currently settled by Completed payments.
 */
export function getOrderPaymentOverview(order: FrontDeskReservationItem) {
  const completedPaid = (order.payment_records ?? [])
    .filter((p) => p.status === "Completed")
    .reduce((sum, p) => sum + p.amount, 0);

  // Only treat an order without explicit Completed records as settled if payment_settled was marked true
  const paidRoomAmount =
    completedPaid > 0
      ? completedPaid
      : order.payment_settled === true
      ? order.total_price
      : 0;

  const remainingRoomDue = Math.max(0, order.total_price - paidRoomAmount);
  const isSettled = paidRoomAmount >= order.total_price && order.total_price > 0;

  return {
    paidRoomAmount,
    remainingRoomDue,
    isSettled,
  };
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
  const allAdditionalCharges = order.additional_charges ?? [];
  const roomNameSet = new Set(order.room_labels);

  // Compute catalog room total vs confirmed order total_price so custom negotiated prices propagate everywhere
  const catalogRates = order.room_ids.map((rid) => {
    const matchedRoom = allRooms.find((r) => r.id === rid);
    return matchedRoom?.price_per_night ?? 0;
  });
  const catalogTotalSum = catalogRates.reduce((sum, r) => sum + r * nights, 0);
  const hasValidOrderPrice = Number.isFinite(order.total_price) && order.total_price > 0;
  const isCustomPrice =
    hasValidOrderPrice &&
    (catalogTotalSum <= 0 || Math.round(order.total_price) !== Math.round(catalogTotalSum));

  let allocatedCustomSum = 0;

  // Build per-room breakdown explaining nightly math, food orders, and room additional charges
  const perRoomBreakdowns: RoomCheckoutBreakdown[] = order.room_ids.map((rid, idx) => {
    const matchedRoom = allRooms.find((r) => r.id === rid);
    const roomName = matchedRoom?.name || order.room_labels[idx] || `Room ${idx + 1}`;
    const catalogRate = matchedRoom?.price_per_night ?? 0;
    const isLastRoom = idx === order.room_ids.length - 1;

    let roomBaseTotal: number;
    let nightlyRate: number;
    let roomFormulaReason: string;
    const nightLabel = nights === 1 ? "Night" : "Nights";

    if (isCustomPrice) {
      if (isLastRoom) {
        roomBaseTotal = Math.max(0, Math.round(order.total_price) - allocatedCustomSum);
      } else if (catalogTotalSum > 0) {
        roomBaseTotal = Math.round(((catalogRate * nights) / catalogTotalSum) * order.total_price);
      } else {
        roomBaseTotal = Math.round(order.total_price / Math.max(1, order.room_ids.length));
      }
      allocatedCustomSum += roomBaseTotal;
      nightlyRate = Math.round(roomBaseTotal / nights);
      roomFormulaReason = `Confirmed Order Rate: ${roomBaseTotal.toLocaleString()} LKR (${nights} ${nightLabel})`;
    } else {
      nightlyRate =
        catalogRate > 0
          ? catalogRate
          : Math.round(order.total_price / Math.max(1, order.room_ids.length) / nights);
      roomBaseTotal = nightlyRate * nights;
      roomFormulaReason = `${nightlyRate.toLocaleString()} LKR / night × ${nights} ${nightLabel} = ${roomBaseTotal.toLocaleString()} LKR`;
    }

    const attachedFood = allFoodOrders.filter((f) => {
      if (f.room_label === roomName) return true;
      // Attach any unmapped food item onto the first included suite so totals stay exact
      return idx === 0 && !roomNameSet.has(f.room_label);
    });

    const attachedAdditional = allAdditionalCharges.filter((c) => {
      if (c.room_label === roomName) return true;
      return idx === 0 && !roomNameSet.has(c.room_label);
    });

    const foodTotal = attachedFood.reduce((sum, f) => sum + f.quantity * f.unit_price, 0);
    const additionalTotal = attachedAdditional.reduce((sum, c) => sum + c.amount, 0);
    const roomSubtotal = roomBaseTotal + foodTotal + additionalTotal;
    const reasonParts = [
      `Room Stay (${roomBaseTotal.toLocaleString()} LKR)`,
      foodTotal > 0
        ? `${attachedFood.length} Food Order(s) (${foodTotal.toLocaleString()} LKR)`
        : "No Food Orders",
    ];
    if (additionalTotal > 0) {
      reasonParts.push(
        `${attachedAdditional.length} Additional Charge(s) (${additionalTotal.toLocaleString()} LKR)`
      );
    }
    const subtotalReason = reasonParts.join(" + ");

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
      additionalCharges: attachedAdditional,
      additionalTotal,
      roomSubtotal,
      subtotalReason,
    };
  });

  const roomsTotal =
    perRoomBreakdowns.length > 0
      ? perRoomBreakdowns.reduce((sum, r) => sum + r.roomBaseTotal, 0)
      : order.total_price;
  const foodTotal = perRoomBreakdowns.reduce((sum, r) => sum + r.foodTotal, 0);
  const additionalChargesTotal = perRoomBreakdowns.reduce(
    (sum, r) => sum + r.additionalTotal,
    0
  );

  const activeVehicles = (order.vehicle_reservations ?? []).filter(
    (v) => v.status !== "Cancelled"
  );
  const vehicleTotal = activeVehicles.reduce((sum, v) => sum + v.total_cost, 0);

  const chargeableSubtotal =
    roomsTotal + foodTotal + additionalChargesTotal + vehicleTotal;
  const serviceChargePercent = Math.round(serviceChargeRate * 100);
  const serviceChargeAmount = includeServiceCharge
    ? Math.round(chargeableSubtotal * serviceChargeRate)
    : 0;

  const serviceChargeReason = includeServiceCharge
    ? `${serviceChargePercent}% Service Charge × ${chargeableSubtotal.toLocaleString()} LKR = ${serviceChargeAmount.toLocaleString()} LKR`
    : `Service Charge toggled OFF (${serviceChargePercent}% not applied)`;

  const grandTotal = chargeableSubtotal + serviceChargeAmount;

  // Completed payments recorded when booking was confirmed (never fabricate paid amounts if unpaid)
  const completedFromRecords = (order.payment_records ?? []).filter(
    (p) => p.status === "Completed"
  );

  const alreadyPaidRecords: PaymentCompletionRecord[] =
    completedFromRecords.length > 0
      ? completedFromRecords
      : order.payment_settled === true &&
        (order.status === "confirmed" || order.status === "checked_in" || order.status === "checked_out")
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
    additionalChargesTotal,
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
