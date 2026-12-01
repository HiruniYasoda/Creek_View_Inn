"use client";

import { useState, useMemo } from "react";
import { Search, Users, CheckCircle2, Clock, DoorOpen } from "lucide-react";
import type { FrontDeskRoomItem, RoomLiveStatus } from "./frontDeskTypes";
import styles from "./QuickAvailabilityFilter.module.css";

interface QuickAvailabilityFilterProps {
  rooms: FrontDeskRoomItem[];
  onQuickBookRoom: (room: FrontDeskRoomItem) => void;
  onQuickCheckOutRoom: (room: FrontDeskRoomItem) => void;
}

/**
 * Quick live room status and availability filter widget for the Front Desk landing page.
 */
export default function QuickAvailabilityFilter({
  rooms,
  onQuickBookRoom,
  onQuickCheckOutRoom,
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

  // Filter rooms based on status pill, room type dropdown, and search input
  const filteredRooms = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return rooms.filter((room) => {
      if (statusFilter !== "all" && room.live_status !== statusFilter) return false;
      if (typeFilter !== "all" && room.room_type !== typeFilter) return false;
      if (query) {
        const matchesName = room.name.toLowerCase().includes(query);
        const matchesGuest = (room.current_guest || "").toLowerCase().includes(query);
        const matchesRef = (room.current_ref || "").toLowerCase().includes(query);
        return matchesName || matchesGuest || matchesRef;
      }
      return true;
    });
  }, [rooms, statusFilter, typeFilter, searchTerm]);

  // Render right-now status badge for each room card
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
          <Clock size={12} /> Pending Hold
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

      {/* Filtered Room Grid */}
      {filteredRooms.length === 0 ? (
        <div className={styles.emptyState}>
          No suites match the current filter. Try clearing the search or selecting &ldquo;All&rdquo;.
        </div>
      ) : (
        <div className={styles.roomGrid}>
          {filteredRooms.map((room) => (
            <article key={room.id} className={styles.roomCard} id={`quick-room-card-${room.room_number}`}>
              <div>
                <div className={styles.cardTop}>
                  <div>
                    <h3 className={styles.roomTitle}>{room.name}</h3>
                    <div className={styles.roomMeta}>
                      {room.room_type} · {room.floor}
                    </div>
                  </div>
                  {renderStatusBadge(room.live_status)}
                </div>

                <div className={styles.cardDetails} style={{ marginTop: "0.75rem" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                    <Users size={13} /> Up to {room.capacity} Guests
                  </span>
                  <span className={styles.priceTag}>
                    {room.price_per_night.toLocaleString()} LKR / night
                  </span>
                </div>
              </div>

              {/* Show guest & reference note when suite is currently held or occupied */}
              {room.current_guest && (
                <div className={styles.guestNote}>
                  <strong>{room.current_guest}</strong>
                  {room.current_ref ? ` · Ref: ${room.current_ref}` : ""}
                </div>
              )}

              {/* Contextual quick action depending on current room status */}
              {room.live_status === "occupied" ? (
                <button
                  type="button"
                  onClick={() => onQuickCheckOutRoom(room)}
                  className={styles.cardActionBtn}
                  id={`quick-checkout-btn-${room.room_number}`}
                >
                  Check Out & Release
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onQuickBookRoom(room)}
                  className={styles.cardActionBtn}
                  id={`quick-book-btn-${room.room_number}`}
                >
                  {room.live_status === "pending_hold" ? "Manual Book / Inspect" : "Book Manually"}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
