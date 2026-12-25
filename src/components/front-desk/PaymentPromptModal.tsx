"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Wallet, X } from "lucide-react";
import type { FinancePaymentMethod } from "@/lib/frontDeskFinance";
import styles from "./PaymentPromptModal.module.css";

interface PaymentPromptModalProps {
  isOpen: boolean;
  actionLabel: string;
  guestName: string;
  bookingReference?: string;
  amountDue: number;
  collectLabel?: string;
  withoutMoneyLabel?: string;
  defaultPaymentMethod?: FinancePaymentMethod;
  onCancel: () => void;
  onConfirmWithoutMoney: () => void;
  onConfirmWithPayment: (paymentMethod?: FinancePaymentMethod) => void;
}

/**
 * Shared confirmation popup shown whenever an officer attempts to confirm an action
 * (Booking, Manual Hold/Book, Arrival Check-In, or Check-Out) without ticking the payment checkbox.
 * Includes a compact Cash / Card / Bank Transfer channel picker when collecting payment.
 */
export default function PaymentPromptModal({
  isOpen,
  actionLabel,
  guestName,
  bookingReference,
  amountDue,
  collectLabel = "Collect & Confirm (Paid)",
  withoutMoneyLabel = "Confirm Without Money",
  defaultPaymentMethod = "Cash",
  onCancel,
  onConfirmWithoutMoney,
  onConfirmWithPayment,
}: PaymentPromptModalProps) {
  const [selectedMethod, setSelectedMethod] =
    useState<FinancePaymentMethod>(defaultPaymentMethod);
  const [prevDefault, setPrevDefault] = useState(defaultPaymentMethod);

  if (defaultPaymentMethod !== prevDefault) {
    setPrevDefault(defaultPaymentMethod);
    setSelectedMethod(defaultPaymentMethod);
  }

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
          <div className={styles.summaryRow} style={{ paddingTop: "0.35rem" }}>
            <span className={styles.summaryLabel}>If Paid, Method</span>
            <div style={{ display: "inline-flex", gap: "0.3rem", flexWrap: "wrap" }}>
              {(["Cash", "Card", "Bank Transfer"] as FinancePaymentMethod[]).map((ch) => {
                const active = selectedMethod === ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setSelectedMethod(ch)}
                    style={{
                      padding: "0.22rem 0.55rem",
                      borderRadius: "999px",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      border: `1px solid ${active ? "var(--primary-gold)" : "var(--border)"}`,
                      backgroundColor: active ? "var(--primary-gold-light)" : "var(--bg-card)",
                      color: active ? "var(--primary-gold-hover)" : "var(--text-secondary)",
                    }}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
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
            onClick={() => onConfirmWithPayment(selectedMethod)}
            className="btn btn-success"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.38rem", whiteSpace: "nowrap" }}
            id="payment-prompt-collect-btn"
          >
            <CheckCircle2 size={15} /> {collectLabel} ({selectedMethod})
          </button>
        </div>
      </motion.div>
    </div>
  );
}
