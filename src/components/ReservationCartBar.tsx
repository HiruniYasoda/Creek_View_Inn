"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShoppingBag, ArrowRight, X, ChevronUp, ChevronDown, Calendar, Check } from "lucide-react";
import { useReservation } from "@/context/ReservationContext";

export default function ReservationCartBar() {
  const { selectedRooms, removeRoom, nightsCount, totalAmount, checkIn, checkOut, clearReservation } = useReservation();
  const [expanded, setExpanded] = useState(false);

  if (selectedRooms.length === 0) return null;

  const checkoutLink = `/reservation?${new URLSearchParams({
    rooms: selectedRooms.map((r) => r.id).join(","),
    checkIn: checkIn || "",
    checkOut: checkOut || "",
  }).toString()}`;

  return (
    <aside
      role="region"
      aria-label="Reservation Cart"
      style={{
        position: "fixed",
        bottom: "1.25rem",
        left: "50%",
        transform: "translateX(-50%)",
        width: "calc(100% - 2.5rem)",
        maxWidth: "960px",
        zIndex: 50,
      }}
    >
      <div
        style={{
          backgroundColor: "var(--bg-primary, #ffffff)",
          color: "var(--text-primary, #121518)",
          borderRadius: "1rem",
          border: "1.5px solid var(--primary-gold, #b38235)",
          boxShadow: "0 12px 35px rgba(0, 0, 0, 0.2)",
          backdropFilter: "blur(12px)",
          overflow: "hidden",
          transition: "all 0.3s ease",
        }}
      >
        {/* Expanded Drawer: Shows list of selected rooms */}
        {expanded && (
          <div
            style={{
              padding: "1rem 1.25rem",
              borderBottom: "1px solid var(--border, #e5e7eb)",
              backgroundColor: "var(--bg-secondary, #fafafa)",
              maxHeight: "180px",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
              <span style={{ fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-secondary, #6b7280)", fontWeight: 600 }}>
                Selected Rooms ({selectedRooms.length})
              </span>
              <button
                type="button"
                onClick={clearReservation}
                style={{
                  background: "none",
                  border: "none",
                  color: "#ef4444",
                  fontSize: "0.75rem",
                  cursor: "pointer",
                  fontWeight: 500,
                }}
              >
                Clear all
              </button>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {selectedRooms.map((room) => (
                <div
                  key={room.id}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    padding: "0.35rem 0.65rem",
                    borderRadius: "0.5rem",
                    backgroundColor: "var(--bg-primary, #ffffff)",
                    border: "1px solid var(--border, #e5e7eb)",
                    fontSize: "0.8rem",
                    fontWeight: 500,
                  }}
                >
                  <span style={{ color: "var(--primary-gold, #b38235)", fontWeight: 700 }}>
                    {room.room_number || room.name}
                  </span>
                  <span style={{ color: "var(--text-secondary, #6b7280)", fontSize: "0.75rem" }}>
                    • {(Number(room.price_per_night) * nightsCount).toLocaleString()} LKR
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRoom(room.id)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "var(--text-secondary, #6b7280)",
                      cursor: "pointer",
                      padding: 0,
                      display: "flex",
                      alignItems: "center",
                    }}
                    title="Remove room"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Main Cart Bar Row */}
        <div
          style={{
            padding: "0.85rem 1.25rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "1rem",
            flexWrap: "wrap",
          }}
        >
          {/* Left: Cart Info & Toggle */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 0,
                color: "inherit",
              }}
            >
              <div
                style={{
                  width: "2.25rem",
                  height: "2.25rem",
                  borderRadius: "50%",
                  backgroundColor: "var(--primary-gold-light, rgba(179, 130, 53, 0.15))",
                  color: "var(--primary-gold, #b38235)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  fontSize: "0.9rem",
                }}
              >
                <ShoppingBag size={17} />
              </div>

              <div style={{ textAlign: "left" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <span style={{ fontWeight: 700, fontSize: "0.9rem" }}>
                    {selectedRooms.length} {selectedRooms.length === 1 ? "Room" : "Rooms"} Selected
                  </span>
                  {expanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </div>

                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary, #6b7280)", display: "flex", alignItems: "center", gap: "0.3rem" }}>
                  <Calendar size={11} />
                  <span>
                    {nightsCount} {nightsCount === 1 ? "Night" : "Nights"}
                    {checkIn && checkOut ? ` (${checkIn} → ${checkOut})` : ""}
                  </span>
                </div>
              </div>
            </button>

            {/* Quick Clear Button */}
            <button
              type="button"
              onClick={clearReservation}
              style={{
                background: "none",
                border: "1px solid var(--border, #e5e7eb)",
                borderRadius: "9999px",
                padding: "0.2rem 0.55rem",
                fontSize: "0.72rem",
                color: "#ef4444",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
                fontWeight: 600,
                transition: "all 0.2s ease",
              }}
              title="Clear all selected rooms"
            >
              <X size={12} strokeWidth={2.5} />
              <span>Clear</span>
            </button>
          </div>

          {/* Right: Total Price & Proceed to Payment Button */}
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginLeft: "auto" }}>
            <div style={{ textAlign: "right" }}>
              <span style={{ fontSize: "0.7rem", textTransform: "uppercase", color: "var(--text-secondary, #6b7280)", display: "block", letterSpacing: "0.05em" }}>
                Total
              </span>
              <span style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--primary-gold, #b38235)" }}>
                {totalAmount.toLocaleString()} <small style={{ fontSize: "0.75rem", fontWeight: 600 }}>LKR</small>
              </span>
            </div>

            <Link
              href={checkoutLink}
              className="btn btn-primary"
              style={{
                padding: "0.6rem 1.35rem",
                fontSize: "0.82rem",
                fontWeight: 700,
                borderRadius: "9999px",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                boxShadow: "0 4px 14px rgba(179, 130, 53, 0.3)",
              }}
              id="proceed-payment-btn"
            >
              <span>Proceed to Payment</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </aside>
  );
}
