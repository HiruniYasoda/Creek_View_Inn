"use client";

import { useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BedDouble,
  Clock,
  KeyRound,
  LogOut,
  Users,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import styles from "./page.module.css";

/**
 * Pure Stay-In Management Page (/front-desk/check-in).
 * Keeps the screen focused exclusively on guests currently staying in the hotel,
 * while Confirmed Arrivals awaiting check-in live cleanly on /front-desk/arrivals.
 */
export default function StayInManagementPage() {
  const { orders } = useFrontDesk();

  const awaitingCount = useMemo(
    () => orders.filter((o) => o.status === "confirmed").length,
    [orders]
  );

  const stayIns = useMemo(
    () => orders.filter((o) => o.status === "checked_in"),
    [orders]
  );

  const totalVisitorsInHouse = useMemo(
    () => stayIns.reduce((sum, s) => sum + s.guests_count, 0),
    [stayIns]
  );

  return (
    <div className={styles.wrapper} id="front-desk-stay-in-management-page">
      {/* Top Bar */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk" className={styles.backLink} id="stayin-back-to-landing">
            <ArrowLeft size={15} /> Back to Front Desk Landing
          </Link>
          <h1 className={styles.pageTitle}>Stay-In Management</h1>
          <p className={styles.pageSubtitle}>
            Manage guests currently checked in and staying inside occupied suites.
          </p>
        </div>

        <div className={styles.topActions}>
          <Link
            href="/front-desk/arrivals"
            className="btn btn-secondary"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", textDecoration: "none" }}
            id="stayin-go-arrivals-link"
          >
            <Clock size={15} /> {awaitingCount} Awaiting Check-In
          </Link>
          <Link
            href="/front-desk/check-out"
            className="btn btn-secondary"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", textDecoration: "none" }}
            id="stayin-go-checkout-link"
          >
            <LogOut size={15} /> Check Out
          </Link>
        </div>
      </div>

      {/* Cardless Section: Currently Occupied Stay-Ins + Total Visitors In-House */}
      <section className={styles.stayInsSection} aria-label="Currently occupied stay-ins">
        <div className={styles.stayInsHeader}>
          <h2 className={styles.stayInsTitle} id="stay-ins-heading">
            Currently Occupied Stay-Ins ({stayIns.length})
          </h2>

          <span className={styles.totalVisitsBadge} id="total-visitors-in-house-pill">
            <Users size={15} color="var(--primary-gold)" />
            Total Visitors In-House: {totalVisitorsInHouse}
          </span>
        </div>

        {stayIns.length === 0 ? (
          <div className={styles.emptyNotice}>
            No checked-in guests are currently staying in-house. Confirm an arrival on{" "}
            <Link href="/front-desk/arrivals" style={{ color: "var(--primary-gold)", fontWeight: 700 }}>
              Awaiting Check-In
            </Link>
            .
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
                id={`stayin-card-${stay.booking_reference}`}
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
