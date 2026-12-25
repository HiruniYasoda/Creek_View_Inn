import type { jsPDF } from "jspdf";
import type {
  FrontDeskReservationItem,
  ReservationStatus,
} from "@/components/front-desk/frontDeskTypes";

export const HOTEL_HEADER_INFO = {
  brandName: "Creek View Inn",
  address: "Creek View Inn, Nuwara Eliya, Sri Lanka",
  phone: "+94 76 523 5639",
  email: "creekviewiinn@gmail.com",
};

export interface ReservationFinancialSummary {
  roomTotal: number;
  foodTotal: number;
  additionalTotal: number;
  vehicleTotal: number;
  grandTotal: number;
  completedPaid: number;
  pendingAmount: number;
  balanceDue: number;
  paymentSummaryLabel: string;
}

export interface HistoryReportFilterMeta {
  statusFilter: "all" | ReservationStatus;
  dateLabel: string;
  nicQuery: string;
}

/**
 * Computes consistent stay, food, vehicle, and payment totals for a single reservation.
 * Handles runtime manual bookings cleanly even when optional arrays are omitted.
 */
export function computeReservationFinancials(
  order: FrontDeskReservationItem
): ReservationFinancialSummary {
  const roomTotal = order.total_price;
  const foodTotal = (order.food_orders ?? []).reduce(
    (sum, f) => sum + f.quantity * f.unit_price,
    0
  );
  const vehicleTotal = (order.vehicle_reservations ?? []).reduce(
    (sum, v) => sum + (v.status === "Cancelled" ? 0 : v.total_cost),
    0
  );
  const additionalTotal = (order.additional_charges ?? []).reduce(
    (sum, c) => sum + c.amount,
    0
  );
  const grandTotal = roomTotal + foodTotal + additionalTotal + vehicleTotal;

  const completedPaid = (order.payment_records ?? [])
    .filter((p) => p.status === "Completed")
    .reduce((sum, p) => sum + p.amount, 0);

  const pendingAmount = (order.payment_records ?? [])
    .filter((p) => p.status === "Pending")
    .reduce((sum, p) => sum + p.amount, 0);

  // Never assume room fees were collected unless explicit Completed records or payment_settled=true exist
  const effectivePaid =
    completedPaid > 0
      ? completedPaid
      : order.payment_settled === true &&
        (order.status === "confirmed" || order.status === "checked_in" || order.status === "checked_out")
      ? roomTotal
      : 0;

  const balanceDue = Math.max(0, grandTotal - effectivePaid);

  let paymentSummaryLabel = "Unpaid";
  if (order.status === "cancelled") {
    paymentSummaryLabel = "Cancelled / Void";
  } else if (balanceDue === 0 && effectivePaid > 0) {
    paymentSummaryLabel = "Paid in Full";
  } else if (effectivePaid > 0) {
    paymentSummaryLabel = "Partially Paid";
  } else if (pendingAmount > 0 || order.status === "pending") {
    paymentSummaryLabel = "Pending Verification";
  }

  return {
    roomTotal,
    foodTotal,
    additionalTotal,
    vehicleTotal,
    grandTotal,
    completedPaid: effectivePaid,
    pendingAmount,
    balanceDue,
    paymentSummaryLabel,
  };
}

/**
 * Formats guest count breakdown ("how many came") consistently across UI & PDF.
 */
export function formatGuestBreakdown(order: FrontDeskReservationItem): string {
  const adults = order.adults_count ?? order.guests_count;
  const children = order.children_count ?? 0;
  if (children > 0) {
    return `${order.guests_count} Guests (${adults} Adults, ${children} Children)`;
  }
  return `${order.guests_count} ${order.guests_count === 1 ? "Guest" : "Guests"} (${adults} Adults)`;
}

function formatIssuedTimestamp(): string {
  const now = new Date();
  const datePart = now.toISOString().split("T")[0];
  const timePart = now.toTimeString().slice(0, 5);
  return `${datePart} ${timePart}`;
}

function getLastTableY(doc: jsPDF, fallbackY: number): number {
  const typedDoc = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return typedDoc.lastAutoTable?.finalY ?? fallbackY;
}

/**
 * Draws the standardized Creek View Inn official letterhead and report heading on page 1.
 */
export function drawOfficialLetterhead(
  doc: jsPDF,
  reportHeading: string,
  subHeading: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Warm gold top accent bar
  doc.setFillColor(179, 130, 53);
  doc.rect(0, 0, pageWidth, 6, "F");

  // Brand Name & Official Address/Contact Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(25, 28, 31);
  doc.text(HOTEL_HEADER_INFO.brandName, 14, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(90, 96, 105);
  doc.text(HOTEL_HEADER_INFO.address, 14, 24);
  doc.text(
    `Tel: ${HOTEL_HEADER_INFO.phone}   |   Email: ${HOTEL_HEADER_INFO.email}`,
    14,
    29
  );

  // Divider line
  doc.setDrawColor(179, 130, 53);
  doc.setLineWidth(0.6);
  doc.line(14, 33, pageWidth - 14, 33);

  // Report Heading (`[Name] Report`)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(25, 28, 31);
  doc.text(reportHeading, 14, 42);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 108, 118);
  doc.text(subHeading, 14, 47.5);

  return 53;
}

/**
 * Draws the legal verification signature footer with dotted signature line, Position, and Date Issued.
 */
export function drawSignatureBlock(doc: jsPDF, startY: number, referenceTag: string) {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  const neededHeight = 46;

  let y = startY + 8;
  if (y + neededHeight > pageHeight - 16) {
    doc.addPage();
    y = 22;
  }

  // Subtle verification panel
  doc.setDrawColor(220, 224, 230);
  doc.setFillColor(249, 250, 251);
  doc.roundedRect(14, y, pageWidth - 28, 38, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(25, 28, 31);
  doc.text("OFFICIAL VERIFICATION & AUTHORIZATION", 18, y + 7);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(64, 69, 77);

  // Dotted signature line + position + issued date
  doc.text(
    "Verification Signature : ............................................................",
    18,
    y + 18
  );
  doc.text(
    "Position               : ............................................................",
    18,
    y + 26
  );
  doc.text(
    `Date Issued            : ${formatIssuedTimestamp()}`,
    18,
    y + 34
  );

  doc.setFontSize(8.5);
  doc.setTextColor(100, 108, 118);
  doc.text(`Document Ref: ${referenceTag}`, pageWidth - 18, y + 18, { align: "right" });
  doc.text("Creek View Inn · Front Desk", pageWidth - 18, y + 26, {
    align: "right",
  });
  doc.text("Valid for internal & legal audit use", pageWidth - 18, y + 34, {
    align: "right",
  });
}

export function attachPageFooters(doc: jsPDF) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(130, 136, 145);
    doc.text(
      `${HOTEL_HEADER_INFO.address}  |  ${HOTEL_HEADER_INFO.phone}  |  ${HOTEL_HEADER_INFO.email}`,
      14,
      pageHeight - 8
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 8, {
      align: "right",
    });
  }
}

/**
 * Generates and downloads a complete legal-ready Full Report PDF for a single reservation.
 */
export async function downloadSingleReservationReportPdf(
  order: FrontDeskReservationItem
) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const fin = computeReservationFinancials(order);

  let cursorY = drawOfficialLetterhead(
    doc,
    "Resort Suite Booking History Report",
    `Booking Ref: ${order.booking_reference}  |  Guest: ${order.guest_name} (${order.guest_nic})  |  Status: ${order.status.toUpperCase()}`
  );

  // 1. Guest & Occupancy Details
  autoTable(doc, {
    startY: cursorY,
    head: [["1. Guest Identification & Occupancy Details", "Recorded Information"]],
    body: [
      ["Booking Reference & Status", `${order.booking_reference} (${order.status.toUpperCase()})`],
      ["Guest Full Name", order.guest_name],
      ["NIC / Passport Number", order.guest_nic],
      ["Phone / Email", `${order.guest_phone}  |  ${order.guest_email}`],
      ["Guest Address / Origin", order.guest_address || "Recorded at Check-In Desk"],
      ["How Many Guests Came", formatGuestBreakdown(order)],
      ["Reserved Suites", order.room_labels.join(", ")],
      [
        "Check-In Date & Time",
        `${order.check_in} (${order.check_in_time || "14:00"})`,
      ],
      [
        "Check-Out Date & Time",
        `${order.check_out} (${order.check_out_time || "11:00"})`,
      ],
      ["Total Stay Duration", `${order.nights} ${order.nights === 1 ? "Night" : "Nights"}`],
    ],
    theme: "grid",
    headStyles: { fillColor: [179, 130, 53], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8.8, cellPadding: 2.5 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 62 } },
  });

  cursorY = getLastTableY(doc, cursorY) + 6;

  // 2. Payment Completion & Ledger Summary
  const paymentRows =
    (order.payment_records ?? []).length > 0
      ? (order.payment_records ?? []).map((p) => [
          p.paid_at,
          p.method,
          p.reference_no,
          p.verified_by,
          p.status,
          `${p.amount.toLocaleString()} LKR`,
        ])
      : [
          [
            "—",
            "No completed deposit slip recorded",
            order.guest_nic,
            "—",
            fin.paymentSummaryLabel,
            `${fin.completedPaid.toLocaleString()} LKR`,
          ],
        ];

  autoTable(doc, {
    startY: cursorY,
    head: [["Date / Time", "Payment Method", "Ref / Receipt", "Verified By", "Status", "Amount"]],
    body: [
      ...paymentRows,
      [
        "Totals",
        `Rooms: ${fin.roomTotal.toLocaleString()} | Food: ${fin.foodTotal.toLocaleString()} | Extras: ${fin.additionalTotal.toLocaleString()} | Vehicles: ${fin.vehicleTotal.toLocaleString()}`,
        `Grand Total: ${fin.grandTotal.toLocaleString()} LKR`,
        `Paid: ${fin.completedPaid.toLocaleString()} LKR`,
        fin.paymentSummaryLabel,
        `Bal: ${fin.balanceDue.toLocaleString()} LKR`,
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [27, 67, 50], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8.2, cellPadding: 2.3 },
  });

  cursorY = getLastTableY(doc, cursorY) + 6;

  // 3. Food & Dining Orders
  const foodRows =
    (order.food_orders ?? []).length > 0
      ? (order.food_orders ?? []).map((f) => [
          f.food_code,
          f.item_name,
          f.meal_category,
          f.room_label,
          String(f.quantity),
          `${f.unit_price.toLocaleString()} LKR`,
          `${(f.quantity * f.unit_price).toLocaleString()} LKR`,
          f.ordered_at,
        ])
      : [["—", "No food orders recorded during this stay.", "—", "—", "—", "—", "0 LKR", "—"]];

  autoTable(doc, {
    startY: cursorY,
    head: [["Code", "Food / Beverage Item", "Category", "Suite", "Qty", "Unit Price", "Total", "Ordered At"]],
    body: foodRows,
    theme: "grid",
    headStyles: { fillColor: [55, 65, 81], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8, cellPadding: 2.2 },
  });

  cursorY = getLastTableY(doc, cursorY) + 6;

  // 4. Vehicle Reservations
  const vehicleRows =
    (order.vehicle_reservations ?? []).length > 0
      ? (order.vehicle_reservations ?? []).map((v) => [
          v.model_name,
          v.vehicle_number,
          `${v.rental_type} (${v.duration_label})`,
          v.with_driver ? "With Driver" : "Self-Drive",
          `From ${v.pickup_at} to ${v.return_at}`,
          v.status,
          `${v.total_cost.toLocaleString()} LKR`,
        ])
      : [["—", "No vehicle reservations recorded for this guest.", "—", "—", "—", "—", "0 LKR"]];

  autoTable(doc, {
    startY: cursorY,
    head: [["Vehicle Model", "Plate No.", "Duration", "Driver", "Schedule", "Status", "Cost"]],
    body: vehicleRows,
    theme: "grid",
    headStyles: { fillColor: [55, 65, 81], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8, cellPadding: 2.2 },
  });

  cursorY = getLastTableY(doc, cursorY) + 4;

  // 5. Additional Charges (if any)
  if ((order.additional_charges ?? []).length > 0) {
    cursorY += 2;
    autoTable(doc, {
      startY: cursorY,
      head: [["Suite", "Reference of Changes", "Added At", "Amount"]],
      body: (order.additional_charges ?? []).map((c) => [
        c.room_label,
        c.reference,
        c.added_at,
        `${c.amount.toLocaleString()} LKR`,
      ]),
      theme: "grid",
      headStyles: { fillColor: [55, 65, 81], textColor: 255, fontStyle: "bold" },
      styles: { fontSize: 8, cellPadding: 2.2 },
    });
    cursorY = getLastTableY(doc, cursorY) + 4;
  }

  // Optional remarks & expiry notes
  if (order.special_requests || order.expired_reason) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(25, 28, 31);
    doc.text("Remarks / Audit Notes:", 14, cursorY + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(64, 69, 77);
    const noteText = [order.special_requests, order.expired_reason].filter(Boolean).join(" | ");
    doc.text(noteText, 14, cursorY + 9, {
      maxWidth: doc.internal.pageSize.getWidth() - 28,
    });
    cursorY += 14;
  }

  drawSignatureBlock(doc, cursorY, order.booking_reference);
  attachPageFooters(doc);

  doc.save(`Resort-Suite-Booking-History-Report-${order.booking_reference}.pdf`);
}

/**
 * Generates and downloads filtered findings from Reservations History (by Date Period, NIC, or Status).
 */
export async function downloadFilteredHistoryReportPdf(
  filteredOrders: FrontDeskReservationItem[],
  filterMeta: HistoryReportFilterMeta
) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  const trimmedNic = filterMeta.nicQuery.trim();
  const refTag = trimmedNic
    ? `NIC-${trimmedNic.toUpperCase()}`
    : filteredOrders.length === 1
    ? filteredOrders[0].booking_reference
    : "HIST-FINDINGS";

  const reportTitle = "Resort Suite Booking History Report";
  const subHeading = [
    `Ref: ${refTag}`,
    trimmedNic ? `NIC Filter: ${trimmedNic}` : null,
    `Date Period: ${filterMeta.dateLabel}`,
    `Status: ${filterMeta.statusFilter.replace("_", " ").toUpperCase()}`,
    `Records (${filteredOrders.length})`,
  ]
    .filter(Boolean)
    .join("  |  ");

  let cursorY = drawOfficialLetterhead(doc, reportTitle, subHeading);

  // Totals row across matched reservations
  const totalRoomRevenue = filteredOrders.reduce((s, o) => s + o.total_price, 0);
  const totalGrandAllServices = filteredOrders.reduce(
    (s, o) => s + computeReservationFinancials(o).grandTotal,
    0
  );

  const tableRows = filteredOrders.map((item) => {
    const fin = computeReservationFinancials(item);
    return [
      item.booking_reference,
      `${item.guest_name}\nNIC: ${item.guest_nic}`,
      item.guest_phone,
      `From ${item.check_in} to ${item.check_out}\n(${item.nights} ${item.nights === 1 ? "Night" : "Nights"})`,
      `${item.room_labels.join(", ")}\n${formatGuestBreakdown(item)}`,
      String((item.food_orders ?? []).length),
      String((item.vehicle_reservations ?? []).length),
      `${fin.grandTotal.toLocaleString()} LKR\n(${fin.paymentSummaryLabel})`,
      item.status.replace("_", " ").toUpperCase(),
    ];
  });

  autoTable(doc, {
    startY: cursorY,
    head: [
      [
        "Ref",
        "Guest & NIC",
        "Contact",
        "Stay Period & Duration",
        "Suites & Guests Came",
        "Food Orders",
        "Vehicles",
        "Total & Payment",
        "Status",
      ],
    ],
    body:
      tableRows.length > 0
        ? [
            ...tableRows,
            [
              "SUMMARY",
              `${filteredOrders.length} Record(s)`,
              "—",
              filterMeta.dateLabel,
              `Room Base: ${totalRoomRevenue.toLocaleString()} LKR`,
              "—",
              "—",
              `${totalGrandAllServices.toLocaleString()} LKR`,
              "—",
            ],
          ]
        : [["—", "No reservations matched the selected filter criteria.", "—", "—", "—", "0", "0", "0 LKR", "—"]],
    theme: "grid",
    headStyles: { fillColor: [179, 130, 53], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8.2, cellPadding: 2.3 },
  });

  cursorY = getLastTableY(doc, cursorY) + 4;
  drawSignatureBlock(doc, cursorY, refTag);
  attachPageFooters(doc);

  const slugPart = trimmedNic
    ? trimmedNic.replace(/[^a-zA-Z0-9_-]+/g, "-")
    : "Findings";
  doc.save(`Resort-Suite-Booking-History-Report-${slugPart}.pdf`);
}
