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
import {
  PREVIEW_FRONT_DESK_ROOMS,
  PREVIEW_RESERVATIONS,
  type FrontDeskRoomItem,
} from "@/components/front-desk/frontDeskTypes";
import QuickAvailabilityFilter from "@/components/front-desk/QuickAvailabilityFilter";
import {
  ManualBookRoomModal,
  CheckOutModal,
} from "@/components/front-desk/FrontDeskActionModals";
import styles from "./landing.module.css";

/**
 * Listens for optional ?action=book or ?action=checkout URL queries from the navbar
 * without blocking Next.js static prerendering.
 */
function QueryActionSync({
  onOpenBook,
  onOpenCheckOut,
}: {
  onOpenBook: () => void;
  onOpenCheckOut: () => void;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "book") {
      onOpenBook();
      router.replace("/front-desk", { scroll: false });
    } else if (action === "checkout") {
      onOpenCheckOut();
      router.replace("/front-desk", { scroll: false });
    }
  }, [searchParams, onOpenBook, onOpenCheckOut, router]);

  return null;
}

/**
 * Simple Front Desk Landing Page featuring Book Room, Check Out, Reservations link,
 * and a quick right-now status & availability filter.
 */
export default function FrontDeskLanding() {
  // Local front-end state for rooms (initialized from preview fixtures until backend wiring)
  const [rooms, setRooms] = useState<FrontDeskRoomItem[]>(PREVIEW_FRONT_DESK_ROOMS);
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [checkOutModalOpen, setCheckOutModalOpen] = useState(false);
  const [focusedRoom, setFocusedRoom] = useState<FrontDeskRoomItem | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const pendingHoldsCount = PREVIEW_RESERVATIONS.filter((r) => r.status === "pending").length;

  // Open manual booking dialog optionally targeting a specific suite
  const openManualBook = (room: FrontDeskRoomItem | null = null) => {
    setFocusedRoom(room);
    setBookModalOpen(true);
  };

  // Open guest check-out dialog optionally targeting a specific occupied suite
  const openCheckOut = (room: FrontDeskRoomItem | null = null) => {
    setFocusedRoom(room);
    setCheckOutModalOpen(true);
  };

  // Front-end preview handler when officer submits a manual walk-in booking
  const handlePreviewManualBook = (roomId: string, guestName: string) => {
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? { ...r, live_status: "occupied", current_guest: guestName, current_ref: "WALK-IN" }
          : r
      )
    );
    const chosen = rooms.find((r) => r.id === roomId);
    setFeedbackMsg(
      `Preview updated: ${chosen?.name || "Suite"} marked as occupied for ${guestName}.`
    );
  };

  // Front-end preview handler when officer confirms payment and releases a room
  const handlePreviewReleaseRoom = (roomId: string) => {
    const released = rooms.find((r) => r.id === roomId);
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? { ...r, live_status: "available", current_guest: undefined, current_ref: undefined }
          : r
      )
    );
    setFeedbackMsg(
      `Payment confirmed & ${released?.name || "Suite"} released back to Available.`
    );
  };

  return (
    <div className={styles.landingWrapper} id="front-desk-landing">
      {/* Sync URL navbar triggers inside Suspense */}
      <Suspense fallback={null}>
        <QueryActionSync
          onOpenBook={() => openManualBook(null)}
          onOpenCheckOut={() => openCheckOut(null)}
        />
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
          <span>{pendingHoldsCount} Pending Holds Awaiting Review</span>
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

      {/* Three Core Action Buttons / Cards: Book Room, Check Out, Reservations */}
      <section className={styles.actionsGrid} aria-label="Core front desk actions">
        {/* Action 1: Book Room Manually */}
        <div className={styles.actionCard} id="action-card-book-room">
          <div>
            <div className={styles.iconBoxGold}>
              <BedDouble size={24} />
            </div>
            <h2 className={styles.actionTitle}>Book Room</h2>
            <p className={styles.actionDesc}>
              Reserve a suite manually for walk-in guests, phone inquiries, or direct front-desk check-ins.
            </p>
          </div>
          <div className={styles.actionFooter}>
            <button
              type="button"
              onClick={() => openManualBook(null)}
              className={`btn btn-primary ${styles.actionButton}`}
              id="landing-book-room-btn"
            >
              Book Room Manually <ArrowRight size={16} />
            </button>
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
              View Reservations ({pendingHoldsCount} Pending) <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Right-Now Room Status & Availability Filter */}
      <QuickAvailabilityFilter
        rooms={rooms}
        onQuickBookRoom={(room) => openManualBook(room)}
        onQuickCheckOutRoom={(room) => openCheckOut(room)}
      />

      {/* Front-End Action Dialogs */}
      <ManualBookRoomModal
        isOpen={bookModalOpen}
        rooms={rooms}
        preselectedRoom={focusedRoom}
        onClose={() => setBookModalOpen(false)}
        onPreviewBook={handlePreviewManualBook}
      />

      <CheckOutModal
        isOpen={checkOutModalOpen}
        rooms={rooms}
        preselectedRoom={focusedRoom}
        onClose={() => setCheckOutModalOpen(false)}
        onPreviewReleaseRoom={handlePreviewReleaseRoom}
      />
    </div>
  );
}
