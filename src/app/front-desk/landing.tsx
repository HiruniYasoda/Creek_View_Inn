"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  LogOut,
  KeyRound,
  ArrowRight,
  Clock,
  Car,
  X,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import type {
  FrontDeskReservationItem,
  FrontDeskRoomItem,
} from "@/components/front-desk/frontDeskTypes";
import QuickAvailabilityFilter from "@/components/front-desk/QuickAvailabilityFilter";
import {
  RoomDetailsViewModal,
  InspectRoomReservationsModal,
} from "@/components/front-desk/RoomInspectModals";
import styles from "./landing.module.css";

/**
 * Simple Front Desk Landing Page featuring Book Room (/front-desk/book),
 * Check Out (/front-desk/check-out), Reservations link, and a quick date-based room availability filter.
 */
export default function FrontDeskLanding() {
  const router = useRouter();
  const { rooms, orders, pendingCount, awaitingVehicleCount, cancelAllForRoom } = useFrontDesk();

  const [viewRoomModalTarget, setViewRoomModalTarget] = useState<FrontDeskRoomItem | null>(null);
  const [inspectModalState, setInspectModalState] = useState<{
    room: FrontDeskRoomItem;
    reservations: FrontDeskReservationItem[];
  } | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const awaitingCheckInCount = orders.filter((o) => o.status === "confirmed").length;
  const stayInsCount = orders.filter((o) => o.status === "checked_in").length;
  const activeCheckOutCount = awaitingCheckInCount + stayInsCount;

  // Navigate to dedicated /front-desk/book page with optional suite & date query prefill
  const navigateToBookPage = (
    room: FrontDeskRoomItem | null = null,
    checkIn?: string,
    checkOut?: string
  ) => {
    const params = new URLSearchParams();
    if (room?.id) params.set("roomId", room.id);
    if (checkIn) params.set("checkIn", checkIn);
    if (checkOut) params.set("checkOut", checkOut);
    const qs = params.toString();
    router.push(qs ? `/front-desk/book?${qs}` : "/front-desk/book");
  };

  return (
    <div className={styles.landingWrapper} id="front-desk-landing">

      {/* Pure Header Card (Zero buttons inside hero card) */}
      <section className={styles.heroStrip} aria-label="Front Desk Overview">
        <span className={styles.eyebrow}>Creek View Inn · Operations</span>
        <h1 className={styles.pageTitle}>Front Desk Landing</h1>
        <p className={styles.pageSubtitle}>
          Manage walk-in bookings, guest check-outs, pending payment holds, and live room availability.
        </p>
      </section>

      {/* 3 Priority Golden Queue Buttons Ordered Left-to-Right by Usage Frequency */}
      <div className={styles.quickAlertsRow} aria-label="Priority front desk queues">
        <Link
          href="/front-desk/pending-holds"
          className={styles.pendingAlertBtn}
          id="landing-pending-holds-alert-btn"
        >
          <span className={styles.pendingAlertBtnLabel}>
            <Clock size={18} />
            <span className={styles.pendingAlertBtnText}>
              <span>{pendingCount} Pending Reservations</span>
              <span className={styles.pendingAlertSub}>Awaiting Payment</span>
            </span>
          </span>
          <ArrowRight size={16} />
        </Link>

        <Link
          href="/front-desk/arrivals"
          className={styles.pendingAlertBtn}
          id="landing-awaiting-checkin-alert-btn"
        >
          <span className={styles.pendingAlertBtnLabel}>
            <KeyRound size={18} />
            <span className={styles.pendingAlertBtnText}>
              <span>{awaitingCheckInCount} Pending Check-Ins</span>
              <span className={styles.pendingAlertSub}>Awaiting Arrivals</span>
            </span>
          </span>
          <ArrowRight size={16} />
        </Link>

        <Link
          href="/front-desk/vehicles"
          className={styles.pendingAlertBtn}
          id="landing-awaiting-vehicles-alert-btn"
        >
          <span className={styles.pendingAlertBtnLabel}>
            <Car size={18} />
            <span className={styles.pendingAlertBtnText}>
              <span>{awaitingVehicleCount} Pending Vehicle Rentals</span>
              <span className={styles.pendingAlertSub}>Awaiting Confirmation</span>
            </span>
          </span>
          <ArrowRight size={16} />
        </Link>
      </div>

      {/* Optional Confirmation Toast Banner */}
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

      {/* Three Core Action Cards: Book Room (/front-desk/book), Check Out, Reservations */}
      <section className={styles.actionsGrid} aria-label="Core front desk actions">
        {/* Action 1: Book Room Manually (Dedicated Multi-Room Page) */}
        <div className={styles.actionCard} id="action-card-book-room">
          <div>
            <div className={styles.iconBoxGold}>
              <BedDouble size={24} />
            </div>
            <h2 className={styles.actionTitle}>Book Room</h2>
            <p className={styles.actionDesc}>
              Open the multi-room reservation page for walk-in guests, phone inquiries, or direct holds.
            </p>
          </div>
          <div className={styles.actionFooter}>
            <Link
              href="/front-desk/book"
              className={`btn btn-primary ${styles.actionButton}`}
              id="landing-book-room-btn"
            >
              Book Room Manually <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        {/* Action 2: Check Out & Release Room */}
        <div className={styles.actionCard} id="action-card-check-out">
          <div>
            <div className={styles.iconBoxForest}>
              <LogOut size={24} />
            </div>
            <h2 className={styles.actionTitle}>Check Out</h2>
            <p className={styles.actionDesc}>
              Confirm final guest payments at departure and release occupied suites back into inventory.
            </p>
          </div>
          <div className={styles.actionFooter}>
            <Link
              href="/front-desk/check-out"
              className={`btn btn-secondary ${styles.actionButton}`}
              id="landing-check-out-btn"
            >
              Check Out ({activeCheckOutCount} Active) <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        {/* Action 3: Stay-In Management */}
        <div className={styles.actionCard} id="action-card-check-in">
          <div>
            <div className={styles.iconBoxSlate}>
              <KeyRound size={24} />
            </div>
            <h2 className={styles.actionTitle}>Stay-In Management</h2>
            <p className={styles.actionDesc}>
              Manage guests currently checked in, active occupied rooms, and in-house stay requests.
            </p>
          </div>
          <div className={styles.actionFooter}>
            <Link
              href="/front-desk/check-in"
              className={`btn btn-primary ${styles.actionButton}`}
              id="landing-manage-checkin-btn"
            >
              Manage Stay-Ins ({stayInsCount}) <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Right-Now Room Status & Date Availability Filter */}
      <QuickAvailabilityFilter
        rooms={rooms}
        orders={orders}
        onQuickBookRoom={(room, checkIn, checkOut) => navigateToBookPage(room, checkIn, checkOut)}
        onViewRoom={(room) => setViewRoomModalTarget(room)}
        onInspectRoom={(room, matchedReservations) =>
          setInspectModalState({ room, reservations: matchedReservations })
        }
      />

      {/* Inspection Modals */}
      <RoomDetailsViewModal
        room={viewRoomModalTarget}
        onClose={() => setViewRoomModalTarget(null)}
        onOpenManualBook={(room) => navigateToBookPage(room)}
      />

      <InspectRoomReservationsModal
        room={inspectModalState?.room || null}
        roomReservations={inspectModalState?.reservations || []}
        onClose={() => setInspectModalState(null)}
        onCancelAll={(roomId) => {
          const res = cancelAllForRoom(roomId);
          setFeedbackMsg(res.message);
        }}
        onOpenManualBook={(room) => navigateToBookPage(room)}
      />
    </div>
  );
}
