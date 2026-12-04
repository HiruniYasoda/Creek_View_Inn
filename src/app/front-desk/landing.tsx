"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  BedDouble,
  LogOut,
  ClipboardList,
  ArrowRight,
  Clock,
  X,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import type {
  FrontDeskReservationItem,
  FrontDeskRoomItem,
} from "@/components/front-desk/frontDeskTypes";
import QuickAvailabilityFilter from "@/components/front-desk/QuickAvailabilityFilter";
import { CheckOutModal } from "@/components/front-desk/FrontDeskActionModals";
import {
  RoomDetailsViewModal,
  InspectRoomReservationsModal,
} from "@/components/front-desk/RoomInspectModals";
import styles from "./landing.module.css";

/**
 * Listens for optional ?action=checkout URL query from the navbar
 * without blocking Next.js static prerendering.
 */
function QueryActionSync({ onOpenCheckOut }: { onOpenCheckOut: () => void }) {
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "checkout") {
      onOpenCheckOut();
      router.replace("/front-desk", { scroll: false });
    }
  }, [searchParams, onOpenCheckOut, router]);

  return null;
}

/**
 * Simple Front Desk Landing Page featuring Book Room (/front-desk/book), Check Out,
 * Reservations link, and a quick date-based room availability filter.
 */
export default function FrontDeskLanding() {
  const router = useRouter();
  const { rooms, orders, pendingCount, checkOutRoom, cancelAllForRoom } = useFrontDesk();

  const [checkOutModalOpen, setCheckOutModalOpen] = useState(false);
  const [focusedRoom, setFocusedRoom] = useState<FrontDeskRoomItem | null>(null);
  const [viewRoomModalTarget, setViewRoomModalTarget] = useState<FrontDeskRoomItem | null>(null);
  const [inspectModalState, setInspectModalState] = useState<{
    room: FrontDeskRoomItem;
    reservations: FrontDeskReservationItem[];
  } | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState("");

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

  // Open guest check-out dialog optionally targeting a specific occupied suite
  const openCheckOut = (room: FrontDeskRoomItem | null = null) => {
    setFocusedRoom(room);
    setCheckOutModalOpen(true);
  };

  // Release occupied suite on check-out & update live availability
  const handleReleaseRoom = (roomId: string) => {
    const res = checkOutRoom(roomId);
    setFeedbackMsg(res.message);
  };

  return (
    <div className={styles.landingWrapper} id="front-desk-landing">
      {/* Sync URL navbar triggers inside Suspense */}
      <Suspense fallback={null}>
        <QueryActionSync onOpenCheckOut={() => openCheckOut(null)} />
      </Suspense>

      {/* Top Welcome & Pending Queue Indicator */}
      <section className={styles.heroStrip} aria-label="Front Desk Overview">
        <div>
          <span className={styles.eyebrow}>Creek View Inn · Operations</span>
          <h1 className={styles.pageTitle}>Front Desk Landing</h1>
          <p className={styles.pageSubtitle}>
            Manage walk-in bookings, guest check-outs, pending payment holds, and live room availability.
          </p>
        </div>

        {/* Attention-catching gold alert button leading to active Pending Holds page */}
        <Link
          href="/front-desk/pending-holds"
          className={styles.pendingAlertBtn}
          id="landing-pending-holds-alert-btn"
        >
          <Clock size={16} />
          <span>{pendingCount} Pending Holds Awaiting Review</span>
          <ArrowRight size={15} />
        </Link>
      </section>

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
            <button
              type="button"
              onClick={() => openCheckOut(null)}
              className={`btn btn-secondary ${styles.actionButton}`}
              id="landing-check-out-btn"
            >
              Check Out & Release <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Action 3: Current Reservations & Hold Oversight */}
        <div className={styles.actionCard} id="action-card-reservations">
          <div>
            <div className={styles.iconBoxSlate}>
              <ClipboardList size={24} />
            </div>
            <h2 className={styles.actionTitle}>Reservations</h2>
            <p className={styles.actionDesc}>
              Inspect active holds, live timers, NIC/phone payment remarks, competing requests, and confirm stays.
            </p>
          </div>
          <div className={styles.actionFooter}>
            <Link
              href="/front-desk/reservations"
              className={`btn btn-primary ${styles.actionButton}`}
              id="landing-reservations-btn"
            >
              View Reservations ({pendingCount} Pending) <ArrowRight size={16} />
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

      {/* Action & Inspection Modals */}
      <CheckOutModal
        isOpen={checkOutModalOpen}
        rooms={rooms}
        preselectedRoom={focusedRoom}
        onClose={() => setCheckOutModalOpen(false)}
        onPreviewReleaseRoom={handleReleaseRoom}
      />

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
