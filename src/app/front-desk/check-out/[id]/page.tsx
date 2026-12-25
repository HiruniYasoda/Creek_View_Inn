"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BedDouble,
  Car,
  CheckCircle2,
  CreditCard,
  FileText,
  LogOut,
  Percent,
  Receipt,
  Utensils,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import { computeCheckoutBreakdown } from "@/lib/frontDeskCheckout";
import CustomSelect from "@/components/CustomSelect";
import PaymentPromptModal from "@/components/front-desk/PaymentPromptModal";
import styles from "./page.module.css";

interface CompletedCheckoutSnapshot {
  bookingReference: string;
  guestName: string;
  roomsReleased: string[];
  grandTotal: number;
  discountAmount: number;
  finalBillAfterDiscount: number;
  alreadyPaidTotal: number;
  netSettledNow: number;
  totalEarned: number;
  serviceChargeIncluded: boolean;
  message: string;
}

/**
 * Single-Reservation Check-Out Settlement Page (/front-desk/check-out/[id]).
 * Shows:
 * - Already paid amount recorded when confirming reservation
 * - Rooms included & total for each room (room nightly math + food orders + explicit calculation reason)
 * - Vehicle rentals (if any)
 * - Toggle button to add 10% Service Charge + Manual Discount input
 * - Grand total, Total to Pay at Check-Out, Total Earned (Reserve + Check-Out), and Check-Out Confirmation
 */
export default function SingleReservationCheckOutPage() {
  const params = useParams<{ id: string }>();
  const { orders, rooms, checkOutOrder } = useFrontDesk();

  const [includeServiceCharge, setIncludeServiceCharge] = useState(false);
  const [discountInput, setDiscountInput] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash at Front Desk");
  const [settlementNote, setSettlementNote] = useState("");
  const [verifiedSettled, setVerifiedSettled] = useState(false);
  const [showPaymentPrompt, setShowPaymentPrompt] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [completedSnapshot, setCompletedSnapshot] = useState<CompletedCheckoutSnapshot | null>(
    null
  );

  const order = orders.find((o) => o.id === params.id);

  const parsedDiscount =
    discountInput.trim() !== "" && Number.isFinite(Number(discountInput))
      ? Math.max(0, Math.round(Number(discountInput)))
      : 0;

  // Compute live itemized breakdown responding immediately to Service Charge toggle & Manual Discount
  const breakdown = useMemo(() => {
    if (!order) return null;
    return computeCheckoutBreakdown(
      order,
      rooms,
      includeServiceCharge,
      undefined,
      parsedDiscount
    );
  }, [order, rooms, includeServiceCharge, parsedDiscount]);

  // Completed Checkout Success Screen
  if (completedSnapshot) {
    return (
      <div className={styles.wrapper} id="checkout-completed-view">
        <motion.section
          className={styles.successCard}
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
        >
          <CheckCircle2 size={48} color="#16a34a" style={{ margin: "0 auto 0.85rem" }} />
          <h1 style={{ fontSize: "1.45rem", fontWeight: 700, margin: "0 0 0.45rem", color: "var(--text-primary)" }}>
            Check-Out Confirmed &amp; Suites Released!
          </h1>
          <p style={{ color: "var(--text-secondary)", margin: "0 0 1.25rem", fontSize: "0.92rem" }}>
            {completedSnapshot.message}
          </p>

          <div
            style={{
              maxWidth: "460px",
              margin: "0 auto 1.5rem",
              padding: "1rem 1.2rem",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border)",
              backgroundColor: "var(--bg-secondary)",
              textAlign: "left",
              fontSize: "0.86rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.4rem",
            }}
          >
            <div>
              <strong>Ref &amp; Guest:</strong> {completedSnapshot.bookingReference} · {completedSnapshot.guestName}
            </div>
            <div>
              <strong>Released Suites:</strong> {completedSnapshot.roomsReleased.join(", ")}
            </div>
            <div>
              <strong>Grand Total ({completedSnapshot.serviceChargeIncluded ? "with 10% Service Charge" : "No Service Charge"}):</strong>{" "}
              {completedSnapshot.grandTotal.toLocaleString()} LKR
            </div>
            {completedSnapshot.discountAmount > 0 && (
              <div>
                <strong>Discount Granted:</strong>{" "}
                <span style={{ color: "#d97706" }}>
                  - {completedSnapshot.discountAmount.toLocaleString()} LKR
                </span>{" "}
                (Final Bill: {completedSnapshot.finalBillAfterDiscount.toLocaleString()} LKR)
              </div>
            )}
            <div>
              <strong>Paid on Reserve / Confirm:</strong> {completedSnapshot.alreadyPaidTotal.toLocaleString()} LKR
            </div>
            <div>
              <strong>Paid at Check-Out:</strong> {completedSnapshot.netSettledNow.toLocaleString()} LKR
            </div>
            <div style={{ borderTop: "1px dashed var(--border)", paddingTop: "0.35rem", marginTop: "0.15rem" }}>
              <strong>Total Paid (Hotel Earning):</strong>{" "}
              <strong style={{ color: "#16a34a" }}>
                {completedSnapshot.totalEarned.toLocaleString()} LKR
              </strong>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.75rem" }}>
            <Link href="/front-desk/check-out" className="btn btn-primary" style={{ textDecoration: "none" }}>
              Back to Confirmed Check-Outs
            </Link>
            <Link
              href={`/front-desk/reservations/${params.id}`}
              className="btn btn-secondary"
              style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
            >
              <FileText size={15} /> View Full History Report
            </Link>
            <Link href="/front-desk" className="btn btn-secondary" style={{ textDecoration: "none" }}>
              Front Desk Landing
            </Link>
          </div>
        </motion.section>
      </div>
    );
  }

  if (!order || !breakdown) {
    return (
      <div className={styles.wrapper}>
        <Link href="/front-desk/check-out" className={styles.backLink}>
          <ArrowLeft size={15} /> Back to Confirmed Check-Outs
        </Link>
        <div className={styles.sectionCard}>
          <h1 className={styles.pageTitle}>Reservation Not Found</h1>
          <p className={styles.pageSubtitle}>
            No booking matching ID &ldquo;{params.id}&rdquo; was found.
          </p>
        </div>
      </div>
    );
  }

  if (order.status !== "confirmed" && order.status !== "checked_in") {
    return (
      <div className={styles.wrapper}>
        <Link href="/front-desk/check-out" className={styles.backLink}>
          <ArrowLeft size={15} /> Back to Confirmed Check-Outs
        </Link>
        <div className={styles.sectionCard}>
          <h1 className={styles.pageTitle}>Booking {order.booking_reference} Not Active for Check-Out</h1>
          <p className={styles.pageSubtitle}>
            Current status is <strong>{order.status.replace("_", " ").toUpperCase()}</strong>. Only active stays can be checked out.
          </p>
          <div style={{ marginTop: "0.5rem" }}>
            <Link href={`/front-desk/reservations/${order.id}`} className="btn btn-secondary" style={{ textDecoration: "none" }}>
              View Full Booking Report
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const executeCheckOut = (paymentCollected: boolean) => {
    setErrorMsg("");
    const paidAmount = paymentCollected ? breakdown.netPayableAtCheckout : 0;
    const res = checkOutOrder(order.id, {
      includeServiceCharge,
      serviceChargeAmount: breakdown.serviceChargeAmount,
      discountAmount: breakdown.discountAmount,
      discountReason,
      netPaidNow: paidAmount,
      paymentMethod,
      note: settlementNote,
      paymentCollected,
    });

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setCompletedSnapshot({
      bookingReference: order.booking_reference,
      guestName: order.guest_name,
      roomsReleased: order.room_labels,
      grandTotal: breakdown.grandTotal,
      discountAmount: breakdown.discountAmount,
      finalBillAfterDiscount: breakdown.finalBillAfterDiscount,
      alreadyPaidTotal: breakdown.alreadyPaidTotal,
      netSettledNow: paidAmount,
      totalEarned: breakdown.alreadyPaidTotal + paidAmount,
      serviceChargeIncluded: includeServiceCharge,
      message: res.message,
    });
  };

  const handleConfirmCheckOut = () => {
    setErrorMsg("");
    if (!verifiedSettled && breakdown.netPayableAtCheckout > 0) {
      setShowPaymentPrompt(true);
      return;
    }
    executeCheckOut(true);
  };

  return (
    <div className={styles.wrapper} id={`checkout-detail-page-${order.booking_reference}`}>
      {/* Top Bar */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk/check-out" className={styles.backLink} id="checkout-detail-back-link">
            <ArrowLeft size={15} /> Back to Confirmed Check-Outs
          </Link>
          <h1 className={styles.pageTitle}>Check-Out · {order.guest_name}</h1>
          <p className={styles.pageSubtitle}>
            NIC: <strong>{order.guest_nic}</strong> &nbsp;|&nbsp; Stay: From {order.check_in} to {order.check_out} ({order.nights}{" "}
            {order.nights === 1 ? "Night" : "Nights"} · {order.guests_count} Guests)
          </p>
        </div>

        <div className={styles.headerBadges}>
          <span className={styles.refBadge}>Ref: {order.booking_reference}</span>
          <span className={styles.statusConfirmed}>
            {order.status === "checked_in" ? "Checked In · In-House" : "Confirmed Stay"}
          </span>
        </div>
      </div>

      {/* Section 1: Already Paid When Confirming */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        aria-label="Payments already made on confirmation"
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <CreditCard size={18} color="var(--primary-gold)" />
            1. Already Paid When Confirming
          </h2>
          <span className={styles.paidHighlightPill} id="checkout-already-paid-pill">
            <CheckCircle2 size={15} />
            Already Paid: {breakdown.alreadyPaidTotal.toLocaleString()} LKR
          </span>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Paid Date / Time</th>
                <th>Payment Method</th>
                <th>Reference / Slip No.</th>
                <th>Verified By</th>
                <th>Status</th>
                <th>Amount Paid</th>
              </tr>
            </thead>
            <tbody>
              {breakdown.alreadyPaidRecords.map((pay) => (
                <tr key={pay.id}>
                  <td>{pay.paid_at}</td>
                  <td>{pay.method}</td>
                  <td>{pay.reference_no}</td>
                  <td>{pay.verified_by}</td>
                  <td>
                    <strong style={{ color: "#16a34a" }}>{pay.status}</strong>
                  </td>
                  <td>
                    <strong>{pay.amount.toLocaleString()} LKR</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.section>

      {/* Section 2: Rooms Included & Total For Each Room (Including Food Orders + Why Calculated) */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.04 }}
        aria-label="Per-room stay and food charge calculations"
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <BedDouble size={18} color="var(--primary-gold)" />
            2. Rooms Included &amp; Per-Room Calculation ({breakdown.perRoomBreakdowns.length})
          </h2>
          <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--text-secondary)" }}>
            Rooms + Food Combined: {(breakdown.roomsTotal + breakdown.foodTotal).toLocaleString()} LKR
          </span>
        </div>

        <div className={styles.roomCalcList}>
          {breakdown.perRoomBreakdowns.map((roomItem) => (
            <div key={roomItem.roomId} className={styles.roomCalcCard} id={`checkout-room-card-${roomItem.roomId}`}>
              <div className={styles.roomCalcHeader}>
                <div>
                  <h3 className={styles.roomNameTitle}>
                    {roomItem.roomName} · {roomItem.roomType}
                  </h3>
                  <div className={styles.roomMetaSub}>
                    {roomItem.floor} · Rate: {roomItem.nightlyRate.toLocaleString()} LKR / night
                  </div>
                </div>
                <span className={styles.roomTotalPill} id={`checkout-room-total-${roomItem.roomId}`}>
                  Room Total: {roomItem.roomSubtotal.toLocaleString()} LKR
                </span>
              </div>

              {/* Explicit explanation of why Room Stay Base was calculated */}
              <div className={styles.formulaBanner}>
                <span>
                  <strong>Why Room Stay Calculated:</strong> {roomItem.roomFormulaReason}
                </span>
                <strong>{roomItem.roomBaseTotal.toLocaleString()} LKR</strong>
              </div>

              {/* Food Orders Made For This Room */}
              <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.84rem", fontWeight: 700, color: "var(--text-primary)" }}>
                  <Utensils size={14} color="var(--primary-gold)" />
                  Food Orders Charged to {roomItem.roomName} ({roomItem.foodOrders.length})
                </div>

                {roomItem.foodOrders.length === 0 ? (
                  <div className={styles.emptyNotice}>
                    No food or beverage orders made for {roomItem.roomName} (0 LKR).
                  </div>
                ) : (
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Code</th>
                          <th>Food / Beverage Item</th>
                          <th>Meal</th>
                          <th>Ordered At</th>
                          <th>Calculation</th>
                          <th>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {roomItem.foodOrders.map((food) => {
                          const lineTotal = food.quantity * food.unit_price;
                          return (
                            <tr key={food.id}>
                              <td>{food.food_code}</td>
                              <td><strong>{food.item_name}</strong></td>
                              <td>{food.meal_category}</td>
                              <td>{food.ordered_at}</td>
                              <td>
                                {food.quantity} × {food.unit_price.toLocaleString()} LKR
                              </td>
                              <td>
                                <strong>{lineTotal.toLocaleString()} LKR</strong>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Additional Charges Recorded For This Room (if any) */}
              {roomItem.additionalCharges.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.84rem", fontWeight: 700, color: "var(--text-primary)" }}>
                    <Receipt size={14} color="var(--primary-gold)" />
                    Additional Charges for {roomItem.roomName} ({roomItem.additionalCharges.length})
                  </div>
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Reference of Changes</th>
                          <th>Added At</th>
                          <th>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {roomItem.additionalCharges.map((chg) => (
                          <tr key={chg.id}>
                            <td>
                              <strong>{chg.reference}</strong>
                            </td>
                            <td>{chg.added_at}</td>
                            <td>
                              <strong style={{ color: "var(--primary-gold)" }}>
                                {chg.amount.toLocaleString()} LKR
                              </strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Per-Room Summary Reason */}
              <div className={styles.roomFooterFormula}>
                <span style={{ color: "var(--text-secondary)" }}>
                  <strong>Calculation Summary:</strong> {roomItem.subtotalReason}
                </span>
                <span style={{ color: "var(--primary-gold)", fontSize: "0.95rem" }}>
                  {roomItem.roomSubtotal.toLocaleString()} LKR
                </span>
              </div>
            </div>
          ))}
        </div>
      </motion.section>

      {/* Optional Vehicle Rentals Section if present */}
      {breakdown.activeVehicles.length > 0 && (
        <motion.section
          className={styles.sectionCard}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.08 }}
          aria-label="Vehicle rentals included"
        >
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Car size={18} color="var(--primary-gold)" />
              Vehicle Reservations Attached ({breakdown.activeVehicles.length})
            </h2>
            <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--text-secondary)" }}>
              Vehicles Subtotal: {breakdown.vehicleTotal.toLocaleString()} LKR
            </span>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Model &amp; Plate</th>
                  <th>Type &amp; Duration</th>
                  <th>Schedule</th>
                  <th>Status</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.activeVehicles.map((veh) => (
                  <tr key={veh.id}>
                    <td>{veh.room_label || order.room_labels.join(", ")}</td>
                    <td>
                      <strong>{veh.model_name}</strong> ({veh.vehicle_number})
                    </td>
                    <td>
                      {veh.rental_type} · {veh.duration_label}
                    </td>
                    <td>
                      From {veh.pickup_at} to {veh.return_at}
                    </td>
                    <td>{veh.status}</td>
                    <td>
                      <strong>{veh.total_cost.toLocaleString()} LKR</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.section>
      )}

      {/* Section 3: Service Charge Toggle, Final Total & Check-Out Confirmation */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.12 }}
        aria-label="Service charge toggle, final total, and checkout confirmation"
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Receipt size={18} color="var(--primary-gold)" />
            3. Service Charge Toggle, Final Total &amp; Check-Out Confirmation
          </h2>
        </div>

        {/* Toggle Button to Add Service Charge */}
        <div
          className={`${styles.serviceChargeToggleBox} ${
            includeServiceCharge ? styles.serviceChargeToggleBoxActive : ""
          }`}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontWeight: 700, color: "var(--text-primary)", fontSize: "0.95rem" }}>
              <Percent size={16} color="var(--primary-gold)" />
              Hospitality Service Charge ({breakdown.serviceChargePercent}%)
            </div>
            <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>
              {breakdown.serviceChargeReason}
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={includeServiceCharge}
            onClick={() => setIncludeServiceCharge((prev) => !prev)}
            className={`${styles.toggleSwitchBtn} ${
              includeServiceCharge ? styles.toggleSwitchBtnActive : ""
            }`}
            id="checkout-service-charge-toggle"
          >
            <span
              className={`${styles.switchTrack} ${
                includeServiceCharge ? styles.switchTrackActive : ""
              }`}
            >
              <span className={styles.switchThumb} />
            </span>
            <span>{includeServiceCharge ? "Service Charge Added (+10%)" : "Add Service Charge (+10%)"}</span>
          </button>
        </div>

        {/* Manual Discount / Deduction Card (Minus Adjustments) */}
        <div className={styles.discountBox}>
          <div className={styles.discountHeaderRow}>
            <div>
              <div style={{ fontWeight: 700, color: "var(--text-primary)", fontSize: "0.95rem" }}>
                Manual Discount / Deduction (− LKR)
              </div>
              <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>
                Subtract an optional hospitality or negotiated discount before finalizing Check-Out.
              </div>
            </div>

            <div className={styles.discountPresetRow}>
              <button
                type="button"
                onClick={() => setDiscountInput("")}
                className={styles.presetPillBtn}
                id="checkout-discount-clear-btn"
              >
                No Discount
              </button>
              <button
                type="button"
                onClick={() =>
                  setDiscountInput(String(Math.round(breakdown.grandTotal * 0.05)))
                }
                className={styles.presetPillBtn}
                id="checkout-discount-5-btn"
              >
                5% ({Math.round(breakdown.grandTotal * 0.05).toLocaleString()})
              </button>
              <button
                type="button"
                onClick={() =>
                  setDiscountInput(String(Math.round(breakdown.grandTotal * 0.1)))
                }
                className={styles.presetPillBtn}
                id="checkout-discount-10-btn"
              >
                10% ({Math.round(breakdown.grandTotal * 0.1).toLocaleString()})
              </button>
            </div>
          </div>

          <div className={styles.discountInputsGrid}>
            <div className={styles.fieldGroup}>
              <label htmlFor="checkout-discount-amount" className="form-label">
                Discount Amount (LKR)
              </label>
              <input
                id="checkout-discount-amount"
                type="number"
                min={0}
                max={breakdown.grandTotal}
                step={50}
                placeholder="0"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className={styles.inputControl}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="checkout-discount-reason" className="form-label">
                Discount Reason (Optional)
              </label>
              <input
                id="checkout-discount-reason"
                type="text"
                placeholder="e.g., Loyal guest discount, Goodwill adjustment..."
                value={discountReason}
                onChange={(e) => setDiscountReason(e.target.value)}
                className={styles.inputControl}
              />
            </div>
          </div>
        </div>

        {/* Final Totals & Settlement Confirmation Two-Column Grid */}
        <div className={styles.settlementGrid}>
          {/* Left: Total Calculation Ledger */}
          <div className={styles.totalsLedger}>
            <div className={styles.ledgerRow}>
              <span>Rooms Stay Total ({breakdown.perRoomBreakdowns.length} Suite{breakdown.perRoomBreakdowns.length === 1 ? "" : "s"})</span>
              <span className={styles.ledgerColon}>:</span>
              <span className={styles.ledgerValue}>{breakdown.roomsTotal.toLocaleString()} LKR</span>
            </div>
            <div className={styles.ledgerRow}>
              <span>Food Orders Total</span>
              <span className={styles.ledgerColon}>:</span>
              <span className={styles.ledgerValue}>{breakdown.foodTotal.toLocaleString()} LKR</span>
            </div>
            {breakdown.additionalChargesTotal > 0 && (
              <div className={styles.ledgerRow}>
                <span>Additional Charges Total</span>
                <span className={styles.ledgerColon}>:</span>
                <span className={styles.ledgerValue}>
                  {breakdown.additionalChargesTotal.toLocaleString()} LKR
                </span>
              </div>
            )}
            {breakdown.vehicleTotal > 0 && (
              <div className={styles.ledgerRow}>
                <span>Vehicle Rentals Total</span>
                <span className={styles.ledgerColon}>:</span>
                <span className={styles.ledgerValue}>{breakdown.vehicleTotal.toLocaleString()} LKR</span>
              </div>
            )}
            <div className={`${styles.ledgerRow} ${styles.ledgerDivider}`}>
              <span>Subtotal Before Service Charge</span>
              <span className={styles.ledgerColon}>:</span>
              <span className={styles.ledgerValue}>{breakdown.chargeableSubtotal.toLocaleString()} LKR</span>
            </div>
            <div className={styles.ledgerRow}>
              <span>Service Charge ({includeServiceCharge ? `${breakdown.serviceChargePercent}%` : "OFF"})</span>
              <span className={styles.ledgerColon}>:</span>
              <span
                className={styles.ledgerValue}
                style={{ color: includeServiceCharge ? "var(--primary-gold)" : "var(--text-muted)" }}
                id="checkout-service-charge-amount"
              >
                + {breakdown.serviceChargeAmount.toLocaleString()} LKR
              </span>
            </div>
            <div className={`${styles.ledgerRow} ${styles.ledgerDivider}`}>
              <strong style={{ color: "var(--text-primary)" }}>Grand Total</strong>
              <span className={styles.ledgerColon}>:</span>
              <span className={styles.ledgerValue} id="checkout-grand-total">
                {breakdown.grandTotal.toLocaleString()} LKR
              </span>
            </div>
            {breakdown.discountAmount > 0 && (
              <>
                <div className={styles.ledgerRow}>
                  <span style={{ color: "#d97706", fontWeight: 600 }}>
                    Less: Discount{discountReason.trim() ? ` (${discountReason.trim()})` : ""}
                  </span>
                  <span className={styles.ledgerColon}>:</span>
                  <span className={styles.ledgerValue} style={{ color: "#d97706" }} id="checkout-discount-display">
                    - {breakdown.discountAmount.toLocaleString()} LKR
                  </span>
                </div>
                <div className={styles.ledgerRow}>
                  <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                    Final Bill (After Discount)
                  </span>
                  <span className={styles.ledgerColon}>:</span>
                  <span className={styles.ledgerValue} id="checkout-after-discount">
                    {breakdown.finalBillAfterDiscount.toLocaleString()} LKR
                  </span>
                </div>
              </>
            )}
            <div className={styles.ledgerRow}>
              <span style={{ color: "#16a34a", fontWeight: 600 }}>Less: Already Paid on Reserve</span>
              <span className={styles.ledgerColon}>:</span>
              <span className={styles.ledgerValue} style={{ color: "#16a34a" }}>
                - {breakdown.alreadyPaidTotal.toLocaleString()} LKR
              </span>
            </div>
            <div className={`${styles.ledgerRow} ${styles.netPayableRow}`}>
              <span>Total to Pay at Check-Out</span>
              <span className={styles.ledgerColon}>:</span>
              <span className={styles.ledgerValue} style={{ color: "var(--primary-gold)" }} id="checkout-net-payable">
                {breakdown.netPayableAtCheckout.toLocaleString()} LKR
              </span>
            </div>
            <div className={`${styles.ledgerRow} ${styles.totalEarningRow}`} id="checkout-total-earning-row">
              <span>
                Total Paid / Earning (Reserve + Check-Out)
              </span>
              <span className={styles.ledgerColon}>:</span>
              <span className={styles.ledgerValue} style={{ color: "#16a34a", fontSize: "1.02rem" }}>
                {breakdown.totalPaidIncludingCheckout.toLocaleString()} LKR
              </span>
            </div>
          </div>

          {/* Right: Final Payment Verification & Check-Out Confirm Button */}
          <div className={styles.confirmBox}>
            <div className={styles.fieldGroup}>
              <label htmlFor="checkout-payment-method" className="form-label">
                Final Settlement Method
              </label>
              <CustomSelect
                compact
                id="checkout-payment-method"
                value={paymentMethod}
                onChange={setPaymentMethod}
                options={[
                  { value: "Cash at Front Desk", label: "Cash at Front Desk" },
                  { value: "Card Terminal (Visa / Master)", label: "Card Terminal (Visa / Master)" },
                  { value: "Bank Transfer Verified", label: "Bank Transfer Verified" },
                ]}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="checkout-settlement-note" className="form-label">
                Settlement Receipt / Check-Out Note
              </label>
              <input
                id="checkout-settlement-note"
                type="text"
                placeholder="Optional receipt number or key return note..."
                value={settlementNote}
                onChange={(e) => setSettlementNote(e.target.value)}
                className={styles.inputControl}
              />
            </div>

            {errorMsg && (
              <div style={{ fontSize: "0.82rem", color: "#dc2626", fontWeight: 600 }}>
                {errorMsg}
              </div>
            )}

            <label
              htmlFor="checkout-verify-settled-checkbox"
              className={`${styles.verifyCheckboxRow} ${
                verifiedSettled ? styles.verifyCheckboxRowActive : ""
              }`}
            >
              <input
                id="checkout-verify-settled-checkbox"
                type="checkbox"
                checked={verifiedSettled}
                onChange={(e) => {
                  setVerifiedSettled(e.target.checked);
                  setErrorMsg("");
                }}
              />
              <span>
                Confirm {breakdown.netPayableAtCheckout.toLocaleString()} LKR settlement verified &amp; approve guest check-out
              </span>
            </label>

            <button
              type="button"
              onClick={handleConfirmCheckOut}
              className="btn btn-success"
              style={{
                width: "100%",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.45rem",
              }}
              id="checkout-confirm-final-btn"
            >
              <LogOut size={16} /> Confirm Check-Out &amp; Release Suite(s)
            </button>
          </div>
        </div>
      </motion.section>

      <PaymentPromptModal
        isOpen={showPaymentPrompt}
        actionLabel="Confirm Check-Out"
        guestName={order.guest_name}
        bookingReference={order.booking_reference}
        amountDue={breakdown.netPayableAtCheckout}
        onCancel={() => setShowPaymentPrompt(false)}
        onConfirmWithoutMoney={() => {
          setShowPaymentPrompt(false);
          executeCheckOut(false);
        }}
        onConfirmWithPayment={() => {
          setShowPaymentPrompt(false);
          executeCheckOut(true);
        }}
      />
    </div>
  );
}
