"use client";

import { useState, useEffect } from "react";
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
import styles from "./FrontDeskActionModals.module.css";

interface PendingOrderDetailModalProps {
  order: FrontDeskReservationItem | null;
  competingHolds: FrontDeskReservationItem[];
  confirmedConflicts: FrontDeskReservationItem[];
  onClose: () => void;
  onMarkPaymentCompleted: (orderId: string, releaseCompetingIds: string[]) => void;
  onRejectOrder: (orderId: string) => void;
  onRestoreExpiredOrder: (orderId: string) => void;
}

/**
 * Full order inspection modal used on the Pending Holds page.
 * Displays all rooms included in the single order, NIC/phone bank remarks,
 * and allows marking payment completed, rejecting, or restoring expired requests.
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
  // Toggle to release overlapping competing holds upon marking payment complete
  const [autoReleaseCompeting, setAutoReleaseCompeting] = useState(true);

  useEffect(() => {
    setAutoReleaseCompeting(true);
  }, [order]);

  if (!order) return null;

  const isExpired = order.status === "cancelled" && order.auto_expired;
  const hasConfirmedBlock = confirmedConflicts.length > 0;

  // Format WhatsApp contact link referencing this order
  const cleanPhone = order.guest_phone.replace(/[^\d]/g, "");
  const whatsappHref = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    `Hello ${order.guest_name}, this is Creek View Inn Front Desk regarding your order (${order.booking_reference}).`
  )}`;

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" id="pending-order-detail-backdrop">
      <div className={styles.modal} id="pending-order-detail-modal">
        {/* Modal Header */}
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <BedDouble size={20} color="var(--primary-gold)" />
              Order Details · {order.booking_reference}
            </h2>
            <p className={styles.modalSubtitle}>
              {isExpired
                ? "Automatically released after 5-hour hold timeout"
                : "Order-wise breakdown for payment slip verification"}
            </p>
          </div>
          <button type="button" onClick={onClose} className={styles.closeBtn} aria-label="Close order details">
            <X size={16} />
          </button>
        </div>

        {/* Guest & Payment Verification Info Box */}
        <div
          style={{
            backgroundColor: "var(--bg-secondary)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-sm)",
            padding: "1rem",
            marginBottom: "1rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
            fontSize: "0.86rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--text-muted)" }}>Guest Full Name:</span>
            <strong>{order.guest_name}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--text-muted)" }}>NIC / Passport (Bank Ref):</span>
            <strong style={{ color: "var(--primary-gold)" }}>{order.guest_nic}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: "var(--text-muted)" }}>Phone / WhatsApp:</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
              <strong>{order.guest_phone}</strong>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#16a34a", display: "inline-flex", alignItems: "center", gap: "0.2rem", fontSize: "0.78rem", fontWeight: 600 }}
              >
                <MessageSquare size={13} /> Chat
              </a>
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--text-muted)" }}>Email:</span>
            <span>{order.guest_email}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "var(--text-muted)" }}>Stay Dates:</span>
            <strong>
              {order.check_in} → {order.check_out} ({order.nights} {order.nights === 1 ? "Night" : "Nights"})
            </strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <span style={{ color: "var(--text-muted)" }}>Rooms in This Order ({order.room_labels.length}):</span>
            <strong style={{ textAlign: "right" }}>{order.room_labels.join(" · ")}</strong>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              paddingTop: "0.6rem",
              marginTop: "0.25rem",
              borderTop: "1px dashed var(--border)",
            }}
          >
            <span style={{ fontWeight: 700 }}>Total Order Amount:</span>
            <strong style={{ color: "var(--primary-gold)", fontSize: "1.08rem" }}>
              {order.total_price.toLocaleString()} LKR
            </strong>
          </div>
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
              Auto-cancel competing holds when marking payment completed
            </label>
          </div>
        )}

        {/* Modal Footer Action Buttons */}
        <div className={styles.modalFooter} style={{ flexWrap: "wrap" }}>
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
                disabled={hasConfirmedBlock}
                onClick={() =>
                  onMarkPaymentCompleted(
                    order.id,
                    autoReleaseCompeting ? competingHolds.map((c) => c.id) : []
                  )
                }
                className="btn btn-success"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  opacity: hasConfirmedBlock ? 0.5 : 1,
                }}
                id="modal-mark-paid-btn"
              >
                <CheckCircle2 size={15} /> Mark Payment Completed
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
