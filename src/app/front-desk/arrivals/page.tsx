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
  Search,
  Users,
  X,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import styles from "./page.module.css";

/**
 * Dedicated Confirmed Arrivals (Awaiting Check-In) Queue Page (/front-desk/arrivals).
 * Reached from the golden "Awaiting Check-In" pill button beneath the Front Desk Landing card.
 */
export default function AwaitingArrivalsPage() {
  const { orders, confirmCheckIn } = useFrontDesk();
  const [searchQuery, setSearchQuery] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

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

  const handleConfirmArrival = (orderId: string) => {
    const res = confirmCheckIn(orderId);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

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
            Verify arriving confirmed guests at reception and move them into active Stay-In Management.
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
            {awaitingArrivals.map((arrival) => (
              <motion.article
                key={arrival.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={styles.arrivalRow}
                id={`arrival-row-${arrival.booking_reference}`}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "0.2rem", minWidth: "220px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                    <span className={styles.refBadge}>{arrival.booking_reference}</span>
                    <strong style={{ color: "var(--text-primary)", fontSize: "0.98rem" }}>
                      {arrival.guest_name}
                    </strong>
                  </div>
                  <span className={styles.metaText}>
                    NIC: {arrival.guest_nic} · {arrival.guest_phone}
                  </span>
                </div>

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

                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackIsError(false);
                      setFeedbackMsg(
                        `Ready to edit ${arrival.booking_reference} (${arrival.guest_name}).`
                      );
                    }}
                    className="btn btn-secondary"
                    style={{
                      padding: "0.52rem 1rem",
                      fontSize: "0.84rem",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.4rem",
                      whiteSpace: "nowrap",
                    }}
                    id={`arrivals-edit-btn-${arrival.booking_reference}`}
                  >
                    <Pencil size={15} /> Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConfirmArrival(arrival.id)}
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
              </motion.article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
