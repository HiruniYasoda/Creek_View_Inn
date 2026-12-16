"use client";

import { useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BedDouble,
  KeyRound,
  LogOut,
  Users,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import styles from "./page.module.css";

/**
 * Manage Check-Ins & In-House Stays Page (/front-desk/check-in).
 * Dedicated workspace reached from the 3rd Front Desk Landing card to manage
 * incoming confirmed guests and currently occupied rooms.
 */
export default function ManageCheckInPage() {
  const { orders, rooms } = useFrontDesk();

  const activeConfirmedStays = useMemo(
    () => orders.filter((o) => o.status === "confirmed"),
    [orders]
  );

  const occupiedSuitesCount = useMemo(
    () => rooms.filter((r) => r.live_status === "occupied").length,
    [rooms]
  );

  const totalGuestsInHouse = useMemo(
    () => activeConfirmedStays.reduce((sum, o) => sum + o.guests_count, 0),
    [activeConfirmedStays]
  );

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
            Manage confirmed guest arrivals and currently occupied rooms where guests are staying right now.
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

      {/* Summary KPIs */}
      <section className={styles.statsGrid} aria-label="Check-in and in-house summary">
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Active Confirmed / Checked-In Stays</div>
          <div className={styles.statValue} style={{ color: "var(--accent-forest)" }}>
            {activeConfirmedStays.length}
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Occupied Rooms Right Now</div>
          <div className={styles.statValue} style={{ color: "var(--primary-gold)" }}>
            {occupiedSuitesCount}
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Guests In-House</div>
          <div className={styles.statValue}>{totalGuestsInHouse}</div>
        </div>
      </section>

      {/* Active Confirmed / In-House Stays Cards */}
      <section className={styles.mainCard} aria-label="Active stays list">
        <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "var(--text-primary)" }}>
          Confirmed &amp; Currently Occupied Stays ({activeConfirmedStays.length})
        </h2>

        {activeConfirmedStays.length === 0 ? (
          <div className={styles.emptyState}>
            No confirmed or checked-in stays active right now.
          </div>
        ) : (
          <div className={styles.roomsGrid}>
            {activeConfirmedStays.map((stay) => (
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
                      <KeyRound size={12} /> In-House / Ready
                    </span>
                  </div>

                  <div className={styles.metaText}>
                    <strong style={{ color: "var(--text-primary)" }}>
                      From {stay.check_in} to {stay.check_out}
                    </strong>{" "}
                    ({stay.nights} {stay.nights === 1 ? "Night" : "Nights"})
                  </div>

                  <div className={styles.metaText} style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                    <Users size={13} color="var(--primary-gold)" /> {stay.guests_count} Guests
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
                    View Report
                  </Link>
                  <Link
                    href={`/front-desk/check-out/${stay.id}`}
                    className="btn btn-primary"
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
