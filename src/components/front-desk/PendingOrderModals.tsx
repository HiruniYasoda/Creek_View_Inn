"use client";

import { useState } from "react";
import {
  X,
  CheckCircle2,
  XCircle,
  RotateCcw,
  AlertTriangle,
  MessageSquare,
  Clock,
  BedDouble,
} from "lucide-react";
import type { FrontDeskReservationItem } from "./frontDeskTypes";
import CustomSelect from "@/components/CustomSelect";
import PaymentPromptModal from "./PaymentPromptModal";
import modalStyles from "./FrontDeskActionModals.module.css";
import detailStyles from "./PendingOrderModals.module.css";

interface PendingOrderDetailModalProps {
  order: FrontDeskReservationItem | null;
  competingHolds: FrontDeskReservationItem[];
  confirmedConflicts: FrontDeskReservationItem[];
  onClose: () => void;
  onMarkPaymentCompleted: (
    orderId: string,
    releaseCompetingIds: string[],
    paymentCollected?: boolean,
    paidAmount?: number,
    paymentMethod?: "Cash" | "Card" | "Bank Transfer"
  ) => void;
  onRejectOrder: (orderId: string) => void;
  onRestoreExpiredOrder: (orderId: string) => void;
}

/**
 * Full order inspection modal used on the Pending Holds page.
 * Renders aligned Label : Value rows with uniform value styling, separated check-in/out/duration rows,
 * and requires ticking payment completion before unlocking the Confirm Booking button.
 */
export default function PendingOrderDetailModal({
  order,
  competingHolds,
  confirmedConflicts,
  onClose,
  onMarkPaymentCompleted,
  onRejectOrder,
  onRestoreExpiredOrder,
}: PendingOrderDetailModalProps) {
  // Toggle to release overlapping competing holds upon confirmation
  const [autoReleaseCompeting, setAutoReleaseCompeting] = useState(true);
  // Optional payment verification checkbox & editable amount paid now (suggesting 50% advance by default)
  const [paymentCompleted, setPaymentCompleted] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "Card" | "Bank Transfer">(
    "Bank Transfer"
  );
  const [showPaymentPrompt, setShowPaymentPrompt] = useState(false);
  const initialDefaultPay = order
    ? Math.min(
        Math.max(
          0,
          order.total_price -
            (order.payment_records ?? [])
              .filter((p) => p.status === "Completed")
              .reduce((s, p) => s + p.amount, 0)
        ),
        Math.round(order.total_price * 0.5)
      )
    : 0;
  const [paidAmountStr, setPaidAmountStr] = useState<string>(String(initialDefaultPay));
  const [prevOrderId, setPrevOrderId] = useState<string | null>(order?.id ?? null);

  // Reset modal checkboxes & editable payment amount whenever a different order is opened
  const currentOrderId = order?.id ?? null;
  if (currentOrderId !== prevOrderId) {
    setPrevOrderId(currentOrderId);
    setAutoReleaseCompeting(true);
    setPaymentCompleted(false);
    setShowPaymentPrompt(false);
    const nextPriorPaid = order
      ? (order.payment_records ?? [])
          .filter((p) => p.status === "Completed")
          .reduce((s, p) => s + p.amount, 0)
      : 0;
    const nextRemaining = order ? Math.max(0, order.total_price - nextPriorPaid) : 0;
    const nextSuggestedHalf = order ? Math.round(order.total_price * 0.5) : 0;
    const nextPendingSlip = order
      ? (order.payment_records ?? [])
          .filter((p) => p.status === "Pending")
          .reduce((s, p) => s + p.amount, 0)
      : 0;
    const nextDefault =
      nextPendingSlip > 0
        ? nextPendingSlip
        : Math.min(nextRemaining, nextSuggestedHalf);
    setPaidAmountStr(String(nextDefault));
  }

  if (!order) return null;

  const priorCompletedPaid = (order.payment_records ?? [])
    .filter((p) => p.status === "Completed")
    .reduce((s, p) => s + p.amount, 0);
  const remainingDueBeforeConfirm = Math.max(0, order.total_price - priorCompletedPaid);
  const halfAdvanceAmount = Math.min(remainingDueBeforeConfirm, Math.round(order.total_price * 0.5));

  const parsedPaidAmount = Number(paidAmountStr);
  const effectivePaidAmount =
    paidAmountStr.trim() !== "" && Number.isFinite(parsedPaidAmount) && parsedPaidAmount >= 0
      ? Math.round(parsedPaidAmount)
      : halfAdvanceAmount;
  const paidDiffersFromHalf = effectivePaidAmount !== halfAdvanceAmount;

  const isExpired = order.status === "cancelled" && order.auto_expired;
  const hasConfirmedBlock = confirmedConflicts.length > 0;
  const isConfirmFrozen = hasConfirmedBlock;

  const handleConfirmClick = () => {
    if (hasConfirmedBlock) return;
    const releaseIds = autoReleaseCompeting ? competingHolds.map((c) => c.id) : [];
    if (paymentCompleted) {
      onMarkPaymentCompleted(order.id, releaseIds, true, effectivePaidAmount, paymentMethod);
      return;
    }
    setShowPaymentPrompt(true);
  };

  // Format WhatsApp contact link referencing this order
  const cleanPhone = order.guest_phone.replace(/[^\d]/g, "");
  const whatsappHref = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    `Hello ${order.guest_name}, this is Creek View Inn Front Desk regarding your order (${order.booking_reference}).`
  )}`;

  // Ordered table rows keeping Check-In, Check-Out, and Duration on separate lines
  const detailRows = [
    { label: "Guest Full Name", value: order.guest_name },
    { label: "NIC / Passport (Bank Ref)", value: order.guest_nic },
    {
      label: "Phone / WhatsApp",
      value: (
        <>
          <span>{order.guest_phone}</span>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={detailStyles.chatLink}
          >
            <MessageSquare size={13} /> Chat
          </a>
        </>
      ),
    },
    { label: "Email", value: order.guest_email },
    { label: "Planned Check-In", value: order.check_in },
    { label: "Planned Check-Out", value: order.check_out },
    {
      label: "Duration",
      value: `${order.nights} ${order.nights === 1 ? "Night" : "Nights"}`,
    },
    {
      label: `Rooms in This Order (${order.room_labels.length})`,
      value: order.room_labels.join(" · "),
    },
  ];

  return (
    <div className={modalStyles.backdrop} role="dialog" aria-modal="true" id="pending-order-detail-backdrop">
      <div className={modalStyles.modal} id="pending-order-detail-modal">
        {/* Modal Header */}
        <div className={modalStyles.modalHeader}>
          <div>
            <h2 className={modalStyles.modalTitle} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <BedDouble size={20} color="var(--primary-gold)" />
              Order Details · {order.booking_reference}
            </h2>
            <p className={modalStyles.modalSubtitle}>
              {isExpired
                ? "Automatically released after 5-hour hold timeout"
                : "Order-wise breakdown for payment slip verification"}
            </p>
          </div>
          <button type="button" onClick={onClose} className={modalStyles.closeBtn} aria-label="Close order details">
            <X size={16} />
          </button>
        </div>

        {/* Aligned Key : Value Order Details Box (Uniform value font size, weight, and color) */}
        <div className={detailStyles.detailBox}>
          {detailRows.map((row) => (
            <div key={row.label} className={detailStyles.detailRow}>
              <span className={detailStyles.detailLabel}>{row.label}</span>
              <span className={detailStyles.detailColon}>:</span>
              <span className={detailStyles.detailValue}>{row.value}</span>
            </div>
          ))}

          <div className={`${detailStyles.detailRow} ${detailStyles.totalDivider}`}>
            <span className={detailStyles.detailLabel}>Total Suite Price</span>
            <span className={detailStyles.detailColon}>:</span>
            <span className={detailStyles.detailValue}>
              {order.total_price.toLocaleString()} LKR
            </span>
          </div>

          {!isExpired && (
            <div className={detailStyles.detailRow} style={{ alignItems: "center" }}>
              <label htmlFor="pending-order-editable-paid" className={detailStyles.detailLabel}>
                Amount Paid Now
              </label>
              <span className={detailStyles.detailColon}>:</span>
              <div
                className={detailStyles.detailValue}
                style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}
              >
                <input
                  id="pending-order-editable-paid"
                  type="number"
                  min={0}
                  step={100}
                  value={paidAmountStr}
                  onChange={(e) => setPaidAmountStr(e.target.value)}
                  style={{
                    width: "125px",
                    padding: "0.3rem 0.55rem",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--primary-gold-border)",
                    backgroundColor: "var(--bg-card)",
                    color: "var(--primary-gold)",
                    fontWeight: 700,
                    fontSize: "0.95rem",
                    fontFamily: "inherit",
                  }}
                  aria-label="Edit verified payment amount received in LKR"
                />
                <span style={{ fontWeight: 700, color: "var(--primary-gold)" }}>LKR</span>
                <button
                  type="button"
                  onClick={() => setPaidAmountStr(String(remainingDueBeforeConfirm))}
                  style={{
                    background: "var(--bg-secondary)",
                    border: "1px solid var(--border)",
                    borderRadius: "999px",
                    padding: "0.18rem 0.55rem",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    color: "var(--text-primary)",
                    cursor: "pointer",
                  }}
                  id="pending-order-full-amount-btn"
                >
                  Full ({remainingDueBeforeConfirm.toLocaleString()})
                </button>
                {paidDiffersFromHalf && (
                  <button
                    type="button"
                    onClick={() => setPaidAmountStr(String(halfAdvanceAmount))}
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      fontSize: "0.75rem",
                      color: "var(--text-muted)",
                      textDecoration: "underline",
                      cursor: "pointer",
                    }}
                    id="pending-order-reset-paid-btn"
                  >
                    50% ({halfAdvanceAmount.toLocaleString()})
                  </button>
                )}
              </div>
            </div>
          )}

          {!isExpired && (
            <div className={detailStyles.detailRow} style={{ alignItems: "center" }}>
              <label htmlFor="pending-order-payment-method" className={detailStyles.detailLabel}>
                Payment Method
              </label>
              <span className={detailStyles.detailColon}>:</span>
              <div className={detailStyles.detailValue} style={{ width: "200px" }}>
                <CustomSelect
                  compact
                  id="pending-order-payment-method"
                  value={paymentMethod}
                  onChange={(val) =>
                    setPaymentMethod(val as "Cash" | "Card" | "Bank Transfer")
                  }
                  options={[
                    { value: "Bank Transfer", label: "Bank Transfer / Slip" },
                    { value: "Cash", label: "Cash at Front Desk" },
                    { value: "Card", label: "Card Terminal" },
                  ]}
                />
              </div>
            </div>
          )}
        </div>

        {/* Guest / System Notes Box */}
        {(order.special_requests || order.expired_reason) && (
          <div
            style={{
              backgroundColor: "var(--bg-secondary)",
              border: "1px dashed var(--border)",
              borderRadius: "var(--radius-sm)",
              padding: "0.75rem 0.9rem",
              marginBottom: "1rem",
              fontSize: "0.82rem",
              color: "var(--text-secondary)",
            }}
          >
            {order.expired_reason && (
              <div style={{ fontWeight: 700, color: "#dc2626", marginBottom: order.special_requests ? "0.25rem" : 0 }}>
                <Clock size={13} style={{ display: "inline", marginRight: "0.35rem" }} />
                {order.expired_reason}
              </div>
            )}
            {order.special_requests && <div>Note / Remark: {order.special_requests}</div>}
          </div>
        )}

        {/* Conflict Warning for Active Orders */}
        {!isExpired && hasConfirmedBlock && (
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
              <AlertTriangle size={15} /> Room Already Confirmed Elsewhere
            </strong>
            <p style={{ margin: "0.3rem 0 0" }}>
              Confirmed conflict with: {confirmedConflicts.map((c) => `${c.guest_name} (${c.booking_reference})`).join(", ")}.
            </p>
          </div>
        )}

        {!isExpired && !hasConfirmedBlock && competingHolds.length > 0 && (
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
              <AlertTriangle size={15} /> {competingHolds.length} Competing Pending Order(s)
            </strong>
            <ul style={{ margin: "0.35rem 0 0.55rem 1.15rem", padding: 0 }}>
              {competingHolds.map((c) => (
                <li key={c.id}>
                  <strong>{c.booking_reference}</strong> — {c.guest_name} (NIC: {c.guest_nic})
                </li>
              ))}
            </ul>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: 600, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={autoReleaseCompeting}
                onChange={(e) => setAutoReleaseCompeting(e.target.checked)}
              />
              Auto-cancel competing holds when confirming this booking
            </label>
          </div>
        )}

        {/* Required Payment Completion Tickbox before Confirm Booking unlocks */}
        {!isExpired && (
          <label
            className={`${detailStyles.paymentCheckBoxRow} ${
              paymentCompleted ? detailStyles.paymentCheckBoxRowChecked : ""
            }`}
            htmlFor="mark-payment-completed-checkbox"
          >
            <input
              type="checkbox"
              id="mark-payment-completed-checkbox"
              checked={paymentCompleted}
              onChange={(e) => setPaymentCompleted(e.target.checked)}
            />
            <span>
              Mark payment received ({effectivePaidAmount.toLocaleString()} LKR verified
              {effectivePaidAmount < remainingDueBeforeConfirm
                ? ` · ${(remainingDueBeforeConfirm - effectivePaidAmount).toLocaleString()} LKR due later`
                : ""}
              )
            </span>
          </label>
        )}

        {/* Modal Footer Action Buttons */}
        <div className={modalStyles.modalFooter} style={{ flexWrap: "wrap" }}>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Close
          </button>

          {isExpired ? (
            <button
              type="button"
              onClick={() => onRestoreExpiredOrder(order.id)}
              className="btn btn-primary"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
              id="modal-restore-expired-btn"
            >
              <RotateCcw size={15} /> Restore Hold (+5h)
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRejectOrder(order.id)}
                className="btn btn-danger"
                style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
                id="modal-reject-order-btn"
              >
                <XCircle size={15} /> Reject
              </button>
              <button
                type="button"
                disabled={isConfirmFrozen}
                onClick={handleConfirmClick}
                className={`btn btn-success ${detailStyles.frozenConfirmBtn}`}
                style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
                title={
                  hasConfirmedBlock
                    ? "Blocked by an overlapping confirmed stay"
                    : "Confirm this booking (asks for money confirmation if payment is unchecked)"
                }
                id="modal-confirm-booking-btn"
              >
                <CheckCircle2 size={15} /> Confirm Booking
              </button>
            </>
          )}
        </div>
      </div>

      <PaymentPromptModal
        isOpen={showPaymentPrompt}
        actionLabel="Confirm Booking"
        guestName={order.guest_name}
        bookingReference={order.booking_reference}
        amountDue={effectivePaidAmount}
        defaultPaymentMethod={paymentMethod}
        onCancel={() => setShowPaymentPrompt(false)}
        onConfirmWithoutMoney={() => {
          setShowPaymentPrompt(false);
          onMarkPaymentCompleted(
            order.id,
            autoReleaseCompeting ? competingHolds.map((c) => c.id) : [],
            false,
            0
          );
        }}
        onConfirmWithPayment={(chosenMethod) => {
          setShowPaymentPrompt(false);
          onMarkPaymentCompleted(
            order.id,
            autoReleaseCompeting ? competingHolds.map((c) => c.id) : [],
            true,
            effectivePaidAmount,
            chosenMethod || paymentMethod
          );
        }}
      />
    </div>
  );
}
