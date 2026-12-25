"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BedDouble,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Save,
  ScanLine,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import { getOrderPaymentOverview } from "@/lib/frontDeskCheckout";
import PaymentPromptModal from "@/components/front-desk/PaymentPromptModal";
import styles from "./page.module.css";

/**
 * Dedicated Edit Arrival Page (/front-desk/arrivals/[id]).
 * Lets the reception officer scan/confirm NIC, edit guest count, dates, and rooms,
 * dynamically recalculates booking total & remaining balance, and confirms check-in
 * (with payment verification or "Confirm Without Money" popup).
 */
export default function EditArrivalBookingPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    orders,
    rooms,
    verifyArrivalNic,
    updateArrivalBooking,
    confirmCheckIn,
  } = useFrontDesk();

  const order = orders.find((o) => o.id === params.id);

  // Local draft fields initialized safely without needing an effect override
  const [selectedRoomIdsDraft, setSelectedRoomIdsDraft] = useState<string[] | null>(null);
  const [guestsCountDraft, setGuestsCountDraft] = useState<string | null>(null);
  const [checkInDraft, setCheckInDraft] = useState<string | null>(null);
  const [checkOutDraft, setCheckOutDraft] = useState<string | null>(null);
  const [nicInputDraft, setNicInputDraft] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [paymentChecked, setPaymentChecked] = useState(false);
  const [showPaymentPrompt, setShowPaymentPrompt] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  const selectedRoomIds = selectedRoomIdsDraft ?? order?.room_ids ?? [];
  const guestsCountStr = guestsCountDraft ?? String(order?.guests_count ?? 1);
  const checkIn = checkInDraft ?? order?.check_in ?? "";
  const checkOut = checkOutDraft ?? order?.check_out ?? "";
  const nicValue = nicInputDraft ?? order?.guest_nic ?? "";
  const specialRequests = notesDraft ?? order?.special_requests ?? "";

  const nights = useMemo(() => {
    if (!checkIn || !checkOut) return order?.nights ?? 1;
    const start = new Date(checkIn).getTime();
    const end = new Date(checkOut).getTime();
    if (isNaN(start) || isNaN(end) || end <= start) return 1;
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24));
  }, [checkIn, checkOut, order?.nights]);

  // Evaluate all suites against edited dates while ignoring this reservation itself
  const roomChoices = useMemo(() => {
    return rooms.map((room) => {
      const hasRange = Boolean(checkIn && checkOut && checkOut > checkIn);
      const blockingOrder = orders.find((o) => {
        if (!order || o.id === order.id) return false;
        if (o.status !== "confirmed" && o.status !== "checked_in") return false;
        if (!o.room_ids.includes(room.id)) return false;
        if (hasRange) {
          return o.check_in < checkOut && o.check_out > checkIn;
        }
        return true;
      });
      return {
        room,
        isBlocked: Boolean(blockingOrder),
        blockedByRef: blockingOrder?.booking_reference,
      };
    });
  }, [rooms, orders, order, checkIn, checkOut]);

  if (!order) {
    return (
      <div className={styles.wrapper}>
        <Link href="/front-desk/arrivals" className={styles.backLink}>
          <ArrowLeft size={15} /> Back to Confirmed Arrivals
        </Link>
        <div className={styles.sectionCard}>
          <h1 className={styles.pageTitle}>Arrival Record Not Found</h1>
          <p className={styles.pageSubtitle}>
            No booking matching ID &ldquo;{params.id}&rdquo; exists in the active Front Desk session.
          </p>
        </div>
      </div>
    );
  }

  const chosenSuites = rooms.filter((r) => selectedRoomIds.includes(r.id));
  const newNightlyTotal = chosenSuites.reduce((sum, r) => sum + r.price_per_night, 0);
  const newOrderTotal = newNightlyTotal * nights;
  const priceDelta = newOrderTotal - order.total_price;

  const currentPayment = getOrderPaymentOverview(order);
  const dynamicRemainingDue = Math.max(0, newOrderTotal - currentPayment.paidRoomAmount);
  const willBeSettled = dynamicRemainingDue === 0 && newOrderTotal > 0;

  const toggleRoom = (roomId: string, isBlocked: boolean) => {
    if (isBlocked) return;
    setFeedbackMsg("");
    const exists = selectedRoomIds.includes(roomId);
    const next = exists
      ? selectedRoomIds.filter((id) => id !== roomId)
      : [...selectedRoomIds, roomId];
    setSelectedRoomIdsDraft(next);
  };

  const handleScanVerifyNic = () => {
    const res = verifyArrivalNic(order.id, nicValue);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const validateAndSaveChanges = () => {
    if (selectedRoomIds.length === 0) {
      setFeedbackIsError(true);
      setFeedbackMsg("Please keep at least one room selected.");
      return null;
    }
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setFeedbackIsError(true);
      setFeedbackMsg("Check-Out date must be after Check-In date.");
      return null;
    }
    const parsedGuests = Math.max(1, parseInt(guestsCountStr, 10) || 1);

    const res = updateArrivalBooking(order.id, {
      roomIds: selectedRoomIds,
      guestsCount: parsedGuests,
      checkIn,
      checkOut,
      specialRequests,
    });
    return res;
  };

  const handleSaveOnly = () => {
    const res = validateAndSaveChanges();
    if (!res) return;
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const executeSaveAndCheckIn = (paymentCollected: boolean) => {
    const saveRes = validateAndSaveChanges();
    if (!saveRes || !saveRes.ok) {
      if (saveRes) {
        setFeedbackIsError(true);
        setFeedbackMsg(saveRes.message);
      }
      return;
    }

    const checkInRes = confirmCheckIn(order.id, { paymentCollected });
    setFeedbackIsError(!checkInRes.ok);
    setFeedbackMsg(checkInRes.message);
    if (checkInRes.ok) {
      router.push("/front-desk/arrivals");
    }
  };

  const handleConfirmCheckInClick = () => {
    const checkSave = validateAndSaveChanges();
    if (!checkSave || !checkSave.ok) {
      if (checkSave) {
        setFeedbackIsError(true);
        setFeedbackMsg(checkSave.message);
      }
      return;
    }

    if (willBeSettled || paymentChecked) {
      executeSaveAndCheckIn(true);
      return;
    }

    setShowPaymentPrompt(true);
  };

  return (
    <div className={styles.wrapper} id={`edit-arrival-page-${order.booking_reference}`}>
      {/* Top Bar */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk/arrivals" className={styles.backLink} id="edit-arrival-back-link">
            <ArrowLeft size={15} /> Back to Confirmed Arrivals
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
            <h1 className={styles.pageTitle}>Edit Arrival · {order.guest_name}</h1>
            <span className={styles.refBadge}>{order.booking_reference}</span>
          </div>
          <p className={styles.pageSubtitle}>
            Update guest count, rooms, or dates before check-in. Pricing and payment due update automatically.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
          {willBeSettled ? (
            <span className={styles.settledBadge}>
              <CheckCircle2 size={14} /> Payment Settled
            </span>
          ) : (
            <span className={styles.awaitingPayBadge}>
              <Clock size={14} /> Awaiting Payment ({dynamicRemainingDue.toLocaleString()} LKR)
            </span>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div
          className={styles.feedbackBanner}
          style={
            feedbackIsError
              ? {
                  backgroundColor: "rgba(220, 38, 38, 0.12)",
                  borderColor: "rgba(220, 38, 38, 0.35)",
                  color: "#dc2626",
                }
              : undefined
          }
          role="status"
        >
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

      {/* Section 1: Identity / NIC Verification & Guest Count + Dates */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        aria-label="NIC Verification and Guest Details"
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Users size={18} color="var(--primary-gold)" />
            1. Guest ID Verification, Visitors &amp; Dates
          </h2>
          {order.nic_verified ? (
            <span className={styles.settledBadge}>
              <ShieldCheck size={14} /> NIC Verified
            </span>
          ) : (
            <span className={styles.awaitingPayBadge}>NIC Pending Scan</span>
          )}
        </div>

        <div className={styles.formGrid}>
          <div className={styles.fieldGroup}>
            <label htmlFor="edit-arrival-nic" className="form-label">
              NIC / Passport Number
            </label>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <input
                id="edit-arrival-nic"
                type="text"
                value={nicValue}
                onChange={(e) => setNicInputDraft(e.target.value)}
                className={styles.inputControl}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                onClick={handleScanVerifyNic}
                className="btn btn-secondary"
                style={{ whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.48rem 0.85rem", fontSize: "0.82rem" }}
                id="edit-arrival-scan-nic-btn"
              >
                <ScanLine size={14} /> Scan NIC
              </button>
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-arrival-guests" className="form-label">
              Number of Visitors
            </label>
            <input
              id="edit-arrival-guests"
              type="number"
              min={1}
              max={30}
              value={guestsCountStr}
              onChange={(e) => setGuestsCountDraft(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-arrival-notes" className="form-label">
              Front Desk / Arrival Notes
            </label>
            <input
              id="edit-arrival-notes"
              type="text"
              value={specialRequests}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Optional note or edit reason..."
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-arrival-checkin" className="form-label" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <Calendar size={13} color="var(--primary-gold)" /> Check-In Date
            </label>
            <input
              id="edit-arrival-checkin"
              type="date"
              value={checkIn}
              onChange={(e) => setCheckInDraft(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-arrival-checkout" className="form-label" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <Calendar size={13} color="var(--primary-gold)" /> Check-Out Date
            </label>
            <input
              id="edit-arrival-checkout"
              type="date"
              value={checkOut}
              onChange={(e) => setCheckOutDraft(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup} style={{ justifyContent: "flex-end" }}>
            <div style={{ padding: "0.55rem 0.8rem", borderRadius: "var(--radius-sm)", backgroundColor: "var(--bg-secondary)", border: "1px solid var(--border)", fontSize: "0.86rem", fontWeight: 700 }}>
              Stay Duration: {nights} {nights === 1 ? "Night" : "Nights"}
            </div>
          </div>
        </div>
      </motion.section>

      {/* Section 2: Multi-Room Editor */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.05 }}
        aria-label="Rooms Selection"
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <BedDouble size={18} color="var(--primary-gold)" />
            2. Select Rooms for This Booking ({chosenSuites.length} Selected)
          </h2>
          <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
            Add, swap, or remove rooms — total price recalculates automatically.
          </span>
        </div>

        <div className={styles.roomsGrid}>
          {roomChoices.map(({ room, isBlocked, blockedByRef }) => {
            const isSelected = selectedRoomIds.includes(room.id);
            return (
              <div
                key={room.id}
                onClick={() => toggleRoom(room.id, isBlocked)}
                className={`${styles.roomSelectCard} ${
                  isSelected ? styles.roomSelectCardActive : ""
                } ${isBlocked ? styles.roomSelectCardDisabled : ""}`}
                id={`edit-arrival-room-${room.room_number}`}
              >
                <div>
                  <h3 className={styles.roomTitle}>{room.name}</h3>
                  <div className={styles.roomMeta}>
                    {room.room_type} · {room.floor} · Max {room.capacity} Guests
                  </div>
                </div>

                <div className={styles.roomPriceRow}>
                  <span style={{ color: "var(--primary-gold)" }}>
                    {room.price_per_night.toLocaleString()} LKR/night
                  </span>
                  {isBlocked ? (
                    <span className={styles.pillBlocked}>Booked ({blockedByRef})</span>
                  ) : isSelected ? (
                    <span className={styles.pillIncluded}>
                      <Check size={11} style={{ display: "inline", marginRight: "0.2rem" }} />
                      Selected
                    </span>
                  ) : (
                    <span className={styles.pillAvailable}>+ Add Room</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </motion.section>

      {/* Section 3: Recalculated Pricing, Payment Verification & Check-In Confirmation */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.1 }}
        aria-label="Updated Pricing and Check-In Confirmation"
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <CreditCard size={18} color="var(--primary-gold)" />
            3. Recalculated Price &amp; Check-In Confirmation
          </h2>
        </div>

        <div className={styles.summaryGrid}>
          <div>
            <div className={styles.summaryLabel}>Original Price</div>
            <div className={styles.summaryValue}>{order.total_price.toLocaleString()} LKR</div>
          </div>
          <div>
            <div className={styles.summaryLabel}>
              Updated Total ({chosenSuites.length} Room{chosenSuites.length === 1 ? "" : "s"} × {nights}{" "}
              {nights === 1 ? "Night" : "Nights"})
            </div>
            <div className={styles.summaryValue} style={{ color: "var(--primary-gold)" }} id="edit-arrival-new-total">
              {newOrderTotal.toLocaleString()} LKR
              {priceDelta !== 0 && (
                <span style={{ fontSize: "0.78rem", marginLeft: "0.45rem", color: priceDelta > 0 ? "#b45309" : "#16a34a" }}>
                  ({priceDelta > 0 ? `+${priceDelta.toLocaleString()}` : priceDelta.toLocaleString()} LKR)
                </span>
              )}
            </div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Already Paid</div>
            <div className={styles.summaryValue} style={{ color: "#16a34a" }}>
              {currentPayment.paidRoomAmount.toLocaleString()} LKR
            </div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Remaining Balance</div>
            <div
              className={styles.summaryValue}
              style={{ color: willBeSettled ? "#16a34a" : "#b45309" }}
              id="edit-arrival-remaining-due"
            >
              {dynamicRemainingDue.toLocaleString()} LKR
            </div>
          </div>
        </div>

        <div className={styles.bottomActionBar}>
          <div>
            {willBeSettled ? (
              <span className={styles.settledBadge}>
                <CheckCircle2 size={14} /> Full Payment Settled — Ready to Check In
              </span>
            ) : (
              <label
                htmlFor="edit-arrival-pay-checkbox"
                className={`${styles.verifyCheckboxRow} ${
                  paymentChecked ? styles.verifyCheckboxRowActive : ""
                }`}
              >
                <input
                  id="edit-arrival-pay-checkbox"
                  type="checkbox"
                  checked={paymentChecked}
                  onChange={(e) => setPaymentChecked(e.target.checked)}
                />
                <span>
                  Payment received ({dynamicRemainingDue.toLocaleString()} LKR)
                </span>
              </label>
            )}
          </div>

          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={handleSaveOnly}
              className="btn btn-secondary"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
              id="edit-arrival-save-only-btn"
            >
              <Save size={15} /> Save Changes
            </button>

            <button
              type="button"
              onClick={handleConfirmCheckInClick}
              className="btn btn-primary"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
              id="edit-arrival-save-confirm-btn"
            >
              <CheckCircle2 size={15} /> Save &amp; Confirm Check-In
            </button>
          </div>
        </div>
      </motion.section>

      <PaymentPromptModal
        isOpen={showPaymentPrompt}
        actionLabel="Confirm Check-In"
        guestName={order.guest_name}
        bookingReference={order.booking_reference}
        amountDue={dynamicRemainingDue}
        onCancel={() => setShowPaymentPrompt(false)}
        onConfirmWithoutMoney={() => {
          setShowPaymentPrompt(false);
          executeSaveAndCheckIn(false);
        }}
        onConfirmWithPayment={() => {
          setShowPaymentPrompt(false);
          executeSaveAndCheckIn(true);
        }}
      />
    </div>
  );
}
