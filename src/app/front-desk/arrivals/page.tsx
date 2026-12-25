"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BedDouble,
  CheckCircle2,
  Clock,
  KeyRound,
  Pencil,
  ScanLine,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import type { FrontDeskReservationItem } from "@/components/front-desk/frontDeskTypes";
import { getOrderPaymentOverview } from "@/lib/frontDeskCheckout";
import PaymentPromptModal from "@/components/front-desk/PaymentPromptModal";
import styles from "./page.module.css";

/**
 * Dedicated Confirmed Arrivals (Awaiting Check-In) Queue Page (/front-desk/arrivals).
 * Supports the 4 arrival verification steps:
 * 1. Scan NIC / Passport
 * 2. Edit guest count, rooms, or dates on dedicated /front-desk/arrivals/[id] page
 * 3. Check settled status or mark awaiting payment checkbox
 * 4. Confirm Check-In (or choose Confirm Without Money via popup)
 */
export default function AwaitingArrivalsPage() {
  const { orders, confirmCheckIn, verifyArrivalNic } = useFrontDesk();
  const [searchQuery, setSearchQuery] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  // Per-arrival "payment received" checkbox state (for Awaiting Payment rows)
  const [paymentCheckedByOrder, setPaymentCheckedByOrder] = useState<Record<string, boolean>>({});
  // NIC Scan modal state
  const [scanTarget, setScanTarget] = useState<FrontDeskReservationItem | null>(null);
  const [scannedNicValue, setScannedNicValue] = useState("");
  const [scanError, setScanError] = useState("");
  // Payment Prompt popup state when confirming check-in without checking payment
  const [promptOrder, setPromptOrder] = useState<FrontDeskReservationItem | null>(null);

  const awaitingArrivals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (o.status !== "confirmed") return false;
      if (!q) return true;
      return (
        o.guest_nic.toLowerCase().includes(q) ||
        o.booking_reference.toLowerCase().includes(q) ||
        o.guest_name.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery]);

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

    // Payment not settled & checkbox not ticked -> open mandatory money confirmation popup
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
            Scan guest NIC/Passport, edit room or guest count if needed, verify payment status, and confirm check-in.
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
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "var(--text-primary)", display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
              <Clock size={18} color="var(--primary-gold)" /> Awaiting Guest Arrival
            </h2>
            <span className={styles.countPill} id="arrivals-count-pill">
              {awaitingArrivals.length} Awaiting Check-In
            </span>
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
            All confirmed arrivals have already checked in. Visit{" "}
            <Link href="/front-desk/check-in" style={{ color: "var(--primary-gold)", fontWeight: 700 }}>
              Stay-In Management
            </Link>{" "}
            to manage currently in-house guests.
          </div>
        ) : (
          <div className={styles.arrivalsList}>
            {awaitingArrivals.map((arrival) => {
              const paymentInfo = getOrderPaymentOverview(arrival);
              const isPayChecked = Boolean(paymentCheckedByOrder[arrival.id]);

              return (
                <motion.article
                  key={arrival.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={styles.arrivalRow}
                  id={`arrival-row-${arrival.booking_reference}`}
                >
                  {/* Guest & Verification Status Column */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.22rem", minWidth: "240px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                      <span className={styles.refBadge}>{arrival.booking_reference}</span>
                      <strong style={{ color: "var(--text-primary)", fontSize: "0.98rem" }}>
                        {arrival.guest_name}
                      </strong>
                    </div>
                    <span className={styles.metaText}>
                      NIC: <strong>{arrival.guest_nic}</strong> · {arrival.guest_phone}
                    </span>

                    <div className={styles.statusRow}>
                      {paymentInfo.isSettled ? (
                        <span
                          className={styles.settledBadge}
                          id={`arrival-payment-settled-${arrival.booking_reference}`}
                        >
                          <CheckCircle2 size={13} /> Payment Settled ({paymentInfo.paidRoomAmount.toLocaleString()} LKR)
                        </span>
                      ) : (
                        <span
                          className={styles.awaitingPayBadge}
                          id={`arrival-payment-awaiting-${arrival.booking_reference}`}
                        >
                          <Clock size={13} /> Awaiting Payment ({paymentInfo.remainingRoomDue.toLocaleString()} LKR)
                        </span>
                      )}

                      {arrival.nic_verified && (
                        <span
                          className={styles.nicVerifiedBadge}
                          id={`arrival-nic-verified-${arrival.booking_reference}`}
                        >
                          <ShieldCheck size={13} /> NIC Scanned
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stay Summary Middle Column */}
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.85rem", fontSize: "0.84rem", color: "var(--text-secondary)" }}>
                    <span>
                      <strong style={{ color: "var(--text-primary)" }}>
                        From {arrival.check_in} to {arrival.check_out}
                      </strong>{" "}
                      ({arrival.nights} {arrival.nights === 1 ? "Night" : "Nights"})
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                      <BedDouble size={14} color="var(--primary-gold)" />
                      <strong style={{ color: "var(--text-primary)" }}>{arrival.room_labels.join(", ")}</strong>
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                      <Users size={14} color="var(--primary-gold)" /> {arrival.guests_count} Visitors
                    </span>
                  </div>

                  {/* Actions Column: Payment Checkbox (when awaiting) + Scan NIC + Edit Page + Confirm Check-In */}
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
                        onClick={() => openScanModal(arrival)}
                        className="btn btn-secondary"
                        style={{
                          padding: "0.52rem 0.95rem",
                          fontSize: "0.84rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.4rem",
                          whiteSpace: "nowrap",
                        }}
                        id={`arrivals-scan-nic-btn-${arrival.booking_reference}`}
                      >
                        <ScanLine size={15} /> {arrival.nic_verified ? "Re-Scan NIC" : "Scan NIC"}
                      </button>

                      <Link
                        href={`/front-desk/arrivals/${arrival.id}`}
                        className="btn btn-secondary"
                        style={{
                          padding: "0.52rem 0.95rem",
                          fontSize: "0.84rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.4rem",
                          whiteSpace: "nowrap",
                          textDecoration: "none",
                        }}
                        id={`arrivals-edit-btn-${arrival.booking_reference}`}
                      >
                        <Pencil size={15} /> Edit
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleConfirmClick(arrival)}
                        className="btn btn-primary"
                        style={{
                          padding: "0.52rem 1.05rem",
                          fontSize: "0.84rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.4rem",
                          whiteSpace: "nowrap",
                        }}
                        id={`arrivals-confirm-btn-${arrival.booking_reference}`}
                      >
                        <CheckCircle2 size={15} /> Confirm Check-In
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
