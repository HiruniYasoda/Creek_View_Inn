"use client";

import { motion } from "framer-motion";
import { X, BedDouble, CheckCircle2, Layers, Ban, Phone } from "lucide-react";
import type { FrontDeskReservationItem, FrontDeskRoomItem } from "./frontDeskTypes";
import modalStyles from "./FrontDeskActionModals.module.css";
import detailStyles from "./PendingOrderModals.module.css";
import inspectStyles from "./RoomInspectModals.module.css";

interface RoomViewModalProps {
  room: FrontDeskRoomItem | null;
  onClose: () => void;
  onOpenManualBook: (room: FrontDeskRoomItem) => void;
}

/**
 * Simple room specification popup opened by the "View" button on room cards.
 * Displays floor, capacity, nightly price, live status, and room facilities.
 */
export function RoomDetailsViewModal({
  room,
  onClose,
  onOpenManualBook,
}: RoomViewModalProps) {
  if (!room) return null;

  const statusText =
    room.live_status === "available"
      ? "Available"
      : room.live_status === "pending_hold"
      ? "Pending Hold"
      : "Occupied";

  const specRows = [
    { label: "Room Number", value: room.room_number },
    { label: "Suite Type", value: room.room_type },
    { label: "Floor", value: room.floor },
    { label: "Capacity", value: `Up to ${room.capacity} Guests` },
    { label: "Price / Night", value: `${room.price_per_night.toLocaleString()} LKR` },
    { label: "Current Status", value: statusText },
  ];

  return (
    <div className={modalStyles.backdrop} role="dialog" aria-modal="true" id="room-view-modal-backdrop">
      <motion.div
        className={modalStyles.modal}
        id="room-view-modal"
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {/* Modal Header */}
        <div className={modalStyles.modalHeader}>
          <div>
            <h2 className={modalStyles.modalTitle} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <BedDouble size={20} color="var(--primary-gold)" />
              {room.name} · Suite Details
            </h2>
            <p className={modalStyles.modalSubtitle}>
              Rate, floor location, and included facilities for front-desk reference.
            </p>
          </div>
          <button type="button" onClick={onClose} className={modalStyles.closeBtn} aria-label="Close room details">
            <X size={16} />
          </button>
        </div>

        {/* Aligned Specification Rows */}
        <div className={detailStyles.detailBox}>
          {specRows.map((row) => (
            <div key={row.label} className={detailStyles.detailRow}>
              <span className={detailStyles.detailLabel}>{row.label}</span>
              <span className={detailStyles.detailColon}>:</span>
              <span className={detailStyles.detailValue}>{row.value}</span>
            </div>
          ))}
        </div>

        {/* Suite Facilities Chips */}
        <div className={inspectStyles.facilitiesSection}>
          <div className={inspectStyles.facilitiesLabel}>Included Facilities</div>
          <div className={inspectStyles.facilitiesGrid}>
            {room.facilities.map((facility) => (
              <span key={facility} className={inspectStyles.facilityChip}>
                <CheckCircle2 size={13} color="var(--accent-forest)" />
                {facility}
              </span>
            ))}
          </div>
        </div>

        {/* Modal Footer */}
        <div className={modalStyles.modalFooter}>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenManualBook(room);
            }}
            className="btn btn-primary"
            id="room-view-manual-book-btn"
          >
            Manual Book
          </button>
        </div>
      </motion.div>
    </div>
  );
}

interface InspectRoomModalProps {
  room: FrontDeskRoomItem | null;
  roomReservations: FrontDeskReservationItem[];
  onClose: () => void;
  onCancelAll: (roomId: string) => void;
  onOpenManualBook: (room: FrontDeskRoomItem) => void;
}

/**
 * Reservation inspection popup opened by clicking "Inspect" on a room card.
 * Distinguishes between single-room reservations and multi-room orders (showing total order price),
 * and provides "Cancel All" and "Manual Book" actions.
 */
export function InspectRoomReservationsModal({
  room,
  roomReservations,
  onClose,
  onCancelAll,
  onOpenManualBook,
}: InspectRoomModalProps) {
  if (!room) return null;

  return (
    <div className={modalStyles.backdrop} role="dialog" aria-modal="true" id="room-inspect-modal-backdrop">
      <div className={modalStyles.modal} id="room-inspect-modal">
        {/* Modal Header */}
        <div className={modalStyles.modalHeader}>
          <div>
            <h2 className={modalStyles.modalTitle} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Layers size={20} color="var(--primary-gold)" />
              Inspect {room.name} Reservations ({roomReservations.length})
            </h2>
            <p className={modalStyles.modalSubtitle}>
              Active holds and confirmed stays linked to this suite.
            </p>
          </div>
          <button type="button" onClick={onClose} className={modalStyles.closeBtn} aria-label="Close inspect dialog">
            <X size={16} />
          </button>
        </div>

        {/* Reservations Breakdown */}
        {roomReservations.length === 0 ? (
          <div style={{ textAlign: "center", padding: "1.75rem 0", color: "var(--text-muted)", fontSize: "0.9rem" }}>
            No active reservations or holds found for {room.name}.
          </div>
        ) : (
          <div className={inspectStyles.inspectList}>
            {roomReservations.map((order) => {
              const isMultiRoomOrder = order.room_ids.length > 1;
              return (
                <div key={order.id} className={inspectStyles.inspectCard} id={`inspect-order-${order.booking_reference}`}>
                  {/* Single-room vs Multi-room Order Scope Indicator */}
                  <div className={inspectStyles.inspectCardTop}>
                    {isMultiRoomOrder ? (
                      <span className={inspectStyles.scopeBadgeOrder}>
                        <Layers size={12} /> Room Included in Order ({order.room_labels.join(", ")})
                      </span>
                    ) : (
                      <span className={inspectStyles.scopeBadgeSingle}>
                        Only This Room Reservation
                      </span>
                    )}
                    <span className={inspectStyles.statusTag}>
                      {order.booking_reference} · {order.status}
                    </span>
                  </div>

                  {/* Aligned Reservation Details */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                    <div className={detailStyles.detailRow}>
                      <span className={detailStyles.detailLabel}>Guest Name</span>
                      <span className={detailStyles.detailColon}>:</span>
                      <span className={detailStyles.detailValue}>{order.guest_name}</span>
                    </div>
                    <div className={detailStyles.detailRow}>
                      <span className={detailStyles.detailLabel}>Planned Check-In</span>
                      <span className={detailStyles.detailColon}>:</span>
                      <span className={detailStyles.detailValue}>{order.check_in}</span>
                    </div>
                    <div className={detailStyles.detailRow}>
                      <span className={detailStyles.detailLabel}>Planned Check-Out</span>
                      <span className={detailStyles.detailColon}>:</span>
                      <span className={detailStyles.detailValue}>{order.check_out}</span>
                    </div>
                    <div className={detailStyles.detailRow}>
                      <span className={detailStyles.detailLabel}>
                        {isMultiRoomOrder ? "Total Order Price" : "Price"}
                      </span>
                      <span className={detailStyles.detailColon}>:</span>
                      <span className={detailStyles.detailValue}>
                        {order.total_price.toLocaleString()} LKR
                      </span>
                    </div>
                    <div className={detailStyles.detailRow}>
                      <span className={detailStyles.detailLabel}>Contact Number</span>
                      <span className={detailStyles.detailColon}>:</span>
                      <span className={detailStyles.detailValue}>
                        <Phone size={13} color="var(--text-muted)" />
                        {order.guest_phone}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal Footer: Close, Cancel All, and Manual Book */}
        <div className={modalStyles.modalFooter} style={{ flexWrap: "wrap" }}>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Close
          </button>

          {roomReservations.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onCancelAll(room.id);
                onClose();
              }}
              className="btn btn-danger"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
              id="inspect-cancel-all-btn"
            >
              <Ban size={15} /> Cancel All
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenManualBook(room);
            }}
            className="btn btn-primary"
            id="inspect-manual-book-btn"
          >
            Manual Book
          </button>
        </div>
      </div>
    </div>
  );
}
