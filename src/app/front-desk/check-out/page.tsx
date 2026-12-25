"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CheckCircle2,
  ClipboardList,
  Clock,
  Search,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import {
  computeCheckoutBreakdown,
  getOrderPaymentOverview,
} from "@/lib/frontDeskCheckout";
import styles from "./page.module.css";

/**
 * Dedicated Check-Out Directory Page (/front-desk/check-out).
 * Lists all active Confirmed reservations so officers can open any booking's
 * full room, food, confirmation payment, service charge toggle, and settlement page.
 */
export default function FrontDeskCheckOutListPage() {
  const { orders, rooms } = useFrontDesk();
  const [searchQuery, setSearchQuery] = useState("");

  // Display all active Confirmed or Checked-In stays eligible for Check-Out
  const confirmedOrders = useMemo(
    () => orders.filter((o) => o.status === "confirmed" || o.status === "checked_in"),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return confirmedOrders;
    return confirmedOrders.filter(
      (o) =>
        o.booking_reference.toLowerCase().includes(q) ||
        o.guest_name.toLowerCase().includes(q) ||
        o.guest_nic.toLowerCase().includes(q) ||
        o.room_labels.some((r) => r.toLowerCase().includes(q))
    );
  }, [confirmedOrders, searchQuery]);

  // Compute summary stats across confirmed stays
  const summaryStats = useMemo(() => {
    const activeSuites = confirmedOrders.reduce((s, o) => s + o.room_ids.length, 0);
    const totalPrePaid = confirmedOrders.reduce((s, o) => {
      const calc = computeCheckoutBreakdown(o, rooms, false);
      return s + calc.alreadyPaidTotal;
    }, 0);
    return {
      confirmedCount: confirmedOrders.length,
      activeSuites,
      totalPrePaid,
    };
  }, [confirmedOrders, rooms]);

  return (
    <div className={styles.wrapper} id="front-desk-checkout-list-page">
      {/* Top Bar */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk" className={styles.backLink} id="checkout-back-to-landing">
            <ArrowLeft size={15} /> Back to Front Desk Landing
          </Link>
          <h1 className={styles.pageTitle}>Guest Check-Out &amp; Settlement</h1>
          <p className={styles.pageSubtitle}>
            Showing all confirmed reservations. Select any booking to review paid deposits, per-room &amp; food totals, service charge, and confirm check-out.
          </p>
        </div>

        <Link
          href="/front-desk/reservations"
          className="btn btn-secondary"
          style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", textDecoration: "none" }}
          id="checkout-view-history-link"
        >
          <ClipboardList size={16} /> View Booking History
        </Link>
      </div>

      {/* Live Confirmed Check-Out Summary Stats */}
      <section className={styles.statsGrid} aria-label="Confirmed check-out counts">
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Confirmed Stays</div>
          <div className={styles.statValue} style={{ color: "var(--accent-forest)" }}>
            {summaryStats.confirmedCount}
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Occupied Suites</div>
          <div className={styles.statValue}>{summaryStats.activeSuites}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Paid on Confirmation</div>
          <div className={styles.statValue} style={{ color: "var(--primary-gold)" }}>
            {summaryStats.totalPrePaid.toLocaleString()} LKR
          </div>
        </div>
      </section>

      {/* Main Confirmed Stays Card */}
      <section className={styles.mainCard} aria-label="Confirmed reservations ready for check-out">
        <div className={styles.filterBar}>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "var(--text-primary)" }}>
              Confirmed Reservations ({filteredOrders.length})
            </h2>
          </div>

          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Filter by NIC, Ref, Guest, or Room..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
              id="checkout-list-search-input"
            />
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className={styles.emptyState}>
            {confirmedOrders.length === 0
              ? "All confirmed guests have been checked out. Check Reservations History to inspect past stays."
              : "No confirmed reservations match your search."}
          </div>
        ) : (
          <div className={styles.bookingsGrid}>
            {filteredOrders.map((order) => {
              const breakdown = computeCheckoutBreakdown(order, rooms, false);
              const paymentOverview = getOrderPaymentOverview(order);

              return (
                <motion.article
                  key={order.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={styles.checkoutCard}
                  id={`checkout-card-${order.booking_reference}`}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    <div className={styles.cardHeader}>
                      <div>
                        <span className={styles.refBadge}>{order.booking_reference}</span>
                        <h3 className={styles.guestTitle}>{order.guest_name}</h3>
                        <div className={styles.metaText}>
                          NIC: {order.guest_nic} · {order.guest_phone}
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.35rem" }}>
                        <span className={styles.confirmedBadge}>
                          <CheckCircle2 size={12} />{" "}
                          {order.status === "checked_in" ? "Checked In" : "Confirmed"}
                        </span>
                        {!paymentOverview.isSettled && (
                          <span className={styles.awaitingPayBadge}>
                            <Clock size={11} /> Awaiting Payment
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={styles.metaText}>
                      <strong style={{ color: "var(--text-primary)" }}>
                        From {order.check_in} to {order.check_out}
                      </strong>{" "}
                      ({order.nights} {order.nights === 1 ? "Night" : "Nights"} · {order.guests_count} Guests)
                    </div>

                    <div className={styles.roomPillsRow}>
                      {order.room_labels.map((label) => (
                        <span key={label} className={styles.roomPill}>
                          <BedDouble size={13} color="var(--primary-gold)" /> {label}
                        </span>
                      ))}
                    </div>

                    <div className={styles.summaryStrip}>
                      <div>
                        <div className={styles.summaryLabel}>Paid (Confirm)</div>
                        <div className={styles.summaryAmount} style={{ color: "#16a34a" }}>
                          {breakdown.alreadyPaidTotal.toLocaleString()} LKR
                        </div>
                      </div>
                      <div>
                        <div className={styles.summaryLabel}>Stay + Extras</div>
                        <div className={styles.summaryAmount}>
                          {breakdown.chargeableSubtotal.toLocaleString()} LKR
                        </div>
                      </div>
                      <div>
                        <div className={styles.summaryLabel}>Est. Balance</div>
                        <div className={styles.summaryAmount} style={{ color: "var(--primary-gold)" }}>
                          {breakdown.netPayableAtCheckout.toLocaleString()} LKR
                        </div>
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/front-desk/check-out/${order.id}`}
                    className="btn btn-primary"
                    style={{
                      width: "100%",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "0.45rem",
                      textDecoration: "none",
                      boxSizing: "border-box",
                    }}
                    id={`checkout-open-btn-${order.booking_reference}`}
                  >
                    Process Check-Out <ArrowRight size={15} />
                  </Link>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
