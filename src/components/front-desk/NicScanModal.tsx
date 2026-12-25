"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ScanLine, ShieldCheck, X } from "lucide-react";
import styles from "./PaymentPromptModal.module.css";

interface NicScanModalProps {
  isOpen: boolean;
  title: string;
  subtitle: string;
  registeredId: string;
  inputLabel?: string;
  idPrefix?: string;
  onClose: () => void;
  onVerify: (scannedValue: string) => void;
}

/**
 * Shared NIC / Passport / Driving License verification popup reused across
 * Confirmed Arrivals (/front-desk/arrivals) and Vehicle Rentals (/front-desk/vehicles).
 */
export default function NicScanModal({
  isOpen,
  title,
  subtitle,
  registeredId,
  inputLabel = "Scanned / Verified ID Number",
  idPrefix = "nic-scan",
  onClose,
  onVerify,
}: NicScanModalProps) {
  const [scannedValue, setScannedValue] = useState(registeredId);
  const [prevOpenKey, setPrevOpenKey] = useState(isOpen ? registeredId : "closed");
  const [errorMsg, setErrorMsg] = useState("");

  const openKey = isOpen ? registeredId : "closed";
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (isOpen) {
      setScannedValue(registeredId);
      setErrorMsg("");
    }
  }

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = scannedValue.trim();
    if (!clean) {
      setErrorMsg("Please scan or enter a valid NIC, Passport, or License number.");
      return;
    }
    onVerify(clean);
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${idPrefix}-modal-title`}
      id={`${idPrefix}-modal-backdrop`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className={styles.dialog}
        style={{ maxWidth: "470px" }}
        id={`${idPrefix}-modal`}
      >
        <div className={styles.header}>
          <div>
            <h3 id={`${idPrefix}-modal-title`} className={styles.titleRow}>
              <ScanLine size={18} color="var(--primary-gold)" />
              {title}
            </h3>
            <p className={styles.subtitle}>{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={styles.closeBtn}
            aria-label="Close NIC scanner modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <div className={styles.summaryBox}>
            <div className={styles.summaryRow}>
              <span className={styles.summaryLabel}>Registered ID</span>
              <strong>{registeredId}</strong>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
            <label htmlFor={`${idPrefix}-input`} className="form-label">
              {inputLabel}
            </label>
            <input
              id={`${idPrefix}-input`}
              type="text"
              value={scannedValue}
              onChange={(e) => {
                setScannedValue(e.target.value);
                if (errorMsg) setErrorMsg("");
              }}
              placeholder="Scan barcode or enter ID number..."
              style={{
                boxSizing: "border-box",
                width: "100%",
                padding: "0.55rem 0.8rem",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--bg-secondary)",
                color: "var(--text-primary)",
                fontFamily: "var(--font-sans)",
                fontSize: "0.88rem",
                outline: "none",
              }}
              autoFocus
            />
          </div>

          {errorMsg && (
            <div style={{ fontSize: "0.82rem", color: "#dc2626", fontWeight: 600 }}>
              {errorMsg}
            </div>
          )}

          <div className={styles.actions}>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.38rem" }}
              id={`${idPrefix}-submit-btn`}
            >
              <ShieldCheck size={15} /> Verify &amp; Mark Scanned
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
