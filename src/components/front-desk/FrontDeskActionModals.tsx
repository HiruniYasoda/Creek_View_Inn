"use client";

import { useState } from "react";
import { X, LogOut, CheckCircle2 } from "lucide-react";
import type { FrontDeskRoomItem } from "./frontDeskTypes";
import PaymentPromptModal from "./PaymentPromptModal";
import styles from "./FrontDeskActionModals.module.css";

interface CheckOutModalProps {
  isOpen: boolean;
  rooms: FrontDeskRoomItem[];
  preselectedRoom: FrontDeskRoomItem | null;
  onClose: () => void;
  onPreviewReleaseRoom: (roomId: string, paymentCollected?: boolean) => void;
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
  const [paymentSettled, setPaymentSettled] = useState(false);
  const [showPaymentPrompt, setShowPaymentPrompt] = useState(false);
  const openSyncKey = isOpen ? `open:${preselectedRoom?.id ?? ""}` : "closed";
  const [prevOpenSyncKey, setPrevOpenSyncKey] = useState(openSyncKey);

  // Sync currently focused occupied suite on open
  if (openSyncKey !== prevOpenSyncKey) {
    setPrevOpenSyncKey(openSyncKey);
    if (isOpen) {
      setSelectedRoomId(preselectedRoom?.id || occupiedRooms[0]?.id || "");
      setPaymentSettled(false);
      setShowPaymentPrompt(false);
    }
  }

  if (!isOpen) return null;

  const selectedRoom = occupiedRooms.find((r) => r.id === selectedRoomId) || occupiedRooms[0];

  // Release selected room back into Available inventory
  const handleCheckOut = () => {
    if (!selectedRoomId) return;
    if (!paymentSettled) {
      setShowPaymentPrompt(true);
      return;
    }
    onPreviewReleaseRoom(selectedRoomId, true);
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
              disabled={!selectedRoomId}
              onClick={handleCheckOut}
              className="btn btn-success"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
              id="confirm-checkout-release-btn"
            >
              <CheckCircle2 size={16} /> Confirm Check-Out & Release Room
            </button>
          )}
        </div>
      </div>

      <PaymentPromptModal
        isOpen={showPaymentPrompt}
        actionLabel="Check-Out & Room Release"
        guestName={selectedRoom?.current_guest || "In-House Guest"}
        bookingReference={selectedRoom?.current_ref || selectedRoom?.name}
        amountDue={selectedRoom?.price_per_night ?? 0}
        onCancel={() => setShowPaymentPrompt(false)}
        onConfirmWithoutMoney={() => {
          setShowPaymentPrompt(false);
          if (selectedRoomId) onPreviewReleaseRoom(selectedRoomId, false);
          onClose();
        }}
        onConfirmWithPayment={() => {
          setShowPaymentPrompt(false);
          if (selectedRoomId) onPreviewReleaseRoom(selectedRoomId, true);
          onClose();
        }}
      />
    </div>
  );
}
