"use client";

import { useState, useEffect, useMemo } from "react";
import { CheckCircle2, Clock, DoorOpen, Eye, RotateCcw } from "lucide-react";
import type {
  FrontDeskReservationItem,
  FrontDeskRoomItem,
  RoomLiveStatus,
} from "./frontDeskTypes";
import styles from "./QuickAvailabilityFilter.module.css";

interface QuickAvailabilityFilterProps {
  rooms: FrontDeskRoomItem[];
  orders: FrontDeskReservationItem[];
  onQuickBookRoom: (room: FrontDeskRoomItem, checkIn?: string, checkOut?: string) => void;
  onViewRoom: (room: FrontDeskRoomItem) => void;
  onInspectRoom: (room: FrontDeskRoomItem, matchedReservations: FrontDeskReservationItem[]) => void;
}

/**
 * Checks whether an active reservation overlaps the selected Check-In / Check-Out dates.
 * Enforces the rule: Check-Out can only filter when Check-In is also provided.
 */
function reservationMatchesDates(
  order: FrontDeskReservationItem,
  checkInDate: string,
  checkOutDate: string
) {
  // Cannot filter by Check-Out alone; without Check-In, match all active orders
  if (!checkInDate) {
    return true;
  }

  // Range overlap when both Check-In and a valid later Check-Out are provided
  if (checkOutDate && checkOutDate > checkInDate) {
    return order.check_in < checkOutDate && order.check_out > checkInDate;
  }

  // Single-date check when only Check-In is provided (occupied on that night)
  return order.check_in <= checkInDate && order.check_out > checkInDate;
}

/**
 * Quick live room status and date availability filter widget for the Front Desk landing page.
 * Defaults Check-In to today and Check-Out to empty (null). Allows filtering by Check-In only
 * or Check-In + Check-Out, while preventing filtering by Check-Out alone.
 */
export default function QuickAvailabilityFilter({
  rooms,
  orders,
  onQuickBookRoom,
  onViewRoom,
  onInspectRoom,
}: QuickAvailabilityFilterProps) {
  // Filter states: Check-In defaults to today (on client mount), Check-Out defaults to empty
  const [todayStr, setTodayStr] = useState("");
  const [checkInDate, setCheckInDate] = useState("");
  const [checkOutDate, setCheckOutDate] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RoomLiveStatus>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "Double Room" | "Family Room">("all");

  // Initialize Check-In to Today cleanly inside an animation frame callback to prevent SSR date hydration mismatch
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      const today = new Date().toISOString().split("T")[0];
      setTodayStr(today);
      setCheckInDate(today);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Update Check-In; clearing Check-In automatically clears Check-Out so Check-Out cannot filter alone
  const handleCheckInChange = (value: string) => {
    setCheckInDate(value);
    if (!value) {
      setCheckOutDate("");
    } else if (checkOutDate && checkOutDate <= value) {
      setCheckOutDate("");
    }
  };

  // Update Check-Out only when Check-In is present
  const handleCheckOutChange = (value: string) => {
    if (!checkInDate) return;
    setCheckOutDate(value);
  };

  // Reset date filter back to Today (Check-In = Today, Check-Out = empty)
  const handleResetToToday = () => {
    setCheckInDate(todayStr);
    setCheckOutDate("");
  };

  // Evaluate every room's status & reservations specifically for the chosen Check-In / Check-Out window
  const evaluatedRooms = useMemo(() => {
    return rooms.map((room) => {
      const matchedReservations = orders.filter(
        (o) =>
          (o.status === "pending" || o.status === "confirmed" || o.status === "checked_in") &&
          o.room_ids.includes(room.id) &&
          reservationMatchesDates(o, checkInDate, checkOutDate)
      );

      let dateStatus: RoomLiveStatus = "available";
      if (matchedReservations.some((o) => o.status === "confirmed" || o.status === "checked_in")) {
        dateStatus = "occupied";
      } else if (matchedReservations.some((o) => o.status === "pending")) {
        dateStatus = "pending_hold";
      }

      return {
        room: { ...room, live_status: dateStatus },
        matchedReservations,
        dateStatus,
      };
    });
  }, [rooms, orders, checkInDate, checkOutDate]);

  // Compute live summary counts for the selected date range
  const summary = useMemo(() => {
    return {
      available: evaluatedRooms.filter((r) => r.dateStatus === "available").length,
      pending: evaluatedRooms.filter((r) => r.dateStatus === "pending_hold").length,
      occupied: evaluatedRooms.filter((r) => r.dateStatus === "occupied").length,
    };
  }, [evaluatedRooms]);

  // Apply status pill and suite type dropdown filters
  const filteredRooms = useMemo(() => {
    return evaluatedRooms.filter((entry) => {
      if (statusFilter !== "all" && entry.dateStatus !== statusFilter) return false;
      if (typeFilter !== "all" && entry.room.room_type !== typeFilter) return false;
      return true;
    });
  }, [evaluatedRooms, statusFilter, typeFilter]);

  const hasInvalidDateOrder = Boolean(checkInDate && checkOutDate && checkOutDate <= checkInDate);

  // Render status pill for each room card
  const renderStatusBadge = (status: RoomLiveStatus) => {
    if (status === "available") {
      return (
        <span className={styles.badgeAvailable}>
          <CheckCircle2 size={12} /> Available
        </span>
      );
    }
    if (status === "pending_hold") {
      return (
        <span className={styles.badgePending}>
          <Clock size={12} /> Pending
        </span>
      );
    }
    return (
      <span className={styles.badgeOccupied}>
        <DoorOpen size={12} /> Occupied
      </span>
    );
  };

  return (
    <section className={styles.panel} id="quick-availability" aria-label="Quick room availability filter">
      {/* Section Heading & Live Room Counts */}
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Right Now Room Status & Availability</h2>
          <p className={styles.panelSubtitle}>
            Filter availability by Check-In date (defaults to today) and optional Check-Out date.
          </p>
        </div>

        <div className={styles.summaryRow}>
          <span className={styles.summaryBadge}>
            <span className={styles.dotAvailable}></span>
            {summary.available} Available
          </span>
          <span className={styles.summaryBadge}>
            <span className={styles.dotPending}></span>
            {summary.pending} Pending Hold
          </span>
          <span className={styles.summaryBadge}>
            <span className={styles.dotOccupied}></span>
            {summary.occupied} Occupied
          </span>
        </div>
      </div>

      {/* Filter Pills, Check-In / Check-Out Date Inputs, & Suite Type Dropdown */}
      <div className={styles.controlsRow}>
        <div className={styles.statusPills}>
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`${styles.pillBtn} ${statusFilter === "all" ? styles.pillBtnActive : ""}`}
            id="filter-status-all"
          >
            All ({rooms.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("available")}
            className={`${styles.pillBtn} ${statusFilter === "available" ? styles.pillBtnActive : ""}`}
            id="filter-status-available"
          >
            Available ({summary.available})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("pending_hold")}
            className={`${styles.pillBtn} ${statusFilter === "pending_hold" ? styles.pillBtnActive : ""}`}
            id="filter-status-pending"
          >
            Pending Hold ({summary.pending})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("occupied")}
            className={`${styles.pillBtn} ${statusFilter === "occupied" ? styles.pillBtnActive : ""}`}
            id="filter-status-occupied"
          >
            Occupied ({summary.occupied})
          </button>
        </div>

        <div className={styles.searchInputs}>
          {/* Check-In Date Picker (Defaults to Today) */}
          <div className={styles.dateFieldGroup}>
            <label htmlFor="quick-filter-checkin" className={styles.dateFieldLabel}>
              Check-In
            </label>
            <input
              id="quick-filter-checkin"
              type="date"
              value={checkInDate}
              min={todayStr || undefined}
              onChange={(e) => handleCheckInChange(e.target.value)}
              className={styles.dateInput}
            />
          </div>

          {/* Check-Out Date Picker (Defaults to None; disabled unless Check-In is set) */}
          <div className={styles.dateFieldGroup}>
            <label htmlFor="quick-filter-checkout" className={styles.dateFieldLabel}>
              Check-Out (Optional)
            </label>
            <input
              id="quick-filter-checkout"
              type="date"
              value={checkOutDate}
              min={checkInDate || todayStr || undefined}
              disabled={!checkInDate}
              onChange={(e) => handleCheckOutChange(e.target.value)}
              title={!checkInDate ? "Select a Check-In date first" : "Optional Check-Out date"}
              className={styles.dateInput}
            />
          </div>

          {/* Quick Reset to Today */}
          <button
            type="button"
            onClick={handleResetToToday}
            className={styles.todayResetBtn}
            title="Reset Check-In to Today and clear Check-Out"
            id="quick-filter-today-btn"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
          >
            <RotateCcw size={13} /> Today
          </button>

          {/* Suite Category Filter */}
          <div className={styles.dateFieldGroup}>
            <label htmlFor="quick-room-type-filter" className={styles.dateFieldLabel}>
              Suite Type
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | "Double Room" | "Family Room")}
              className={styles.typeSelect}
              aria-label="Filter by room category"
              id="quick-room-type-filter"
            >
              <option value="all">All Suite Types</option>
              <option value="Double Room">Double Room</option>
              <option value="Family Room">Family Room</option>
            </select>
          </div>

          {!checkInDate && (
            <div className={styles.dateRuleHint}>
              Select a Check-In date to filter by date (Check-Out cannot be used alone).
            </div>
          )}
          {hasInvalidDateOrder && (
            <div className={styles.dateRuleHint}>
              Check-Out date must be after Check-In date.
            </div>
          )}
        </div>
      </div>

      {/* Sketch-Aligned Uniform-Height Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className={styles.emptyState}>
          No suites match the current date or status filter.
        </div>
      ) : (
        <div className={styles.roomGrid}>
          {filteredRooms.map(({ room, matchedReservations, dateStatus }) => {
            const resCount = matchedReservations.length;

            return (
              <article key={room.id} className={styles.roomCard} id={`quick-room-card-${room.room_number}`}>
                {/* 1. Centered ROOM Header + Horizontal Line */}
                <header className={styles.cardHeader}>
                  <h3 className={styles.roomHeaderTitle}>{room.name}</h3>
                </header>

                {/* 2. Status Pill + Reservation Count & Stacked Guest Reservations */}
                <div className={styles.cardBody}>
                  <div className={styles.statusRow}>
                    {renderStatusBadge(dateStatus)}
                    <span className={styles.resCountLabel}>
                      {resCount} {resCount === 1 ? "reservation" : "reservations"}
                    </span>
                  </div>

                  {/* Stack every reservation beneath the previous one */}
                  <div className={styles.guestList}>
                    {resCount === 0 ? (
                      <div className={styles.vacantNote}>No active holds or bookings</div>
                    ) : (
                      matchedReservations.map((res) => (
                        <div key={res.id} className={styles.guestEntry}>
                          <div className={styles.guestName}>{res.guest_name}</div>
                          <div className={styles.guestRef}>Ref: {res.booking_reference}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 3. Centered Inspect Button & Bottom [Manual Book] [View] Bar */}
                <div className={styles.cardFooter}>
                  {resCount > 0 && (
                    <div className={styles.inspectWrap}>
                      <button
                        type="button"
                        onClick={() => onInspectRoom(room, matchedReservations)}
                        className={styles.inspectBtn}
                        id={`quick-inspect-btn-${room.room_number}`}
                      >
                        Inspect
                      </button>
                    </div>
                  )}

                  <div className={styles.bottomBtnRow}>
                    <button
                      type="button"
                      onClick={() => onQuickBookRoom(room, checkInDate, checkOutDate)}
                      className={`btn btn-primary ${styles.manualBookBtn}`}
                      id={`quick-book-btn-${room.room_number}`}
                    >
                      Manual Book
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewRoom(room)}
                      className={`btn btn-secondary ${styles.viewBtn}`}
                      id={`quick-view-btn-${room.room_number}`}
                    >
                      <Eye size={14} style={{ marginRight: "0.25rem" }} /> View
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
