"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BedDouble,
  Car,
  Check,
  Coffee,
  LogOut,
  Plus,
  StickyNote,
  Trash2,
  Utensils,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import {
  PREVIEW_FLEET_VEHICLES,
  PREVIEW_MENU_CATALOG,
} from "@/components/front-desk/frontDeskTypes";
import { computeCheckoutBreakdown } from "@/lib/frontDeskCheckout";
import styles from "./page.module.css";

type MenuMealTab = "Dinner" | "Lunch" | "Breakfast" | "Beverage";

/**
 * Dedicated Stay-In Management Detail Page (/front-desk/check-in/[id]).
 * Lets Front Desk officers:
 * - Pick which room in a multi-room stay receives food orders or vehicles separately
 * - Browse interactive Breakfast / Lunch / Dinner / Beverage menu chart with per-portion pricing
 * - Add vehicle rentals (Hourly / Daily, With Driver option) assigned per room
 * - Save stay notes, inspect live running charges, and jump straight to Finish & Check Out
 */
export default function ManageSingleStayPage() {
  const params = useParams<{ id: string }>();
  const {
    orders,
    rooms,
    addFoodOrderToStay,
    removeFoodOrderFromStay,
    addVehicleToStay,
    removeVehicleFromStay,
    updateStayNotes,
  } = useFrontDesk();

  const order = orders.find((o) => o.id === params.id);

  // Target room selector for separating orders across multi-room stays
  const [selectedRoomLabel, setSelectedRoomLabel] = useState("");
  const activeRoomLabel = useMemo(() => {
    if (!order) return "";
    if (selectedRoomLabel && order.room_labels.includes(selectedRoomLabel)) {
      return selectedRoomLabel;
    }
    return order.room_labels[0] || "Suite";
  }, [order, selectedRoomLabel]);

  // Meal tab & per-menu-item portion/quantity selection state
  const [mealTab, setMealTab] = useState<MenuMealTab>("Dinner");
  const [portionIndexByItem, setPortionIndexByItem] = useState<Record<string, number>>({});
  const [qtyByItem, setQtyByItem] = useState<Record<string, number>>({});

  // Vehicle rental form state
  const [selectedVehicleId, setSelectedVehicleId] = useState(
    PREVIEW_FLEET_VEHICLES[0]?.id || ""
  );
  const [rentalType, setRentalType] = useState<"Hourly" | "Daily">("Daily");
  const [durationCount, setDurationCount] = useState(1);
  const [withDriver, setWithDriver] = useState(true);
  const [pickupAt, setPickupAt] = useState("");
  const [returnAt, setReturnAt] = useState("");

  // Stay notes editor state
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  // Filter static menu chart cleanly by chosen Meal Type (DB-backed later)
  const filteredMenuItems = useMemo(
    () => PREVIEW_MENU_CATALOG.filter((item) => item.meal_category === mealTab),
    [mealTab]
  );

  // Compute live running charges across rooms, food, and vehicles
  const liveBreakdown = useMemo(() => {
    if (!order) return null;
    return computeCheckoutBreakdown(order, rooms, false);
  }, [order, rooms]);

  if (!order || !liveBreakdown) {
    return (
      <div className={styles.wrapper}>
        <Link href="/front-desk/check-in" className={styles.backLink}>
          <ArrowLeft size={15} /> Back to Stay-In Management
        </Link>
        <div className={styles.sectionCard}>
          <h1 className={styles.pageTitle}>Stay Record Not Found</h1>
          <p className={styles.pageSubtitle}>
            No stay matching ID &ldquo;{params.id}&rdquo; exists in the active Front Desk session.
          </p>
        </div>
      </div>
    );
  }

  const chosenFleetVehicle =
    PREVIEW_FLEET_VEHICLES.find((v) => v.id === selectedVehicleId) ||
    PREVIEW_FLEET_VEHICLES[0];

  const safeDuration = Math.max(1, durationCount || 1);
  const baseVehicleCost =
    rentalType === "Daily"
      ? chosenFleetVehicle.cost_per_day * safeDuration
      : chosenFleetVehicle.cost_per_hour * safeDuration;
  const driverFeeTotal =
    withDriver && rentalType === "Daily"
      ? chosenFleetVehicle.driver_fee_per_day * safeDuration
      : withDriver && rentalType === "Hourly"
      ? Math.round((chosenFleetVehicle.driver_fee_per_day / 8) * safeDuration)
      : 0;
  const estimatedVehicleTotal = baseVehicleCost + driverFeeTotal;

  const handleAddMenuFood = (menuItem: (typeof PREVIEW_MENU_CATALOG)[number]) => {
    const pIdx = portionIndexByItem[menuItem.id] ?? 0;
    const chosenPortion = menuItem.portions[pIdx] || menuItem.portions[0];
    const quantity = Math.max(1, qtyByItem[menuItem.id] ?? 1);

    const res = addFoodOrderToStay(order.id, {
      food_code: menuItem.food_code,
      item_name: `${menuItem.name} · ${chosenPortion.label}`,
      meal_category: menuItem.meal_category,
      room_label: activeRoomLabel,
      quantity,
      unit_price: chosenPortion.price,
    });
    setFeedbackMsg(res.message);
  };

  const handleAddVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    const durationUnit = rentalType === "Daily" ? (safeDuration === 1 ? "Day" : "Days") : safeDuration === 1 ? "Hour" : "Hours";
    const res = addVehicleToStay(order.id, {
      vehicle_number: chosenFleetVehicle.vehicle_number,
      model_name: chosenFleetVehicle.model_name,
      rental_type: rentalType,
      duration_label: `${safeDuration} ${durationUnit}`,
      with_driver: withDriver,
      pickup_at: pickupAt.trim() || `${order.check_in} 09:00`,
      return_at: returnAt.trim() || `${order.check_in} 17:00`,
      total_cost: estimatedVehicleTotal,
      room_label: activeRoomLabel,
    });
    setFeedbackMsg(res.message);
  };

  const handleSaveNotes = () => {
    const res = updateStayNotes(order.id, notesDraft ?? (order.special_requests || ""));
    setFeedbackMsg(res.message);
  };

  const existingFoodOrders = order.food_orders ?? [];
  const existingVehicles = order.vehicle_reservations ?? [];

  return (
    <div className={styles.wrapper} id={`manage-stay-detail-page-${order.booking_reference}`}>
      {/* Top Bar */}
      <div className={styles.topBar}>
        <div>
          <Link href="/front-desk/check-in" className={styles.backLink} id="manage-stay-back-link">
            <ArrowLeft size={15} /> Back to Stay-In Management
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
            <h1 className={styles.pageTitle}>Manage Stay · {order.guest_name}</h1>
            <span className={styles.refBadge}>{order.booking_reference}</span>
          </div>
          <p className={styles.pageSubtitle}>
            NIC: <strong>{order.guest_nic}</strong> &nbsp;|&nbsp; From {order.check_in} to{" "}
            {order.check_out} ({order.nights} {order.nights === 1 ? "Night" : "Nights"} ·{" "}
            {order.guests_count} Visitors)
          </p>
        </div>

        <div className={styles.topActions}>
          <Link
            href={`/front-desk/check-out/${order.id}`}
            className="btn btn-success"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.45rem",
              textDecoration: "none",
            }}
            id="manage-stay-top-checkout-btn"
          >
            <LogOut size={16} /> Finish &amp; Check Out
          </Link>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div className={styles.feedbackBanner} role="status">
          <span>{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg("")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", fontWeight: 700 }}
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

      {/* Room Selector Bar (Supports adding Food or Vehicles per Suite when multiple rooms are booked) */}
      <section className={styles.roomSelectorCard} aria-label="Target room selection for add-ons">
        <div>
          <div style={{ fontSize: "0.86rem", fontWeight: 700, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.4rem" }}>
            <BedDouble size={16} color="var(--primary-gold)" />
            Adding Services &amp; Orders For Room:
          </div>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
            {order.room_labels.length > 1
              ? "Multiple suites are in this booking — select which suite receives each food order or vehicle."
              : "All food orders and vehicle requests added below charge directly to this suite."}
          </div>
        </div>

        <div className={styles.roomTabsRow}>
          {order.room_labels.map((label) => {
            const isActive = activeRoomLabel === label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setSelectedRoomLabel(label)}
                className={`${styles.roomTabBtn} ${isActive ? styles.roomTabBtnActive : ""}`}
                id={`stay-target-room-${label.replace(/\s+/g, "-").toLowerCase()}`}
              >
                <BedDouble size={14} /> {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 1: Add Food Orders (Breakfast / Lunch / Dinner Menu Chart with Portion Pricing) */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        aria-label="Food ordering menu chart"
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Utensils size={18} color="var(--primary-gold)" />
            1. Add Food &amp; Dining Orders ({activeRoomLabel})
          </h2>
          <span className={styles.roomBadgePill}>Target: {activeRoomLabel}</span>
        </div>

        {/* Meal Type Selector Pills (Dinner / Lunch / Breakfast / Beverage) */}
        <div className={styles.mealTabsRow}>
          <div className={styles.mealPills} role="tablist" aria-label="Select meal category">
            {(["Breakfast", "Lunch", "Dinner", "Beverage"] as MenuMealTab[]).map((meal) => (
              <button
                key={meal}
                type="button"
                role="tab"
                aria-selected={mealTab === meal}
                onClick={() => setMealTab(meal)}
                className={`${styles.mealBtn} ${mealTab === meal ? styles.mealBtnActive : ""}`}
                id={`stay-meal-tab-${meal.toLowerCase()}`}
              >
                {meal === "Beverage" ? <Coffee size={14} /> : <Utensils size={14} />}
                {meal === "Beverage" ? "Beverages" : meal}
              </button>
            ))}
          </div>

          <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
            Available items update from database once connected · Select portion to update unit price
          </span>
        </div>

        {/* Menu Chart: Food Item — Portion — Price — Qty — Add */}
        <div className={styles.tableWrap}>
          <table className={styles.table} id="stay-menu-chart-table">
            <thead>
              <tr>
                <th>Food Item ({mealTab})</th>
                <th>Select Portion</th>
                <th>Portion Price</th>
                <th>Qty</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredMenuItems.map((item) => {
                const selectedPortionIdx = portionIndexByItem[item.id] ?? 0;
                const portion = item.portions[selectedPortionIdx] || item.portions[0];
                const qty = qtyByItem[item.id] ?? 1;

                return (
                  <tr key={item.id} id={`menu-row-${item.food_code}`}>
                    <td>
                      <div style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                        {item.name}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        {item.food_code} · {item.sub_category}
                      </div>
                    </td>

                    <td>
                      <select
                        value={selectedPortionIdx}
                        onChange={(e) =>
                          setPortionIndexByItem((prev) => ({
                            ...prev,
                            [item.id]: Number(e.target.value),
                          }))
                        }
                        className={styles.portionSelect}
                        aria-label={`Select portion for ${item.name}`}
                        id={`menu-portion-${item.food_code}`}
                      >
                        {item.portions.map((p, idx) => (
                          <option key={p.label} value={idx}>
                            {p.label} — {p.price.toLocaleString()} LKR
                          </option>
                        ))}
                      </select>
                    </td>

                    <td style={{ whiteSpace: "nowrap", fontWeight: 700, color: "var(--primary-gold)" }}>
                      {portion.price.toLocaleString()} LKR
                    </td>

                    <td>
                      <input
                        type="number"
                        min={1}
                        max={25}
                        value={qty}
                        onChange={(e) =>
                          setQtyByItem((prev) => ({
                            ...prev,
                            [item.id]: Math.max(1, parseInt(e.target.value, 10) || 1),
                          }))
                        }
                        className={styles.qtyInput}
                        aria-label={`Quantity for ${item.name}`}
                        id={`menu-qty-${item.food_code}`}
                      />
                    </td>

                    <td style={{ whiteSpace: "nowrap" }}>
                      <button
                        type="button"
                        onClick={() => handleAddMenuFood(item)}
                        className="btn btn-primary"
                        style={{
                          padding: "0.4rem 0.85rem",
                          fontSize: "0.78rem",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.35rem",
                        }}
                        id={`menu-add-${item.food_code}`}
                      >
                        <Plus size={14} /> Add to {activeRoomLabel}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Recorded Food Orders List Across This Stay */}
        <div style={{ marginTop: "0.35rem" }}>
          <h3 style={{ margin: "0 0 0.55rem", fontSize: "0.92rem", fontWeight: 700, color: "var(--text-primary)" }}>
            Orders Placed During This Stay ({existingFoodOrders.length})
          </h3>
          {existingFoodOrders.length === 0 ? (
            <div className={styles.emptyNotice}>No food orders recorded yet for this stay.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Room</th>
                    <th>Food &amp; Portion</th>
                    <th>Meal</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Subtotal</th>
                    <th>Ordered At</th>
                    <th>Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {existingFoodOrders.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <span className={styles.roomBadgePill}>{f.room_label}</span>
                      </td>
                      <td>
                        <strong>{f.item_name}</strong>{" "}
                        <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
                          ({f.food_code})
                        </span>
                      </td>
                      <td>{f.meal_category}</td>
                      <td>{f.quantity}</td>
                      <td style={{ whiteSpace: "nowrap" }}>{f.unit_price.toLocaleString()} LKR</td>
                      <td style={{ whiteSpace: "nowrap", fontWeight: 700, color: "var(--primary-gold)" }}>
                        {(f.quantity * f.unit_price).toLocaleString()} LKR
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: "0.76rem", color: "var(--text-muted)" }}>
                        {f.ordered_at}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => {
                            const res = removeFoodOrderFromStay(order.id, f.id);
                            setFeedbackMsg(res.message);
                          }}
                          className={styles.removeIconBtn}
                          title="Remove food item"
                          aria-label={`Remove ${f.item_name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </motion.section>

      {/* Section 2: Add Vehicle Reservations to Stay (Attached by Room) */}
      <motion.section
        className={styles.sectionCard}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.05 }}
        aria-label="Add vehicle rental to stay"
      >
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Car size={18} color="var(--primary-gold)" />
            2. Attach Vehicle Rental to Stay ({activeRoomLabel})
          </h2>
          <span className={styles.roomBadgePill}>Assigned: {activeRoomLabel}</span>
        </div>

        <form onSubmit={handleAddVehicle} className={styles.vehicleFormGrid}>
          <div className={styles.fieldGroup}>
            <label htmlFor="stay-veh-select" className="form-label">Select Fleet Vehicle</label>
            <select
              id="stay-veh-select"
              value={selectedVehicleId}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className={styles.inputControl}
            >
              {PREVIEW_FLEET_VEHICLES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.model_name} ({v.vehicle_number}) — {v.cost_per_day.toLocaleString()} LKR/day
                </option>
              ))}
            </select>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="stay-veh-type" className="form-label">Rental Basis</label>
            <select
              id="stay-veh-type"
              value={rentalType}
              onChange={(e) => setRentalType(e.target.value as "Hourly" | "Daily")}
              className={styles.inputControl}
            >
              <option value="Daily">
                Daily ({chosenFleetVehicle.cost_per_day.toLocaleString()} LKR/day)
              </option>
              <option value="Hourly">
                Hourly ({chosenFleetVehicle.cost_per_hour.toLocaleString()} LKR/hr)
              </option>
            </select>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="stay-veh-duration" className="form-label">
              Duration ({rentalType === "Daily" ? "Days" : "Hours"})
            </label>
            <input
              id="stay-veh-duration"
              type="number"
              min={1}
              max={30}
              value={durationCount}
              onChange={(e) => setDurationCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="stay-veh-pickup" className="form-label">Pickup Date &amp; Time</label>
            <input
              id="stay-veh-pickup"
              type="text"
              placeholder={`${order.check_in} 09:00`}
              value={pickupAt}
              onChange={(e) => setPickupAt(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="stay-veh-return" className="form-label">Return Date &amp; Time</label>
            <input
              id="stay-veh-return"
              type="text"
              placeholder={`${order.check_in} 17:00`}
              value={returnAt}
              onChange={(e) => setReturnAt(e.target.value)}
              className={styles.inputControl}
            />
          </div>

          <div className={styles.fieldGroup} style={{ justifyContent: "flex-end" }}>
            <label
              htmlFor="stay-veh-driver"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.52rem 0.75rem",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border)",
                backgroundColor: "var(--bg-card)",
                fontSize: "0.82rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <input
                id="stay-veh-driver"
                type="checkbox"
                checked={withDriver}
                onChange={(e) => setWithDriver(e.target.checked)}
              />
              With Hotel Driver (+{driverFeeTotal.toLocaleString()} LKR)
            </label>
          </div>

          <div className={styles.vehicleFooterRow}>
            <div style={{ fontSize: "0.88rem", color: "var(--text-secondary)" }}>
              Estimated Transport Charge:{" "}
              <strong style={{ color: "var(--primary-gold)", fontSize: "1rem" }}>
                {estimatedVehicleTotal.toLocaleString()} LKR
              </strong>{" "}
              <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                (Assigned to {activeRoomLabel})
              </span>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.5rem 1rem", fontSize: "0.84rem" }}
              id="stay-veh-add-btn"
            >
              <Plus size={15} /> Add Vehicle to {activeRoomLabel}
            </button>
          </div>
        </form>

        {/* Recorded Vehicle Rentals List */}
        <div>
          <h3 style={{ margin: "0 0 0.55rem", fontSize: "0.92rem", fontWeight: 700, color: "var(--text-primary)" }}>
            Vehicles Attached to This Stay ({existingVehicles.length})
          </h3>
          {existingVehicles.length === 0 ? (
            <div className={styles.emptyNotice}>No vehicle rentals added to this stay yet.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Room</th>
                    <th>Model &amp; Plate</th>
                    <th>Duration &amp; Driver</th>
                    <th>Schedule</th>
                    <th>Cost</th>
                    <th>Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {existingVehicles.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <span className={styles.roomBadgePill}>
                          {v.room_label || order.room_labels.join(", ")}
                        </span>
                      </td>
                      <td>
                        <strong>{v.model_name}</strong> ({v.vehicle_number})
                      </td>
                      <td>
                        {v.rental_type} · {v.duration_label} ({v.with_driver ? "With Driver" : "Self-Drive"})
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: "0.78rem" }}>
                        From {v.pickup_at} to {v.return_at}
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontWeight: 700, color: "var(--primary-gold)" }}>
                        {v.total_cost.toLocaleString()} LKR
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => {
                            const res = removeVehicleFromStay(order.id, v.id);
                            setFeedbackMsg(res.message);
                          }}
                          className={styles.removeIconBtn}
                          title="Remove vehicle rental"
                          aria-label={`Remove ${v.model_name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </motion.section>

      {/* Section 3: In-House Notes + Live Running Bill + Finish & Check Out */}
      <section className={styles.sectionCard} aria-label="Stay notes and finish check-out">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <StickyNote size={18} color="var(--primary-gold)" />
            3. Stay Notes &amp; Running Account
          </h2>
        </div>

        <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="text"
            value={notesDraft ?? (order.special_requests || "")}
            onChange={(e) => setNotesDraft(e.target.value)}
            placeholder="Special requests, extra pillow, heater, or late departure note..."
            className={styles.inputControl}
            style={{ flex: 1, minWidth: "240px" }}
            id="stay-notes-input"
          />
          <button
            type="button"
            onClick={handleSaveNotes}
            className="btn btn-secondary"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.48rem 0.95rem", fontSize: "0.82rem" }}
            id="stay-save-notes-btn"
          >
            <Check size={14} /> Save Note
          </button>
        </div>

        <div className={styles.finishStrip}>
          <div className={styles.summaryStatsRow}>
            <div>
              <div className={styles.summaryBlockLabel}>Rooms Base</div>
              <div className={styles.summaryBlockValue}>
                {liveBreakdown.roomsTotal.toLocaleString()} LKR
              </div>
            </div>
            <div>
              <div className={styles.summaryBlockLabel}>Food Orders</div>
              <div className={styles.summaryBlockValue}>
                {liveBreakdown.foodTotal.toLocaleString()} LKR
              </div>
            </div>
            <div>
              <div className={styles.summaryBlockLabel}>Vehicle Rentals</div>
              <div className={styles.summaryBlockValue}>
                {liveBreakdown.vehicleTotal.toLocaleString()} LKR
              </div>
            </div>
            <div>
              <div className={styles.summaryBlockLabel}>Already Paid</div>
              <div className={styles.summaryBlockValue} style={{ color: "#16a34a" }}>
                - {liveBreakdown.alreadyPaidTotal.toLocaleString()} LKR
              </div>
            </div>
            <div>
              <div className={styles.summaryBlockLabel}>Running Balance</div>
              <div className={styles.summaryBlockValue} style={{ color: "var(--primary-gold)", fontSize: "1.12rem" }}>
                {liveBreakdown.netPayableAtCheckout.toLocaleString()} LKR
              </div>
            </div>
          </div>

          <Link
            href={`/front-desk/check-out/${order.id}`}
            className="btn btn-success"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              textDecoration: "none",
              padding: "0.7rem 1.35rem",
              fontSize: "0.9rem",
            }}
            id="manage-stay-finish-checkout-btn"
          >
            <LogOut size={16} /> Finish Stay &amp; Check Out
          </Link>
        </div>
      </section>
    </div>
  );
}
