"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  AlertTriangle,
  MessageSquare,
  Check,
  Hourglass,
  X,
  Settings,
} from "lucide-react";
import {
  DEFAULT_FRONT_DESK_SETTINGS,
  PREVIEW_RESERVATIONS,
  type FrontDeskReservationItem,
  type FrontDeskSettingsPreview,
  type ReservationStatus,
} from "@/components/front-desk/frontDeskTypes";
import {
  ConfirmReservationModal,
  HoldSettingsModal,
} from "@/components/front-desk/ReservationModals";
import styles from "./page.module.css";

/**
 * Helper to compute overlapping room/date conflicts for a target booking against the full queue.
 */
function findBookingConflicts(
  target: FrontDeskReservationItem,
  allBookings: FrontDeskReservationItem[]
) {
  const competingHolds: FrontDeskReservationItem[] = [];
  const confirmedConflicts: FrontDeskReservationItem[] = [];

  allBookings.forEach((other) => {
    if (other.id === target.id || other.status === "cancelled") return;

    // Date overlap check: targetCheckIn < otherCheckOut && targetCheckOut > otherCheckIn
    const datesOverlap = target.check_in < other.check_out && target.check_out > other.check_in;
    if (!datesOverlap) return;

    // Shared room overlap check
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
 * Helper to format remaining hold minutes into human-readable timer label and urgency level.
 */
function formatHoldTimer(minutesRemaining?: number) {
  if (minutesRemaining === undefined) {
    return { label: "5h Hold Active", urgency: "calm" as const };
  }
  if (minutesRemaining <= 0) {
    return { label: "Hold Expired · Unlocked", urgency: "expired" as const };
  }
  const hours = Math.floor(minutesRemaining / 60);
  const mins = minutesRemaining % 60;
  const label = hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`;

  if (minutesRemaining < 60) return { label, urgency: "urgent" as const };
  if (minutesRemaining < 120) return { label, urgency: "warning" as const };
  return { label, urgency: "calm" as const };
}

/**
 * Front Desk Reservations & Payment Verification Page UI.
 */
export default function FrontDeskReservationsPage() {
  // Local UI state for reservations list, filters, settings, and active modals
  const [reservations, setReservations] = useState<FrontDeskReservationItem[]>(PREVIEW_RESERVATIONS);
  const [statusFilter, setStatusFilter] = useState<"all" | ReservationStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [settings, setSettings] = useState<FrontDeskSettingsPreview>(DEFAULT_FRONT_DESK_SETTINGS);
  const [confirmTarget, setConfirmTarget] = useState<FrontDeskReservationItem | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  // Simulate ticking countdown timer every minute on client mount
  useEffect(() => {
    const interval = setInterval(() => {
      setReservations((prev) =>
        prev.map((item) =>
          item.status === "pending" && typeof item.hold_minutes_remaining === "number"
            ? { ...item, hold_minutes_remaining: item.hold_minutes_remaining - 1 }
            : item
        )
      );
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  // Compute summary stats for header cards
  const stats = useMemo(() => {
    const pending = reservations.filter((r) => r.status === "pending");
    const confirmed = reservations.filter((r) => r.status === "confirmed");
    const conflictingPending = pending.filter(
      (r) => findBookingConflicts(r, reservations).competingHolds.length > 0
    );
    return {
      total: reservations.length,
      pendingCount: pending.length,
      confirmedCount: confirmed.length,
      conflictCount: conflictingPending.length,
    };
  }, [reservations]);

  // Filter reservations by active tab and search query (Ref, Guest Name, NIC, Phone)
  const displayedReservations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return reservations.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!query) return true;
      return (
        item.booking_reference.toLowerCase().includes(query) ||
        item.guest_name.toLowerCase().includes(query) ||
        item.guest_nic.toLowerCase().includes(query) ||
        item.guest_phone.toLowerCase().includes(query)
      );
    });
  }, [reservations, statusFilter, searchQuery]);

  // Confirm reservation after verification modal & release competing holds if checked
  const handleConfirmBooking = (bookingId: string, releaseCompetingIds: string[]) => {
    setReservations((prev) =>
      prev.map((item) => {
        if (item.id === bookingId) {
          return { ...item, status: "confirmed", hold_minutes_remaining: undefined };
        }
        if (releaseCompetingIds.includes(item.id)) {
          return {
            ...item,
            status: "cancelled",
            special_requests: "[Auto-released after verified competing guest confirmation]",
          };
        }
        return item;
      })
    );
    const confirmedItem = reservations.find((r) => r.id === bookingId);
    setConfirmTarget(null);
    setFeedbackMsg(
      `Confirmed ${confirmedItem?.booking_reference || "reservation"}${
        releaseCompetingIds.length > 0 ? ` and released ${releaseCompetingIds.length} competing hold(s).` : "."
      }`
    );
  };

  // Add +2 hours (120 mins) onto an active pending hold
  const handleExtendHold = (bookingId: string) => {
    setReservations((prev) =>
      prev.map((item) =>
        item.id === bookingId
          ? {
              ...item,
              hold_minutes_remaining: Math.max(0, item.hold_minutes_remaining ?? 0) + 120,
            }
          : item
      )
    );
    setFeedbackMsg("Extended hold timer by +2 hours.");
  };

  // Cancel / reject an unconfirmed pending hold immediately
  const handleRejectHold = (bookingId: string) => {
    setReservations((prev) =>
      prev.map((item) => (item.id === bookingId ? { ...item, status: "cancelled" } : item))
    );
    setFeedbackMsg("Hold cancelled and room unlocked.");
  };

  // Build WhatsApp contact link for officer to call/message guest
  const buildGuestWhatsAppHref = (item: FrontDeskReservationItem) => {
    const cleanNum = item.guest_phone.replace(/[^\d]/g, "");
    const message = encodeURIComponent(
      `Hello ${item.guest_name}, this is Creek View Inn Front Desk regarding your reservation (${item.booking_reference}).`
    );
    return `https://wa.me/${cleanNum}?text=${message}`;
  };

  const activeConflicts = confirmTarget
    ? findBookingConflicts(confirmTarget, reservations)
    : { competingHolds: [], confirmedConflicts: [] };

  return (
    <div className={styles.wrapper} id="front-desk-reservations-page">
      {/* Top Page Title & Dynamic Settings Trigger */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk" className={styles.backLink} id="back-to-landing-link">
            <ArrowLeft size={15} /> Back to Front Desk Landing
          </Link>
          <h1 className={styles.pageTitle}>Reservations & Payment Verification</h1>
          <p className={styles.pageSubtitle}>
            Verify NIC/Phone bank references, monitor hold timers, resolve overlapping requests, and confirm stays.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSettingsModalOpen(true)}
          className="btn btn-secondary"
          style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}
          id="open-hold-settings-btn"
        >
          <Settings size={16} />
          Hold ({settings.hold_duration_hours}h) & WhatsApp Settings
        </button>
      </div>

      {/* Live Queue Stats Cards */}
      <section className={styles.statsGrid} aria-label="Reservation queue counts">
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Total Requests</div>
          <div className={styles.statValue}>{stats.total}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Pending Holds</div>
          <div className={styles.statValue} style={{ color: "#d97706" }}>{stats.pendingCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Confirmed Stays</div>
          <div className={styles.statValue} style={{ color: "#16a34a" }}>{stats.confirmedCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Competing Hold Alerts</div>
          <div className={styles.statValue} style={{ color: "#dc2626" }}>{stats.conflictCount}</div>
        </div>
      </section>

      {/* Queue Policy Reminder Banner */}
      {stats.pendingCount > 0 && (
        <div className={styles.queueBanner} id="reservations-policy-banner">
          <div>
            <h2 className={styles.queueBannerTitle}>
              <Clock size={17} color="var(--primary-gold)" />
              {stats.pendingCount} Pending Hold(s) Awaiting Receipt Verification
            </h2>
            <p className={styles.queueBannerText}>
              Holds stay active for <strong>{settings.hold_duration_hours} hours</strong>. Match the guest&apos;s{" "}
              <strong>NIC or Phone</strong> remark on the bank transfer PDF/WhatsApp slip before confirming.
            </p>
          </div>
          {statusFilter !== "pending" && (
            <button
              type="button"
              onClick={() => setStatusFilter("pending")}
              className="btn btn-primary"
              style={{ padding: "0.45rem 1rem", fontSize: "0.8rem" }}
            >
              Show Pending Only
            </button>
          )}
        </div>
      )}

      {/* Action Feedback Banner */}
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

      {/* Main Reservations Card */}
      <section className={styles.card} aria-label="Reservations table">
        {/* Status Tabs & Search Input */}
        <div className={styles.toolbar}>
          <div className={styles.filterTabs}>
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`${styles.tabBtn} ${statusFilter === "all" ? styles.tabBtnActive : ""}`}
              id="res-tab-all"
            >
              All ({reservations.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("pending")}
              className={`${styles.tabBtn} ${statusFilter === "pending" ? styles.tabBtnActive : ""}`}
              id="res-tab-pending"
            >
              <Clock size={13} /> Pending Holds ({stats.pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("confirmed")}
              className={`${styles.tabBtn} ${statusFilter === "confirmed" ? styles.tabBtnActive : ""}`}
              id="res-tab-confirmed"
            >
              <CheckCircle2 size={13} /> Confirmed ({stats.confirmedCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("cancelled")}
              className={`${styles.tabBtn} ${statusFilter === "cancelled" ? styles.tabBtnActive : ""}`}
              id="res-tab-cancelled"
            >
              <XCircle size={13} /> Cancelled ({reservations.filter((r) => r.status === "cancelled").length})
            </button>
          </div>

          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search ref, guest, NIC, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
              id="res-search-input"
            />
          </div>
        </div>

        {/* Queue Table */}
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Ref, Guest & NIC</th>
                <th>Contact & WhatsApp</th>
                <th>Stay Dates</th>
                <th>Suites & Order Price</th>
                <th>Hold Timer & Status</th>
                <th>Officer Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayedReservations.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "2.5rem", color: "var(--text-muted)" }}>
                    No reservations match your filter.
                  </td>
                </tr>
              ) : (
                displayedReservations.map((item) => {
                  const conflicts = findBookingConflicts(item, reservations);
                  const timerInfo =
                    item.status === "pending" ? formatHoldTimer(item.hold_minutes_remaining) : null;
                  const timerClass = timerInfo
                    ? timerInfo.urgency === "expired"
                      ? styles.holdExpired
                      : timerInfo.urgency === "urgent"
                      ? styles.holdUrgent
                      : timerInfo.urgency === "warning"
                      ? styles.holdWarning
                      : styles.holdCalm
                    : "";

                  return (
                    <tr key={item.id} id={`res-row-${item.booking_reference}`}>
                      {/* Column 1: Ref, Guest, NIC, Conflict Warnings */}
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                          <span className={styles.refBadge}>{item.booking_reference}</span>
                          <strong>{item.guest_name}</strong>
                          <span className={styles.nicBadge}>NIC: {item.guest_nic}</span>
                          {conflicts.confirmedConflicts.length > 0 && (
                            <span className={styles.conflictRed}>
                              <AlertTriangle size={12} /> Double-Booking Conflict!
                            </span>
                          )}
                          {conflicts.competingHolds.length > 0 && conflicts.confirmedConflicts.length === 0 && (
                            <span className={styles.conflictAmber}>
                              <AlertTriangle size={12} /> {conflicts.competingHolds.length} Competing Hold(s)
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Column 2: Contact & Direct WhatsApp */}
                      <td>
                        <div>{item.guest_phone}</div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>{item.guest_email}</div>
                        <a
                          href={buildGuestWhatsAppHref(item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.whatsappBtn}
                        >
                          <MessageSquare size={12} /> Contact Guest
                        </a>
                      </td>

                      {/* Column 3: Dates & Nights */}
                      <td>
                        <div>In: <strong>{item.check_in}</strong></div>
                        <div>Out: <strong>{item.check_out}</strong></div>
                        <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                          {item.nights} {item.nights === 1 ? "Night" : "Nights"}
                        </div>
                      </td>

                      {/* Column 4: Suites, Order Price & Bank Note */}
                      <td>
                        <div><strong>{item.room_labels.join(", ")}</strong></div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                          {item.guests_count} Guests
                        </div>
                        <div style={{ fontWeight: 700, color: "var(--primary-gold)", fontSize: "0.95rem", marginTop: "0.2rem" }}>
                          {item.total_price.toLocaleString()} LKR
                        </div>
                        {item.special_requests && (
                          <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem", maxWidth: "220px" }}>
                            {item.special_requests}
                          </div>
                        )}
                      </td>

                      {/* Column 5: Status & Countdown Timer */}
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                          {item.status === "pending" && <span className={styles.statusPending}>Pending</span>}
                          {item.status === "confirmed" && <span className={styles.statusConfirmed}>Confirmed</span>}
                          {item.status === "cancelled" && <span className={styles.statusCancelled}>Cancelled</span>}

                          {timerInfo && (
                            <span className={timerClass}>
                              <Clock size={12} /> {timerInfo.label}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Column 6: Officer Action Buttons */}
                      <td>
                        {item.status === "pending" ? (
                          <div className={styles.actionsRow}>
                            <button
                              type="button"
                              onClick={() => setConfirmTarget(item)}
                              className={`${styles.iconAction} ${styles.btnConfirm}`}
                              title="Verify Payment & Confirm"
                              id={`res-confirm-${item.booking_reference}`}
                            >
                              <Check size={14} /> Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExtendHold(item.id)}
                              className={`${styles.iconAction} ${styles.btnExtend}`}
                              title="Extend Hold (+2h)"
                              id={`res-extend-${item.booking_reference}`}
                            >
                              <Hourglass size={14} /> +2h
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectHold(item.id)}
                              className={`${styles.iconAction} ${styles.btnReject}`}
                              title="Reject & Unlock Room"
                              id={`res-reject-${item.booking_reference}`}
                            >
                              <X size={14} /> Release
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                            {item.status === "confirmed" ? "Stay Verified" : "Hold Released"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modals for Payment Confirmation & Dynamic Settings */}
      <ConfirmReservationModal
        targetBooking={confirmTarget}
        competingHolds={activeConflicts.competingHolds}
        confirmedConflicts={activeConflicts.confirmedConflicts}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmBooking}
      />

      <HoldSettingsModal
        isOpen={settingsModalOpen}
        settings={settings}
        onClose={() => setSettingsModalOpen(false)}
        onSave={(updated) => {
          setSettings(updated);
          setFeedbackMsg(
            `Preview settings saved: WhatsApp ${updated.whatsapp_number}, Hold window ${updated.hold_duration_hours}h.`
          );
        }}
      />
    </div>
  );
}
