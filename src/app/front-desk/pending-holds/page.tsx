"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  Search,
  X,
  Eye,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BedDouble,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from "lucide-react";
import {
  PREVIEW_RESERVATIONS,
  type FrontDeskReservationItem,
} from "@/components/front-desk/frontDeskTypes";
import PendingOrderDetailModal from "@/components/front-desk/PendingOrderModals";
import styles from "./page.module.css";

/**
 * Helper to detect overlapping confirmed or pending orders across any room inside an order.
 */
function findOrderConflicts(
  target: FrontDeskReservationItem,
  allOrders: FrontDeskReservationItem[]
) {
  const competingHolds: FrontDeskReservationItem[] = [];
  const confirmedConflicts: FrontDeskReservationItem[] = [];

  allOrders.forEach((other) => {
    if (other.id === target.id || other.status === "cancelled") return;

    const datesOverlap = target.check_in < other.check_out && target.check_out > other.check_in;
    if (!datesOverlap) return;

    const roomsOverlap = target.room_ids.some((rid) => other.room_ids.includes(rid));
    if (!roomsOverlap) return;

    if (other.status === "confirmed") {
      confirmedConflicts.push(other);
    } else if (other.status === "pending") {
      competingHolds.push(other);
    }
  });

  return { competingHolds, confirmedConflicts };
}

/**
 * Formats remaining hold minutes into display text and visual urgency tier.
 */
function formatCountdown(minutesRemaining?: number) {
  const minsLeft = Math.max(0, minutesRemaining ?? 300);
  const hours = Math.floor(minsLeft / 60);
  const mins = minsLeft % 60;
  const label = hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`;

  if (minsLeft < 60) return { label, urgency: "urgent" as const };
  if (minsLeft < 120) return { label, urgency: "warning" as const };
  return { label, urgency: "calm" as const };
}

/**
 * Dedicated Front Desk Pending Holds Queue Page.
 * Displays ONLY active pending reservation orders grouped by Order (supporting multi-room orders),
 * NIC search, View Info / Payment Confirmation / Reject controls, and an expandable section
 * for 5-hour auto-removed expired holds with Restore & View Details actions.
 */
export default function PendingHoldsQueuePage() {
  // Queue state holding preview orders (active, confirmed, and auto-expired)
  const [orders, setOrders] = useState<FrontDeskReservationItem[]>(PREVIEW_RESERVATIONS);
  const [nicSearch, setNicSearch] = useState("");
  const [inspectedOrder, setInspectedOrder] = useState<FrontDeskReservationItem | null>(null);
  const [expiredDrawerOpen, setExpiredDrawerOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  // Tick remaining hold time every minute & auto-expire orders once 5h timer hits zero
  useEffect(() => {
    const interval = setInterval(() => {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.status !== "pending" || typeof order.hold_minutes_remaining !== "number") {
            return order;
          }
          const nextMinutes = order.hold_minutes_remaining - 1;
          if (nextMinutes <= 0) {
            return {
              ...order,
              status: "cancelled",
              hold_minutes_remaining: 0,
              auto_expired: true,
              expired_reason: `Auto-removed after 5 hours without payment · ${order.room_labels.join(", ")} freed`,
            };
          }
          return { ...order, hold_minutes_remaining: nextMinutes };
        })
      );
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  // Split orders into Active Pending Holds vs System-Expired Auto-Removed Holds
  const activePendingOrders = useMemo(() => {
    const query = nicSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (order.status !== "pending") return false;
      if (!query) return true;
      return (
        order.guest_nic.toLowerCase().includes(query) ||
        order.booking_reference.toLowerCase().includes(query) ||
        order.guest_name.toLowerCase().includes(query)
      );
    });
  }, [orders, nicSearch]);

  const expiredOrders = useMemo(() => {
    const query = nicSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (!(order.status === "cancelled" && order.auto_expired)) return false;
      if (!query) return true;
      return (
        order.guest_nic.toLowerCase().includes(query) ||
        order.booking_reference.toLowerCase().includes(query) ||
        order.guest_name.toLowerCase().includes(query)
      );
    });
  }, [orders, nicSearch]);

  // Mark an active pending order as Payment Completed (Confirmed)
  const handleMarkPaymentCompleted = (orderId: string, releaseCompetingIds: string[] = []) => {
    const target = orders.find((o) => o.id === orderId);
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id === orderId) {
          return { ...order, status: "confirmed", hold_minutes_remaining: undefined };
        }
        if (releaseCompetingIds.includes(order.id)) {
          return {
            ...order,
            status: "cancelled",
            special_requests: "[Auto-cancelled after verified competing guest payment]",
          };
        }
        return order;
      })
    );
    setInspectedOrder(null);
    setFeedbackMsg(
      `Payment completed! Order ${target?.booking_reference || ""} confirmed (${target?.room_labels.join(", ") || ""}).`
    );
  };

  // Reject an active pending order immediately and free up its rooms
  const handleRejectOrder = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status: "cancelled",
              auto_expired: false,
              special_requests: "[Rejected by Front Desk Officer]",
            }
          : order
      )
    );
    setInspectedOrder(null);
    setFeedbackMsg(
      `Order ${target?.booking_reference || ""} rejected and rooms (${target?.room_labels.join(", ") || ""}) freed.`
    );
  };

  // Restore a 5h auto-expired order back into active pending holds with a fresh hold timer
  const handleRestoreExpiredOrder = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status: "pending",
              auto_expired: false,
              expired_reason: undefined,
              hold_minutes_remaining: 300,
            }
          : order
      )
    );
    setInspectedOrder(null);
    setFeedbackMsg(
      `Restored Order ${target?.booking_reference || ""} back to Active Pending Holds (+5h hold window).`
    );
  };

  // Open order details modal so officer verifies payment tickbox before confirming
  const handleQuickCompleteClick = (order: FrontDeskReservationItem) => {
    setInspectedOrder(order);
  };

  const inspectedConflicts = inspectedOrder
    ? findOrderConflicts(inspectedOrder, orders)
    : { competingHolds: [], confirmedConflicts: [] };

  const totalPendingCount = orders.filter((o) => o.status === "pending").length;

  return (
    <div className={styles.wrapper} id="pending-holds-queue-page">
      {/* Top Page Title & Active Queue Count */}
      <header className={styles.topHeader}>
        <div>
          <Link href="/front-desk" className={styles.backLink} id="pending-back-landing-link">
            <ArrowLeft size={15} /> Back to Front Desk Landing
          </Link>
          <h1 className={styles.pageTitle}>Pending Holds Awaiting Review</h1>
          <p className={styles.pageSubtitle}>
            Order-wise queue showing multi-room customer reservations awaiting bank slip verification.
          </p>
        </div>

        <span className={styles.activeCountPill} id="active-pending-count-pill">
          <Clock size={15} />
          {totalPendingCount} Active Pending {totalPendingCount === 1 ? "Order" : "Orders"}
        </span>
      </header>

      {/* Search Toolbar Focused on Guest NIC Lookup */}
      <section className={styles.searchCard} aria-label="Search pending holds by NIC">
        <div className={styles.nicSearchWrap}>
          <Search size={17} className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search by Guest NIC / Passport (or Order Ref / Name)..."
            value={nicSearch}
            onChange={(e) => setNicSearch(e.target.value)}
            className={styles.nicSearchInput}
            id="pending-holds-nic-search"
          />
          {nicSearch && (
            <button
              type="button"
              onClick={() => setNicSearch("")}
              className={styles.clearSearchBtn}
              aria-label="Clear NIC search"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <span className={styles.searchHint}>
          Tip: Match the NIC or phone number on the bank transfer slip.
        </span>
      </section>

      {/* Action Confirmation Toast Banner */}
      {feedbackMsg && (
        <div className={styles.feedbackBanner} role="status">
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

      {/* Active Pending Orders (Grouped Order-Wise, Not Room-Wise) */}
      <section className={styles.ordersList} aria-label="Active pending orders">
        {activePendingOrders.length === 0 ? (
          <div className={styles.emptyBox}>
            {nicSearch
              ? `No active pending orders match NIC / query "${nicSearch}".`
              : "No active pending holds awaiting review right now."}
          </div>
        ) : (
          activePendingOrders.map((order) => {
            const conflicts = findOrderConflicts(order, orders);
            const timer = formatCountdown(order.hold_minutes_remaining);
            const timerStyle =
              timer.urgency === "urgent"
                ? styles.holdBadgeUrgent
                : timer.urgency === "warning"
                ? styles.holdBadgeWarning
                : styles.holdBadgeCalm;

            return (
              <article
                key={order.id}
                className={styles.orderCard}
                id={`pending-order-card-${order.booking_reference}`}
              >
                {/* Order Top Row: Reference, Guest Name, NIC, Countdown & Conflict Flag */}
                <div className={styles.orderHeader}>
                  <div className={styles.orderIdentity}>
                    <span className={styles.orderRefBadge}>Order {order.booking_reference}</span>
                    <h2 className={styles.guestTitle}>{order.guest_name}</h2>
                    <span className={styles.nicTag}>NIC: {order.guest_nic}</span>
                  </div>

                  <div className={styles.timerGroup}>
                    {conflicts.competingHolds.length > 0 && (
                      <span className={styles.conflictBadge}>
                        <AlertTriangle size={13} /> {conflicts.competingHolds.length} Competing Order
                      </span>
                    )}
                    <span className={timerStyle}>
                      <Clock size={13} /> {timer.label}
                    </span>
                  </div>
                </div>

                {/* Order Middle Grid: Combined Rooms in Single Order, Stay Dates, Order Total */}
                <div className={styles.orderBody}>
                  <div>
                    <div className={styles.metaLabel}>
                      Rooms Booked in This Order ({order.room_labels.length})
                    </div>
                    <div className={styles.roomsChipList}>
                      {order.room_labels.map((label) => (
                        <span key={label} className={styles.roomChip}>
                          <BedDouble size={13} color="var(--primary-gold)" /> {label}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className={styles.metaLabel}>Stay Dates & Guests</div>
                    <div className={styles.dateList}>
                      <div className={styles.dateRow}>
                        <span className={styles.dateLabel}>Planned Check-In</span>
                        <span className={styles.dateColon}>:</span>
                        <span className={styles.dateValue}>{order.check_in}</span>
                      </div>
                      <div className={styles.dateRow}>
                        <span className={styles.dateLabel}>Planned Check-Out</span>
                        <span className={styles.dateColon}>:</span>
                        <span className={styles.dateValue}>{order.check_out}</span>
                      </div>
                      <div className={styles.dateRow}>
                        <span className={styles.dateLabel}>Stay & Guests</span>
                        <span className={styles.dateColon}>:</span>
                        <span className={styles.dateValue}>
                          {order.nights} {order.nights === 1 ? "Night" : "Nights"} · {order.guests_count} Guests
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className={styles.metaLabel}>Order Total</div>
                    <div className={styles.orderAmount}>{order.total_price.toLocaleString()} LKR</div>
                  </div>
                </div>

                {/* Order Bottom Action Row: View Info, Mark Payment Completed, Reject */}
                <div className={styles.orderFooter}>
                  <div className={styles.contactNote}>
                    Phone: <strong>{order.guest_phone}</strong>
                    {order.special_requests ? ` · ${order.special_requests}` : ""}
                  </div>

                  <div className={styles.orderButtons}>
                    <button
                      type="button"
                      onClick={() => setInspectedOrder(order)}
                      className={`btn btn-secondary ${styles.actionBtn}`}
                      id={`view-info-btn-${order.booking_reference}`}
                    >
                      <Eye size={15} /> View Info
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickCompleteClick(order)}
                      className={`btn btn-success ${styles.actionBtn}`}
                      id={`confirm-booking-card-btn-${order.booking_reference}`}
                    >
                      <CheckCircle2 size={15} /> Confirm Booking
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectOrder(order.id)}
                      className={`btn btn-danger ${styles.actionBtn}`}
                      id={`reject-order-btn-${order.booking_reference}`}
                    >
                      <XCircle size={15} /> Reject
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Expandable Rolled-Up Accordion: Expired Requests Auto-Removed After 5 Hours */}
      <section className={styles.expiredAccordion} aria-label="Expired and auto-removed holds">
        <button
          type="button"
          onClick={() => setExpiredDrawerOpen((prev) => !prev)}
          className={styles.accordionToggle}
          aria-expanded={expiredDrawerOpen}
          id="toggle-expired-holds-drawer"
        >
          <div>
            <div className={styles.accordionTitleRow}>
              <h2 className={styles.accordionTitle}>
                Expired Requests (Auto-Removed After 5 Hours)
              </h2>
              <span className={styles.expiredCountBadge}>
                {expiredOrders.length} System Released
              </span>
            </div>
            <p className={styles.accordionSub}>
              Unconfirmed holds are automatically cleared after 5 hours to free rooms. Expand to restore or inspect.
            </p>
          </div>
          {expiredDrawerOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </button>

        {expiredDrawerOpen && (
          <div className={styles.accordionBody} id="expired-holds-drawer-content">
            {expiredOrders.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: "0.86rem", margin: 0 }}>
                No expired or system-rejected hold requests match right now.
              </p>
            ) : (
              expiredOrders.map((expired) => (
                <div
                  key={expired.id}
                  className={styles.expiredCard}
                  id={`expired-order-card-${expired.booking_reference}`}
                >
                  <div>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" }}>
                      <span className={styles.orderRefBadge}>{expired.booking_reference}</span>
                      <strong>{expired.guest_name}</strong>
                      <span className={styles.nicTag}>NIC: {expired.guest_nic}</span>
                    </div>
                    <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "0.35rem" }}>
                      Rooms: <strong>{expired.room_labels.join(", ")}</strong> · Order Total:{" "}
                      <strong>{expired.total_price.toLocaleString()} LKR</strong>
                    </div>
                    <div className={styles.dateList} style={{ marginTop: "0.35rem" }}>
                      <div className={styles.dateRow}>
                        <span className={styles.dateLabel}>Planned Check-In</span>
                        <span className={styles.dateColon}>:</span>
                        <span className={styles.dateValue}>{expired.check_in}</span>
                      </div>
                      <div className={styles.dateRow}>
                        <span className={styles.dateLabel}>Planned Check-Out</span>
                        <span className={styles.dateColon}>:</span>
                        <span className={styles.dateValue}>
                          {expired.check_out} ({expired.nights} {expired.nights === 1 ? "Night" : "Nights"})
                        </span>
                      </div>
                    </div>
                    <div className={styles.expiredReason}>
                      {expired.expired_reason || "System auto-removed after 5 hours · Rooms freed"}
                    </div>
                  </div>

                  <div className={styles.orderButtons}>
                    <button
                      type="button"
                      onClick={() => handleRestoreExpiredOrder(expired.id)}
                      className={`btn btn-primary ${styles.actionBtn}`}
                      id={`restore-expired-btn-${expired.booking_reference}`}
                    >
                      <RotateCcw size={14} /> Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedOrder(expired)}
                      className={`btn btn-secondary ${styles.actionBtn}`}
                      id={`view-expired-details-btn-${expired.booking_reference}`}
                    >
                      <Eye size={14} /> View Details
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Shared View Info / View Details Modal */}
      <PendingOrderDetailModal
        order={inspectedOrder}
        competingHolds={inspectedConflicts.competingHolds}
        confirmedConflicts={inspectedConflicts.confirmedConflicts}
        onClose={() => setInspectedOrder(null)}
        onMarkPaymentCompleted={handleMarkPaymentCompleted}
        onRejectOrder={handleRejectOrder}
        onRestoreExpiredOrder={handleRestoreExpiredOrder}
      />
    </div>
  );
}
