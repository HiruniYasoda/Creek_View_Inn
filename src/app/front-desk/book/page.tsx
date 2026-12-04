"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  BedDouble,
  Eye,
  Check,
  Clock,
  CheckCircle2,
  Landmark,
  AlertTriangle,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import { DEFAULT_BOOKING_SETTINGS } from "@/lib/bookingSettings";
import type { FrontDeskRoomItem, RoomLiveStatus } from "@/components/front-desk/frontDeskTypes";
import { RoomDetailsViewModal } from "@/components/front-desk/RoomInspectModals";
import detailStyles from "@/components/front-desk/PendingOrderModals.module.css";
import styles from "./page.module.css";

/**
 * Syncs optional ?roomId=, ?checkIn=, ?checkOut= URL query parameters into booking state
 * cleanly inside a Suspense boundary.
 */
function QueryPrefillSync({
  onPrefill,
}: {
  onPrefill: (roomId?: string | null, checkIn?: string | null, checkOut?: string | null) => void;
}) {
  const searchParams = useSearchParams();

  useEffect(() => {
    const rId = searchParams.get("roomId");
    const cIn = searchParams.get("checkIn");
    const cOut = searchParams.get("checkOut");
    if (rId || cIn || cOut) {
      onPrefill(rId, cIn, cOut);
    }
    // Run once on initial navigation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

/**
 * Dedicated Front Desk Multi-Room Manual Booking & Hold Page.
 * Replaces popup modal: captures stay dates & guest info, renders multi-select mini room cards
 * with View details popup, displays hotel payment details, and requires officer payment
 * verification tickbox before unlocking either Hold or Book buttons.
 */
export default function FrontDeskManualBookPage() {
  const { rooms, orders, settings, bookManualRoom } = useFrontDesk();

  // Stay dates & guest form state (defaults initialized on mount to avoid SSR time mismatch)
  const [todayStr, setTodayStr] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestNic, setGuestNic] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestsCount, setGuestsCount] = useState("2");
  const [specialRequests, setSpecialRequests] = useState("");

  // Multi-room selection, popup inspection, and verification gate
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [viewRoomTarget, setViewRoomTarget] = useState<FrontDeskRoomItem | null>(null);
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [completedMessage, setCompletedMessage] = useState("");
  const [completedActionType, setCompletedActionType] = useState<"hold" | "book" | null>(null);

  // Set default Today -> Tomorrow dates cleanly inside client useEffect
  useEffect(() => {
    const now = new Date();
    const today = now.toISOString().split("T")[0];
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];

    setTodayStr(today);
    setCheckIn((prev) => prev || today);
    setCheckOut((prev) => prev || tomorrowStr);
  }, []);

  // Apply URL query prefill when navigated from a room card's Manual Book button
  const handleQueryPrefill = (
    roomId?: string | null,
    qCheckIn?: string | null,
    qCheckOut?: string | null
  ) => {
    if (qCheckIn) setCheckIn(qCheckIn);
    if (qCheckOut) setCheckOut(qCheckOut);
    if (roomId && rooms.some((r) => r.id === roomId)) {
      setSelectedRoomIds((prev) => (prev.includes(roomId) ? prev : [...prev, roomId]));
    }
  };

  // Evaluate each room's availability against currently entered Check-In & Check-Out dates
  const evaluatedRooms = useMemo(() => {
    return rooms.map((room) => {
      const hasRange = Boolean(checkIn && checkOut && checkOut > checkIn);
      const overlappingOrders = orders.filter((o) => {
        if ((o.status !== "pending" && o.status !== "confirmed") || !o.room_ids.includes(room.id)) {
          return false;
        }
        if (hasRange) {
          return o.check_in < checkOut && o.check_out > checkIn;
        }
        if (checkIn) {
          return o.check_in <= checkIn && o.check_out > checkIn;
        }
        return true;
      });

      let dateStatus: RoomLiveStatus = "available";
      if (overlappingOrders.some((o) => o.status === "confirmed")) {
        dateStatus = "occupied";
      } else if (overlappingOrders.some((o) => o.status === "pending")) {
        dateStatus = "pending_hold";
      }

      return { room, dateStatus, overlapCount: overlappingOrders.length };
    });
  }, [rooms, orders, checkIn, checkOut]);

  // Calculate stay duration and live order total across all selected rooms
  const nights = useMemo(() => {
    if (!checkIn || !checkOut) return 1;
    const start = new Date(checkIn).getTime();
    const end = new Date(checkOut).getTime();
    if (isNaN(start) || isNaN(end) || end <= start) return 1;
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24));
  }, [checkIn, checkOut]);

  const selectedRoomsList = useMemo(
    () => rooms.filter((r) => selectedRoomIds.includes(r.id)),
    [rooms, selectedRoomIds]
  );

  const nightlyTotal = selectedRoomsList.reduce((sum, r) => sum + r.price_per_night, 0);
  const orderTotalPrice = nightlyTotal * nights;

  // Toggle multi-room selection (prevents selecting suites already Occupied for chosen dates)
  const toggleRoomSelection = (roomId: string, status: RoomLiveStatus) => {
    if (status === "occupied") return;
    setErrorMsg("");
    setSelectedRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]
    );
  };

  // Validate required inputs and check whether Hold / Book should unlock
  const hasValidDates = Boolean(checkIn && checkOut && checkOut > checkIn);
  const hasRequiredGuestInfo = Boolean(guestName.trim() && guestNic.trim() && guestPhone.trim());
  const canSubmit = paymentVerified && selectedRoomIds.length > 0 && hasValidDates;

  // Handle either Hold or Book submission
  const handleActionSubmit = (actionType: "hold" | "book") => {
    setErrorMsg("");

    if (!paymentVerified) {
      setErrorMsg("Please check the payment verification box before placing a Hold or Book.");
      return;
    }
    if (!hasValidDates) {
      setErrorMsg("Check-Out date must be after Check-In date.");
      return;
    }
    if (!hasRequiredGuestInfo) {
      setErrorMsg("Please fill Guest Full Name, NIC / Passport, and Phone Number.");
      return;
    }
    if (selectedRoomIds.length === 0) {
      setErrorMsg("Please select at least one room from the mini room cards.");
      return;
    }

    const res = bookManualRoom({
      roomIds: selectedRoomIds,
      guestName,
      guestNic,
      guestPhone,
      guestEmail,
      checkIn,
      checkOut,
      guestsCount: parseInt(guestsCount, 10) || 2,
      specialRequests,
      actionType,
    });

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setCompletedActionType(actionType);
    setCompletedMessage(res.message);
  };

  // Reset form for a fresh booking
  const handleStartAnother = () => {
    setSelectedRoomIds([]);
    setGuestName("");
    setGuestNic("");
    setGuestPhone("");
    setGuestEmail("");
    setSpecialRequests("");
    setPaymentVerified(false);
    setErrorMsg("");
    setCompletedMessage("");
    setCompletedActionType(null);
  };

  const summaryRows = [
    {
      label: "Selected Suites",
      value:
        selectedRoomsList.length > 0
          ? selectedRoomsList.map((r) => r.name).join(" · ")
          : "No room selected",
    },
    { label: "Planned Check-In", value: checkIn || "—" },
    { label: "Planned Check-Out", value: checkOut || "—" },
    { label: "Duration", value: `${nights} ${nights === 1 ? "Night" : "Nights"}` },
    { label: "Nightly Subtotal", value: `${nightlyTotal.toLocaleString()} LKR / night` },
  ];

  return (
    <div className={styles.wrapper} id="front-desk-manual-book-page">
      <Suspense fallback={null}>
        <QueryPrefillSync onPrefill={handleQueryPrefill} />
      </Suspense>

      {/* Top Page Header */}
      <motion.header
        className={styles.topBar}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div>
          <Link href="/front-desk" className={styles.backLink} id="book-page-back-link">
            <ArrowLeft size={15} /> Back to Front Desk Landing
          </Link>
          <h1 className={styles.pageTitle}>Manual Room Booking</h1>
          <p className={styles.pageSubtitle}>
            Select stay dates, choose one or multiple available suites, inspect facilities, and verify payment to Hold or Book.
          </p>
        </div>

        <span className={styles.selectedCountPill} id="book-selected-rooms-pill">
          <BedDouble size={15} />
          {selectedRoomIds.length} {selectedRoomIds.length === 1 ? "Suite Selected" : "Suites Selected"}
        </span>
      </motion.header>

      <AnimatePresence mode="wait">
        {completedMessage ? (
          /* Animated Success View after Hold or Book */
          <motion.section
            key="success-card"
            className={styles.successCard}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            id="book-success-panel"
          >
            <CheckCircle2 size={46} color="#16a34a" style={{ margin: "0 auto 0.85rem" }} />
            <h2 style={{ fontSize: "1.4rem", fontWeight: 700, margin: "0 0 0.5rem", color: "var(--text-primary)" }}>
              {completedActionType === "book" ? "Booking Confirmed!" : "Pending Hold Placed!"}
            </h2>
            <p style={{ color: "var(--text-secondary)", margin: "0 0 1.5rem" }}>{completedMessage}</p>

            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.75rem" }}>
              <Link href="/front-desk" className="btn btn-primary" style={{ textDecoration: "none" }}>
                Back to Front Desk Landing
              </Link>
              {completedActionType === "hold" && (
                <Link href="/front-desk/pending-holds" className="btn btn-secondary" style={{ textDecoration: "none" }}>
                  View Pending Holds Queue
                </Link>
              )}
              <button type="button" onClick={handleStartAnother} className="btn btn-secondary">
                Create Another Booking
              </button>
            </div>
          </motion.section>
        ) : (
          <motion.div
            key="booking-form-flow"
            style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
          >
            {/* STEP 1: Stay Dates & Guest Details */}
            <motion.section
              className={styles.sectionCard}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.05 }}
              aria-label="Stay Dates and Guest Information"
            >
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <span className={styles.sectionStepBadge}>1</span>
                  <Calendar size={18} color="var(--primary-gold)" />
                  Stay Dates & Guest Details
                </h2>
                <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                  {nights} {nights === 1 ? "Night" : "Nights"} Stay
                </span>
              </div>

              <div className={styles.formGrid}>
                <div>
                  <label className="form-label" htmlFor="fd-page-checkin">Check-In Date</label>
                  <input
                    id="fd-page-checkin"
                    type="date"
                    min={todayStr || undefined}
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className={styles.inputField}
                    required
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="fd-page-checkout">Check-Out Date</label>
                  <input
                    id="fd-page-checkout"
                    type="date"
                    min={checkIn || todayStr || undefined}
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className={styles.inputField}
                    required
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="fd-page-guests">Total Guests</label>
                  <input
                    id="fd-page-guests"
                    type="number"
                    min={1}
                    max={20}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(e.target.value)}
                    className={styles.inputField}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="fd-page-guest-name">Guest Full Name *</label>
                  <input
                    id="fd-page-guest-name"
                    type="text"
                    placeholder="e.g. Kamal Perera"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className={styles.inputField}
                    required
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="fd-page-guest-nic">NIC / Passport No. *</label>
                  <input
                    id="fd-page-guest-nic"
                    type="text"
                    placeholder="e.g. 199512304567"
                    value={guestNic}
                    onChange={(e) => setGuestNic(e.target.value)}
                    className={styles.inputField}
                    required
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="fd-page-guest-phone">Phone / WhatsApp *</label>
                  <input
                    id="fd-page-guest-phone"
                    type="tel"
                    placeholder="+94 77 123 4567"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    className={styles.inputField}
                    required
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="fd-page-guest-email">Email Address</label>
                  <input
                    id="fd-page-guest-email"
                    type="email"
                    placeholder="guest@example.com"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    className={styles.inputField}
                  />
                </div>

                <div className={styles.spanTwo}>
                  <label className="form-label" htmlFor="fd-page-requests">Special Requests / Remarks</label>
                  <input
                    id="fd-page-requests"
                    type="text"
                    placeholder="Optional notes, room heater request, transfer remark..."
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    className={styles.inputField}
                  />
                </div>
              </div>
            </motion.section>

            {/* STEP 2: Mini Room Cards with Multi-Select & View Popup */}
            <motion.section
              className={styles.sectionCard}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.12 }}
              aria-label="Select Available Rooms"
            >
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <span className={styles.sectionStepBadge}>2</span>
                  <BedDouble size={18} color="var(--primary-gold)" />
                  Select Suites (Multiple Selection Allowed)
                </h2>
                <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                  Click a card to select/unselect · Use the eye icon to view facilities
                </span>
              </div>

              <div className={styles.miniRoomsGrid}>
                {evaluatedRooms.map(({ room, dateStatus }) => {
                  const isSelected = selectedRoomIds.includes(room.id);
                  const isOccupied = dateStatus === "occupied";

                  return (
                    <motion.article
                      key={room.id}
                      layout
                      whileHover={isOccupied ? undefined : { y: -4 }}
                      whileTap={isOccupied ? undefined : { scale: 0.99 }}
                      transition={{ duration: 0.18 }}
                      onClick={() => toggleRoomSelection(room.id, dateStatus)}
                      className={`${styles.miniCard} ${isSelected ? styles.miniCardSelected : ""} ${
                        isOccupied ? styles.miniCardDisabled : ""
                      }`}
                      id={`book-mini-card-${room.room_number}`}
                    >
                      <div className={styles.miniCardTop}>
                        <div>
                          <h3 className={styles.miniRoomTitle}>{room.name}</h3>
                          <div className={styles.miniRoomMeta}>
                            {room.room_type} · {room.floor} · {room.capacity} Guests
                          </div>
                        </div>

                        {/* View Popup Icon Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewRoomTarget(room);
                          }}
                          className={styles.eyeViewBtn}
                          title={`View ${room.name} details & facilities`}
                          aria-label={`View ${room.name} details`}
                          id={`book-mini-view-${room.room_number}`}
                        >
                          <Eye size={15} />
                        </button>
                      </div>

                      {/* Date Status Pill */}
                      <div>
                        {dateStatus === "available" && (
                          <span className={styles.statusAvail}>Available</span>
                        )}
                        {dateStatus === "pending_hold" && (
                          <span className={styles.statusPending}>
                            <Clock size={11} /> Pending Hold
                          </span>
                        )}
                        {dateStatus === "occupied" && (
                          <span className={styles.statusOccupied}>Occupied for Dates</span>
                        )}
                      </div>

                      {/* Nightly Price & Multi-Select Status Pill */}
                      <div className={styles.miniCardBottom}>
                        <span className={styles.miniPrice}>
                          {room.price_per_night.toLocaleString()} LKR / night
                        </span>
                        <span
                          className={`${styles.selectPill} ${isSelected ? styles.selectPillActive : ""}`}
                        >
                          {isSelected ? (
                            <>
                              <Check size={12} /> Selected
                            </>
                          ) : isOccupied ? (
                            "Unavailable"
                          ) : (
                            "+ Select"
                          )}
                        </span>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </motion.section>

            {/* STEP 3: Payment Details, Order Summary, Verification Checkbox & Hold / Book */}
            <motion.section
              className={styles.sectionCard}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.18 }}
              aria-label="Payment Details and Confirmation"
            >
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <span className={styles.sectionStepBadge}>3</span>
                  <Landmark size={18} color="var(--primary-gold)" />
                  Payment Details & Reservation Action
                </h2>
                <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                  Default Hold Duration: {settings.hold_duration_hours} Hours
                </span>
              </div>

              <div className={styles.paymentLayout}>
                {/* Left Column: Aligned Order Summary */}
                <div className={detailStyles.detailBox} style={{ marginBottom: 0 }}>
                  {summaryRows.map((row) => (
                    <div key={row.label} className={detailStyles.detailRow}>
                      <span className={detailStyles.detailLabel}>{row.label}</span>
                      <span className={detailStyles.detailColon}>:</span>
                      <span className={detailStyles.detailValue}>{row.value}</span>
                    </div>
                  ))}
                  <div className={`${detailStyles.detailRow} ${detailStyles.totalDivider}`}>
                    <span className={detailStyles.detailLabel}>Total Order Amount</span>
                    <span className={detailStyles.detailColon}>:</span>
                    <span className={detailStyles.detailValue}>
                      {orderTotalPrice.toLocaleString()} LKR
                    </span>
                  </div>
                </div>

                {/* Right Column: Official Bank Payment Accounts & Reference Instructions */}
                <div className={styles.bankBox}>
                  <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--text-primary)" }}>
                    Hotel Bank Transfer / Payment Accounts
                  </div>

                  {DEFAULT_BOOKING_SETTINGS.bank_accounts.map((acc) => (
                    <div key={acc.id} className={styles.bankAccountCard}>
                      <div className={styles.bankName}>{acc.bankName}</div>
                      <div className={styles.bankLine}>
                        Account: <strong>{acc.accountNumber}</strong> ({acc.branch} Branch)
                      </div>
                      <div className={styles.bankLine}>Name: {acc.accountName}</div>
                    </div>
                  ))}

                  <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", lineHeight: 1.45 }}>
                    Ensure the guest includes their <strong>NIC ({guestNic || "NIC"})</strong> or{" "}
                    <strong>Phone ({guestPhone || "Phone"})</strong> on the deposit slip / cash receipt.
                  </div>
                </div>
              </div>

              {/* Inline Error Notice */}
              {errorMsg && (
                <div className={styles.alertBannerError} style={{ marginTop: "1rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <AlertTriangle size={16} />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Bottom Verification Checkbox + Frozen-Until-Checked Hold & Book Buttons */}
              <div className={styles.submitStrip}>
                <label
                  htmlFor="fd-book-verify-payment-checkbox"
                  className={`${styles.verifyCheckRow} ${paymentVerified ? styles.verifyCheckRowActive : ""}`}
                >
                  <input
                    id="fd-book-verify-payment-checkbox"
                    type="checkbox"
                    checked={paymentVerified}
                    onChange={(e) => {
                      setPaymentVerified(e.target.checked);
                      setErrorMsg("");
                    }}
                  />
                  <span>Verify received payment / deposit confirmation from guest</span>
                </label>

                <div className={styles.actionButtonsGroup}>
                  <motion.button
                    type="button"
                    whileHover={canSubmit ? { scale: 1.02 } : undefined}
                    whileTap={canSubmit ? { scale: 0.98 } : undefined}
                    disabled={!canSubmit}
                    onClick={() => handleActionSubmit("hold")}
                    className={`btn btn-secondary ${styles.frozenActionBtn}`}
                    title={
                      !paymentVerified
                        ? "Tick payment verification checkbox first"
                        : "Place selected rooms on Pending Hold"
                    }
                    id="fd-book-hold-submit-btn"
                  >
                    <Clock size={15} style={{ marginRight: "0.35rem" }} />
                    Hold
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={canSubmit ? { scale: 1.02 } : undefined}
                    whileTap={canSubmit ? { scale: 0.98 } : undefined}
                    disabled={!canSubmit}
                    onClick={() => handleActionSubmit("book")}
                    className={`btn btn-primary ${styles.frozenActionBtn}`}
                    title={
                      !paymentVerified
                        ? "Tick payment verification checkbox first"
                        : "Confirm booking immediately"
                    }
                    id="fd-book-confirm-submit-btn"
                  >
                    <CheckCircle2 size={15} style={{ marginRight: "0.35rem" }} />
                    Book
                  </motion.button>
                </div>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Suite Details & Facilities View Popup */}
      <RoomDetailsViewModal
        room={viewRoomTarget}
        onClose={() => setViewRoomTarget(null)}
        onOpenManualBook={(room) => {
          setViewRoomTarget(null);
          if (!selectedRoomIds.includes(room.id) && room.live_status !== "occupied") {
            setSelectedRoomIds((prev) => [...prev, room.id]);
          }
        }}
      />
    </div>
  );
}
