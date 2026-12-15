"use client";

import { useState, useMemo, useEffect } from "react";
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
  RotateCcw,
  Calendar,
  IdCard,
  LogOut,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import {
  findOrderConflicts,
  type FrontDeskReservationItem,
  type ReservationStatus,
} from "@/components/front-desk/frontDeskTypes";
import {
  filterReservationHistory,
  type DateFilterMode,
  type SearchFilterMode,
} from "@/components/front-desk/reservationHistoryFilter";
import {
  ConfirmReservationModal,
  HoldSettingsModal,
} from "@/components/front-desk/ReservationModals";
import styles from "./page.module.css";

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
 * Synchronized with FrontDeskContext so Confirm, Reject/Cancel, and Restore actions
 * update live suite availability on the Front Desk Landing page.
 */
export default function FrontDeskReservationsPage() {
  const {
    orders,
    settings,
    confirmOrder,
    rejectOrder,
    restoreExpiredOrder,
    extendOrderHold,
    updateSettings,
  } = useFrontDesk();

  const [statusFilter, setStatusFilter] = useState<"all" | ReservationStatus>("all");
  const [dateMode, setDateMode] = useState<DateFilterMode>("check_in");
  const [checkInDate, setCheckInDate] = useState("");
  const [checkOutDate, setCheckOutDate] = useState("");
  const [searchMode, setSearchMode] = useState<SearchFilterMode>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [todayStr, setTodayStr] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<FrontDeskReservationItem | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  // Capture today's ISO date cleanly on client mount for quick Today toggle
  useEffect(() => {
    setTodayStr(new Date().toISOString().split("T")[0]);
  }, []);

  // Compute full-history counts across all statuses
  const stats = useMemo(() => {
    const pending = orders.filter((r) => r.status === "pending");
    const confirmed = orders.filter((r) => r.status === "confirmed");
    const cancelled = orders.filter((r) => r.status === "cancelled");
    const checkedOut = orders.filter((r) => r.status === "checked_out");
    return {
      total: orders.length,
      pendingCount: pending.length,
      confirmedCount: confirmed.length,
      cancelledCount: cancelled.length,
      checkedOutCount: checkedOut.length,
    };
  }, [orders]);

  // Filter full reservation history by status tab, date toggle selection, and NIC/general query
  const displayedReservations = useMemo(
    () =>
      filterReservationHistory(orders, {
        statusFilter,
        dateMode,
        checkInDate,
        checkOutDate,
        searchMode,
        searchQuery,
      }),
    [orders, statusFilter, dateMode, checkInDate, checkOutDate, searchMode, searchQuery]
  );

  // Quick Today toggle matching whichever date field toggle is active
  const isTodaySelected =
    (dateMode === "check_in" && Boolean(todayStr && checkInDate === todayStr)) ||
    (dateMode === "check_out" && Boolean(todayStr && checkOutDate === todayStr)) ||
    (dateMode === "both" && Boolean(todayStr && checkInDate === todayStr && !checkOutDate));

  const handleToggleToday = () => {
    if (!todayStr) return;
    if (dateMode === "check_out") {
      setCheckOutDate((prev) => (prev === todayStr ? "" : todayStr));
    } else {
      setCheckInDate((prev) => (prev === todayStr ? "" : todayStr));
    }
  };

  const hasDateFilterActive =
    (dateMode === "check_in" && Boolean(checkInDate)) ||
    (dateMode === "check_out" && Boolean(checkOutDate)) ||
    (dateMode === "both" && Boolean(checkInDate || checkOutDate));

  const hasActiveFilters = Boolean(
    statusFilter !== "all" || hasDateFilterActive || searchQuery.trim()
  );

  const handleResetFilters = () => {
    setStatusFilter("all");
    setCheckInDate("");
    setCheckOutDate("");
    setSearchQuery("");
  };

  // Confirm reservation after verification modal & sync availability
  const handleConfirmBooking = (bookingId: string, releaseCompetingIds: string[]) => {
    const res = confirmOrder(bookingId, releaseCompetingIds);
    setConfirmTarget(null);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  // Add +2 hours onto an active pending hold
  const handleExtendHold = (bookingId: string) => {
    const res = extendOrderHold(bookingId, 2);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  // Cancel / reject an unconfirmed hold & sync availability back to Available
  const handleRejectHold = (bookingId: string) => {
    const res = rejectOrder(bookingId);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  // Restore a cancelled / expired reservation back into Pending Holds & sync availability
  const handleRestoreHold = (bookingId: string) => {
    const res = restoreExpiredOrder(bookingId);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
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
    ? findOrderConflicts(confirmTarget, orders)
    : { competingHolds: [], confirmedConflicts: [] };

  return (
    <div className={styles.wrapper} id="front-desk-reservations-page">
      {/* Top Page Title & Dynamic Settings Trigger */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk" className={styles.backLink} id="back-to-landing-link">
            <ArrowLeft size={15} /> Back to Front Desk Landing
          </Link>
          <h1 className={styles.pageTitle}>Reservations & Full History</h1>
          <p className={styles.pageSubtitle}>
            Complete history of all confirmed stays, pending holds, cancelled/expired requests, and check-outs.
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

      {/* Live Full-History Stats Cards */}
      <section className={styles.statsGrid} aria-label="Reservation history summary counts">
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Total History</div>
          <div className={styles.statValue}>{stats.total}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Confirmed</div>
          <div className={styles.statValue} style={{ color: "#16a34a" }}>{stats.confirmedCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Pending Holds</div>
          <div className={styles.statValue} style={{ color: "#d97706" }}>{stats.pendingCount}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Cancelled / Expired</div>
          <div className={styles.statValue} style={{ color: "#dc2626" }}>{stats.cancelledCount}</div>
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

      {/* Main Reservations Card */}
      <section className={styles.card} aria-label="Reservations table">
        {/* Status History Tabs & Summary Count */}
        <div className={styles.toolbar}>
          <div className={styles.filterTabs}>
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`${styles.tabBtn} ${statusFilter === "all" ? styles.tabBtnActive : ""}`}
              id="res-tab-all"
            >
              All History ({orders.length})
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
              onClick={() => setStatusFilter("pending")}
              className={`${styles.tabBtn} ${statusFilter === "pending" ? styles.tabBtnActive : ""}`}
              id="res-tab-pending"
            >
              <Clock size={13} /> Pending Holds ({stats.pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("cancelled")}
              className={`${styles.tabBtn} ${statusFilter === "cancelled" ? styles.tabBtnActive : ""}`}
              id="res-tab-cancelled"
            >
              <XCircle size={13} /> Cancelled ({stats.cancelledCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("checked_out")}
              className={`${styles.tabBtn} ${statusFilter === "checked_out" ? styles.tabBtnActive : ""}`}
              id="res-tab-checked-out"
            >
              <LogOut size={13} /> Checked Out ({stats.checkedOutCount})
            </button>
          </div>

          <span className={styles.resultsCountText} id="res-history-count">
            Showing {displayedReservations.length} of {orders.length} records
          </span>
        </div>

        {/* Date (Check-In / Check-Out / Both) & Quick NIC Filter Strip */}
        <div className={styles.historyFilterStrip} aria-label="History date and NIC filters">
          {/* Date Mode Quick Toggle & Pickers */}
          <div className={styles.filterGroup}>
            <span className={styles.filterGroupLabel}>
              <Calendar size={13} color="var(--primary-gold)" /> Date
            </span>

            <div className={styles.toggleSegmented} role="group" aria-label="Date filter field toggle">
              <button
                type="button"
                onClick={() => setDateMode("check_in")}
                className={`${styles.togglePill} ${dateMode === "check_in" ? styles.togglePillActive : ""}`}
                id="res-date-toggle-checkin"
              >
                Check-In
              </button>
              <button
                type="button"
                onClick={() => setDateMode("check_out")}
                className={`${styles.togglePill} ${dateMode === "check_out" ? styles.togglePillActive : ""}`}
                id="res-date-toggle-checkout"
              >
                Check-Out
              </button>
              <button
                type="button"
                onClick={() => setDateMode("both")}
                className={`${styles.togglePill} ${dateMode === "both" ? styles.togglePillActive : ""}`}
                id="res-date-toggle-both"
              >
                Both
              </button>
            </div>

            {(dateMode === "check_in" || dateMode === "both") && (
              <input
                type="date"
                aria-label="Filter by Check-In Date"
                title="Check-In Date"
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value)}
                className={styles.dateInput}
                id="res-filter-checkin-date"
              />
            )}

            {(dateMode === "check_out" || dateMode === "both") && (
              <input
                type="date"
                aria-label="Filter by Check-Out Date"
                title="Check-Out Date"
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                className={styles.dateInput}
                id="res-filter-checkout-date"
              />
            )}

            <button
              type="button"
              onClick={handleToggleToday}
              className={`${styles.quickActionBtn} ${isTodaySelected ? styles.quickActionBtnActive : ""}`}
              title={`Toggle Today (${dateMode === "check_out" ? "Check-Out" : "Check-In"})`}
              id="res-date-today-toggle"
            >
              Today
            </button>
          </div>

          {/* Quick NIC Toggle & Search Input */}
          <div className={styles.filterGroup}>
            <span className={styles.filterGroupLabel}>
              <IdCard size={13} color="var(--primary-gold)" /> Lookup
            </span>

            <div className={styles.toggleSegmented} role="group" aria-label="NIC quick filter toggle">
              <button
                type="button"
                onClick={() => setSearchMode("all")}
                className={`${styles.togglePill} ${searchMode === "all" ? styles.togglePillActive : ""}`}
                id="res-search-toggle-all"
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setSearchMode("nic")}
                className={`${styles.togglePill} ${searchMode === "nic" ? styles.togglePillActive : ""}`}
                id="res-search-toggle-nic"
              >
                NIC Only
              </button>
            </div>

            <div className={styles.searchWrap}>
              <Search size={15} className={styles.searchIcon} />
              <input
                type="text"
                placeholder={
                  searchMode === "nic"
                    ? "Enter guest NIC / Passport..."
                    : "Search ref, guest, NIC, phone..."
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={styles.searchInput}
                id="res-search-input"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className={styles.quickActionBtn}
                id="res-clear-filters-btn"
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Queue Table */}
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Ref, Guest & NIC</th>
                <th>Contact & WhatsApp</th>
                <th>Planned Check-In / Out</th>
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
                  const conflicts = findOrderConflicts(item, orders);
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

                      {/* Column 3: Separated Planned Check-In & Out */}
                      <td>
                        <div style={{ fontSize: "0.82rem" }}>
                          <span style={{ color: "var(--text-muted)" }}>Planned Check-In:</span>{" "}
                          <strong>{item.check_in}</strong>
                        </div>
                        <div style={{ fontSize: "0.82rem", marginTop: "0.15rem" }}>
                          <span style={{ color: "var(--text-muted)" }}>Planned Check-Out:</span>{" "}
                          <strong>{item.check_out}</strong>
                        </div>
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
                          {item.status === "checked_out" && (
                            <span className={styles.statusCheckedOut}>Checked Out</span>
                          )}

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
                              title="Cancel & Unlock Room"
                              id={`res-reject-${item.booking_reference}`}
                            >
                              <X size={14} /> Cancel
                            </button>
                          </div>
                        ) : item.status === "confirmed" ? (
                          <div className={styles.actionsRow}>
                            <button
                              type="button"
                              onClick={() => handleRejectHold(item.id)}
                              className={`${styles.iconAction} ${styles.btnReject}`}
                              title="Cancel Reservation & Free Room"
                              id={`res-cancel-confirmed-${item.booking_reference}`}
                            >
                              <X size={14} /> Cancel
                            </button>
                          </div>
                        ) : item.status === "cancelled" ? (
                          <div className={styles.actionsRow}>
                            <button
                              type="button"
                              onClick={() => handleRestoreHold(item.id)}
                              className={`${styles.iconAction} ${styles.btnExtend}`}
                              title="Restore Hold & Reserve Suite"
                              id={`res-restore-${item.booking_reference}`}
                            >
                              <RotateCcw size={14} /> Restore
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                            Checked Out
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
          updateSettings(updated);
          setFeedbackIsError(false);
          setFeedbackMsg(
            `Preview settings saved: WhatsApp ${updated.whatsapp_number}, Hold window ${updated.hold_duration_hours}h.`
          );
        }}
      />
    </div>
  );
}
