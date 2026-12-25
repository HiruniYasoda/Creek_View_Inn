"use client";

import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Wallet, X } from "lucide-react";
import styles from "./PaymentPromptModal.module.css";

interface PaymentPromptModalProps {
  isOpen: boolean;
  actionLabel: string;
  guestName: string;
  bookingReference?: string;
  amountDue: number;
  collectLabel?: string;
  withoutMoneyLabel?: string;
  onCancel: () => void;
  onConfirmWithoutMoney: () => void;
  onConfirmWithPayment: () => void;
}

/**
 * Shared confirmation popup shown whenever an officer attempts to confirm an action
 * (Booking, Manual Hold/Book, Arrival Check-In, or Check-Out) without ticking the payment checkbox.
 * Prevents forced false payment ticks so revenue tracking stays accurate.
 */
export default function PaymentPromptModal({
  isOpen,
  actionLabel,
  guestName,
  bookingReference,
  amountDue,
  collectLabel = "Collect & Confirm (Paid)",
  withoutMoneyLabel = "Confirm Without Money",
  onCancel,
  onConfirmWithoutMoney,
  onConfirmWithPayment,
}: PaymentPromptModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-prompt-modal-title"
      id="payment-prompt-modal-backdrop"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className={styles.dialog}
        id="payment-prompt-modal"
      >
        <div className={styles.header}>
          <div>
            <h2 id="payment-prompt-modal-title" className={styles.titleRow}>
              <Wallet size={19} color="var(--primary-gold)" />
              Payment Not Marked Received
            </h2>
            <p className={styles.subtitle}>
              You clicked <strong>{actionLabel}</strong> without ticking the payment verification box.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className={styles.closeBtn}
            aria-label="Cancel confirmation"
          >
            <X size={16} />
          </button>
        </div>

        <div className={styles.summaryBox}>
          {bookingReference && (
            <div className={styles.summaryRow}>
              <span className={styles.summaryLabel}>Reference</span>
              <strong>{bookingReference}</strong>
            </div>
          )}
          <div className={styles.summaryRow}>
            <span className={styles.summaryLabel}>Guest</span>
            <strong>{guestName}</strong>
          </div>
          <div className={styles.summaryRow}>
            <span className={styles.summaryLabel}>Amount Due</span>
            <span className={styles.summaryAmount}>{amountDue.toLocaleString()} LKR</span>
          </div>
        </div>

        <div className={styles.noticeBanner}>
          Did the guest pay now? If no money has been received, choose{" "}
          <strong>{withoutMoneyLabel}</strong> so it stays marked as{" "}
          <strong>Awaiting Payment</strong> in revenue reports.
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            onClick={onCancel}
            className="btn btn-secondary"
            style={{ whiteSpace: "nowrap" }}
            id="payment-prompt-cancel-btn"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirmWithoutMoney}
            className={styles.noMoneyBtn}
            id="payment-prompt-no-money-btn"
          >
            <AlertTriangle size={14} /> {withoutMoneyLabel}
          </button>

          <button
            type="button"
            onClick={onConfirmWithPayment}
            className="btn btn-success"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.38rem", whiteSpace: "nowrap" }}
            id="payment-prompt-collect-btn"
          >
            <CheckCircle2 size={15} /> {collectLabel}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
