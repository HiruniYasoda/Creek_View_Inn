"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  X,
  Settings,
  Calendar,
  IdCard,
  LogOut,
  FileText,
  Download,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import type { ReservationStatus } from "@/components/front-desk/frontDeskTypes";
import {
  filterReservationHistory,
  type DateFilterMode,
  type SearchFilterMode,
} from "@/components/front-desk/reservationHistoryFilter";
import {
  computeReservationFinancials,
  downloadFilteredHistoryReportPdf,
  downloadSingleReservationReportPdf,
} from "@/lib/frontDeskReportPdf";
import { HoldSettingsModal } from "@/components/front-desk/ReservationModals";
import styles from "./page.module.css";

/**
 * Front Desk Reservations & Full History List Page.
 * Displays concise basic reservation records with Date (Check-In / Check-Out) & NIC quick toggles,
 * filtered PDF report download, and direct links to each reservation's full inner legal report page.
 */
export default function FrontDeskReservationsPage() {
  const { orders, settings, updateSettings } = useFrontDesk();

  const [statusFilter, setStatusFilter] = useState<"all" | ReservationStatus>("all");
  const [dateMode, setDateMode] = useState<DateFilterMode>("check_in");
  const [checkInDate, setCheckInDate] = useState("");
  const [checkOutDate, setCheckOutDate] = useState("");
  const [searchMode, setSearchMode] = useState<SearchFilterMode>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");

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

  // Quick Today toggle computed lazily inside user interaction / non-empty checks
  const getTodayIso = () => new Date().toISOString().split("T")[0];
  const isTodaySelected =
    (dateMode === "check_in" && Boolean(checkInDate) && checkInDate === getTodayIso()) ||
    (dateMode === "check_out" && Boolean(checkOutDate) && checkOutDate === getTodayIso()) ||
    (dateMode === "both" && Boolean(checkInDate) && checkInDate === getTodayIso() && !checkOutDate);

  const handleToggleToday = () => {
    const today = getTodayIso();
    if (dateMode === "check_out") {
      setCheckOutDate((prev) => (prev === today ? "" : today));
    } else {
      setCheckInDate((prev) => (prev === today ? "" : today));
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

  // Build readable scope label for PDF header from current Date toggles
  const getActiveDateScopeLabel = () => {
    if (dateMode === "check_in" && checkInDate) return `Check-In ${checkInDate}`;
    if (dateMode === "check_out" && checkOutDate) return `Check-Out ${checkOutDate}`;
    if (dateMode === "both") {
      if (checkInDate && checkOutDate) return `${checkInDate} to ${checkOutDate}`;
      if (checkInDate) return `Check-In ${checkInDate}`;
      if (checkOutDate) return `Check-Out ${checkOutDate}`;
    }
    return "All Dates";
  };

  // Export currently filtered reservations history to a legal-ready PDF report
  const handleDownloadFilteredReport = async () => {
    try {
      setDownloadingPdf(true);
      await downloadFilteredHistoryReportPdf(displayedReservations, {
        statusFilter,
        dateLabel: getActiveDateScopeLabel(),
        searchMode,
        searchQuery,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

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

          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <span className={styles.resultsCountText} id="res-history-count">
              Showing {displayedReservations.length} of {orders.length} records
            </span>

            <button
              type="button"
              onClick={handleDownloadFilteredReport}
              disabled={downloadingPdf}
              className="btn btn-primary"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                padding: "0.42rem 0.9rem",
                fontSize: "0.8rem",
              }}
              id="res-download-filtered-pdf-btn"
            >
              <Download size={14} />
              {downloadingPdf ? "Generating PDF..." : "Download Report PDF"}
            </button>
          </div>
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

        {/* Clean Basic Summary Table (Detailed audit & sub-records inside /front-desk/reservations/[id]) */}
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Ref & Guest</th>
                <th>Stay Dates</th>
                <th>Suites & Guests</th>
                <th>Total & Payment</th>
                <th>Status</th>
                <th>Report</th>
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
                  const financials = computeReservationFinancials(item);

                  return (
                    <tr key={item.id} id={`res-row-${item.booking_reference}`}>
                      {/* Column 1: Basic Identity (Ref, Name, NIC) */}
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.28rem" }}>
                          <span className={styles.refBadge}>{item.booking_reference}</span>
                          <strong>{item.guest_name}</strong>
                          <span className={styles.nicBadge}>NIC: {item.guest_nic}</span>
                        </div>
                      </td>

                      {/* Column 2: Clean Non-Wrapping Stay Dates */}
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                          {item.check_in} → {item.check_out}
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                          {item.nights} {item.nights === 1 ? "Night" : "Nights"}
                        </div>
                      </td>

                      {/* Column 3: Suites & Total Guests */}
                      <td>
                        <div><strong>{item.room_labels.join(", ")}</strong></div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                          {item.guests_count} {item.guests_count === 1 ? "Guest" : "Guests"}
                        </div>
                      </td>

                      {/* Column 4: Total Amount & Payment Completion Summary */}
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div style={{ fontWeight: 700, color: "var(--primary-gold)", fontSize: "0.92rem" }}>
                          {financials.grandTotal.toLocaleString()} LKR
                        </div>
                        <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "0.18rem" }}>
                          {financials.paymentSummaryLabel}
                        </div>
                      </td>

                      {/* Column 5: Reservation Status */}
                      <td>
                        {item.status === "pending" && <span className={styles.statusPending}>Pending</span>}
                        {item.status === "confirmed" && <span className={styles.statusConfirmed}>Confirmed</span>}
                        {item.status === "cancelled" && <span className={styles.statusCancelled}>Cancelled</span>}
                        {item.status === "checked_out" && (
                          <span className={styles.statusCheckedOut}>Checked Out</span>
                        )}
                      </td>

                      {/* Column 6: Open Full Report Page or Direct Single PDF */}
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div className={styles.actionsRow}>
                          <Link
                            href={`/front-desk/reservations/${item.id}`}
                            className={`${styles.iconAction} ${styles.btnExtend}`}
                            style={{ textDecoration: "none" }}
                            id={`res-full-report-${item.booking_reference}`}
                          >
                            <FileText size={13} /> Full Report
                          </Link>
                          <button
                            type="button"
                            onClick={() => downloadSingleReservationReportPdf(item)}
                            className={styles.iconAction}
                            title={`Download ${item.guest_name} Report PDF`}
                            id={`res-download-single-pdf-${item.booking_reference}`}
                          >
                            <Download size={13} /> PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Hold & WhatsApp Settings Modal */}
      <HoldSettingsModal
        isOpen={settingsModalOpen}
        settings={settings}
        onClose={() => setSettingsModalOpen(false)}
        onSave={(updated) => {
          updateSettings(updated);
          setFeedbackMsg(
            `Preview settings saved: WhatsApp ${updated.whatsapp_number}, Hold window ${updated.hold_duration_hours}h.`
          );
        }}
      />
    </div>
  );
}
