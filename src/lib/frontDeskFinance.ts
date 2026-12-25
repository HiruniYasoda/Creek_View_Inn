import type {
  FrontDeskReservationItem,
  FrontDeskRoomItem,
  FrontDeskVehicleRequestItem,
} from "@/components/front-desk/frontDeskTypes";
import type {
  BudgetCategoryRow,
  FinancePaymentMethod,
  HotelExpenseRow,
  PettyCashShiftRow,
  RecurringBillRow,
} from "@/types/database.types";
import { computeCheckoutBreakdown } from "./frontDeskCheckout";
import {
  attachPageFooters,
  drawOfficialLetterhead,
  drawSignatureBlock,
} from "./frontDeskReportPdf";

export type {
  BudgetCategoryRow,
  FinancePaymentMethod,
  HotelExpenseRow,
  PettyCashShiftRow,
  RecurringBillRow,
};

export const DEFAULT_BUDGET_CATEGORIES: BudgetCategoryRow[] = [
  {
    id: "cat-kitchen",
    slug: "kitchen",
    name: "Kitchen & Groceries",
    description: "Vegetables, meats, spices, gas cylinders & dining provisions",
    monthly_limit: 120000,
    sort_order: 1,
    is_active: true,
  },
  {
    id: "cat-utilities",
    slug: "utilities",
    name: "Utilities",
    description: "CEB electricity, water, SLT fiber Wi-Fi, firewood & room heaters",
    monthly_limit: 45000,
    sort_order: 2,
    is_active: true,
  },
  {
    id: "cat-payroll",
    slug: "payroll",
    name: "Staff Salaries, Overtime & Driver Fees",
    description: "Monthly staff pay, overtime allowances & tour driver commissions",
    monthly_limit: 180000,
    sort_order: 3,
    is_active: true,
  },
  {
    id: "cat-fleet",
    slug: "fleet",
    name: "Vehicle Fleet",
    description: "Fuel, servicing, repairs, tyres, revenue license & insurance",
    monthly_limit: 50000,
    sort_order: 4,
    is_active: true,
  },
  {
    id: "cat-housekeeping",
    slug: "housekeeping",
    name: "Housekeeping & Maintenance",
    description: "Linen, toiletries, cleaning supplies, plumbing & electrical fixes",
    monthly_limit: 35000,
    sort_order: 5,
    is_active: true,
  },
  {
    id: "cat-other",
    slug: "other",
    name: "Taxes, Marketing & Other",
    description: "Municipal rates, booking commissions, printing & miscellaneous",
    monthly_limit: 25000,
    sort_order: 6,
    is_active: true,
  },
];

/**
 * Normalizes free-form Front Desk payment method descriptions into Cash, Card, or Bank Transfer.
 */
export function classifyPaymentMethod(method?: string | null): FinancePaymentMethod {
  const m = (method || "").toLowerCase();
  if (m.includes("card") || m.includes("visa") || m.includes("master") || m.includes("pos")) {
    return "Card";
  }
  if (
    m.includes("bank") ||
    m.includes("transfer") ||
    m.includes("slip") ||
    m.includes("deposit")
  ) {
    return "Bank Transfer";
  }
  return "Cash";
}

export interface ReceivableItem {
  id: string;
  reference: string;
  guestName: string;
  guestPhone: string;
  sourceLabel: string;
  status: string;
  totalBilled: number;
  paidSoFar: number;
  balanceDue: number;
  href: string;
}

export interface CollectedPaymentEntry {
  id: string;
  paidAt: string;
  reference: string;
  guestName: string;
  source: "Room Stay" | "Walk-In Vehicle";
  methodLabel: string;
  channel: FinancePaymentMethod;
  amount: number;
  href: string;
}

export interface RevenueAndReceivablesSummary {
  totalCollected: number;
  roomsCollected: number;
  foodCollected: number;
  vehiclesCollected: number;
  additionalCollected: number;
  serviceChargeCollected: number;
  discountGrantedTotal: number;
  cashCollected: number;
  cardCollected: number;
  bankTransferCollected: number;
  receivablesTotal: number;
  receivablesList: ReceivableItem[];
  recentPayments: CollectedPaymentEntry[];
}

function parseMetaFromNotes(notes?: string): {
  serviceCharge: boolean;
  discountAmount: number;
} {
  const text = notes || "";
  const serviceCharge = /Includes 10% Service Charge|\+10% Service Charge/i.test(text);
  const discMatch = text.match(/Discount:\s*-\s*([\d,]+)\s*LKR/i);
  const discountAmount = discMatch
    ? Math.max(0, Number(discMatch[1].replace(/,/g, "")) || 0)
    : 0;
  return { serviceCharge, discountAmount };
}

function matchesMonthPrefix(dateStr: string | undefined | null, monthPrefix: string): boolean {
  if (!monthPrefix || monthPrefix === "all") return true;
  if (!dateStr) return false;
  return dateStr.slice(0, 7) === monthPrefix;
}

/**
 * Computes automated Revenue, Stream Mix, Cash/Card/Bank splits, and Awaiting Receivables
 * directly from live Supabase booking_payments, bookings, and vehicle_bookings.
 */
export function computeRevenueAndReceivables(
  orders: FrontDeskReservationItem[],
  vehicleRequests: FrontDeskVehicleRequestItem[],
  rooms: FrontDeskRoomItem[],
  monthPrefix = "all"
): RevenueAndReceivablesSummary {
  let totalCollected = 0;
  let roomsCollected = 0;
  let foodCollected = 0;
  let vehiclesCollected = 0;
  let additionalCollected = 0;
  let serviceChargeCollected = 0;
  let discountGrantedTotal = 0;
  let cashCollected = 0;
  let cardCollected = 0;
  let bankTransferCollected = 0;

  const receivablesList: ReceivableItem[] = [];
  const recentPayments: CollectedPaymentEntry[] = [];

  orders.forEach((order) => {
    if (order.status === "cancelled") return;

    const meta = parseMetaFromNotes(order.special_requests);
    const breakdown = computeCheckoutBreakdown(
      order,
      rooms,
      meta.serviceCharge,
      undefined,
      meta.discountAmount
    );

    if (matchesMonthPrefix(order.check_in, monthPrefix)) {
      discountGrantedTotal += breakdown.discountAmount;
    }

    // Collect every Completed payment record filtered optionally by payment timestamp / check-in month
    const completedRecords = breakdown.alreadyPaidRecords;
    const orderPaidInRange = completedRecords.reduce((sum, rec) => {
      const dateStamp = rec.paid_at || order.check_in;
      if (!matchesMonthPrefix(dateStamp, monthPrefix)) return sum;
      const channel = classifyPaymentMethod(rec.method);
      if (channel === "Card") cardCollected += rec.amount;
      else if (channel === "Bank Transfer") bankTransferCollected += rec.amount;
      else cashCollected += rec.amount;

      recentPayments.push({
        id: rec.id,
        paidAt: rec.paid_at || order.check_in,
        reference: order.booking_reference,
        guestName: order.guest_name,
        source: "Room Stay",
        methodLabel: rec.method,
        channel,
        amount: rec.amount,
        href: `/front-desk/reservations/${order.id}`,
      });
      return sum + rec.amount;
    }, 0);

    totalCollected += orderPaidInRange;

    // Proportionally attribute collected payments across bill streams (rooms/food/vehicles/charges/SC)
    if (orderPaidInRange > 0) {
      const billDenom = breakdown.finalBillAfterDiscount > 0 ? breakdown.finalBillAfterDiscount : 1;
      const grossDenom = breakdown.grandTotal > 0 ? breakdown.grandTotal : 1;
      const collectedRatio = Math.min(1, orderPaidInRange / billDenom);
      const scaleFactor =
        breakdown.finalBillAfterDiscount > 0
          ? (orderPaidInRange * (breakdown.finalBillAfterDiscount / grossDenom)) /
            Math.max(1, breakdown.grandTotal)
          : collectedRatio;

      const roomsPart = Math.round(breakdown.roomsTotal * scaleFactor);
      const foodPart = Math.round(breakdown.foodTotal * scaleFactor);
      const vehPart = Math.round(breakdown.vehicleTotal * scaleFactor);
      const addPart = Math.round(breakdown.additionalChargesTotal * scaleFactor);
      const scPart = Math.max(
        0,
        orderPaidInRange - (roomsPart + foodPart + vehPart + addPart)
      );

      roomsCollected += roomsPart;
      foodCollected += foodPart;
      vehiclesCollected += vehPart;
      additionalCollected += addPart;
      serviceChargeCollected += scPart;
    }

    // Track unpaid/partial active or checked-out reservations as Awaiting Receivables
    if (order.status !== "pending" && breakdown.netPayableAtCheckout > 0) {
      receivablesList.push({
        id: order.id,
        reference: order.booking_reference,
        guestName: order.guest_name,
        guestPhone: order.guest_phone,
        sourceLabel: order.room_labels.join(", "),
        status: order.status.replace("_", " ").toUpperCase(),
        totalBilled: breakdown.finalBillAfterDiscount,
        paidSoFar: breakdown.alreadyPaidTotal,
        balanceDue: breakdown.netPayableAtCheckout,
        href:
          order.status === "checked_out"
            ? `/front-desk/reservations/${order.id}`
            : `/front-desk/check-out/${order.id}`,
      });
    }
  });

  // Add standalone External Walk-In vehicle rentals (avoid double counting In-House ones billed inside orders)
  vehicleRequests.forEach((vr) => {
    if (vr.status === "cancelled" || vr.customer_type === "in_house_booking") return;

    if (vr.payment_settled) {
      if (matchesMonthPrefix(vr.pickup_at, monthPrefix)) {
        totalCollected += vr.total_cost;
        vehiclesCollected += vr.total_cost;
        const channel = classifyPaymentMethod(vr.notes);
        if (channel === "Card") cardCollected += vr.total_cost;
        else if (channel === "Bank Transfer") bankTransferCollected += vr.total_cost;
        else cashCollected += vr.total_cost;

        recentPayments.push({
          id: `veh-pay-${vr.id}`,
          paidAt: vr.pickup_at,
          reference: vr.rental_number,
          guestName: vr.customer_name,
          source: "Walk-In Vehicle",
          methodLabel: "Vehicle Rental Settlement",
          channel,
          amount: vr.total_cost,
          href: `/front-desk/vehicles/${vr.id}`,
        });
      }
    } else if (vr.status !== "awaiting" && vr.total_cost > 0) {
      receivablesList.push({
        id: `veh-rec-${vr.id}`,
        reference: vr.rental_number,
        guestName: vr.customer_name,
        guestPhone: vr.customer_phone,
        sourceLabel: `${vr.model_name} (Walk-In)`,
        status: vr.status.toUpperCase(),
        totalBilled: vr.total_cost,
        paidSoFar: 0,
        balanceDue: vr.total_cost,
        href: `/front-desk/vehicles/${vr.id}`,
      });
    }
  });

  recentPayments.sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const receivablesTotal = receivablesList.reduce((sum, r) => sum + r.balanceDue, 0);

  return {
    totalCollected,
    roomsCollected,
    foodCollected,
    vehiclesCollected,
    additionalCollected,
    serviceChargeCollected,
    discountGrantedTotal,
    cashCollected,
    cardCollected,
    bankTransferCollected,
    receivablesTotal,
    receivablesList,
    recentPayments,
  };
}

export interface CategoryBudgetProgress {
  category: BudgetCategoryRow;
  spent: number;
  limit: number;
  remaining: number;
  percentUsed: number;
  alertLevel: "safe" | "warning" | "over";
}

export function computeBudgetProgress(
  categories: BudgetCategoryRow[],
  expenses: HotelExpenseRow[],
  monthPrefix = "all"
): {
  items: CategoryBudgetProgress[];
  totalBudgeted: number;
  totalSpent: number;
} {
  const filteredExpenses = expenses.filter((e) =>
    matchesMonthPrefix(e.expense_date, monthPrefix)
  );

  const items: CategoryBudgetProgress[] = categories
    .filter((c) => c.is_active)
    .map((cat) => {
      const spent = filteredExpenses
        .filter((e) => e.category_id === cat.id || e.category_name === cat.name)
        .reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const limit = Number(cat.monthly_limit) || 0;
      const percentUsed = limit > 0 ? Math.round((spent / limit) * 100) : spent > 0 ? 100 : 0;
      const alertLevel: CategoryBudgetProgress["alertLevel"] =
        limit > 0 && spent >= limit
          ? "over"
          : limit > 0 && percentUsed >= 75
          ? "warning"
          : "safe";

      return {
        category: cat,
        spent,
        limit,
        remaining: limit - spent,
        percentUsed,
        alertLevel,
      };
    });

  const totalBudgeted = items.reduce((s, i) => s + i.limit, 0);
  const totalSpent = filteredExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);

  return { items, totalBudgeted, totalSpent };
}

/**
 * Computes next due date ISO string after paying a recurring bill.
 */
export function advanceBillDueDate(
  currentDue: string,
  frequency: RecurringBillRow["frequency"],
  dueDay: number
): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(currentDue)
    ? new Date(`${currentDue}T00:00:00`)
    : new Date();
  const monthsToAdd = frequency === "Annual" ? 12 : frequency === "Quarterly" ? 3 : 1;
  base.setMonth(base.getMonth() + monthsToAdd);
  const maxDayInMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  base.setDate(Math.min(Math.max(1, dueDay || 1), maxDayInMonth));
  return base.toISOString().slice(0, 10);
}

/**
 * Generates an official Monthly Profit & Loss (P&L) PDF Report for Creek View Inn.
 */
export async function downloadMonthlyFinancialReportPdf(params: {
  monthLabel: string;
  revenue: RevenueAndReceivablesSummary;
  budgetProgress: {
    items: CategoryBudgetProgress[];
    totalBudgeted: number;
    totalSpent: number;
  };
  expenses: HotelExpenseRow[];
}) {
  const [{ default: JsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new JsPDF({ unit: "mm", format: "a4" });
  const { monthLabel, revenue, budgetProgress, expenses } = params;
  const netProfit = revenue.totalCollected - budgetProgress.totalSpent;

  let cursorY = drawOfficialLetterhead(
    doc,
    `Monthly Financial & P&L Report (${monthLabel})`,
    "Consolidated Revenue, Expenses, Budget Compliance & Cash Reconciliation"
  );

  // 1. Profit & Loss Summary Table
  autoTable(doc, {
    startY: cursorY,
    head: [["Financial Metric", "Amount (LKR)"]],
    body: [
      ["Total Collected Revenue (Cash + Card + Bank)", `${revenue.totalCollected.toLocaleString()} LKR`],
      ["  - Room Stay Earnings", `${revenue.roomsCollected.toLocaleString()} LKR`],
      ["  - Restaurant & Dining Orders", `${revenue.foodCollected.toLocaleString()} LKR`],
      ["  - Vehicle Rentals (In-House & Walk-In)", `${revenue.vehiclesCollected.toLocaleString()} LKR`],
      ["  - Additional & Service Charges", `${(revenue.additionalCollected + revenue.serviceChargeCollected).toLocaleString()} LKR`],
      ["Payment Channels: Cash / Card / Bank Transfer", `${revenue.cashCollected.toLocaleString()} / ${revenue.cardCollected.toLocaleString()} / ${revenue.bankTransferCollected.toLocaleString()} LKR`],
      ["Total Recorded Expenses", `- ${budgetProgress.totalSpent.toLocaleString()} LKR`],
      ["Net Operating Profit / Loss", `${netProfit.toLocaleString()} LKR`],
      ["Pending Guest Receivables (Awaiting Payment)", `${revenue.receivablesTotal.toLocaleString()} LKR`],
    ],
    theme: "grid",
    headStyles: { fillColor: [25, 28, 31], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
  });

  cursorY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;

  // 2. Category Budgets vs Actuals
  autoTable(doc, {
    startY: cursorY + 8,
    head: [["Expense Category", "Budget Cap", "Actual Spent", "Remaining", "Status"]],
    body: budgetProgress.items.map((item) => [
      item.category.name,
      `${item.limit.toLocaleString()} LKR`,
      `${item.spent.toLocaleString()} LKR`,
      `${item.remaining.toLocaleString()} LKR`,
      item.alertLevel === "over"
        ? `OVER (${item.percentUsed}%)`
        : item.alertLevel === "warning"
        ? `WARN (${item.percentUsed}%)`
        : `OK (${item.percentUsed}%)`,
    ]),
    theme: "striped",
    headStyles: { fillColor: [179, 130, 53], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8.5, cellPadding: 2.8 },
  });

  cursorY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 50;

  // 3. Expense Ledger Entries
  if (expenses.length > 0) {
    autoTable(doc, {
      startY: cursorY + 8,
      head: [["Date", "Category", "Vendor / Payee", "Method", "Source", "Amount (LKR)"]],
      body: expenses.slice(0, 40).map((exp) => [
        exp.expense_date,
        exp.category_name,
        exp.vendor_payee,
        exp.payment_method,
        exp.source === "petty_cash" ? "Petty Cash" : "Direct",
        `${Number(exp.amount).toLocaleString()} LKR`,
      ]),
      theme: "grid",
      headStyles: { fillColor: [25, 28, 31], textColor: 255, fontStyle: "bold" },
      styles: { fontSize: 8, cellPadding: 2.5 },
    });
    cursorY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
      cursorY + 40;
  }

  drawSignatureBlock(doc, cursorY + 4, `FIN-${monthLabel.replace(/\s+/g, "-")}`);
  attachPageFooters(doc);
  doc.save(`Creek-View-Inn-Financial-Report-${monthLabel.replace(/\s+/g, "-")}.pdf`);
}
