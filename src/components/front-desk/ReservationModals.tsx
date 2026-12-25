"use client";

import { useState } from "react";
import { X, CheckCircle2, AlertTriangle, Settings, MessageSquare, Clock } from "lucide-react";
import type {
  FrontDeskReservationItem,
  FrontDeskSettingsPreview,
} from "./frontDeskTypes";
import PaymentPromptModal from "./PaymentPromptModal";
import styles from "./FrontDeskActionModals.module.css";

interface ConfirmReservationModalProps {
  targetBooking: FrontDeskReservationItem | null;
  competingHolds: FrontDeskReservationItem[];
  confirmedConflicts: FrontDeskReservationItem[];
  onClose: () => void;
  onConfirm: (
    bookingId: string,
    releaseCompetingIds: string[],
    paymentCollected?: boolean
  ) => void;
}

/**
 * Confirmation modal allowing Front Desk Officers to inspect payment verification details
 * (NIC, Phone, Order Total) and resolve competing holds safely before confirming a stay.
 */
export function ConfirmReservationModal({
  targetBooking,
  competingHolds,
  confirmedConflicts,
  onClose,
  onConfirm,
}: ConfirmReservationModalProps) {
  // Option to automatically cancel competing pending holds on overlapping room/dates
  const [autoReleaseCompeting, setAutoReleaseCompeting] = useState(true);
  const [paymentCompleted, setPaymentCompleted] = useState(false);
  const [showPaymentPrompt, setShowPaymentPrompt] = useState(false);
  const [prevBookingId, setPrevBookingId] = useState<string | null>(targetBooking?.id ?? null);

  const currentBookingId = targetBooking?.id ?? null;
  if (currentBookingId !== prevBookingId) {
    setPrevBookingId(currentBookingId);
    setAutoReleaseCompeting(true);
    setPaymentCompleted(false);
    setShowPaymentPrompt(false);
  }

  if (!targetBooking) return null;

  const hasConfirmedBlock = confirmedConflicts.length > 0;
  const releaseIds = autoReleaseCompeting ? competingHolds.map((c) => c.id) : [];

  const handleConfirmClick = () => {
    if (hasConfirmedBlock) return;
    if (paymentCompleted) {
      onConfirm(targetBooking.id, releaseIds, true);
      return;
    }
    setShowPaymentPrompt(true);
  };

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" id="confirm-res-modal-backdrop">
      <div className={styles.modal} id="confirm-res-modal">
        {/* Modal Header */}
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <CheckCircle2 size={20} color="#16a34a" />
              Verify Payment & Confirm Booking
            </h2>
            <p className={styles.modalSubtitle}>
              Match the guest&apos;s bank transfer PDF/slip reference before locking the suite.
            </p>
          </div>
          <button type="button" onClick={onClose} className={styles.closeBtn} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {/* Payment Verification Summary Box (Ref, NIC, Phone, Order Price) */}
        <div
          style={{
            backgroundColor: "var(--bg-secondary)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-sm)",
            padding: "1rem",
            marginBottom: "1rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.45rem",
            fontSize: "0.86rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--text-muted)" }}>Booking Reference:</span>
            <strong style={{ color: "var(--primary-gold)" }}>{targetBooking.booking_reference}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--text-muted)" }}>Guest Name:</span>
            <strong>{targetBooking.guest_name}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--text-muted)" }}>NIC / Passport (Bank Ref):</span>
            <strong>{targetBooking.guest_nic}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--text-muted)" }}>Phone (Bank Ref):</span>
            <strong>{targetBooking.guest_phone}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--text-muted)" }}>Rooms & Stay:</span>
            <strong>
              {targetBooking.room_labels.join(", ")} ({targetBooking.check_in} → {targetBooking.check_out})
            </strong>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              paddingTop: "0.55rem",
              marginTop: "0.25rem",
              borderTop: "1px dashed var(--border)",
            }}
          >
            <span style={{ fontWeight: 700 }}>Order Total to Match:</span>
            <strong style={{ color: "var(--primary-gold)", fontSize: "1.05rem" }}>
              {targetBooking.total_price.toLocaleString()} LKR
            </strong>
          </div>
        </div>

        {/* Hard Block Alert: Room Already Confirmed to Another Guest */}
        {hasConfirmedBlock && (
          <div
            style={{
              backgroundColor: "rgba(220, 38, 38, 0.1)",
              border: "1px solid rgba(220, 38, 38, 0.35)",
              borderRadius: "var(--radius-sm)",
              padding: "0.85rem",
              marginBottom: "1rem",
              fontSize: "0.82rem",
            }}
          >
            <strong style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#dc2626" }}>
              <AlertTriangle size={16} /> Double-Booking Blocked
            </strong>
            <p style={{ margin: "0.35rem 0 0", color: "var(--text-secondary)" }}>
              Overlapping suite dates are already confirmed for:{" "}
              {confirmedConflicts.map((c) => `${c.guest_name} (${c.booking_reference})`).join(", ")}.
            </p>
          </div>
        )}

        {/* Competing Pending Holds Resolution Box */}
        {!hasConfirmedBlock && competingHolds.length > 0 && (
          <div
            style={{
              backgroundColor: "rgba(245, 158, 11, 0.12)",
              border: "1px solid rgba(245, 158, 11, 0.35)",
              borderRadius: "var(--radius-sm)",
              padding: "0.85rem",
              marginBottom: "1rem",
              fontSize: "0.82rem",
            }}
          >
            <strong style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#d97706" }}>
              <AlertTriangle size={16} /> {competingHolds.length} Competing Pending Hold(s)
            </strong>
            <p style={{ margin: "0.35rem 0 0.5rem", color: "var(--text-secondary)" }}>
              Other guests requested overlapping dates for the same suite:
            </p>
            <ul style={{ margin: "0 0 0.65rem 1.15rem", padding: 0 }}>
              {competingHolds.map((c) => (
                <li key={c.id}>
                  <strong>{c.booking_reference}</strong> — {c.guest_name} ({c.guest_phone})
                </li>
              ))}
            </ul>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: 600, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={autoReleaseCompeting}
                onChange={(e) => setAutoReleaseCompeting(e.target.checked)}
              />
              Automatically cancel competing pending holds upon confirmation
            </label>
          </div>
        )}

        {/* Optional Payment Verification Tickbox (pops money prompt if unchecked) */}
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.55rem",
            padding: "0.75rem 0.9rem",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--border)",
            backgroundColor: paymentCompleted ? "rgba(22, 163, 74, 0.08)" : "var(--bg-secondary)",
            fontSize: "0.84rem",
            fontWeight: 600,
            marginBottom: "1rem",
            cursor: "pointer",
          }}
          htmlFor="res-modal-payment-checkbox"
        >
          <input
            id="res-modal-payment-checkbox"
            type="checkbox"
            checked={paymentCompleted}
            onChange={(e) => setPaymentCompleted(e.target.checked)}
          />
          <span>Mark payment completed (verified bank transfer / slip)</span>
        </label>

        {/* Modal Footer */}
        <div className={styles.modalFooter}>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button
            type="button"
            disabled={hasConfirmedBlock}
            onClick={handleConfirmClick}
            className="btn btn-success"
            style={{ opacity: hasConfirmedBlock ? 0.5 : 1 }}
            id="confirm-modal-submit-btn"
          >
            Confirm Booking
          </button>
        </div>
      </div>

      <PaymentPromptModal
        isOpen={showPaymentPrompt}
        actionLabel="Confirm Booking"
        guestName={targetBooking.guest_name}
        bookingReference={targetBooking.booking_reference}
        amountDue={targetBooking.total_price}
        onCancel={() => setShowPaymentPrompt(false)}
        onConfirmWithoutMoney={() => {
          setShowPaymentPrompt(false);
          onConfirm(targetBooking.id, releaseIds, false);
        }}
        onConfirmWithPayment={() => {
          setShowPaymentPrompt(false);
          onConfirm(targetBooking.id, releaseIds, true);
        }}
      />
    </div>
  );
}

interface HoldSettingsModalProps {
  isOpen: boolean;
  settings: FrontDeskSettingsPreview;
  onClose: () => void;
  onSave: (updated: FrontDeskSettingsPreview) => void;
}

/**
 * Settings dialog allowing Admin/Front Desk to configure the hotel WhatsApp receipt number
 * and default pending hold duration (hours).
 */
export function HoldSettingsModal({
  isOpen,
  settings,
  onClose,
  onSave,
}: HoldSettingsModalProps) {
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsapp_number);
  const [holdHours, setHoldHours] = useState(settings.hold_duration_hours);
  const syncKey = isOpen ? `${settings.whatsapp_number}|${settings.hold_duration_hours}` : "closed";
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (isOpen) {
      setWhatsappNumber(settings.whatsapp_number);
      setHoldHours(settings.hold_duration_hours);
    }
  }

  if (!isOpen) return null;

  // Save updated settings to front-end state
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      whatsapp_number: whatsappNumber.trim() || "+94765235639",
      hold_duration_hours: Math.max(1, Number(holdHours) || 5),
    });
    onClose();
  };

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" id="hold-settings-modal-backdrop">
      <div className={styles.modal} id="hold-settings-modal">
        {/* Modal Header */}
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Settings size={20} color="var(--primary-gold)" />
              WhatsApp & Hold Duration Settings
            </h2>
            <p className={styles.modalSubtitle}>
              Configure hotel receipt WhatsApp target and guest hold unlock window.
            </p>
          </div>
          <button type="button" onClick={onClose} className={styles.closeBtn} aria-label="Close settings modal">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div>
            <label className="form-label" htmlFor="fd-whatsapp-input" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <MessageSquare size={14} color="#16a34a" /> Hotel WhatsApp Number (for Customer Receipts)
            </label>
            <input
              id="fd-whatsapp-input"
              type="text"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="+94765235639"
              className={styles.inputField}
              required
            />
          </div>

          <div>
            <label className="form-label" htmlFor="fd-hold-hours-input" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <Clock size={14} color="var(--primary-gold)" /> Pending Hold Duration (Hours)
            </label>
            <input
              id="fd-hold-hours-input"
              type="number"
              min={1}
              max={72}
              value={holdHours}
              onChange={(e) => setHoldHours(Number(e.target.value))}
              className={styles.inputField}
              required
            />
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.3rem", display: "block" }}>
              After {holdHours} hours without confirmation, the hold expires and the room unlocks automatically.
            </span>
          </div>

          <div className={styles.modalFooter}>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" id="save-hold-settings-btn">
              Save Front-End Preview
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
