"use client";

import React from "react";
import { Plus, Check } from "lucide-react";
import { useReservation, SelectedRoom } from "@/context/ReservationContext";

interface RoomAddCartButtonProps {
  room: SelectedRoom;
  variant?: "cardAction" | "roomHeader" | "detailPage";
}

export default function RoomAddCartButton({ room, variant = "cardAction" }: RoomAddCartButtonProps) {
  const { isRoomSelected, toggleRoom } = useReservation();
  const selected = isRoomSelected(room.id);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleRoom(room);
  };

  if (variant === "roomHeader") {
    // Small pill button displayed right under the room number/title
    return (
      <button
        type="button"
        onClick={handleClick}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.3rem",
          padding: "0.25rem 0.65rem",
          borderRadius: "9999px",
          fontSize: "0.75rem",
          fontWeight: 600,
          cursor: "pointer",
          border: selected ? "1px solid #10b981" : "1px solid var(--primary-gold, #b38235)",
          backgroundColor: selected ? "#10b981" : "var(--primary-gold-light, rgba(179, 130, 53, 0.12))",
          color: selected ? "#ffffff" : "var(--primary-gold, #b38235)",
          transition: "all 0.2s ease",
          marginTop: "0.35rem",
        }}
        title={selected ? "Remove from reservation" : "Add to reservation"}
      >
        {selected ? (
          <>
            <Check size={12} strokeWidth={3} />
            <span>Selected</span>
          </>
        ) : (
          <>
            <Plus size={12} strokeWidth={2.5} />
            <span>Add to Stay</span>
          </>
        )}
      </button>
    );
  }

  if (variant === "detailPage") {
    // Big prominent button for the /rooms/[id] room gallery/detail page
    return (
      <button
        type="button"
        onClick={handleClick}
        className={selected ? "btn" : "btn btn-primary"}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.45rem",
          padding: "0.65rem 1.4rem",
          fontSize: "0.85rem",
          fontWeight: 700,
          borderRadius: "0.5rem",
          cursor: "pointer",
          transition: "all 0.2s ease",
          backgroundColor: selected ? "#10b981" : undefined,
          color: selected ? "#ffffff" : undefined,
          borderColor: selected ? "#10b981" : undefined,
        }}
        id={`detail-add-room-${room.id}`}
      >
        {selected ? (
          <>
            <Check size={16} strokeWidth={3} />
            <span>Added to Reservation</span>
          </>
        ) : (
          <>
            <Plus size={16} strokeWidth={2.5} />
            <span>Add to Reservation</span>
          </>
        )}
      </button>
    );
  }

  // Default: Card Action Button (replaces "Book Room" on each room card)
  return (
    <button
      type="button"
      onClick={handleClick}
      className={`btn ${selected ? "" : "btn-primary"}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.35rem",
        fontSize: "0.82rem",
        fontWeight: 700,
        cursor: "pointer",
        flex: 1,
        transition: "all 0.2s ease",
        backgroundColor: selected ? "#10b981" : undefined,
        color: selected ? "#ffffff" : undefined,
        borderColor: selected ? "#10b981" : undefined,
      }}
      id={`card-add-room-${room.id}`}
    >
      {selected ? (
        <>
          <Check size={14} strokeWidth={3} />
          <span>Added</span>
        </>
      ) : (
        <>
          <Plus size={14} strokeWidth={2.5} />
          <span>Add Room</span>
        </>
      )}
    </button>
  );
}
