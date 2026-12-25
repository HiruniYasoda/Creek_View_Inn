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
  Users,
  UserCheck,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import { DEFAULT_BOOKING_SETTINGS } from "@/lib/bookingSettings";
import type { FrontDeskRoomItem, RoomLiveStatus } from "@/components/front-desk/frontDeskTypes";
import { RoomDetailsViewModal } from "@/components/front-desk/RoomInspectModals";
import CustomSelect from "@/components/CustomSelect";
import PaymentPromptModal from "@/components/front-desk/PaymentPromptModal";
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

/**
 * Dedicated Front Desk Multi-Room Manual Booking & Hold Page.
 * Flow:
 * 1. Centered Eye-Catching Date Filter Cards (Check-In, Nights badge, Check-Out, Guests)
 * 2. Live Available Rooms Multi-Select Mini Cards + Eye View Details Popup
 * 3. Separated Guest Details Form
 * 4. Payment Details & Order Summary + Verification Tickbox + Frozen-Until-Checked Hold & Book
 */
export default function FrontDeskManualBookPage() {
  const { rooms, orders, settings, bookManualRoom } = useFrontDesk();

  // Stay dates & guest form state (initialized safely on client mount)
  const [todayStr, setTodayStr] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guestsCount, setGuestsCount] = useState("2");

  // Separated Guest Form fields
  const [guestName, setGuestName] = useState("");
  const [guestNic, setGuestNic] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");

  // Multi-room selection, editable paid/advance amount, payment method, modal inspection, and verification gate
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [paidAmountInput, setPaidAmountInput] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "Card" | "Bank Transfer">("Cash");
  const [viewRoomTarget, setViewRoomTarget] = useState<FrontDeskRoomItem | null>(null);
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [pendingActionType, setPendingActionType] = useState<"hold" | "book" | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [completedMessage, setCompletedMessage] = useState("");
  const [completedActionType, setCompletedActionType] = useState<"hold" | "book" | null>(null);

  // Set default Today -> Tomorrow dates cleanly via client animation frame callback
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      const now = new Date();
      const today = now.toISOString().split("T")[0];
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split("T")[0];

      setTodayStr(today);
      setCheckIn((prev) => prev || today);
      setCheckOut((prev) => prev || tomorrowStr);
    });
    return () => window.cancelAnimationFrame(rafId);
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
        if (
          (o.status !== "pending" && o.status !== "confirmed" && o.status !== "checked_in") ||
          !o.room_ids.includes(room.id)
        ) {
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
      if (overlappingOrders.some((o) => o.status === "confirmed" || o.status === "checked_in")) {
        dateStatus = "occupied";
      } else if (overlappingOrders.some((o) => o.status === "pending")) {
        dateStatus = "pending_hold";
      }

      return { room, dateStatus };
    });
  }, [rooms, orders, checkIn, checkOut]);

  const selectableRooms = useMemo(
    () => evaluatedRooms.filter((r) => r.dateStatus !== "occupied"),
    [evaluatedRooms]
  );

  // Automatically ignore any room that becomes occupied when the officer changes dates
  const activeSelectedRoomIds = useMemo(() => {
    const selectableIds = new Set(selectableRooms.map((r) => r.room.id));
    return selectedRoomIds.filter((id) => selectableIds.has(id));
  }, [selectableRooms, selectedRoomIds]);

  const availCounts = useMemo(
    () => ({
      available: selectableRooms.filter((r) => r.dateStatus === "available").length,
      pending: selectableRooms.filter((r) => r.dateStatus === "pending_hold").length,
    }),
    [selectableRooms]
  );

  // Calculate stay duration and live order total across all selected rooms
  const nights = useMemo(() => {
    if (!checkIn || !checkOut) return 1;
    const start = new Date(checkIn).getTime();
    const end = new Date(checkOut).getTime();
    if (isNaN(start) || isNaN(end) || end <= start) return 1;
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24));
  }, [checkIn, checkOut]);

  const selectedRoomsList = useMemo(
    () => rooms.filter((r) => activeSelectedRoomIds.includes(r.id)),
    [rooms, activeSelectedRoomIds]
  );

  const nightlyTotal = selectedRoomsList.reduce((sum, r) => sum + r.price_per_night, 0);
  const orderTotalPrice = nightlyTotal * nights;
  const halfAdvanceAmount = Math.round(orderTotalPrice * 0.5);
  const parsedPaidAmount =
    paidAmountInput !== null && paidAmountInput.trim() !== ""
      ? Number(paidAmountInput)
      : halfAdvanceAmount;
  const paidAmountValue =
    Number.isFinite(parsedPaidAmount) && parsedPaidAmount >= 0
      ? Math.round(parsedPaidAmount)
      : halfAdvanceAmount;
  const isPaidEdited = paidAmountInput !== null && paidAmountValue !== halfAdvanceAmount;

  // Toggle multi-room selection for available or pending-hold suites
  const toggleRoomSelection = (roomId: string) => {
    setErrorMsg("");
    setSelectedRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]
    );
  };

  // Validate required inputs and check whether Hold / Book should be clickable
  const hasValidDates = Boolean(checkIn && checkOut && checkOut > checkIn);
  const hasRequiredGuestInfo = Boolean(guestName.trim() && guestNic.trim() && guestPhone.trim());
  const canSubmit = activeSelectedRoomIds.length > 0 && hasValidDates;

  const executeSubmission = (
    actionType: "hold" | "book",
    paymentCollected: boolean,
    overrideMethod?: "Cash" | "Card" | "Bank Transfer"
  ) => {
    const res = bookManualRoom({
      roomIds: activeSelectedRoomIds,
      guestName,
      guestNic,
      guestPhone,
      guestEmail,
      checkIn,
      checkOut,
      guestsCount: parseInt(guestsCount, 10) || 2,
      paidAmount: paidAmountValue,
      paymentMethod: overrideMethod || paymentMethod,
      specialRequests,
      actionType,
      paymentCollected,
    });

    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setCompletedActionType(actionType);
    setCompletedMessage(res.message);
  };

  // Handle either Hold or Book submission; prompt for payment if verification box is unchecked
  const handleActionSubmit = (actionType: "hold" | "book") => {
    setErrorMsg("");

    if (!hasValidDates) {
      setErrorMsg("Check-Out date must be after Check-In date.");
      return;
    }
    if (!hasRequiredGuestInfo) {
      setErrorMsg("Please fill Guest Full Name, NIC / Passport, and Phone Number.");
      return;
    }
    if (activeSelectedRoomIds.length === 0) {
      setErrorMsg("Please select at least one room from the available suites.");
      return;
    }

    if (!paymentVerified) {
      setPendingActionType(actionType);
      return;
    }

    executeSubmission(actionType, true);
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
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div>
          <Link href="/front-desk" className={styles.backLink} id="book-page-back-link">
            <ArrowLeft size={15} /> Back to Front Desk Landing
          </Link>
          <h1 className={styles.pageTitle}>Manual Room Booking</h1>
          <p className={styles.pageSubtitle}>
            Choose stay dates first, pick available suites, fill guest details, and verify payment to Hold or Book.
          </p>
        </div>

        <span className={styles.selectedCountPill} id="book-selected-rooms-pill">
          <BedDouble size={15} />
          {activeSelectedRoomIds.length} {activeSelectedRoomIds.length === 1 ? "Suite Selected" : "Suites Selected"}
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
            style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
          >
            {/* Eye-Catching Full-Width Date Selection Spotlight Card */}
            <motion.section
              className={styles.dateSpotlightSection}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.04 }}
              aria-label="Stay Dates Filter"
            >
              <div className={styles.spotlightHeader}>
                <h2 className={styles.spotlightTitle}>Select Stay Dates & Guests</h2>
                <p className={styles.spotlightSub}>
                  Available suites below update immediately as you choose Check-In and Check-Out dates.
                </p>
              </div>

              <div className={styles.dateCardsRow}>
                {/* 1. Check-In Date Card */}
                <div className={styles.datePickerCard}>
                  <label htmlFor="fd-page-checkin" className={styles.dateCardLabel}>
                    <Calendar size={14} /> Check-In Date
                  </label>
                  <input
                    id="fd-page-checkin"
                    type="date"
                    min={todayStr || undefined}
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className={styles.dateCardInput}
                    required
                  />
                </div>

                {/* 2. Check-Out Date Card */}
                <div className={styles.datePickerCard}>
                  <label htmlFor="fd-page-checkout" className={styles.dateCardLabel}>
                    <Calendar size={14} /> Check-Out Date
                  </label>
                  <input
                    id="fd-page-checkout"
                    type="date"
                    min={checkIn || todayStr || undefined}
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className={styles.dateCardInput}
                    required
                  />
                </div>

                {/* 3. Duration Card (No Arrow) */}
                <div className={styles.datePickerCard}>
                  <span className={styles.dateCardLabel}>
                    <Clock size={14} /> Duration
                  </span>
                  <div className={styles.durationValueBox} aria-live="polite" id="fd-page-duration-box">
                    {nights} {nights === 1 ? "day" : "days"}
                  </div>
                </div>

                {/* 4. Guest Count Card */}
                <div className={styles.datePickerCard}>
                  <label htmlFor="fd-page-guests" className={styles.dateCardLabel}>
                    <Users size={14} /> Guest Count
                  </label>
                  <input
                    id="fd-page-guests"
                    type="number"
                    min={1}
                    max={20}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(e.target.value)}
                    className={styles.dateCardInput}
                  />
                </div>
              </div>
            </motion.section>

            {/* Available Rooms Multi-Select Mini Cards + Eye View Popup */}
            <motion.section
              className={styles.sectionCard}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
              aria-label="Select Available Rooms"
            >
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <BedDouble size={18} color="var(--primary-gold)" />
                  Available Rooms for Selected Dates
                </h2>
                <div className={styles.availabilityMetaRow}>
                  <span className={styles.miniCountPill}>{availCounts.available} Available</span>
                  <span className={styles.miniCountPill}>{availCounts.pending} Pending Hold</span>
                </div>
              </div>

              {selectableRooms.length === 0 ? (
                <div
                  style={{
                    padding: "2rem 1rem",
                    textAlign: "center",
                    color: "var(--text-muted)",
                    fontSize: "0.9rem",
                    border: "1px dashed var(--border)",
                    borderRadius: "var(--radius-lg)",
                  }}
                >
                  All suites are already booked for the selected dates. Please choose another date range.
                </div>
              ) : (
                <div className={styles.miniRoomsGrid}>
                  {selectableRooms.map(({ room, dateStatus }) => {
                    const isSelected = activeSelectedRoomIds.includes(room.id);

                    return (
                      <motion.article
                        key={room.id}
                        whileHover={{ y: -4 }}
                        whileTap={{ scale: 0.99 }}
                        transition={{ duration: 0.18 }}
                        onClick={() => toggleRoomSelection(room.id)}
                        className={`${styles.miniCard} ${isSelected ? styles.miniCardSelected : ""}`}
                        id={`book-mini-card-${room.room_number}`}
                      >
                        <div className={styles.miniCardTop}>
                          <div>
                            <h3 className={styles.miniRoomTitle}>{room.name}</h3>
                            <div className={styles.miniRoomMeta}>
                              {room.room_type} · {room.floor} · {room.capacity} Guests
                            </div>
                          </div>

                          {/* View Popup Eye Icon Button */}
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

                        <div>
                          {dateStatus === "available" && (
                            <span className={styles.statusAvail}>Available</span>
                          )}
                          {dateStatus === "pending_hold" && (
                            <span className={styles.statusPending}>
                              <Clock size={11} /> Pending Hold
                            </span>
                          )}
                        </div>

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
                            ) : (
                              "+ Select"
                            )}
                          </span>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              )}
            </motion.section>

            {/* STEP 3: Separated Guest Registration Form */}
            <motion.section
              className={styles.sectionCard}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.16 }}
              aria-label="Guest Information Form"
            >
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <UserCheck size={18} color="var(--primary-gold)" />
                  Guest Details
                </h2>
                <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  {selectedRoomsList.length > 0
                    ? `Booking: ${selectedRoomsList.map((r) => r.name).join(", ")}`
                    : "Select suites above"}
                </span>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formField}>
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

                <div className={styles.formField}>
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

                <div className={styles.formField}>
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

                <div className={styles.formField}>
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

                <div className={`${styles.formField} ${styles.spanTwo}`}>
                  <label className="form-label" htmlFor="fd-page-requests">Special Requests / Remarks</label>
                  <input
                    id="fd-page-requests"
                    type="text"
                    placeholder="Optional notes, room heater request, bank slip remark..."
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    className={styles.inputField}
                  />
                </div>
              </div>
            </motion.section>

            {/* STEP 4: Payment Details, Order Summary, Verification Checkbox & Hold / Book */}
            <motion.section
              className={styles.sectionCard}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.22 }}
              aria-label="Payment Details and Confirmation"
            >
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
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
                    <span className={detailStyles.detailLabel}>Total Suite Price</span>
                    <span className={detailStyles.detailColon}>:</span>
                    <span className={detailStyles.detailValue}>
                      {orderTotalPrice.toLocaleString()} LKR
                    </span>
                  </div>

                  <div className={detailStyles.detailRow} style={{ alignItems: "center" }}>
                    <label htmlFor="fd-book-editable-paid-amount" className={detailStyles.detailLabel}>
                      Amount Paid Now
                    </label>
                    <span className={detailStyles.detailColon}>:</span>
                    <div
                      className={detailStyles.detailValue}
                      style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}
                    >
                      <input
                        id="fd-book-editable-paid-amount"
                        type="number"
                        min={0}
                        step={100}
                        value={paidAmountInput ?? String(halfAdvanceAmount)}
                        onChange={(e) => {
                          setPaidAmountInput(e.target.value);
                          setErrorMsg("");
                        }}
                        style={{
                          width: "120px",
                          padding: "0.3rem 0.55rem",
                          borderRadius: "var(--radius-sm)",
                          border: "1px solid var(--primary-gold-border)",
                          backgroundColor: "var(--bg-card)",
                          color: "var(--primary-gold)",
                          fontWeight: 700,
                          fontSize: "0.95rem",
                          fontFamily: "inherit",
                        }}
                        aria-label="Editable payment amount collected in LKR"
                      />
                      <span style={{ fontWeight: 700, color: "var(--primary-gold)" }}>LKR</span>
                      <button
                        type="button"
                        onClick={() => setPaidAmountInput(String(orderTotalPrice))}
                        style={{
                          background: "var(--bg-secondary)",
                          border: "1px solid var(--border)",
                          borderRadius: "999px",
                          padding: "0.18rem 0.55rem",
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          color: "var(--text-primary)",
                          cursor: "pointer",
                        }}
                        id="fd-book-full-amount-btn"
                      >
                        Full ({orderTotalPrice.toLocaleString()})
                      </button>
                      {isPaidEdited && (
                        <button
                          type="button"
                          onClick={() => setPaidAmountInput(null)}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            fontSize: "0.75rem",
                            color: "var(--text-muted)",
                            textDecoration: "underline",
                            cursor: "pointer",
                          }}
                          id="fd-book-reset-paid-btn"
                        >
                          Reset 50% ({halfAdvanceAmount.toLocaleString()})
                        </button>
                      )}
                    </div>
                  </div>

                  <div className={detailStyles.detailRow} style={{ alignItems: "center" }}>
                    <label htmlFor="fd-book-payment-method" className={detailStyles.detailLabel}>
                      Payment Method
                    </label>
                    <span className={detailStyles.detailColon}>:</span>
                    <div className={detailStyles.detailValue} style={{ width: "200px" }}>
                      <CustomSelect
                        compact
                        id="fd-book-payment-method"
                        value={paymentMethod}
                        onChange={(val) =>
                          setPaymentMethod(val as "Cash" | "Card" | "Bank Transfer")
                        }
                        options={[
                          { value: "Cash", label: "Cash at Front Desk" },
                          { value: "Card", label: "Card Terminal" },
                          { value: "Bank Transfer", label: "Bank Transfer" },
                        ]}
                      />
                    </div>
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
                  <span>
                    Verify received payment ({paidAmountValue.toLocaleString()} LKR
                    {paidAmountValue < orderTotalPrice
                      ? ` · Balance ${(orderTotalPrice - paidAmountValue).toLocaleString()} LKR at Check-Out`
                      : ""}
                    )
                  </span>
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
          const isSelectableForDates = selectableRooms.some((r) => r.room.id === room.id);
          if (isSelectableForDates && !selectedRoomIds.includes(room.id)) {
            setSelectedRoomIds((prev) => [...prev, room.id]);
          }
        }}
      />

      {/* Payment Prompt Modal if Hold or Book clicked without ticking verification */}
      <PaymentPromptModal
        isOpen={pendingActionType !== null}
        actionLabel={pendingActionType === "book" ? "Book Room" : "Place Hold"}
        guestName={guestName.trim() || "Walk-In Guest"}
        bookingReference={selectedRoomsList.map((r) => r.name).join(", ")}
        amountDue={paidAmountValue}
        onCancel={() => setPendingActionType(null)}
        onConfirmWithoutMoney={() => {
          const action = pendingActionType;
          setPendingActionType(null);
          if (action) executeSubmission(action, false);
        }}
        onConfirmWithPayment={(chosenMethod) => {
          const action = pendingActionType;
          setPendingActionType(null);
          if (action) executeSubmission(action, true, chosenMethod);
        }}
      />
    </div>
  );
}
