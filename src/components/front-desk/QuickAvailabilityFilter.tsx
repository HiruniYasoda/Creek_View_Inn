"use client";

import { useState, useMemo } from "react";
import { Search, CheckCircle2, Clock, DoorOpen, Eye } from "lucide-react";
import type {
  FrontDeskReservationItem,
  FrontDeskRoomItem,
  RoomLiveStatus,
} from "./frontDeskTypes";
import styles from "./QuickAvailabilityFilter.module.css";

interface QuickAvailabilityFilterProps {
  rooms: FrontDeskRoomItem[];
  orders: FrontDeskReservationItem[];
  onQuickBookRoom: (room: FrontDeskRoomItem) => void;
  onViewRoom: (room: FrontDeskRoomItem) => void;
  onInspectRoom: (room: FrontDeskRoomItem) => void;
}

/**
 * Quick live room status and availability filter widget for the Front Desk landing page.
 * Renders each suite following the sketch card layout: centered ROOM title, status + reservation count,
 * stacked guest reservations (showing multiple persons beneath one another), Inspect, Manual Book, and View.
 */
export default function QuickAvailabilityFilter({
  rooms,
  orders,
  onQuickBookRoom,
  onViewRoom,
  onInspectRoom,
}: QuickAvailabilityFilterProps) {
  // Filter states for right-now availability checking
  const [statusFilter, setStatusFilter] = useState<"all" | RoomLiveStatus>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "Double Room" | "Family Room">("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Compute live summary counts across all hotel suites
  const summary = useMemo(() => {
    return {
      available: rooms.filter((r) => r.live_status === "available").length,
      pending: rooms.filter((r) => r.live_status === "pending_hold").length,
      occupied: rooms.filter((r) => r.live_status === "occupied").length,
    };
  }, [rooms]);

  // Helper returning all active pending & confirmed orders attached to a suite
  const getRoomReservations = (roomId: string) =>
    orders.filter(
      (o) => (o.status === "pending" || o.status === "confirmed") && o.room_ids.includes(roomId)
    );

  // Filter rooms based on status pill, room type dropdown, and search input
  const filteredRooms = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return rooms.filter((room) => {
      if (statusFilter !== "all" && room.live_status !== statusFilter) return false;
      if (typeFilter !== "all" && room.room_type !== typeFilter) return false;
      if (query) {
        const roomRes = orders.filter(
          (o) => (o.status === "pending" || o.status === "confirmed") && o.room_ids.includes(room.id)
        );
        const matchesName = room.name.toLowerCase().includes(query);
        const matchesGuest = roomRes.some(
          (o) =>
            o.guest_name.toLowerCase().includes(query) ||
            o.booking_reference.toLowerCase().includes(query)
        );
        return matchesName || matchesGuest;
      }
      return true;
    });
  }, [rooms, orders, statusFilter, typeFilter, searchTerm]);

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
            Quick filter to inspect vacant suites, pending bank-hold rooms, and occupied stays.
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

      {/* Filter Pills, Room Type Dropdown, & Search Box */}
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
            Available Now ({summary.available})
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
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search room, guest, or ref..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={styles.searchInput}
              id="quick-room-search"
            />
          </div>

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
      </div>

      {/* Sketch-Aligned Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className={styles.emptyState}>
          No suites match the current filter. Try clearing the search or selecting &ldquo;All&rdquo;.
        </div>
      ) : (
        <div className={styles.roomGrid}>
          {filteredRooms.map((room) => {
            const roomReservations = getRoomReservations(room.id);
            const resCount = roomReservations.length;

            return (
              <article key={room.id} className={styles.roomCard} id={`quick-room-card-${room.room_number}`}>
                {/* 1. Centered ROOM Header + Horizontal Line */}
                <header className={styles.cardHeader}>
                  <h3 className={styles.roomHeaderTitle}>{room.name}</h3>
                </header>

                {/* 2. Status Pill + Reservation Count & Stacked Guest Reservations */}
                <div className={styles.cardBody}>
                  <div className={styles.statusRow}>
                    {renderStatusBadge(room.live_status)}
                    <span className={styles.resCountLabel}>
                      {resCount} {resCount === 1 ? "reservation" : "reservations"}
                    </span>
                  </div>

                  {/* Stack every reservation beneath the previous one */}
                  <div className={styles.guestList}>
                    {resCount === 0 ? (
                      <div className={styles.vacantNote}>No active holds or bookings</div>
                    ) : (
                      roomReservations.map((res) => (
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
                        onClick={() => onInspectRoom(room)}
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
                      onClick={() => onQuickBookRoom(room)}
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
