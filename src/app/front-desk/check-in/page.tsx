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
  LogOut,
  Users,
  X,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import styles from "./page.module.css";

/**
 * Manage Check-Ins & In-House Stays Page (/front-desk/check-in).
 * Top: Horizontal card displaying Confirmed Arrivals awaiting check-in verification.
 * Below (cardless): Currently Occupied Stay-Ins list + total visitors currently in-house.
 */
export default function ManageCheckInPage() {
  const { orders, confirmCheckIn } = useFrontDesk();
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  // Confirmed reservations not yet checked in
  const awaitingArrivals = useMemo(
    () => orders.filter((o) => o.status === "confirmed"),
    [orders]
  );

  // Guests currently checked into their rooms
  const stayIns = useMemo(
    () => orders.filter((o) => o.status === "checked_in"),
    [orders]
  );

  const totalVisitorsInHouse = useMemo(
    () => stayIns.reduce((sum, s) => sum + s.guests_count, 0),
    [stayIns]
  );

  const handleConfirmCheckIn = (orderId: string) => {
    const res = confirmCheckIn(orderId);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  return (
    <div className={styles.wrapper} id="front-desk-manage-checkin-page">
      {/* Top Bar */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk" className={styles.backLink} id="checkin-back-to-landing">
            <ArrowLeft size={15} /> Back to Front Desk Landing
          </Link>
          <h1 className={styles.pageTitle}>Manage Check-Ins &amp; In-House Stays</h1>
          <p className={styles.pageSubtitle}>
            Confirm arriving guests at reception and manage currently checked-in stays.
          </p>
        </div>

        <Link
          href="/front-desk/check-out"
          className="btn btn-secondary"
          style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", textDecoration: "none" }}
          id="checkin-go-checkout-link"
        >
          <LogOut size={16} /> Go to Check Out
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

      {/* Horizontal Card: Confirmed Arrivals (Awaiting Check-In) */}
      <section
        className={styles.arrivalsHorizontalCard}
        aria-label="Confirmed arrivals awaiting check-in"
        id="confirmed-arrivals-horizontal-card"
      >
        <div className={styles.arrivalsCardHeader}>
          <h2 className={styles.arrivalsCardTitle}>
            <Clock size={18} color="var(--primary-gold)" />
            Confirmed Arrivals (Awaiting Check-In)
          </h2>
          <span className={styles.awaitingCountPill} id="awaiting-arrivals-count-pill">
            {awaitingArrivals.length} Awaiting Check-In
          </span>
        </div>

        {awaitingArrivals.length === 0 ? (
          <div className={styles.emptyNotice}>
            No confirmed arrivals waiting for check-in right now.
          </div>
        ) : (
          <div className={styles.arrivalsRowsList}>
            {awaitingArrivals.map((arrival) => (
              <div
                key={arrival.id}
                className={styles.arrivalRowItem}
                id={`awaiting-arrival-row-${arrival.booking_reference}`}
              >
                <div className={styles.arrivalIdentity}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                    <span className={styles.refBadge}>{arrival.booking_reference}</span>
                    <strong style={{ color: "var(--text-primary)", fontSize: "0.96rem" }}>
                      {arrival.guest_name}
                    </strong>
                  </div>
                  <span className={styles.metaText}>
                    NIC: {arrival.guest_nic} · {arrival.guest_phone}
                  </span>
                </div>

                <div className={styles.arrivalMetaGroup}>
                  <span>
                    <strong style={{ color: "var(--text-primary)" }}>
                      From {arrival.check_in} to {arrival.check_out}
                    </strong>{" "}
                    ({arrival.nights} {arrival.nights === 1 ? "Night" : "Nights"})
                  </span>
                  <span>·</span>
                  <span>
                    <strong style={{ color: "var(--text-primary)" }}>
                      {arrival.room_labels.join(", ")}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>{arrival.guests_count} Guests</span>
                </div>

                <button
                  type="button"
                  onClick={() => handleConfirmCheckIn(arrival.id)}
                  className="btn btn-primary"
                  style={{
                    padding: "0.48rem 1rem",
                    fontSize: "0.82rem",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    whiteSpace: "nowrap",
                  }}
                  id={`confirm-checkin-btn-${arrival.booking_reference}`}
                >
                  <CheckCircle2 size={15} /> Confirm Check-In
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Cardless Section Below: Stay-Ins (Currently Occupied Stays) + Total Visitors In-House */}
      <section className={styles.stayInsSection} aria-label="Currently occupied stay-ins">
        <div className={styles.stayInsHeader}>
          <h2 className={styles.stayInsTitle} id="stay-ins-heading">
            Confirmed &amp; Currently Occupied Stays ({stayIns.length})
          </h2>

          <span className={styles.totalVisitsBadge} id="total-visitors-in-house-pill">
            <Users size={15} color="var(--primary-gold)" />
            Total Visitors In-House: {totalVisitorsInHouse}
          </span>
        </div>

        {stayIns.length === 0 ? (
          <div className={styles.emptyNotice}>
            No checked-in guests are currently in-house. Confirm an arrival above to begin a stay.
          </div>
        ) : (
          <div className={styles.roomsGrid}>
            {stayIns.map((stay) => (
              <motion.article
                key={stay.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={styles.stayCard}
                id={`checkin-stay-card-${stay.booking_reference}`}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
                  <div className={styles.cardHeader}>
                    <div>
                      <span className={styles.refBadge}>{stay.booking_reference}</span>
                      <h3 className={styles.guestTitle}>{stay.guest_name}</h3>
                      <div className={styles.metaText}>
                        NIC: {stay.guest_nic} · {stay.guest_phone}
                      </div>
                    </div>
                    <span className={styles.inHouseBadge}>
                      <KeyRound size={12} /> Checked In
                    </span>
                  </div>

                  <div className={styles.metaText}>
                    <strong style={{ color: "var(--text-primary)" }}>
                      From {stay.check_in} to {stay.check_out}
                    </strong>{" "}
                    ({stay.nights} {stay.nights === 1 ? "Night" : "Nights"})
                  </div>

                  <div
                    className={styles.metaText}
                    style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}
                  >
                    <Users size={13} color="var(--primary-gold)" /> {stay.guests_count} Visitors
                  </div>

                  <div className={styles.roomPillsRow}>
                    {stay.room_labels.map((label) => (
                      <span key={label} className={styles.roomPill}>
                        <BedDouble size={13} color="var(--primary-gold)" /> {label}
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <Link
                    href={`/front-desk/reservations/${stay.id}`}
                    className="btn btn-primary"
                    style={{
                      flex: 1,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      textDecoration: "none",
                      fontSize: "0.82rem",
                    }}
                    id={`manage-stay-btn-${stay.booking_reference}`}
                  >
                    Manage Stay
                  </Link>
                  <Link
                    href={`/front-desk/check-out/${stay.id}`}
                    className="btn btn-secondary"
                    style={{
                      flex: 1,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      textDecoration: "none",
                      fontSize: "0.82rem",
                    }}
                  >
                    Check Out
                  </Link>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
