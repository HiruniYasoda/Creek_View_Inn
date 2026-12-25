"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Download,
  UserCheck,
  CreditCard,
  Utensils,
  Car,
  FileCheck2,
  Check,
  Hourglass,
  X,
  RotateCcw,
  MessageSquare,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import { findOrderConflicts } from "@/components/front-desk/frontDeskTypes";
import { ConfirmReservationModal } from "@/components/front-desk/ReservationModals";
import {
  HOTEL_HEADER_INFO,
  computeReservationFinancials,
  downloadSingleReservationReportPdf,
  formatGuestBreakdown,
} from "@/lib/frontDeskReportPdf";
import styles from "./page.module.css";

/**
 * Dedicated Inner Full Legal & Audit Report Page for a single reservation (/front-desk/reservations/[id]).
 * Displays occupancy counts ("how many came, how long have been"), payment completions,
 * all food orders, vehicle reservations, verification signature layout, and 1-click PDF download.
 */
export default function ReservationFullReportPage() {
  const params = useParams<{ id: string }>();
  const {
    orders,
    confirmOrder,
    rejectOrder,
    restoreExpiredOrder,
    extendOrderHold,
  } = useFrontDesk();

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  const order = orders.find((o) => o.id === params.id);

  if (!order) {
    return (
      <div className={styles.wrapper}>
        <Link href="/front-desk/reservations" className={styles.backLink}>
          <ArrowLeft size={15} /> Back to Reservations History
        </Link>
        <div className={styles.reportSheet}>
          <h1 className={styles.reportTitle}>Reservation Record Not Found</h1>
          <p className={styles.reportSubtitle}>
            No booking matching ID &ldquo;{params.id}&rdquo; exists in the current Front Desk session.
          </p>
        </div>
      </div>
    );
  }

  const financials = computeReservationFinancials(order);
  const conflicts = findOrderConflicts(order, orders);
  const foodOrders = order.food_orders ?? [];
  const vehicleReservations = order.vehicle_reservations ?? [];
  const additionalCharges = order.additional_charges ?? [];
  const paymentRecords = order.payment_records ?? [];

  const handleDownloadPdf = async () => {
    try {
      setDownloadingPdf(true);
      await downloadSingleReservationReportPdf(order);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleConfirmBooking = (
    bookingId: string,
    releaseCompetingIds: string[],
    paymentCollected = true
  ) => {
    const res = confirmOrder(bookingId, releaseCompetingIds, paymentCollected);
    setConfirmOpen(false);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const handleExtendHold = () => {
    const res = extendOrderHold(order.id, 2);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const handleCancelOrder = () => {
    const res = rejectOrder(order.id);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const handleRestoreOrder = () => {
    const res = restoreExpiredOrder(order.id);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const whatsappHref = `https://wa.me/${order.guest_phone.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
    `Hello ${order.guest_name}, this is Creek View Inn Front Desk regarding reservation ${order.booking_reference}.`
  )}`;

  const statusBadgeClass =
    order.status === "confirmed" || order.status === "checked_in"
      ? styles.statusConfirmed
      : order.status === "pending"
      ? styles.statusPending
      : order.status === "checked_out"
      ? styles.statusCheckedOut
      : styles.statusCancelled;

  return (
    <div className={styles.wrapper} id={`reservation-report-page-${order.booking_reference}`}>
      {/* Top Bar: Navigation, Officer Actions & Download PDF */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk/reservations" className={styles.backLink} id="report-back-to-history">
            <ArrowLeft size={15} /> Back to Reservations History
          </Link>
        </div>

        <div className={styles.topActions}>
          {/* Officer Action Controls cleanly tucked inside the detailed report view */}
          {order.status === "pending" && (
            <>
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="btn btn-secondary"
                style={{ padding: "0.48rem 0.9rem", fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
                id="report-confirm-btn"
              >
                <Check size={14} /> Confirm Booking
              </button>
              <button
                type="button"
                onClick={handleExtendHold}
                className="btn btn-secondary"
                style={{ padding: "0.48rem 0.9rem", fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
                id="report-extend-btn"
              >
                <Hourglass size={14} /> +2h Hold
              </button>
              <button
                type="button"
                onClick={handleCancelOrder}
                className="btn btn-secondary"
                style={{ padding: "0.48rem 0.9rem", fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: "0.35rem", color: "#dc2626" }}
                id="report-cancel-btn"
              >
                <X size={14} /> Cancel
              </button>
            </>
          )}

          {(order.status === "confirmed" || order.status === "checked_in") && (
            <button
              type="button"
              onClick={handleCancelOrder}
              className="btn btn-secondary"
              style={{ padding: "0.48rem 0.9rem", fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: "0.35rem", color: "#dc2626" }}
              id="report-cancel-confirmed-btn"
            >
              <X size={14} /> Cancel Stay
            </button>
          )}

          {order.status === "cancelled" && (
            <button
              type="button"
              onClick={handleRestoreOrder}
              className="btn btn-secondary"
              style={{ padding: "0.48rem 0.9rem", fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
              id="report-restore-btn"
            >
              <RotateCcw size={14} /> Restore Hold
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="btn btn-primary"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}
            id="report-download-single-pdf-btn"
          >
            <Download size={16} />
            {downloadingPdf ? "Generating PDF..." : "Download Report (PDF)"}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div
          className={styles.feedbackBanner}
          style={
            feedbackIsError
              ? {
                  backgroundColor: "rgba(220, 38, 38, 0.12)",
                  borderColor: "rgba(220, 38, 38, 0.35)",
                  color: "#dc2626",
                }
              : undefined
          }
          role="status"
        >
          <span>{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg("")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "inherit" }}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Official Full Report Document */}
      <motion.article
        className={styles.reportSheet}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        {/* Official Creek View Inn Letterhead */}
        <header className={styles.letterhead}>
          <div>
            <h1 className={styles.hotelBrand}>{HOTEL_HEADER_INFO.brandName}</h1>
            <p className={styles.hotelContactLine}>
              {HOTEL_HEADER_INFO.address}
              <br />
              Tel: {HOTEL_HEADER_INFO.phone} &nbsp;|&nbsp; Email: {HOTEL_HEADER_INFO.email}
            </p>
          </div>
          <div style={{ textAlign: "right", fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Official Legal &amp; Audit Dossier
            <br />
            Front Desk Records Department
          </div>
        </header>

        {/* Report Title Banner (`Resort Suite Booking History Report` + Ref Number) */}
        <div className={styles.reportHeadingBlock}>
          <div>
            <h2 className={styles.reportTitle}>Resort Suite Booking History Report</h2>
            <p className={styles.reportSubtitle}>
              Ref: <strong>{order.booking_reference}</strong> &nbsp;|&nbsp; Guest: {order.guest_name} ({order.guest_nic})
            </p>
          </div>
          <div className={styles.badgeGroup}>
            <span className={styles.refBadge}>Ref: {order.booking_reference}</span>
            <span className={`${styles.statusBadge} ${statusBadgeClass}`}>
              {order.status.replace("_", " ")}
            </span>
          </div>
        </div>

        {/* 1. Guest Identification, Occupancy & Stay Duration */}
        <section className={styles.reportSection}>
          <h3 className={styles.sectionHeading}>
            <UserCheck size={17} color="var(--primary-gold)" />
            1. Guest Identification, Occupancy &amp; Stay Duration
          </h3>
          <div className={styles.kvGrid}>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>Guest Full Name</span>
              <span className={styles.kvColon}>:</span>
              <span className={styles.kvValue}>{order.guest_name}</span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>NIC / Passport No.</span>
              <span className={styles.kvColon}>:</span>
              <span className={styles.kvValue}>{order.guest_nic}</span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>Phone / WhatsApp</span>
              <span className={styles.kvColon}>:</span>
              <span className={styles.kvValue}>
                {order.guest_phone}
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.whatsappInline}
                >
                  <MessageSquare size={12} /> Chat
                </a>
              </span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>Email Address</span>
              <span className={styles.kvColon}>:</span>
              <span className={styles.kvValue}>{order.guest_email}</span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>Address / Origin</span>
              <span className={styles.kvColon}>:</span>
              <span className={styles.kvValue}>
                {order.guest_address || "Verified at Front Desk"}
              </span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>Guests Arrived</span>
              <span className={styles.kvColon}>:</span>
              <span className={styles.kvValue}>{formatGuestBreakdown(order)}</span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>Suites Reserved</span>
              <span className={styles.kvColon}>:</span>
              <span className={styles.kvValue}>{order.room_labels.join(", ")}</span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>Total Duration</span>
              <span className={styles.kvColon}>:</span>
              <span className={styles.kvValue}>
                {order.nights} {order.nights === 1 ? "Night" : "Nights"}
              </span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>Check-In Date &amp; Time</span>
              <span className={styles.kvColon}>:</span>
              <span className={styles.kvValue}>
                {order.check_in} ({order.check_in_time || "14:00"})
              </span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>Check-Out Date &amp; Time</span>
              <span className={styles.kvColon}>:</span>
              <span className={styles.kvValue}>
                {order.check_out} ({order.check_out_time || "11:00"})
              </span>
            </div>
          </div>
        </section>

        {/* 2. Payment Completions & Financial Breakdown */}
        <section className={styles.reportSection}>
          <h3 className={styles.sectionHeading}>
            <CreditCard size={17} color="var(--primary-gold)" />
            2. Payment Completions &amp; Account Summary
          </h3>

          <div className={styles.financeKpiGrid}>
            <div className={styles.financeKpiCard}>
              <div className={styles.financeKpiLabel}>Room Stay Base</div>
              <div className={styles.financeKpiValue}>{financials.roomTotal.toLocaleString()} LKR</div>
            </div>
            <div className={styles.financeKpiCard}>
              <div className={styles.financeKpiLabel}>Food Orders</div>
              <div className={styles.financeKpiValue}>{financials.foodTotal.toLocaleString()} LKR</div>
            </div>
            <div className={styles.financeKpiCard}>
              <div className={styles.financeKpiLabel}>Vehicle Rentals</div>
              <div className={styles.financeKpiValue}>{financials.vehicleTotal.toLocaleString()} LKR</div>
            </div>
            {financials.additionalTotal > 0 && (
              <div className={styles.financeKpiCard}>
                <div className={styles.financeKpiLabel}>Additional Charges</div>
                <div className={styles.financeKpiValue}>{financials.additionalTotal.toLocaleString()} LKR</div>
              </div>
            )}
            <div className={styles.financeKpiCard}>
              <div className={styles.financeKpiLabel}>Paid (Completed)</div>
              <div className={styles.financeKpiValue} style={{ color: "#16a34a" }}>
                {financials.completedPaid.toLocaleString()} LKR
              </div>
            </div>
            <div className={styles.financeKpiCard}>
              <div className={styles.financeKpiLabel}>Balance Due</div>
              <div
                className={styles.financeKpiValue}
                style={{ color: financials.balanceDue > 0 ? "#d97706" : "var(--primary-gold)" }}
              >
                {financials.balanceDue.toLocaleString()} LKR
              </div>
            </div>
          </div>

          {paymentRecords.length === 0 ? (
            <div className={styles.emptyNotice}>
              No payment completion receipts recorded ({financials.paymentSummaryLabel}).
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>Payment Method</th>
                    <th>Reference / Slip</th>
                    <th>Verified By</th>
                    <th>Status</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentRecords.map((pay) => (
                    <tr key={pay.id}>
                      <td>{pay.paid_at}</td>
                      <td>{pay.method}</td>
                      <td>{pay.reference_no}</td>
                      <td>{pay.verified_by}</td>
                      <td>
                        <strong>{pay.status}</strong>
                      </td>
                      <td>
                        <strong>{pay.amount.toLocaleString()} LKR</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 3. Food & Dining Orders Made By Guest */}
        <section className={styles.reportSection}>
          <h3 className={styles.sectionHeading}>
            <Utensils size={17} color="var(--primary-gold)" />
            3. Food &amp; Dining Orders ({foodOrders.length})
          </h3>

          {foodOrders.length === 0 ? (
            <div className={styles.emptyNotice}>No food or beverage orders recorded for this stay.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Item Name</th>
                    <th>Category</th>
                    <th>Suite</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Total</th>
                    <th>Ordered At</th>
                  </tr>
                </thead>
                <tbody>
                  {foodOrders.map((food) => (
                    <tr key={food.id}>
                      <td>{food.food_code}</td>
                      <td><strong>{food.item_name}</strong></td>
                      <td>{food.meal_category}</td>
                      <td>{food.room_label}</td>
                      <td>{food.quantity}</td>
                      <td>{food.unit_price.toLocaleString()} LKR</td>
                      <td><strong>{(food.quantity * food.unit_price).toLocaleString()} LKR</strong></td>
                      <td>{food.ordered_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 4. Vehicle Reservations Made By Guest */}
        <section className={styles.reportSection}>
          <h3 className={styles.sectionHeading}>
            <Car size={17} color="var(--primary-gold)" />
            4. Vehicle Reservations &amp; Transport ({vehicleReservations.length})
          </h3>

          {vehicleReservations.length === 0 ? (
            <div className={styles.emptyNotice}>No vehicle reservations recorded for this guest.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Vehicle Model</th>
                    <th>Plate No.</th>
                    <th>Type &amp; Duration</th>
                    <th>Driver Service</th>
                    <th>Schedule</th>
                    <th>Status</th>
                    <th>Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {vehicleReservations.map((veh) => (
                    <tr key={veh.id}>
                      <td><strong>{veh.model_name}</strong></td>
                      <td>{veh.vehicle_number}</td>
                      <td>{veh.rental_type} · {veh.duration_label}</td>
                      <td>{veh.with_driver ? "With Driver" : "Self-Drive"}</td>
                      <td>From {veh.pickup_at} to {veh.return_at}</td>
                      <td><strong>{veh.status}</strong></td>
                      <td><strong>{veh.total_cost.toLocaleString()} LKR</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 5. Additional Room Charges (if recorded) */}
        {additionalCharges.length > 0 && (
          <section className={styles.reportSection}>
            <h3 className={styles.sectionHeading}>
              <CreditCard size={17} color="var(--primary-gold)" />
              5. Additional Charges ({additionalCharges.length})
            </h3>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Suite</th>
                    <th>Reference of Changes</th>
                    <th>Added At</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {additionalCharges.map((chg) => (
                    <tr key={chg.id}>
                      <td>{chg.room_label}</td>
                      <td><strong>{chg.reference}</strong></td>
                      <td>{chg.added_at}</td>
                      <td><strong>{chg.amount.toLocaleString()} LKR</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Legal / Audit Remarks & Signature Block */}
        <section className={styles.reportSection}>
          <h3 className={styles.sectionHeading}>
            <FileCheck2 size={17} color="var(--primary-gold)" />
            {additionalCharges.length > 0 ? "6" : "5"}. Official Verification &amp; Legal Signatory
          </h3>

          {(order.special_requests || order.expired_reason) && (
            <div className={styles.emptyNotice} style={{ borderStyle: "solid", color: "var(--text-secondary)" }}>
              <strong>Remarks / Audit Notes:</strong>{" "}
              {[order.special_requests, order.expired_reason].filter(Boolean).join(" · ")}
            </div>
          )}

          <div className={styles.signatureBox}>
            <div>
              <p className={styles.sigLine}>
                Verification Signature : ....................................................
              </p>
              <p className={styles.sigLine}>
                Position &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ....................................................
              </p>
              <p className={styles.sigLine}>
                Date Issued &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: Auto-stamped upon PDF download
              </p>
            </div>
            <div style={{ textAlign: "right", fontSize: "0.82rem", color: "var(--text-muted)", alignSelf: "center" }}>
              <div>Document Ref: <strong>{order.booking_reference}</strong></div>
              <div>{HOTEL_HEADER_INFO.address}</div>
              <div>{HOTEL_HEADER_INFO.phone} · {HOTEL_HEADER_INFO.email}</div>
            </div>
          </div>
        </section>
      </motion.article>

      {/* Payment Verification Modal when confirming from this report page */}
      <ConfirmReservationModal
        targetBooking={confirmOpen ? order : null}
        competingHolds={conflicts.competingHolds}
        confirmedConflicts={conflicts.confirmedConflicts}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmBooking}
      />
    </div>
  );
}
