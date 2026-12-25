"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  BedDouble,
  CheckCircle2,
  Clock,
  Eye,
  KeyRound,
  Pencil,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import type { FrontDeskReservationItem } from "@/components/front-desk/frontDeskTypes";
import { getOrderPaymentOverview } from "@/lib/frontDeskCheckout";
import PaymentPromptModal from "@/components/front-desk/PaymentPromptModal";
import styles from "./page.module.css";

interface LocalClockSnapshot {
  dateStr: string;
  minutesOfDay: number;
}

const CHECK_IN_CUTOFF_MINUTES = 20 * 60; // 8:00 PM on check-in date

/**
 * Checks whether an unarrived confirmed guest has passed the 8:00 PM check-in cutoff
 * on their scheduled check-in date (or is already past their check-in date).
 */
function isArrivalDelayed(
  arrival: FrontDeskReservationItem,
  clock: LocalClockSnapshot | null
): boolean {
  if (!clock) return false;
  if (clock.dateStr > arrival.check_in) return true;
  if (clock.dateStr === arrival.check_in && clock.minutesOfDay >= CHECK_IN_CUTOFF_MINUTES) {
    return true;
  }
  return false;
}

/**
 * Dedicated Confirmed Arrivals (Awaiting Check-In) Queue Page (/front-desk/arrivals).
 * Supports the complete reception workflow:
 * 1. Delayed Check-In alerts in red when past 8:00 PM on check-in date
 * 2. Scan NIC / Passport verification
 * 3. Edit guest count, rooms, or dates on /front-desk/arrivals/[id]
 * 4. Payment settled badge or awaiting checkbox + Confirm Without Money popup
 * 5. Cancel / No-Show modal to release unoccupied suites back to inventory
 */
export default function AwaitingArrivalsPage() {
  const { orders, confirmCheckIn, verifyArrivalNic, cancelArrivalOrder } = useFrontDesk();
  const [searchQuery, setSearchQuery] = useState("");
  const [delayedOnlyFilter, setDelayedOnlyFilter] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  // Client-only live clock so 8:00 PM cutoff stays accurate without SSR mismatch
  const [nowClock, setNowClock] = useState<LocalClockSnapshot | null>(null);

  useEffect(() => {
    const syncClock = () => {
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dd = String(now.getDate()).padStart(2, "0");
      setNowClock({
        dateStr: `${yyyy}-${mm}-${dd}`,
        minutesOfDay: now.getHours() * 60 + now.getMinutes(),
      });
    };

    const rafId = window.requestAnimationFrame(syncClock);
    const interval = setInterval(syncClock, 60000);
    return () => {
      window.cancelAnimationFrame(rafId);
      clearInterval(interval);
    };
  }, []);

  // Per-arrival "payment received" checkbox state (for Awaiting Payment rows)
  const [paymentCheckedByOrder, setPaymentCheckedByOrder] = useState<Record<string, boolean>>({});
  // NIC Scan modal state
  const [scanTarget, setScanTarget] = useState<FrontDeskReservationItem | null>(null);
  const [scannedNicValue, setScannedNicValue] = useState("");
  const [scanError, setScanError] = useState("");
  // Payment Prompt popup state when confirming check-in without checking payment
  const [promptOrder, setPromptOrder] = useState<FrontDeskReservationItem | null>(null);
  // Cancel / No-Show modal state
  const [cancelTarget, setCancelTarget] = useState<FrontDeskReservationItem | null>(null);
  const [cancelReason, setCancelReason] = useState<"guest_cancelled" | "no_show">("no_show");
  const [cancelNote, setCancelNote] = useState("");
  // Full arrival details / additional requirements popup state
  const [showDetailTarget, setShowDetailTarget] = useState<FrontDeskReservationItem | null>(null);

  const allConfirmedArrivals = useMemo(
    () => orders.filter((o) => o.status === "confirmed"),
    [orders]
  );

  const delayedCount = useMemo(
    () => allConfirmedArrivals.filter((a) => isArrivalDelayed(a, nowClock)).length,
    [allConfirmedArrivals, nowClock]
  );

  const awaitingArrivals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allConfirmedArrivals.filter((o) => {
      if (delayedOnlyFilter && !isArrivalDelayed(o, nowClock)) return false;
      if (!q) return true;
      return (
        o.guest_nic.toLowerCase().includes(q) ||
        o.booking_reference.toLowerCase().includes(q) ||
        o.guest_name.toLowerCase().includes(q)
      );
    });
  }, [allConfirmedArrivals, delayedOnlyFilter, nowClock, searchQuery]);

  const executeCheckIn = (orderId: string, paymentCollected: boolean) => {
    const res = confirmCheckIn(orderId, { paymentCollected });
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const handleConfirmClick = (arrival: FrontDeskReservationItem) => {
    const { isSettled } = getOrderPaymentOverview(arrival);
    const isChecked = Boolean(paymentCheckedByOrder[arrival.id]);

    if (isSettled || isChecked) {
      executeCheckIn(arrival.id, true);
      return;
    }

    setPromptOrder(arrival);
  };

  const openScanModal = (arrival: FrontDeskReservationItem) => {
    setScanTarget(arrival);
    setScannedNicValue(arrival.guest_nic);
    setScanError("");
  };

  const handleConfirmScanNic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanTarget) return;
    const clean = scannedNicValue.trim();
    if (!clean) {
      setScanError("Please scan or enter the guest's NIC / Passport number.");
      return;
    }
    const res = verifyArrivalNic(scanTarget.id, clean);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
    setScanTarget(null);
  };

  const openCancelModal = (arrival: FrontDeskReservationItem) => {
    const delayed = isArrivalDelayed(arrival, nowClock);
    setCancelTarget(arrival);
    setCancelReason(delayed ? "no_show" : "guest_cancelled");
    setCancelNote("");
  };

  const handleConfirmCancelArrival = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    const res = cancelArrivalOrder(cancelTarget.id, cancelReason, cancelNote);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
    setCancelTarget(null);
  };

  const promptOverview = promptOrder ? getOrderPaymentOverview(promptOrder) : null;

  return (
    <div className={styles.wrapper} id="front-desk-arrivals-page">
      {/* Top Bar */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk" className={styles.backLink} id="arrivals-back-to-landing">
            <ArrowLeft size={15} /> Back to Front Desk Landing
          </Link>
          <h1 className={styles.pageTitle}>Confirmed Arrivals (Awaiting Check-In)</h1>
          <p className={styles.pageSubtitle}>
            Scan guest NIC/Passport, edit room or guest count if needed, track 8:00 PM check-in cutoff, confirm check-in, or mark No-Show / Cancel.
          </p>
        </div>

        <Link
          href="/front-desk/check-in"
          className="btn btn-secondary"
          style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", textDecoration: "none" }}
          id="arrivals-go-stay-ins-link"
        >
          <KeyRound size={16} /> Go to Stay-In Management
        </Link>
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

      {/* Horizontal Arrivals Queue Container */}
      <section className={styles.arrivalsCard} aria-label="Confirmed arrivals queue">
        <div className={styles.cardTopRow}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "var(--text-primary)", display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
              <Clock size={18} color="var(--primary-gold)" /> Awaiting Guest Arrival
            </h2>
            <span className={styles.countPill} id="arrivals-count-pill">
              {allConfirmedArrivals.length} Awaiting Check-In
            </span>

            {delayedCount > 0 && (
              <button
                type="button"
                onClick={() => setDelayedOnlyFilter((prev) => !prev)}
                className={`${styles.delayedFilterBtn} ${
                  delayedOnlyFilter ? styles.delayedFilterBtnActive : ""
                }`}
                title="Filter delayed check-ins past 8:00 PM cutoff"
                id="arrivals-delayed-filter-btn"
              >
                <AlertTriangle size={13} />
                {delayedCount} Delayed Check-In{delayedCount === 1 ? "" : "s"} (Past 8:00 PM)
              </button>
            )}
          </div>

          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Filter by NIC, Ref, or Guest..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
              id="arrivals-search-input"
            />
          </div>
        </div>

        {awaitingArrivals.length === 0 ? (
          <div className={styles.emptyNotice}>
            {delayedOnlyFilter ? (
              <>
                No delayed check-ins match your search.{" "}
                <button
                  type="button"
                  onClick={() => setDelayedOnlyFilter(false)}
                  style={{ background: "none", border: "none", color: "var(--primary-gold)", fontWeight: 700, cursor: "pointer" }}
                >
                  Show all awaiting arrivals
                </button>
              </>
            ) : (
              <>
                All confirmed arrivals have been handled. Visit{" "}
                <Link href="/front-desk/check-in" style={{ color: "var(--primary-gold)", fontWeight: 700 }}>
                  Stay-In Management
                </Link>{" "}
                to manage currently in-house guests.
              </>
            )}
          </div>
        ) : (
          <div className={styles.arrivalsList}>
            {awaitingArrivals.map((arrival) => {
              const paymentInfo = getOrderPaymentOverview(arrival);
              const isPayChecked = Boolean(paymentCheckedByOrder[arrival.id]);
              const delayed = isArrivalDelayed(arrival, nowClock);

              return (
                <motion.article
                  key={arrival.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`${styles.arrivalRow} ${delayed ? styles.arrivalRowDelayed : ""}`}
                  id={`arrival-row-${arrival.booking_reference}`}
                >
                  {/* Compact Guest & Quick Status Column */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.28rem", minWidth: "220px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                      <span className={styles.refBadge}>{arrival.booking_reference}</span>
                      <strong style={{ color: "var(--text-primary)", fontSize: "0.98rem" }}>
                        {arrival.guest_name}
                      </strong>
                    </div>

                    <div className={styles.statusRow}>
                      {delayed && (
                        <span
                          className={styles.delayedBadge}
                          id={`arrival-delayed-badge-${arrival.booking_reference}`}
                        >
                          <AlertTriangle size={12} /> Delayed Check-In
                        </span>
                      )}

                      {paymentInfo.isSettled ? (
                        <span
                          className={styles.settledBadge}
                          id={`arrival-payment-settled-${arrival.booking_reference}`}
                        >
                          <CheckCircle2 size={12} /> Payment Settled
                        </span>
                      ) : (
                        <span
                          className={styles.awaitingPayBadge}
                          id={`arrival-payment-awaiting-${arrival.booking_reference}`}
                        >
                          <Clock size={12} /> Awaiting Payment
                        </span>
                      )}

                      {arrival.nic_verified && (
                        <span
                          className={styles.nicVerifiedBadge}
                          id={`arrival-nic-verified-${arrival.booking_reference}`}
                        >
                          <ShieldCheck size={12} /> NIC Scanned
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Clean Stay Summary Middle Column */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.84rem", color: "var(--text-secondary)" }}>
                    <span>
                      <strong style={{ color: "var(--text-primary)" }}>
                        From {arrival.check_in} to {arrival.check_out}
                      </strong>{" "}
                      ({arrival.nights} {arrival.nights === 1 ? "Night" : "Nights"})
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", flexWrap: "wrap" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                        <BedDouble size={14} color="var(--primary-gold)" />
                        <strong style={{ color: "var(--text-primary)" }}>{arrival.room_labels.join(", ")}</strong>
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                        <Users size={14} color="var(--primary-gold)" /> {arrival.guests_count} Visitors
                      </span>
                    </div>
                  </div>

                  {/* Actions Column: Payment Checkbox + Scan NIC + Edit + Confirm + Cancel/No-Show */}
                  <div className={styles.actionsColumn}>
                    {!paymentInfo.isSettled && (
                      <label
                        htmlFor={`arrival-pay-check-${arrival.booking_reference}`}
                        className={`${styles.payCheckLabel} ${
                          isPayChecked ? styles.payCheckLabelChecked : ""
                        }`}
                      >
                        <input
                          id={`arrival-pay-check-${arrival.booking_reference}`}
                          type="checkbox"
                          checked={isPayChecked}
                          onChange={(e) =>
                            setPaymentCheckedByOrder((prev) => ({
                              ...prev,
                              [arrival.id]: e.target.checked,
                            }))
                          }
                        />
                        <span>
                          Payment received ({paymentInfo.remainingRoomDue.toLocaleString()} LKR)
                        </span>
                      </label>
                    )}

                    <div className={styles.actionButtonsRow}>
                      <button
                        type="button"
                        onClick={() => setShowDetailTarget(arrival)}
                        className={styles.eyeDetailBtn}
                        title="Show booking details & additional requirements"
                        aria-label={`Show booking details for ${arrival.booking_reference}`}
                        id={`arrivals-show-details-btn-${arrival.booking_reference}`}
                      >
                        <Eye size={15} />
                      </button>

                      <button
                        type="button"
                        onClick={() => openScanModal(arrival)}
                        className="btn btn-secondary"
                        style={{
                          padding: "0.48rem 0.85rem",
                          fontSize: "0.8rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.35rem",
                        }}
                        id={`arrivals-scan-nic-btn-${arrival.booking_reference}`}
                      >
                        <ScanLine size={14} /> {arrival.nic_verified ? "Re-Scan NIC" : "Scan NIC"}
                      </button>

                      <Link
                        href={`/front-desk/arrivals/${arrival.id}`}
                        className="btn btn-secondary"
                        style={{
                          padding: "0.48rem 0.85rem",
                          fontSize: "0.8rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.35rem",
                          textDecoration: "none",
                        }}
                        id={`arrivals-edit-btn-${arrival.booking_reference}`}
                      >
                        <Pencil size={14} /> Edit
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleConfirmClick(arrival)}
                        className="btn btn-primary"
                        style={{
                          padding: "0.48rem 0.95rem",
                          fontSize: "0.8rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.35rem",
                        }}
                        id={`arrivals-confirm-btn-${arrival.booking_reference}`}
                      >
                        <CheckCircle2 size={14} /> Confirm Check-In
                      </button>

                      <button
                        type="button"
                        onClick={() => openCancelModal(arrival)}
                        className="btn btn-secondary"
                        style={{
                          padding: "0.48rem 0.8rem",
                          fontSize: "0.8rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.35rem",
                          color: "#dc2626",
                        }}
                        id={`arrivals-cancel-noshow-btn-${arrival.booking_reference}`}
                      >
                        <Ban size={14} /> Cancel / No-Show
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>

      {/* NIC / Passport Scanner Modal */}
      {scanTarget && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="scan-nic-modal-title"
          id="scan-nic-modal-backdrop"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className={styles.modalCard}
            id="scan-nic-modal"
          >
            <div className={styles.modalHeader}>
              <div>
                <h3
                  id="scan-nic-modal-title"
                  style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.45rem" }}
                >
                  <ScanLine size={18} color="var(--primary-gold)" />
                  Scan NIC / Passport · {scanTarget.booking_reference}
                </h3>
                <p style={{ margin: "0.25rem 0 0", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                  Verify {scanTarget.guest_name}&apos;s physical identity card or passport at reception.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScanTarget(null)}
                className={styles.modalCloseBtn}
                aria-label="Close NIC scanner modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmScanNic} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              <div style={{ fontSize: "0.82rem", padding: "0.65rem 0.85rem", borderRadius: "var(--radius-sm)", backgroundColor: "var(--bg-secondary)", border: "1px solid var(--border)" }}>
                Booking Registered ID: <strong>{scanTarget.guest_nic}</strong>
              </div>

              <div>
                <label htmlFor="scanned-nic-input" className="form-label">
                  Scanned / Verified NIC or Passport Number
                </label>
                <input
                  id="scanned-nic-input"
                  type="text"
                  value={scannedNicValue}
                  onChange={(e) => {
                    setScannedNicValue(e.target.value);
                    if (scanError) setScanError("");
                  }}
                  placeholder="Scan barcode or enter ID number..."
                  className={styles.modalInput}
                  autoFocus
                />
              </div>

              {scanError && (
                <div style={{ fontSize: "0.82rem", color: "#dc2626", fontWeight: 600 }}>
                  {scanError}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
                <button
                  type="button"
                  onClick={() => setScanTarget(null)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
                  id="scan-nic-verify-submit-btn"
                >
                  <ShieldCheck size={15} /> Verify &amp; Mark Scanned
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Cancel / Mark No-Show Confirmation Modal */}
      {cancelTarget && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-arrival-modal-title"
          id="cancel-arrival-modal-backdrop"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className={styles.modalCard}
            id="cancel-arrival-modal"
          >
            <div className={styles.modalHeader}>
              <div>
                <h3
                  id="cancel-arrival-modal-title"
                  style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.45rem", color: "#dc2626" }}
                >
                  <Ban size={18} />
                  Cancel / Mark No-Show · {cancelTarget.booking_reference}
                </h3>
                <p style={{ margin: "0.25rem 0 0", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                  Cancel {cancelTarget.guest_name}&apos;s arrival and immediately release{" "}
                  <strong>{cancelTarget.room_labels.join(", ")}</strong> back into Available inventory.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className={styles.modalCloseBtn}
                aria-label="Close cancel dialog"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmCancelArrival} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              <div className={styles.reasonToggleRow}>
                <button
                  type="button"
                  onClick={() => setCancelReason("no_show")}
                  className={`${styles.reasonToggleBtn} ${
                    cancelReason === "no_show" ? styles.reasonToggleBtnActive : ""
                  }`}
                  id="cancel-reason-noshow-btn"
                >
                  No-Show (Past 8:00 PM / Did Not Arrive)
                </button>
                <button
                  type="button"
                  onClick={() => setCancelReason("guest_cancelled")}
                  className={`${styles.reasonToggleBtn} ${
                    cancelReason === "guest_cancelled" ? styles.reasonToggleBtnActive : ""
                  }`}
                  id="cancel-reason-guest-btn"
                >
                  Guest Cancelled
                </button>
              </div>

              <div>
                <label htmlFor="cancel-arrival-note" className="form-label">
                  Front Desk Remark (Optional)
                </label>
                <input
                  id="cancel-arrival-note"
                  type="text"
                  value={cancelNote}
                  onChange={(e) => setCancelNote(e.target.value)}
                  placeholder="e.g., Called guest twice after 8:00 PM — unreachable"
                  className={styles.modalInput}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="btn btn-secondary"
                >
                  Keep Booking
                </button>
                <button
                  type="submit"
                  className="btn btn-danger"
                  style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
                  id="confirm-cancel-arrival-btn"
                >
                  <Ban size={15} /> Confirm &amp; Release Room
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Full Booking Details & Additional Requirements Popup Modal */}
      {showDetailTarget && (() => {
        const detailPayment = getOrderPaymentOverview(showDetailTarget);
        const detailDelayed = isArrivalDelayed(showDetailTarget, nowClock);
        const hasMeals = (showDetailTarget.food_orders ?? []).length > 0;
        const hasVehicles = (showDetailTarget.vehicle_reservations ?? []).length > 0;
        const hasExtras = (showDetailTarget.additional_charges ?? []).length > 0;
        const hasRequestsText = Boolean(showDetailTarget.special_requests?.trim());
        const hasAnyRequirement = hasRequestsText || hasMeals || hasVehicles || hasExtras;

        return (
          <div
            className={styles.modalOverlay}
            role="dialog"
            aria-modal="true"
            aria-labelledby="show-arrival-detail-title"
            id="show-arrival-detail-backdrop"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className={`${styles.modalCard} ${styles.modalCardWide}`}
              id="show-arrival-detail-modal"
            >
              <div className={styles.modalHeader}>
                <div>
                  <h3
                    id="show-arrival-detail-title"
                    style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.45rem" }}
                  >
                    <BedDouble size={18} color="var(--primary-gold)" />
                    Arrival Details · {showDetailTarget.booking_reference}
                  </h3>
                  <p style={{ margin: "0.25rem 0 0", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                    Guest contact, stay breakdown, payment status, and additional requirements.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDetailTarget(null)}
                  className={styles.modalCloseBtn}
                  aria-label="Close details dialog"
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.detailBox}>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Guest Name</span>
                  <span className={styles.detailColon}>:</span>
                  <span className={styles.detailValue}>{showDetailTarget.guest_name}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>NIC / Passport</span>
                  <span className={styles.detailColon}>:</span>
                  <span className={styles.detailValue}>
                    {showDetailTarget.guest_nic}{" "}
                    {showDetailTarget.nic_verified ? "(Scanned & Verified ✓)" : "(Pending Scan)"}
                  </span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Phone / WhatsApp</span>
                  <span className={styles.detailColon}>:</span>
                  <span className={styles.detailValue}>{showDetailTarget.guest_phone}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Email</span>
                  <span className={styles.detailColon}>:</span>
                  <span className={styles.detailValue}>{showDetailTarget.guest_email}</span>
                </div>
                {showDetailTarget.guest_address && (
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>Address</span>
                    <span className={styles.detailColon}>:</span>
                    <span className={styles.detailValue}>{showDetailTarget.guest_address}</span>
                  </div>
                )}
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Stay Dates</span>
                  <span className={styles.detailColon}>:</span>
                  <span className={styles.detailValue}>
                    From {showDetailTarget.check_in} to {showDetailTarget.check_out} ({showDetailTarget.nights}{" "}
                    {showDetailTarget.nights === 1 ? "Night" : "Nights"})
                  </span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Arrival Cutoff</span>
                  <span className={styles.detailColon}>:</span>
                  <span
                    className={styles.detailValue}
                    style={{ color: detailDelayed ? "#dc2626" : "var(--text-primary)" }}
                  >
                    {showDetailTarget.check_in} · 8:00 PM{" "}
                    {detailDelayed ? "(Delayed Check-In!)" : "(On Schedule)"}
                  </span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Rooms &amp; Guests</span>
                  <span className={styles.detailColon}>:</span>
                  <span className={styles.detailValue}>
                    {showDetailTarget.room_labels.join(", ")} · {showDetailTarget.guests_count} Visitors
                  </span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Payment Status</span>
                  <span className={styles.detailColon}>:</span>
                  <span
                    className={styles.detailValue}
                    style={{ color: detailPayment.isSettled ? "#16a34a" : "#b45309" }}
                  >
                    {detailPayment.isSettled
                      ? `Payment Settled (${detailPayment.paidRoomAmount.toLocaleString()} LKR)`
                      : `Awaiting Payment (${detailPayment.remainingRoomDue.toLocaleString()} LKR due)`}
                  </span>
                </div>
                <div
                  className={styles.detailRow}
                  style={{ paddingTop: "0.55rem", marginTop: "0.2rem", borderTop: "1px dashed var(--border)" }}
                >
                  <span className={styles.detailLabel} style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                    Booking Total
                  </span>
                  <span className={styles.detailColon}>:</span>
                  <span className={styles.detailValue} style={{ color: "var(--primary-gold)", fontSize: "1.02rem" }}>
                    {showDetailTarget.total_price.toLocaleString()} LKR
                  </span>
                </div>
              </div>

              {/* Additional Requirements & Pre-Booked Extras */}
              <div className={styles.reqAlertBox} id="arrival-additional-requirements-box">
                <strong style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--primary-gold)" }}>
                  <Sparkles size={15} /> Additional Requirements &amp; Requests
                </strong>

                {!hasAnyRequirement ? (
                  <span style={{ color: "var(--text-muted)" }}>
                    No additional requirements or special requests recorded for this arrival.
                  </span>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", color: "var(--text-primary)" }}>
                    {hasRequestsText && (
                      <div>
                        <strong>Guest Request / Note:</strong> {showDetailTarget.special_requests}
                      </div>
                    )}
                    {hasMeals && (
                      <div>
                        <strong>Pre-Ordered Meals ({showDetailTarget.food_orders!.length}):</strong>{" "}
                        {showDetailTarget.food_orders!
                          .map((f) => `${f.quantity}× ${f.item_name} (${f.room_label})`)
                          .join(" · ")}
                      </div>
                    )}
                    {hasVehicles && (
                      <div>
                        <strong>Pre-Booked Vehicles ({showDetailTarget.vehicle_reservations!.length}):</strong>{" "}
                        {showDetailTarget.vehicle_reservations!
                          .map((v) => `${v.model_name} (${v.duration_label})`)
                          .join(" · ")}
                      </div>
                    )}
                    {hasExtras && (
                      <div>
                        <strong>Additional Charges ({showDetailTarget.additional_charges!.length}):</strong>{" "}
                        {showDetailTarget.additional_charges!
                          .map((c) => `${c.reference} (${c.amount.toLocaleString()} LKR)`)
                          .join(" · ")}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", flexWrap: "wrap" }}>
                <Link
                  href={`/front-desk/arrivals/${showDetailTarget.id}`}
                  className="btn btn-secondary"
                  style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
                >
                  <Pencil size={14} /> Edit Arrival
                </Link>
                <button
                  type="button"
                  onClick={() => setShowDetailTarget(null)}
                  className="btn btn-primary"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* Payment Confirmation Prompt if Confirm Check-In clicked while Awaiting Payment & unchecked */}
      <PaymentPromptModal
        isOpen={promptOrder !== null}
        actionLabel="Confirm Check-In"
        guestName={promptOrder?.guest_name || ""}
        bookingReference={promptOrder?.booking_reference}
        amountDue={promptOverview?.remainingRoomDue ?? 0}
        onCancel={() => setPromptOrder(null)}
        onConfirmWithoutMoney={() => {
          const targetId = promptOrder?.id;
          setPromptOrder(null);
          if (targetId) executeCheckIn(targetId, false);
        }}
        onConfirmWithPayment={() => {
          const targetId = promptOrder?.id;
          setPromptOrder(null);
          if (targetId) executeCheckIn(targetId, true);
        }}
      />
    </div>
  );
}
