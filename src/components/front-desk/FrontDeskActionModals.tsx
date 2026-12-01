"use client";

import { useState, useEffect } from "react";
import { X, BedDouble, LogOut, Info, CheckCircle2 } from "lucide-react";
import type { FrontDeskRoomItem, ManualBookPayload } from "./frontDeskTypes";
import styles from "./FrontDeskActionModals.module.css";

interface BookRoomModalProps {
  isOpen: boolean;
  rooms: FrontDeskRoomItem[];
  preselectedRoom: FrontDeskRoomItem | null;
  defaultCheckIn?: string;
  defaultCheckOut?: string;
  onClose: () => void;
  onPreviewBook: (payload: ManualBookPayload) => void;
}

/**
 * Front-end UI modal for Front Desk Manual Room Booking (walk-in or phone inquiries).
 */
export function ManualBookRoomModal({
  isOpen,
  rooms,
  preselectedRoom,
  defaultCheckIn,
  defaultCheckOut,
  onClose,
  onPreviewBook,
}: BookRoomModalProps) {
  // Local form state for manual walk-in guest entry
  const [roomId, setRoomId] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestNic, setGuestNic] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [paymentMode, setPaymentMode] = useState<"cash_paid" | "bank_hold">("cash_paid");

  // Sync preselected room & filter dates when modal opens
  useEffect(() => {
    if (isOpen) {
      const firstAvailable = rooms.find((r) => r.live_status === "available") || rooms[0];
      setRoomId(preselectedRoom?.id || firstAvailable?.id || "");
      if (defaultCheckIn) setCheckIn(defaultCheckIn);
      if (defaultCheckOut) setCheckOut(defaultCheckOut);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, preselectedRoom, defaultCheckIn, defaultCheckOut]);

  if (!isOpen) return null;

  // Handle manual booking submission through shared FrontDeskContext
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onPreviewBook({
      roomId,
      guestName: guestName.trim() || "Walk-In Guest",
      guestNic,
      guestPhone,
      checkIn,
      checkOut,
      paymentMode,
    });
    setGuestName("");
    setGuestPhone("");
    setGuestNic("");
    onClose();
  };

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" id="manual-book-modal-backdrop">
      <div className={styles.modal} id="manual-book-modal">
        {/* Modal Header */}
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <BedDouble size={20} color="var(--primary-gold)" />
              Manual Room Booking
            </h2>
            <p className={styles.modalSubtitle}>
              Front-desk direct reservation for walk-in or telephone guests.
            </p>
          </div>
          <button type="button" onClick={onClose} className={styles.closeBtn} aria-label="Close booking modal">
            <X size={16} />
          </button>
        </div>

        {/* Front-End Preview Notice */}
        <div className={styles.previewBanner}>
          <Info size={16} style={{ flexShrink: 0, color: "var(--primary-gold)" }} />
          <span>Front-end preview mode: updates local UI state until backend wiring is confirmed.</span>
        </div>

        {/* Manual Booking Form */}
        <form onSubmit={handleSubmit} className={styles.formGrid}>
          <div className={styles.fullSpan}>
            <label className="form-label" htmlFor="fd-book-room-select">Select Suite</label>
            <select
              id="fd-book-room-select"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className={styles.inputField}
              required
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {r.room_type} ({r.price_per_night.toLocaleString()} LKR) [{r.live_status.replace("_", " ")}]
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="fd-book-guest-name">Guest Full Name</label>
            <input
              id="fd-book-guest-name"
              type="text"
              placeholder="e.g. Kamal Perera"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className={styles.inputField}
              required
            />
          </div>

          <div>
            <label className="form-label" htmlFor="fd-book-guest-nic">NIC / Passport No.</label>
            <input
              id="fd-book-guest-nic"
              type="text"
              placeholder="e.g. 199512304567"
              value={guestNic}
              onChange={(e) => setGuestNic(e.target.value)}
              className={styles.inputField}
              required
            />
          </div>

          <div>
            <label className="form-label" htmlFor="fd-book-guest-phone">Phone / WhatsApp</label>
            <input
              id="fd-book-guest-phone"
              type="tel"
              placeholder="+94 77 123 4567"
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              className={styles.inputField}
              required
            />
          </div>

          <div>
            <label className="form-label" htmlFor="fd-book-payment-mode">Booking Status</label>
            <select
              id="fd-book-payment-mode"
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as "cash_paid" | "bank_hold")}
              className={styles.inputField}
            >
              <option value="cash_paid">Paid / Direct Confirm</option>
              <option value="bank_hold">Pending Hold (Awaiting Slip)</option>
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="fd-book-checkin">Check-In Date</label>
            <input
              id="fd-book-checkin"
              type="date"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className={styles.inputField}
              required
            />
          </div>

          <div>
            <label className="form-label" htmlFor="fd-book-checkout">Check-Out Date</label>
            <input
              id="fd-book-checkout"
              type="date"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className={styles.inputField}
              required
            />
          </div>

          <div className={`${styles.fullSpan} ${styles.modalFooter}`}>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" id="fd-confirm-manual-book-btn">
              Confirm Manual Booking
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CheckOutModalProps {
  isOpen: boolean;
  rooms: FrontDeskRoomItem[];
  preselectedRoom: FrontDeskRoomItem | null;
  onClose: () => void;
  onPreviewReleaseRoom: (roomId: string) => void;
}

/**
 * Front-end UI modal to confirm final settlement and release an occupied suite at departure.
 */
export function CheckOutModal({
  isOpen,
  rooms,
  preselectedRoom,
  onClose,
  onPreviewReleaseRoom,
}: CheckOutModalProps) {
  const occupiedRooms = rooms.filter((r) => r.live_status === "occupied");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [paymentSettled, setPaymentSettled] = useState(true);

  // Sync currently focused occupied suite on open
  useEffect(() => {
    if (isOpen) {
      setSelectedRoomId(preselectedRoom?.id || occupiedRooms[0]?.id || "");
      setPaymentSettled(true);
    }
  }, [isOpen, preselectedRoom, rooms]);

  if (!isOpen) return null;

  // Release selected room back into Available inventory in preview state
  const handleCheckOut = () => {
    if (!selectedRoomId) return;
    onPreviewReleaseRoom(selectedRoomId);
    onClose();
  };

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" id="checkout-modal-backdrop">
      <div className={styles.modal} id="checkout-modal">
        {/* Modal Header */}
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <LogOut size={20} color="var(--accent-forest)" />
              Guest Check-Out & Room Release
            </h2>
            <p className={styles.modalSubtitle}>
              Confirm outstanding payments and mark suite ready for new arrivals.
            </p>
          </div>
          <button type="button" onClick={onClose} className={styles.closeBtn} aria-label="Close checkout modal">
            <X size={16} />
          </button>
        </div>

        {/* Occupied Rooms Selector */}
        {occupiedRooms.length === 0 ? (
          <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "1.5rem 0" }}>
            All suites are currently vacant or awaiting pending holds. No occupied rooms to check out.
          </p>
        ) : (
          <>
            <div className={styles.departingList}>
              {occupiedRooms.map((room) => {
                const isSelected = room.id === selectedRoomId;
                return (
                  <div
                    key={room.id}
                    onClick={() => setSelectedRoomId(room.id)}
                    className={`${styles.departingCard} ${isSelected ? styles.departingCardSelected : ""}`}
                    style={{ cursor: "pointer" }}
                    id={`checkout-option-${room.room_number}`}
                  >
                    <div>
                      <strong>{room.name}</strong> ({room.room_type})
                      <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                        Guest: {room.current_guest || "In-House Guest"} · Ref: {room.current_ref || "Direct"}
                      </div>
                    </div>
                    <span style={{ fontWeight: 700, color: "var(--primary-gold)", fontSize: "0.85rem" }}>
                      {room.price_per_night.toLocaleString()} LKR/night
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Payment Verification Checkbox */}
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.6rem",
                fontSize: "0.85rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={paymentSettled}
                onChange={(e) => setPaymentSettled(e.target.checked)}
                id="checkout-payment-settled-checkbox"
              />
              Confirm full stay payment & extras settled before releasing room
            </label>
          </>
        )}

        {/* Footer Actions */}
        <div className={styles.modalFooter}>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Close
          </button>
          {occupiedRooms.length > 0 && (
            <button
              type="button"
              disabled={!selectedRoomId || !paymentSettled}
              onClick={handleCheckOut}
              className="btn btn-success"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
              id="confirm-checkout-release-btn"
            >
              <CheckCircle2 size={16} /> Confirm Payment & Release Room
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
