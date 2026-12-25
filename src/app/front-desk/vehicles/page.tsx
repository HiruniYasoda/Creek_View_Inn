"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Navigation,
  Pencil,
  Plus,
  ScanLine,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import CustomSelect from "@/components/CustomSelect";
import { useFrontDesk } from "@/context/FrontDeskContext";
import {
  PREVIEW_FLEET_VEHICLES,
  type FrontDeskVehicleRequestItem,
  type VehicleRequestQueueStatus,
} from "@/components/front-desk/frontDeskTypes";
import PaymentPromptModal from "@/components/front-desk/PaymentPromptModal";
import styles from "./page.module.css";

type PendingVehiclePrompt =
  | { kind: "confirm_queue"; item: FrontDeskVehicleRequestItem }
  | { kind: "return_queue"; item: FrontDeskVehicleRequestItem }
  | { kind: "create_confirm"; guestName: string; totalCost: number }
  | null;

/**
 * Front Desk Vehicle Reservations Management Page (/front-desk/vehicles).
 * Supports NIC/License scan, editing via dedicated /front-desk/vehicles/[id],
 * payment settled vs awaiting badges + Confirm Without Money popup,
 * creating new Walk-In or In-House rentals, and dispatching/completing rides.
 */
export default function FrontDeskVehiclesPage() {
  const {
    orders,
    vehicleRequests,
    confirmVehicleRequest,
    dispatchVehicleRequest,
    completeVehicleRequest,
    cancelVehicleRequest,
    verifyVehicleNic,
    createVehicleRequest,
  } = useFrontDesk();

  const [statusTab, setStatusTab] = useState<"all" | VehicleRequestQueueStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  // Per-row payment checkbox map for Awaiting / Active returns
  const [paymentCheckedById, setPaymentCheckedById] = useState<Record<string, boolean>>({});

  // NIC / License Scan modal state
  const [scanTarget, setScanTarget] = useState<FrontDeskVehicleRequestItem | null>(null);
  const [scannedNicValue, setScannedNicValue] = useState("");
  const [scanError, setScanError] = useState("");

  // Full details Eye popup state
  const [viewDetailTarget, setViewDetailTarget] = useState<FrontDeskVehicleRequestItem | null>(null);

  // Book Vehicle Rental modal state
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookCustomerType, setBookCustomerType] = useState<"external_walk_in" | "in_house_booking">(
    "external_walk_in"
  );
  const [selectedStayId, setSelectedStayId] = useState("");
  const [bookName, setBookName] = useState("");
  const [bookNic, setBookNic] = useState("");
  const [bookPhone, setBookPhone] = useState("");
  const [bookVehicleId, setBookVehicleId] = useState(PREVIEW_FLEET_VEHICLES[0]?.id || "");
  const [bookBasis, setBookBasis] = useState<"DAILY" | "HOURLY">("DAILY");
  const [bookDuration, setBookDuration] = useState(1);
  const [bookWithDriver, setBookWithDriver] = useState(true);
  const [bookPickup, setBookPickup] = useState("");
  const [bookReturn, setBookReturn] = useState("");
  const [bookNotes, setBookNotes] = useState("");
  const [bookPaymentChecked, setBookPaymentChecked] = useState(false);
  const [bookFormError, setBookFormError] = useState("");

  // Shared payment prompt popup state
  const [paymentPrompt, setPaymentPrompt] = useState<PendingVehiclePrompt>(null);

  const activeStays = useMemo(
    () => orders.filter((o) => o.status === "confirmed" || o.status === "checked_in"),
    [orders]
  );

  const counts = useMemo(
    () => ({
      all: vehicleRequests.length,
      awaiting: vehicleRequests.filter((v) => v.status === "awaiting").length,
      confirmed: vehicleRequests.filter((v) => v.status === "confirmed").length,
      active: vehicleRequests.filter((v) => v.status === "active").length,
      completed: vehicleRequests.filter((v) => v.status === "completed").length,
    }),
    [vehicleRequests]
  );

  const displayedRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const priorityRank: Record<VehicleRequestQueueStatus, number> = {
      awaiting: 0,
      confirmed: 1,
      active: 2,
      completed: 3,
      cancelled: 4,
    };

    return vehicleRequests
      .filter((item) => {
        if (statusTab !== "all" && item.status !== statusTab) return false;
        if (!q) return true;
        return (
          item.rental_number.toLowerCase().includes(q) ||
          item.customer_name.toLowerCase().includes(q) ||
          item.customer_nic.toLowerCase().includes(q) ||
          item.vehicle_number.toLowerCase().includes(q) ||
          item.model_name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => priorityRank[a.status] - priorityRank[b.status]);
  }, [vehicleRequests, statusTab, searchQuery]);

  const handleAction = (res: { ok: boolean; message: string }) => {
    setFeedbackIsError(!res.ok);
    setFeedbackMsg(res.message);
  };

  // Confirm awaiting vehicle reservation (checks payment gate)
  const handleConfirmVehicleClick = (item: FrontDeskVehicleRequestItem) => {
    if (item.payment_settled || paymentCheckedById[item.id]) {
      handleAction(confirmVehicleRequest(item.id, true));
      return;
    }
    setPaymentPrompt({ kind: "confirm_queue", item });
  };

  // Mark active ride returned (checks payment gate if unpaid)
  const handleCompleteVehicleClick = (item: FrontDeskVehicleRequestItem) => {
    if (item.payment_settled || paymentCheckedById[item.id]) {
      handleAction(completeVehicleRequest(item.id, true));
      return;
    }
    setPaymentPrompt({ kind: "return_queue", item });
  };

  // NIC Scanner modal handlers
  const openScanModal = (item: FrontDeskVehicleRequestItem) => {
    setScanTarget(item);
    setScannedNicValue(item.customer_nic);
    setScanError("");
  };

  const handleVerifyScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanTarget) return;
    const clean = scannedNicValue.trim();
    if (!clean) {
      setScanError("Please enter or scan the renter's NIC / Driving License number.");
      return;
    }
    handleAction(verifyVehicleNic(scanTarget.id, clean));
    setScanTarget(null);
  };

  // Book Vehicle modal live pricing
  const chosenFleet =
    PREVIEW_FLEET_VEHICLES.find((v) => v.id === bookVehicleId) || PREVIEW_FLEET_VEHICLES[0];
  const safeDuration = Math.max(1, bookDuration || 1);
  const baseVehicleCost =
    bookBasis === "DAILY"
      ? chosenFleet.cost_per_day * safeDuration
      : chosenFleet.cost_per_hour * safeDuration;
  const driverFee =
    bookWithDriver && bookBasis === "DAILY"
      ? chosenFleet.driver_fee_per_day * safeDuration
      : bookWithDriver && bookBasis === "HOURLY"
      ? Math.round((chosenFleet.driver_fee_per_day / 8) * safeDuration)
      : 0;
  const estimatedBookCost = baseVehicleCost + driverFee;

  const openBookVehicleModal = () => {
    setBookCustomerType("external_walk_in");
    setSelectedStayId(activeStays[0]?.id || "");
    setBookName("");
    setBookNic("");
    setBookPhone("");
    setBookVehicleId(PREVIEW_FLEET_VEHICLES[0]?.id || "");
    setBookBasis("DAILY");
    setBookDuration(1);
    setBookWithDriver(true);
    setBookPickup("");
    setBookReturn("");
    setBookNotes("");
    setBookPaymentChecked(false);
    setBookFormError("");
    setShowBookModal(true);
  };

  const handleSelectStay = (stayId: string) => {
    setSelectedStayId(stayId);
    const stay = activeStays.find((s) => s.id === stayId);
    if (stay) {
      setBookName(stay.guest_name);
      setBookNic(stay.guest_nic);
      setBookPhone(stay.guest_phone);
    }
  };

  const executeCreateVehicle = (confirmImmediately: boolean, paymentCollected: boolean) => {
    const linkedStay =
      bookCustomerType === "in_house_booking"
        ? activeStays.find((s) => s.id === selectedStayId)
        : undefined;
    const durationUnit =
      bookBasis === "DAILY"
        ? safeDuration === 1
          ? "Day"
          : "Days"
        : safeDuration === 1
        ? "Hour"
        : "Hours";

    const res = createVehicleRequest({
      customer_type: bookCustomerType,
      booking_reference: linkedStay?.booking_reference,
      room_label: linkedStay?.room_labels.join(" & "),
      customer_name: bookName,
      customer_nic: bookNic,
      customer_phone: bookPhone,
      vehicle_number: chosenFleet.vehicle_number,
      model_name: chosenFleet.model_name,
      rental_type: bookBasis,
      duration_label: `${safeDuration} ${durationUnit}`,
      with_driver: bookWithDriver,
      pickup_at: bookPickup.trim() || "2026-12-05 09:00",
      return_at: bookReturn.trim() || "2026-12-05 17:00",
      total_cost: estimatedBookCost,
      notes: bookNotes,
      confirmImmediately,
      paymentCollected,
    });

    handleAction(res);
    setShowBookModal(false);
  };

  const handleBookModalAction = (confirmImmediately: boolean) => {
    setBookFormError("");
    if (!bookName.trim() || !bookNic.trim() || !bookPhone.trim()) {
      setBookFormError("Please enter Customer Name, NIC / Passport, and Phone Number.");
      return;
    }
    if (confirmImmediately && !bookPaymentChecked) {
      setPaymentPrompt({
        kind: "create_confirm",
        guestName: bookName.trim(),
        totalCost: estimatedBookCost,
      });
      return;
    }
    executeCreateVehicle(confirmImmediately, bookPaymentChecked);
  };

  return (
    <div className={styles.wrapper} id="front-desk-vehicles-page">
      {/* Top Bar */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk" className={styles.backLink} id="vehicles-back-to-landing">
            <ArrowLeft size={15} /> Back to Front Desk Landing
          </Link>
          <h1 className={styles.pageTitle}>Vehicle Reservations &amp; Rentals</h1>
          <p className={styles.pageSubtitle}>
            Verify NIC/License, edit vehicle details, confirm with or without payment, dispatch rides, and track returns.
          </p>
        </div>

        <button
          type="button"
          onClick={openBookVehicleModal}
          className="btn btn-primary"
          style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
          id="vehicles-open-book-modal-btn"
        >
          <Plus size={16} /> Book Vehicle Rental
        </button>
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

      {/* Main Vehicle Requests Queue Container */}
      <section className={styles.card} aria-label="Vehicle reservations queue">
        <div className={styles.toolbar}>
          <div className={styles.filterTabs}>
            <button
              type="button"
              onClick={() => setStatusTab("all")}
              className={`${styles.tabBtn} ${statusTab === "all" ? styles.tabBtnActive : ""}`}
              id="veh-tab-all"
            >
              All ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setStatusTab("awaiting")}
              className={`${styles.tabBtn} ${statusTab === "awaiting" ? styles.tabBtnActive : ""}`}
              id="veh-tab-awaiting"
            >
              <Clock size={13} /> Awaiting ({counts.awaiting})
            </button>
            <button
              type="button"
              onClick={() => setStatusTab("confirmed")}
              className={`${styles.tabBtn} ${statusTab === "confirmed" ? styles.tabBtnActive : ""}`}
              id="veh-tab-confirmed"
            >
              Confirmed ({counts.confirmed})
            </button>
            <button
              type="button"
              onClick={() => setStatusTab("active")}
              className={`${styles.tabBtn} ${statusTab === "active" ? styles.tabBtnActive : ""}`}
              id="veh-tab-active"
            >
              Active / Out ({counts.active})
            </button>
            <button
              type="button"
              onClick={() => setStatusTab("completed")}
              className={`${styles.tabBtn} ${statusTab === "completed" ? styles.tabBtnActive : ""}`}
              id="veh-tab-completed"
            >
              Completed ({counts.completed})
            </button>
          </div>

          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Filter by NIC, Plate No., Model, or Ref..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
              id="veh-search-input"
            />
          </div>
        </div>

        {displayedRequests.length === 0 ? (
          <div className={styles.emptyNotice}>
            No vehicle reservations match your selected filter.
          </div>
        ) : (
          <div className={styles.requestsList}>
            {displayedRequests.map((req) => {
              const showPayCheck =
                !req.payment_settled && (req.status === "awaiting" || req.status === "active");
              const isChecked = Boolean(paymentCheckedById[req.id]);

              return (
                <motion.article
                  key={req.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={styles.requestCard}
                  id={`veh-card-${req.rental_number}`}
                >
                  {/* Customer & Quick Verification Column (compact belt) */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem", minWidth: "220px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                      <span className={styles.refBadge}>{req.rental_number}</span>
                      {req.customer_type === "in_house_booking" ? (
                        <span className={styles.typePillInHouse}>
                          In-House · {req.booking_reference}
                        </span>
                      ) : (
                        <span className={styles.typePillExternal}>External Walk-In</span>
                      )}
                    </div>
                    <strong style={{ color: "var(--text-primary)", fontSize: "1rem" }}>
                      {req.customer_name}
                    </strong>

                    <div className={styles.statusBadgesRow}>
                      {req.payment_settled ? (
                        <span className={styles.settledBadge} id={`veh-pay-settled-${req.rental_number}`}>
                          <CheckCircle2 size={12} /> Payment Settled
                        </span>
                      ) : req.status !== "cancelled" ? (
                        <span className={styles.awaitingPayBadge} id={`veh-pay-awaiting-${req.rental_number}`}>
                          <Clock size={12} /> Awaiting Payment
                        </span>
                      ) : null}

                      {req.nic_verified && (
                        <span className={styles.nicVerifiedBadge} id={`veh-nic-verified-${req.rental_number}`}>
                          <ShieldCheck size={12} /> NIC Scanned
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Concise Vehicle & Driver Provided Indicator Column */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.38rem", fontSize: "0.84rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontWeight: 700, color: "var(--text-primary)" }}>
                      <Car size={15} color="var(--primary-gold)" />
                      {req.model_name} ({req.vehicle_number})
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
                      <span className={req.with_driver ? styles.driverGivenPill : styles.driverSelfPill} id={`veh-driver-badge-${req.rental_number}`}>
                        <UserCheck size={12} />
                        {req.with_driver ? "Hotel Driver Given" : "Self-Drive (No Driver)"}
                      </span>
                      <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
                        {req.rental_type} · {req.duration_label.split("(")[0].trim()}
                      </span>
                    </div>
                  </div>

                  {/* Right Actions Column */}
                  <div className={styles.rightActionsColumn}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                      <strong style={{ color: "var(--primary-gold)", fontSize: "0.98rem" }}>
                        {req.total_cost.toLocaleString()} LKR
                      </strong>
                      <span
                        className={
                          req.status === "awaiting"
                            ? styles.statusAwaiting
                            : req.status === "confirmed"
                            ? styles.statusConfirmed
                            : req.status === "active"
                            ? styles.statusActive
                            : req.status === "completed"
                            ? styles.statusCompleted
                            : styles.statusCancelled
                        }
                      >
                        {req.status}
                      </span>
                    </div>

                    {showPayCheck && (
                      <label
                        htmlFor={`veh-pay-check-${req.rental_number}`}
                        className={`${styles.payCheckLabel} ${
                          isChecked ? styles.payCheckLabelChecked : ""
                        }`}
                      >
                        <input
                          id={`veh-pay-check-${req.rental_number}`}
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) =>
                            setPaymentCheckedById((prev) => ({
                              ...prev,
                              [req.id]: e.target.checked,
                            }))
                          }
                        />
                        <span>Payment received ({req.total_cost.toLocaleString()} LKR)</span>
                      </label>
                    )}

                    <div className={styles.actionsRow}>
                      <button
                        type="button"
                        onClick={() => setViewDetailTarget(req)}
                        className={styles.eyeDetailBtn}
                        title="View full vehicle rental details"
                        aria-label={`View full details for ${req.rental_number}`}
                        id={`veh-view-details-${req.rental_number}`}
                      >
                        <Eye size={15} />
                      </button>

                      {req.status !== "cancelled" && req.status !== "completed" && (
                        <button
                          type="button"
                          onClick={() => openScanModal(req)}
                          className="btn btn-secondary"
                          style={{ padding: "0.42rem 0.78rem", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: "0.32rem" }}
                          id={`veh-scan-nic-${req.rental_number}`}
                        >
                          <ScanLine size={14} /> {req.nic_verified ? "Re-Scan NIC" : "Scan NIC"}
                        </button>
                      )}

                      {(req.status === "awaiting" || req.status === "confirmed") && (
                        <Link
                          href={`/front-desk/vehicles/${req.id}`}
                          className="btn btn-secondary"
                          style={{ padding: "0.42rem 0.78rem", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: "0.32rem", textDecoration: "none" }}
                          id={`veh-edit-${req.rental_number}`}
                        >
                          <Pencil size={14} /> Edit
                        </Link>
                      )}

                      {req.status === "awaiting" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleConfirmVehicleClick(req)}
                            className="btn btn-primary"
                            style={{ padding: "0.42rem 0.85rem", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
                            id={`veh-confirm-${req.rental_number}`}
                          >
                            <Check size={14} /> Confirm Vehicle
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction(cancelVehicleRequest(req.id))}
                            className="btn btn-secondary"
                            style={{ padding: "0.42rem 0.75rem", fontSize: "0.78rem", color: "#dc2626" }}
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {req.status === "confirmed" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAction(dispatchVehicleRequest(req.id))}
                            className="btn btn-primary"
                            style={{ padding: "0.42rem 0.85rem", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
                            id={`veh-dispatch-${req.rental_number}`}
                          >
                            <Navigation size={14} /> Dispatch
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction(cancelVehicleRequest(req.id))}
                            className="btn btn-secondary"
                            style={{ padding: "0.42rem 0.75rem", fontSize: "0.78rem", color: "#dc2626" }}
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {req.status === "active" && (
                        <button
                          type="button"
                          onClick={() => handleCompleteVehicleClick(req)}
                          className="btn btn-success"
                          style={{ padding: "0.42rem 0.85rem", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
                          id={`veh-complete-${req.rental_number}`}
                        >
                          <Check size={14} /> Mark Returned
                        </button>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>

      {/* Scan NIC / Driving License Modal */}
      {scanTarget && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true" id="veh-scan-nic-backdrop">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className={styles.modalCard}
            id="veh-scan-nic-modal"
          >
            <div className={styles.modalHeader}>
              <div>
                <h3 style={{ margin: 0, fontSize: "1.06rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <ScanLine size={18} color="var(--primary-gold)" />
                  Scan NIC / Driving License · {scanTarget.rental_number}
                </h3>
                <p style={{ margin: "0.25rem 0 0", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                  Verify {scanTarget.customer_name}&apos;s NIC, Passport, or Driving License before vehicle handover.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScanTarget(null)}
                className={styles.modalCloseBtn}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleVerifyScanSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              <div style={{ fontSize: "0.82rem", padding: "0.65rem 0.85rem", borderRadius: "var(--radius-sm)", backgroundColor: "var(--bg-secondary)", border: "1px solid var(--border)" }}>
                Registered ID: <strong>{scanTarget.customer_nic}</strong>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="veh-scanned-nic-input" className="form-label">
                  Scanned / Verified ID Number
                </label>
                <input
                  id="veh-scanned-nic-input"
                  type="text"
                  value={scannedNicValue}
                  onChange={(e) => {
                    setScannedNicValue(e.target.value);
                    if (scanError) setScanError("");
                  }}
                  className={styles.modalInput}
                  autoFocus
                />
              </div>

              {scanError && (
                <div style={{ fontSize: "0.82rem", color: "#dc2626", fontWeight: 600 }}>
                  {scanError}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
                <button type="button" onClick={() => setScanTarget(null)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" id="veh-scan-nic-save-btn">
                  <ShieldCheck size={15} /> Verify &amp; Mark Scanned
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Book New Vehicle Rental Modal */}
      {showBookModal && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true" id="book-vehicle-modal-backdrop">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className={`${styles.modalCard} ${styles.modalCardWide}`}
            id="book-vehicle-modal"
          >
            <div className={styles.modalHeader}>
              <div>
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <Car size={18} color="var(--primary-gold)" />
                  Book Vehicle Rental
                </h3>
                <p style={{ margin: "0.25rem 0 0", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                  Create an External Walk-In or In-House Guest transport reservation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBookModal(false)}
                className={styles.modalCloseBtn}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className={styles.typeToggleRow}>
              <button
                type="button"
                onClick={() => {
                  setBookCustomerType("external_walk_in");
                  setBookName("");
                  setBookNic("");
                  setBookPhone("");
                }}
                className={`${styles.typeToggleBtn} ${
                  bookCustomerType === "external_walk_in" ? styles.typeToggleBtnActive : ""
                }`}
              >
                External Walk-In Renter
              </button>
              <button
                type="button"
                onClick={() => {
                  setBookCustomerType("in_house_booking");
                  if (activeStays[0]) handleSelectStay(activeStays[0].id);
                }}
                className={`${styles.typeToggleBtn} ${
                  bookCustomerType === "in_house_booking" ? styles.typeToggleBtnActive : ""
                }`}
              >
                In-House Hotel Guest
              </button>
            </div>

            {bookCustomerType === "in_house_booking" && activeStays.length > 0 && (
              <div className={styles.fieldGroup}>
                <label className="form-label">Select In-House / Confirmed Stay</label>
                <CustomSelect
                  compact
                  value={selectedStayId}
                  onChange={handleSelectStay}
                  options={activeStays.map((s) => ({
                    value: s.id,
                    label: `${s.booking_reference} · ${s.guest_name} (${s.room_labels.join(", ")})`,
                  }))}
                  placeholder="Choose booking"
                />
              </div>
            )}

            <div className={styles.modalGrid}>
              <div className={styles.fieldGroup}>
                <label htmlFor="book-veh-name" className="form-label">Customer Full Name *</label>
                <input
                  id="book-veh-name"
                  type="text"
                  value={bookName}
                  onChange={(e) => setBookName(e.target.value)}
                  placeholder="e.g. Ruvindu Gamage"
                  className={styles.modalInput}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="book-veh-nic" className="form-label">NIC / Passport / License *</label>
                <input
                  id="book-veh-nic"
                  type="text"
                  value={bookNic}
                  onChange={(e) => setBookNic(e.target.value)}
                  placeholder="e.g. 931180442V"
                  className={styles.modalInput}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="book-veh-phone" className="form-label">Phone / WhatsApp *</label>
                <input
                  id="book-veh-phone"
                  type="tel"
                  value={bookPhone}
                  onChange={(e) => setBookPhone(e.target.value)}
                  placeholder="+94 77 123 4567"
                  className={styles.modalInput}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="book-veh-fleet" className="form-label">Select Fleet Vehicle</label>
                <CustomSelect
                  compact
                  id="book-veh-fleet"
                  value={bookVehicleId}
                  onChange={setBookVehicleId}
                  options={PREVIEW_FLEET_VEHICLES.map((v) => ({
                    value: v.id,
                    label: `${v.model_name} (${v.vehicle_number})`,
                  }))}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="book-veh-basis" className="form-label">Rental Basis</label>
                <CustomSelect
                  compact
                  id="book-veh-basis"
                  value={bookBasis}
                  onChange={(val) => setBookBasis(val as "DAILY" | "HOURLY")}
                  options={[
                    { value: "DAILY", label: `Daily (${chosenFleet.cost_per_day.toLocaleString()} LKR/day)` },
                    { value: "HOURLY", label: `Hourly (${chosenFleet.cost_per_hour.toLocaleString()} LKR/hr)` },
                  ]}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="book-veh-duration" className="form-label">
                  Duration ({bookBasis === "DAILY" ? "Days" : "Hours"})
                </label>
                <input
                  id="book-veh-duration"
                  type="number"
                  min={1}
                  max={30}
                  value={bookDuration}
                  onChange={(e) => setBookDuration(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className={styles.modalInput}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="book-veh-pickup" className="form-label">Pickup Date &amp; Time</label>
                <input
                  id="book-veh-pickup"
                  type="text"
                  value={bookPickup}
                  onChange={(e) => setBookPickup(e.target.value)}
                  placeholder="2026-12-05 09:00"
                  className={styles.modalInput}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="book-veh-return" className="form-label">Return Date &amp; Time</label>
                <input
                  id="book-veh-return"
                  type="text"
                  value={bookReturn}
                  onChange={(e) => setBookReturn(e.target.value)}
                  placeholder="2026-12-05 17:00"
                  className={styles.modalInput}
                />
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.84rem", fontWeight: 600, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={bookWithDriver}
                  onChange={(e) => setBookWithDriver(e.target.checked)}
                />
                With Hotel Driver (+{driverFee.toLocaleString()} LKR)
              </label>

              <div style={{ fontSize: "0.92rem", color: "var(--text-secondary)" }}>
                Total Rental Cost:{" "}
                <strong style={{ color: "var(--primary-gold)", fontSize: "1.08rem" }}>
                  {estimatedBookCost.toLocaleString()} LKR
                </strong>
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="book-veh-notes" className="form-label">Notes / Tour Route</label>
              <input
                id="book-veh-notes"
                type="text"
                value={bookNotes}
                onChange={(e) => setBookNotes(e.target.value)}
                placeholder="Optional pickup point, driving license note, tour route..."
                className={styles.modalInput}
              />
            </div>

            <label
              htmlFor="book-veh-pay-checkbox"
              className={`${styles.payCheckLabel} ${
                bookPaymentChecked ? styles.payCheckLabelChecked : ""
              }`}
              style={{ width: "fit-content" }}
            >
              <input
                id="book-veh-pay-checkbox"
                type="checkbox"
                checked={bookPaymentChecked}
                onChange={(e) => setBookPaymentChecked(e.target.checked)}
              />
              <span>Payment received ({estimatedBookCost.toLocaleString()} LKR)</span>
            </label>

            {bookFormError && (
              <div style={{ fontSize: "0.82rem", color: "#dc2626", fontWeight: 600 }}>
                {bookFormError}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", flexWrap: "wrap" }}>
              <button type="button" onClick={() => setShowBookModal(false)} className="btn btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleBookModalAction(false)}
                className="btn btn-secondary"
                id="book-veh-save-awaiting-btn"
              >
                Save as Awaiting
              </button>
              <button
                type="button"
                onClick={() => handleBookModalAction(true)}
                className="btn btn-primary"
                id="book-veh-confirm-btn"
              >
                <Check size={15} /> Confirm Vehicle
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Full Rental Details Eye Popup Modal */}
      {viewDetailTarget && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true" id="veh-details-modal-backdrop">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className={`${styles.modalCard} ${styles.modalCardWide}`}
            id="veh-details-modal"
          >
            <div className={styles.modalHeader}>
              <div>
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <Car size={18} color="var(--primary-gold)" />
                  Vehicle Rental Details · {viewDetailTarget.rental_number}
                </h3>
                <p style={{ margin: "0.25rem 0 0", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                  Complete renter profile, driver assignment, schedule, and payment status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewDetailTarget(null)}
                className={styles.modalCloseBtn}
                aria-label="Close details modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className={styles.detailBox}>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Customer Name</span>
                <span className={styles.detailColon}>:</span>
                <span className={styles.detailValue}>{viewDetailTarget.customer_name}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Customer Type</span>
                <span className={styles.detailColon}>:</span>
                <span className={styles.detailValue}>
                  {viewDetailTarget.customer_type === "in_house_booking"
                    ? `In-House Hotel Guest (${viewDetailTarget.booking_reference || "—"} · ${viewDetailTarget.room_label || "Suite"})`
                    : "External Walk-In Renter"}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>NIC / License</span>
                <span className={styles.detailColon}>:</span>
                <span className={styles.detailValue}>
                  {viewDetailTarget.customer_nic}{" "}
                  {viewDetailTarget.nic_verified ? "(Scanned & Verified ✓)" : "(Pending Scan)"}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Phone / WhatsApp</span>
                <span className={styles.detailColon}>:</span>
                <span className={styles.detailValue}>{viewDetailTarget.customer_phone}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Vehicle &amp; Plate</span>
                <span className={styles.detailColon}>:</span>
                <span className={styles.detailValue}>
                  {viewDetailTarget.model_name} ({viewDetailTarget.vehicle_number})
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Driver Provided</span>
                <span className={styles.detailColon}>:</span>
                <span
                  className={styles.detailValue}
                  style={{ color: viewDetailTarget.with_driver ? "#16a34a" : "var(--text-primary)" }}
                >
                  {viewDetailTarget.with_driver
                    ? "Yes — Hotel Driver Provided by Creek View Inn"
                    : "No — Self-Drive (Guest Drives Own)"}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Rental Basis</span>
                <span className={styles.detailColon}>:</span>
                <span className={styles.detailValue}>
                  {viewDetailTarget.rental_type} · {viewDetailTarget.duration_label}
                </span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Pickup Schedule</span>
                <span className={styles.detailColon}>:</span>
                <span className={styles.detailValue}>{viewDetailTarget.pickup_at}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Return Schedule</span>
                <span className={styles.detailColon}>:</span>
                <span className={styles.detailValue}>{viewDetailTarget.return_at}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Notes / Remarks</span>
                <span className={styles.detailColon}>:</span>
                <span className={styles.detailValue}>{viewDetailTarget.notes || "None"}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Payment Status</span>
                <span className={styles.detailColon}>:</span>
                <span
                  className={styles.detailValue}
                  style={{ color: viewDetailTarget.payment_settled ? "#16a34a" : "#b45309" }}
                >
                  {viewDetailTarget.payment_settled ? "Payment Settled ✓" : "Awaiting Payment"}
                </span>
              </div>
              <div
                className={styles.detailRow}
                style={{ paddingTop: "0.55rem", marginTop: "0.2rem", borderTop: "1px dashed var(--border)" }}
              >
                <span className={styles.detailLabel} style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                  Total Rental Cost
                </span>
                <span className={styles.detailColon}>:</span>
                <span className={styles.detailValue} style={{ color: "var(--primary-gold)", fontSize: "1.02rem" }}>
                  {viewDetailTarget.total_cost.toLocaleString()} LKR
                </span>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", flexWrap: "wrap" }}>
              {viewDetailTarget.status !== "cancelled" && viewDetailTarget.status !== "completed" && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewDetailTarget;
                    setViewDetailTarget(null);
                    openScanModal(target);
                  }}
                  className="btn btn-secondary"
                >
                  <ScanLine size={14} /> {viewDetailTarget.nic_verified ? "Re-Scan NIC" : "Scan NIC"}
                </button>
              )}
              {(viewDetailTarget.status === "awaiting" || viewDetailTarget.status === "confirmed") && (
                <Link
                  href={`/front-desk/vehicles/${viewDetailTarget.id}`}
                  className="btn btn-secondary"
                  style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
                >
                  <Pencil size={14} /> Edit Rental
                </Link>
              )}
              <button
                type="button"
                onClick={() => setViewDetailTarget(null)}
                className="btn btn-primary"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Mandatory Money Confirmation Prompt if confirming/completing/creating unpaid */}
      <PaymentPromptModal
        isOpen={paymentPrompt !== null}
        actionLabel={
          paymentPrompt?.kind === "return_queue"
            ? "Mark Vehicle Returned"
            : "Confirm Vehicle"
        }
        guestName={
          paymentPrompt?.kind === "create_confirm"
            ? paymentPrompt.guestName
            : paymentPrompt?.item.customer_name || ""
        }
        bookingReference={
          paymentPrompt?.kind === "create_confirm"
            ? chosenFleet.vehicle_number
            : paymentPrompt?.item.rental_number
        }
        amountDue={
          paymentPrompt?.kind === "create_confirm"
            ? paymentPrompt.totalCost
            : paymentPrompt?.item.total_cost ?? 0
        }
        onCancel={() => setPaymentPrompt(null)}
        onConfirmWithoutMoney={() => {
          const current = paymentPrompt;
          setPaymentPrompt(null);
          if (!current) return;
          if (current.kind === "confirm_queue") {
            handleAction(confirmVehicleRequest(current.item.id, false));
          } else if (current.kind === "return_queue") {
            handleAction(completeVehicleRequest(current.item.id, false));
          } else if (current.kind === "create_confirm") {
            executeCreateVehicle(true, false);
          }
        }}
        onConfirmWithPayment={() => {
          const current = paymentPrompt;
          setPaymentPrompt(null);
          if (!current) return;
          if (current.kind === "confirm_queue") {
            handleAction(confirmVehicleRequest(current.item.id, true));
          } else if (current.kind === "return_queue") {
            handleAction(completeVehicleRequest(current.item.id, true));
          } else if (current.kind === "create_confirm") {
            executeCreateVehicle(true, true);
          }
        }}
      />
    </div>
  );
}
