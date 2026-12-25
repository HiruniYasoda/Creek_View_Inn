"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Car,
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
import CustomSelect from "@/components/CustomSelect";
import { useFrontDesk } from "@/context/FrontDeskContext";
import { PREVIEW_FLEET_VEHICLES } from "@/components/front-desk/frontDeskTypes";
import PaymentPromptModal from "@/components/front-desk/PaymentPromptModal";
import styles from "./page.module.css";

/**
 * Dedicated Edit Vehicle Reservation Page (/front-desk/vehicles/[id]).
 * Lets officers scan/verify NIC or Driving License, swap vehicle, update basis/duration/driver/schedule,
 * see live recalculated pricing, and Save or Confirm Vehicle (with or without payment popup).
 */
export default function EditVehicleReservationPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    vehicleRequests,
    verifyVehicleNic,
    updateVehicleRequest,
    confirmVehicleRequest,
  } = useFrontDesk();

  const req = vehicleRequests.find((v) => v.id === params.id);

  // Initial draft states cleanly derived on demand
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [nicDraft, setNicDraft] = useState<string | null>(null);
  const [vehicleIdDraft, setVehicleIdDraft] = useState<string | null>(null);
  const [basisDraft, setBasisDraft] = useState<"DAILY" | "HOURLY" | null>(null);
  const [durationDraft, setDurationDraft] = useState<number | null>(null);
  const [withDriverDraft, setWithDriverDraft] = useState<boolean | null>(null);
  const [pickupDraft, setPickupDraft] = useState<string | null>(null);
  const [returnDraft, setReturnDraft] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [paymentChecked, setPaymentChecked] = useState(false);
  const [showPaymentPrompt, setShowPaymentPrompt] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  if (!req) {
    return (
      <div className={styles.wrapper}>
        <Link href="/front-desk/vehicles" className={styles.backLink}>
          <ArrowLeft size={15} /> Back to Vehicle Reservations
        </Link>
        <div className={styles.sectionCard}>
          <h1 className={styles.pageTitle}>Vehicle Reservation Not Found</h1>
          <p className={styles.pageSubtitle}>
            No vehicle rental matching ID &ldquo;{params.id}&rdquo; exists in the active Front Desk session.
          </p>
        </div>
      </div>
    );
  }

  const customerName = nameDraft ?? req.customer_name;
  const customerPhone = phoneDraft ?? req.customer_phone;
  const customerNic = nicDraft ?? req.customer_nic;
  const matchedFleet =
    PREVIEW_FLEET_VEHICLES.find((v) => v.vehicle_number === req.vehicle_number) ||
    PREVIEW_FLEET_VEHICLES[0];
  const selectedVehicleId = vehicleIdDraft ?? matchedFleet.id;
  const chosenFleet =
    PREVIEW_FLEET_VEHICLES.find((v) => v.id === selectedVehicleId) || matchedFleet;

  const rentalType = basisDraft ?? req.rental_type;
  const parsedExistingDuration = Math.max(1, parseInt(req.duration_label, 10) || 1);
  const durationCount = durationDraft ?? parsedExistingDuration;
  const withDriver = withDriverDraft ?? req.with_driver;
  const pickupAt = pickupDraft ?? req.pickup_at;
  const returnAt = returnDraft ?? req.return_at;
  const notes = notesDraft ?? req.notes ?? "";

  const safeDuration = Math.max(1, durationCount || 1);
  const baseCost =
    rentalType === "DAILY"
      ? chosenFleet.cost_per_day * safeDuration
      : chosenFleet.cost_per_hour * safeDuration;
  const driverFee =
    withDriver && rentalType === "DAILY"
      ? chosenFleet.driver_fee_per_day * safeDuration
      : withDriver && rentalType === "HOURLY"
      ? Math.round((chosenFleet.driver_fee_per_day / 8) * safeDuration)
      : 0;
  const updatedTotalCost = baseCost + driverFee;
  const costDelta = updatedTotalCost - req.total_cost;
  const willBeSettled = req.payment_settled === true && updatedTotalCost <= req.total_cost;

  const handleScanNic = () => {
    const res = verifyVehicleNic(req.id, customerNic);
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const buildUpdatePayload = () => {
    const unit =
      rentalType === "DAILY"
        ? safeDuration === 1
          ? "Day"
          : "Days"
        : safeDuration === 1
        ? "Hour"
        : "Hours";
    return {
      customer_name: customerName,
      customer_phone: customerPhone,
      vehicle_number: chosenFleet.vehicle_number,
      model_name: chosenFleet.model_name,
      rental_type: rentalType,
      duration_label: `${safeDuration} ${unit}`,
      with_driver: withDriver,
      pickup_at: pickupAt.trim() || req.pickup_at,
      return_at: returnAt.trim() || req.return_at,
      total_cost: updatedTotalCost,
      notes,
    };
  };

  const handleSaveOnly = () => {
    const res = updateVehicleRequest(req.id, buildUpdatePayload());
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  const executeSaveAndConfirm = (paymentCollected: boolean) => {
    const upd = updateVehicleRequest(req.id, buildUpdatePayload());
    if (!upd.ok) {
      setFeedbackIsError(true);
      setFeedbackMsg(upd.message);
      return;
    }
    const conf = confirmVehicleRequest(req.id, paymentCollected);
    setFeedbackIsError(!conf.ok);
    setFeedbackMsg(conf.message);
    if (conf.ok) {
      router.push("/front-desk/vehicles");
    }
  };

  const handleConfirmClick = () => {
    if (willBeSettled || paymentChecked) {
      executeSaveAndConfirm(true);
      return;
    }
    setShowPaymentPrompt(true);
  };

  return (
    <div className={styles.wrapper} id={`edit-vehicle-page-${req.rental_number}`}>
      {/* Top Bar */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk/vehicles" className={styles.backLink} id="edit-veh-back-link">
            <ArrowLeft size={15} /> Back to Vehicle Reservations
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
            <h1 className={styles.pageTitle}>Edit Rental · {customerName}</h1>
            <span className={styles.refBadge}>{req.rental_number}</span>
          </div>
          <p className={styles.pageSubtitle}>
            Modify renter ID, vehicle selection, duration, or driver option — total cost updates automatically.
          </p>
        </div>

        <div>
          {willBeSettled ? (
            <span className={styles.settledBadge}>
              <CheckCircle2 size={14} /> Payment Settled
            </span>
          ) : (
            <span className={styles.awaitingPayBadge}>
              <Clock size={14} /> Awaiting Payment ({updatedTotalCost.toLocaleString()} LKR)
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

      {/* Section 1: Renter Identity & NIC Scan */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Users size={18} color="var(--primary-gold)" />
            1. Renter Details &amp; NIC / Driving License Verification
          </h2>
          {req.nic_verified ? (
            <span className={styles.settledBadge}>
              <ShieldCheck size={14} /> NIC Verified
            </span>
          ) : (
            <span className={styles.awaitingPayBadge}>NIC Pending Scan</span>
          )}
        </div>

        <div className={styles.formGrid}>
          <div className={styles.fieldGroup}>
            <label htmlFor="edit-veh-name" className="form-label">Renter Full Name</label>
            <input
              id="edit-veh-name"
              type="text"
              value={customerName}
              onChange={(e) => setNameDraft(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-veh-phone" className="form-label">Phone / WhatsApp</label>
            <input
              id="edit-veh-phone"
              type="tel"
              value={customerPhone}
              onChange={(e) => setPhoneDraft(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-veh-nic" className="form-label">NIC / Driving License</label>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <input
                id="edit-veh-nic"
                type="text"
                value={customerNic}
                onChange={(e) => setNicDraft(e.target.value)}
                className={styles.inputControl}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                onClick={handleScanNic}
                className="btn btn-secondary"
                style={{ whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.48rem 0.85rem", fontSize: "0.82rem" }}
                id="edit-veh-scan-nic-btn"
              >
                <ScanLine size={14} /> Scan NIC
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Section 2: Fleet Vehicle, Basis, Duration & Schedule */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.05 }}
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Car size={18} color="var(--primary-gold)" />
            2. Fleet Vehicle, Rental Basis &amp; Schedule
          </h2>
        </div>

        <div className={styles.fleetGrid}>
          {PREVIEW_FLEET_VEHICLES.map((fleet) => {
            const isSelected = fleet.id === chosenFleet.id;
            return (
              <div
                key={fleet.id}
                onClick={() => setVehicleIdDraft(fleet.id)}
                className={`${styles.fleetCard} ${isSelected ? styles.fleetCardActive : ""}`}
                id={`edit-veh-fleet-${fleet.id}`}
              >
                <div>
                  <strong style={{ fontSize: "0.95rem", color: "var(--text-primary)" }}>
                    {fleet.model_name}
                  </strong>
                  <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                    {fleet.vehicle_number} · {fleet.number_of_passengers} Seats
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.78rem", fontWeight: 700 }}>
                  <span style={{ color: "var(--primary-gold)" }}>
                    {fleet.cost_per_day.toLocaleString()} / day
                  </span>
                  {isSelected && (
                    <span style={{ color: "var(--primary-gold)", display: "inline-flex", alignItems: "center", gap: "0.2rem" }}>
                      <Check size={12} /> Selected
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.formGrid}>
          <div className={styles.fieldGroup}>
            <label className="form-label">Rental Basis</label>
            <CustomSelect
              compact
              value={rentalType}
              onChange={(val) => setBasisDraft(val as "DAILY" | "HOURLY")}
              options={[
                { value: "DAILY", label: `Daily (${chosenFleet.cost_per_day.toLocaleString()} LKR/day)` },
                { value: "HOURLY", label: `Hourly (${chosenFleet.cost_per_hour.toLocaleString()} LKR/hr)` },
              ]}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-veh-duration" className="form-label">
              Duration ({rentalType === "DAILY" ? "Days" : "Hours"})
            </label>
            <input
              id="edit-veh-duration"
              type="number"
              min={1}
              max={30}
              value={durationCount}
              onChange={(e) => setDurationDraft(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup} style={{ justifyContent: "flex-end" }}>
            <label
              htmlFor="edit-veh-driver"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.55rem 0.8rem",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border)",
                backgroundColor: "var(--bg-secondary)",
                fontSize: "0.84rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <input
                id="edit-veh-driver"
                type="checkbox"
                checked={withDriver}
                onChange={(e) => setWithDriverDraft(e.target.checked)}
              />
              With Hotel Driver (+{driverFee.toLocaleString()} LKR)
            </label>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-veh-pickup" className="form-label">Pickup Schedule</label>
            <input
              id="edit-veh-pickup"
              type="text"
              value={pickupAt}
              onChange={(e) => setPickupDraft(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-veh-return" className="form-label">Return Schedule</label>
            <input
              id="edit-veh-return"
              type="text"
              value={returnAt}
              onChange={(e) => setReturnDraft(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="edit-veh-notes" className="form-label">Trip / Dispatch Notes</label>
            <input
              id="edit-veh-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotesDraft(e.target.value)}
              className={styles.inputControl}
            />
          </div>
        </div>
      </motion.section>

      {/* Section 3: Recalculated Total & Save / Confirm */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.1 }}
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <CreditCard size={18} color="var(--primary-gold)" />
            3. Recalculated Rental Total &amp; Confirmation
          </h2>
        </div>

        <div className={styles.summaryGrid}>
          <div>
            <div className={styles.summaryLabel}>Original Cost</div>
            <div className={styles.summaryValue}>{req.total_cost.toLocaleString()} LKR</div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Base Rate + Driver Fee</div>
            <div className={styles.summaryValue}>
              {baseCost.toLocaleString()} + {driverFee.toLocaleString()} LKR
            </div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Updated Total Cost</div>
            <div className={styles.summaryValue} style={{ color: "var(--primary-gold)" }} id="edit-veh-updated-total">
              {updatedTotalCost.toLocaleString()} LKR
              {costDelta !== 0 && (
                <span style={{ fontSize: "0.78rem", marginLeft: "0.45rem", color: costDelta > 0 ? "#b45309" : "#16a34a" }}>
                  ({costDelta > 0 ? `+${costDelta.toLocaleString()}` : costDelta.toLocaleString()} LKR)
                </span>
              )}
            </div>
          </div>
        </div>

        <div className={styles.bottomActionBar}>
          <div>
            {willBeSettled ? (
              <span className={styles.settledBadge}>
                <CheckCircle2 size={14} /> Payment Settled
              </span>
            ) : (
              <label
                htmlFor="edit-veh-pay-checkbox"
                className={`${styles.verifyCheckboxRow} ${
                  paymentChecked ? styles.verifyCheckboxRowActive : ""
                }`}
              >
                <input
                  id="edit-veh-pay-checkbox"
                  type="checkbox"
                  checked={paymentChecked}
                  onChange={(e) => setPaymentChecked(e.target.checked)}
                />
                <span>Payment received ({updatedTotalCost.toLocaleString()} LKR)</span>
              </label>
            )}
          </div>

          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={handleSaveOnly}
              className="btn btn-secondary"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
              id="edit-veh-save-only-btn"
            >
              <Save size={15} /> Save Changes
            </button>

            <button
              type="button"
              onClick={handleConfirmClick}
              className="btn btn-primary"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
              id="edit-veh-save-confirm-btn"
            >
              <CheckCircle2 size={15} /> Save &amp; Confirm Vehicle
            </button>
          </div>
        </div>
      </motion.section>

      <PaymentPromptModal
        isOpen={showPaymentPrompt}
        actionLabel="Confirm Vehicle"
        guestName={customerName}
        bookingReference={req.rental_number}
        amountDue={updatedTotalCost}
        onCancel={() => setShowPaymentPrompt(false)}
        onConfirmWithoutMoney={() => {
          setShowPaymentPrompt(false);
          executeSaveAndConfirm(false);
        }}
        onConfirmWithPayment={() => {
          setShowPaymentPrompt(false);
          executeSaveAndConfirm(true);
        }}
      />
    </div>
  );
}
