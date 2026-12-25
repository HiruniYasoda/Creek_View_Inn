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
  X,
} from "lucide-react";
import CustomSelect from "@/components/CustomSelect";
import { useFrontDesk } from "@/context/FrontDeskContext";
import {
  PREVIEW_FLEET_VEHICLES,
  PREVIEW_MENU_CATALOG,
  type FrontDeskReservationItem,
} from "@/components/front-desk/frontDeskTypes";
import { computeCheckoutBreakdown } from "@/lib/frontDeskCheckout";
import styles from "./page.module.css";

type MenuMealTab = "Dinner" | "Lunch" | "Breakfast" | "Beverage";

interface RoomStayCardProps {
  order: FrontDeskReservationItem;
  roomLabel: string;
  isFirstRoom: boolean;
  onAddFood: (item: {
    food_code: string;
    item_name: string;
    meal_category: MenuMealTab;
    room_label: string;
    quantity: number;
    unit_price: number;
  }) => void;
  onRemoveFood: (foodId: string) => void;
  onAddVehicle: (vehicle: {
    vehicle_number: string;
    model_name: string;
    rental_type: "Hourly" | "Daily";
    duration_label: string;
    with_driver: boolean;
    pickup_at: string;
    return_at: string;
    total_cost: number;
    room_label: string;
  }) => void;
  onRemoveVehicle: (vehicleId: string) => void;
  onAddAdditionalCharge: (charge: {
    room_label: string;
    reference: string;
    amount: number;
  }) => void;
  onRemoveAdditionalCharge: (chargeId: string) => void;
}

/**
 * Per-room Stay Management Card rendered independently for each suite in the stay.
 * Holds the clean Food Menu Chart (with CustomSelect portion dropdowns), Placed Orders,
 * and Attached Vehicle Rentals scoped specifically to `roomLabel`.
 */
function RoomStayManagementCard({
  order,
  roomLabel,
  isFirstRoom,
  onAddFood,
  onRemoveFood,
  onAddVehicle,
  onRemoveVehicle,
  onAddAdditionalCharge,
  onRemoveAdditionalCharge,
}: RoomStayCardProps) {
  const [mealTab, setMealTab] = useState<MenuMealTab>("Dinner");
  const [portionIndexByItem, setPortionIndexByItem] = useState<Record<string, number>>({});
  const [qtyByItem, setQtyByItem] = useState<Record<string, number>>({});

  // Per-room vehicle add-on form state
  const [selectedVehicleId, setSelectedVehicleId] = useState(
    PREVIEW_FLEET_VEHICLES[0]?.id || ""
  );
  const [rentalType, setRentalType] = useState<"Hourly" | "Daily">("Daily");
  const [durationCount, setDurationCount] = useState(1);
  const [withDriver, setWithDriver] = useState(true);
  const [pickupAt, setPickupAt] = useState("");
  const [returnAt, setReturnAt] = useState("");

  // Per-room modal states (Meals, Vehicle Rental, Additional Price)
  const [showMealsModal, setShowMealsModal] = useState(false);
  const [mealsAddedNotice, setMealsAddedNotice] = useState("");
  const [showVehicleModal, setShowVehicleModal] = useState(false);
  const [showAdditionalModal, setShowAdditionalModal] = useState(false);
  const [additionalRef, setAdditionalRef] = useState("");
  const [additionalAmount, setAdditionalAmount] = useState("");
  const [additionalError, setAdditionalError] = useState("");

  const filteredMenuItems = useMemo(
    () => PREVIEW_MENU_CATALOG.filter((item) => item.meal_category === mealTab),
    [mealTab]
  );

  // Scope food & vehicle lists strictly to this Room Card
  const roomFoodOrders = useMemo(
    () => (order.food_orders ?? []).filter((f) => f.room_label === roomLabel),
    [order.food_orders, roomLabel]
  );

  const roomVehicles = useMemo(
    () =>
      (order.vehicle_reservations ?? []).filter((v) =>
        v.room_label ? v.room_label === roomLabel : isFirstRoom
      ),
    [order.vehicle_reservations, roomLabel, isFirstRoom]
  );

  const roomAdditionalCharges = useMemo(
    () =>
      (order.additional_charges ?? []).filter((c) =>
        c.room_label ? c.room_label === roomLabel : isFirstRoom
      ),
    [order.additional_charges, roomLabel, isFirstRoom]
  );

  const openAdditionalModal = () => {
    setAdditionalRef("");
    setAdditionalAmount("");
    setAdditionalError("");
    setShowAdditionalModal(true);
  };

  const handleSaveAdditionalCharge = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRef = additionalRef.trim();
    const numericAmount = Number(additionalAmount);
    if (!cleanRef) {
      setAdditionalError("Please enter the reference of changes.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setAdditionalError("Please enter a valid price greater than 0 LKR.");
      return;
    }

    onAddAdditionalCharge({
      room_label: roomLabel,
      reference: cleanRef,
      amount: numericAmount,
    });
    setShowAdditionalModal(false);
  };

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

    onAddFood({
      food_code: menuItem.food_code,
      item_name: `${menuItem.name} · ${chosenPortion.label}`,
      meal_category: menuItem.meal_category,
      room_label: roomLabel,
      quantity,
      unit_price: chosenPortion.price,
    });
    setMealsAddedNotice(
      `Added ${quantity} × ${menuItem.name} (${chosenPortion.label}) to ${roomLabel}.`
    );
  };

  const handleAddVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    const durationUnit =
      rentalType === "Daily"
        ? safeDuration === 1
          ? "Day"
          : "Days"
        : safeDuration === 1
        ? "Hour"
        : "Hours";

    onAddVehicle({
      vehicle_number: chosenFleetVehicle.vehicle_number,
      model_name: chosenFleetVehicle.model_name,
      rental_type: rentalType,
      duration_label: `${safeDuration} ${durationUnit}`,
      with_driver: withDriver,
      pickup_at: pickupAt.trim() || `${order.check_in} 09:00`,
      return_at: returnAt.trim() || `${order.check_in} 17:00`,
      total_cost: estimatedVehicleTotal,
      room_label: roomLabel,
    });
    setShowVehicleModal(false);
  };

  const roomSlug = roomLabel.replace(/\s+/g, "-").toLowerCase();

  return (
    <motion.section
      className={styles.sectionCard}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      aria-label={`Manage food and vehicles for ${roomLabel}`}
      id={`stay-room-card-${roomSlug}`}
    >
      {/* Prominent Room Card Header */}
      <div className={styles.roomCardHeader}>
        <h2 className={styles.roomCardTitle}>
          <BedDouble size={22} color="var(--primary-gold)" />
          {roomLabel} · Orders &amp; Services
        </h2>
        <span className={styles.targetRoomBadge} id={`target-room-badge-${roomSlug}`}>
          <BedDouble size={16} /> Target: {roomLabel}
        </span>
      </div>

      {/* Meals & Dining Subsection */}
      <div className={styles.subSectionBlock}>
        {roomFoodOrders.length > 0 && (
          <div>
            <h4 style={{ margin: "0 0 0.5rem", fontSize: "0.9rem", fontWeight: 700, color: "var(--text-primary)" }}>
              Orders Placed ({roomFoodOrders.length})
            </h4>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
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
                  {roomFoodOrders.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <strong>{f.item_name}</strong>
                      </td>
                      <td>{f.meal_category}</td>
                      <td>{f.quantity}</td>
                      <td style={{ whiteSpace: "nowrap" }}>{f.unit_price.toLocaleString()} LKR</td>
                      <td style={{ whiteSpace: "nowrap", fontWeight: 700, color: "var(--primary-gold)" }}>
                        {(f.quantity * f.unit_price).toLocaleString()} LKR
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        {f.ordered_at}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => onRemoveFood(f.id)}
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
          </div>
        )}

        {/* Left Golden Button to Add Meals */}
        <div className={styles.additionalActionRow}>
          <button
            type="button"
            onClick={() => {
              setMealsAddedNotice("");
              setShowMealsModal(true);
            }}
            className="btn btn-primary"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.52rem 1.05rem",
              fontSize: "0.84rem",
            }}
            id={`${roomSlug}-open-meals-modal-btn`}
          >
            <Plus size={15} /> Add Meals
          </button>
        </div>
      </div>

      {/* Vehicle Rental Subsection */}
      <div className={`${styles.subSectionBlock} ${styles.cardInnerDivider}`}>
        {roomVehicles.length > 0 && (
          <div>
            <h4 style={{ margin: "0 0 0.5rem", fontSize: "0.9rem", fontWeight: 700, color: "var(--text-primary)" }}>
              Vehicles Attached ({roomVehicles.length})
            </h4>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Model &amp; Plate</th>
                    <th>Duration &amp; Driver</th>
                    <th>Schedule</th>
                    <th>Cost</th>
                    <th>Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {roomVehicles.map((v) => (
                    <tr key={v.id}>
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
                          onClick={() => onRemoveVehicle(v.id)}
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
          </div>
        )}

        {/* Left Golden Button to Add Vehicle */}
        <div className={styles.additionalActionRow}>
          <button
            type="button"
            onClick={() => setShowVehicleModal(true)}
            className="btn btn-primary"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.52rem 1.05rem",
              fontSize: "0.84rem",
            }}
            id={`${roomSlug}-open-vehicle-modal-btn`}
          >
            <Plus size={15} /> Add Vehicle
          </button>
        </div>
      </div>

      {/* Additional Charges Subsection */}
      <div className={`${styles.subSectionBlock} ${styles.cardInnerDivider}`}>
        {roomAdditionalCharges.length > 0 && (
          <div>
            <h4 style={{ margin: "0 0 0.5rem", fontSize: "0.9rem", fontWeight: 700, color: "var(--text-primary)" }}>
              Additional Charges ({roomAdditionalCharges.length})
            </h4>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Reference of Changes</th>
                    <th>Price</th>
                    <th>Added At</th>
                    <th>Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {roomAdditionalCharges.map((chg) => (
                    <tr key={chg.id}>
                      <td>
                        <strong>{chg.reference}</strong>
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontWeight: 700, color: "var(--primary-gold)" }}>
                        {chg.amount.toLocaleString()} LKR
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                        {chg.added_at}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => onRemoveAdditionalCharge(chg.id)}
                          className={styles.removeIconBtn}
                          title="Remove additional charge"
                          aria-label={`Remove ${chg.reference}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Left Golden Button to Add Additional Price */}
        <div className={styles.additionalActionRow}>
          <button
            type="button"
            onClick={openAdditionalModal}
            className="btn btn-primary"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.52rem 1.05rem",
              fontSize: "0.84rem",
            }}
            id={`${roomSlug}-add-additional-price-btn`}
          >
            <Plus size={15} /> Add Additional Price
          </button>
        </div>
      </div>

      {/* Add Meals Popup Modal */}
      {showMealsModal && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${roomSlug}-meals-modal-title`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className={`${styles.modalCard} ${styles.modalCardWide}`}
          >
            <div className={styles.modalHeader}>
              <div>
                <h3 id={`${roomSlug}-meals-modal-title`} className={styles.modalTitle} style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <Utensils size={17} color="var(--primary-gold)" />
                  Add Meals &amp; Dining · {roomLabel}
                </h3>
                <p className={styles.modalSubtitle}>
                  Select a meal category and portion size to add orders for {roomLabel}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMealsModal(false)}
                className={styles.modalCloseBtn}
                aria-label="Close meals modal"
              >
                <X size={16} />
              </button>
            </div>

            {mealsAddedNotice && (
              <div className={styles.modalSuccess} role="status">
                {mealsAddedNotice}
              </div>
            )}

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
                    id={`stay-${roomSlug}-meal-${meal.toLowerCase()}`}
                  >
                    {meal === "Beverage" ? <Coffee size={14} /> : <Utensils size={14} />}
                    {meal === "Beverage" ? "Beverages" : meal}
                  </button>
                ))}
              </div>
              <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                Select portion to update unit price
              </span>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table} id={`stay-${roomSlug}-menu-table`}>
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
                      <tr key={item.id} id={`${roomSlug}-menu-row-${item.food_code}`}>
                        <td>
                          <div style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                            {item.name}
                          </div>
                        </td>
                        <td>
                          <div className={styles.portionSelectWrap}>
                            <CustomSelect
                              compact
                              value={String(selectedPortionIdx)}
                              onChange={(val) =>
                                setPortionIndexByItem((prev) => ({
                                  ...prev,
                                  [item.id]: Number(val),
                                }))
                              }
                              options={item.portions.map((p, idx) => ({
                                value: String(idx),
                                label: p.label,
                              }))}
                              placeholder="Select portion"
                              id={`${roomSlug}-portion-${item.food_code}`}
                            />
                          </div>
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
                            id={`${roomSlug}-qty-${item.food_code}`}
                          />
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          <button
                            type="button"
                            onClick={() => handleAddMenuFood(item)}
                            className="btn btn-primary"
                            style={{
                              padding: "0.42rem 0.95rem",
                              fontSize: "0.8rem",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.35rem",
                            }}
                            id={`${roomSlug}-add-${item.food_code}`}
                          >
                            <Plus size={14} /> Add
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.modalActions}>
              <button
                type="button"
                onClick={() => setShowMealsModal(false)}
                className="btn btn-secondary"
                style={{ padding: "0.52rem 1.25rem", fontSize: "0.84rem" }}
              >
                Done
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Attach Vehicle Rental Popup Modal */}
      {showVehicleModal && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${roomSlug}-vehicle-modal-title`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className={`${styles.modalCard} ${styles.modalCardMedium}`}
          >
            <div className={styles.modalHeader}>
              <div>
                <h3 id={`${roomSlug}-vehicle-modal-title`} className={styles.modalTitle} style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <Car size={17} color="var(--primary-gold)" />
                  Add Vehicle Rental · {roomLabel}
                </h3>
                <p className={styles.modalSubtitle}>
                  Assign a hotel fleet vehicle rental to {roomLabel}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowVehicleModal(false)}
                className={styles.modalCloseBtn}
                aria-label="Close vehicle modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddVehicle} className={styles.vehicleFormGrid}>
              <div className={styles.fieldGroup}>
                <label htmlFor={`${roomSlug}-veh-select`} className="form-label">Select Fleet Vehicle</label>
                <CustomSelect
                  compact
                  id={`${roomSlug}-veh-select`}
                  value={selectedVehicleId}
                  onChange={(val) => setSelectedVehicleId(val)}
                  options={PREVIEW_FLEET_VEHICLES.map((v) => ({
                    value: v.id,
                    label: `${v.model_name} (${v.vehicle_number})`,
                  }))}
                  placeholder="Choose vehicle"
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor={`${roomSlug}-veh-type`} className="form-label">Rental Basis</label>
                <CustomSelect
                  compact
                  id={`${roomSlug}-veh-type`}
                  value={rentalType}
                  onChange={(val) => setRentalType(val as "Hourly" | "Daily")}
                  options={[
                    {
                      value: "Daily",
                      label: `Daily (${chosenFleetVehicle.cost_per_day.toLocaleString()} LKR/day)`,
                    },
                    {
                      value: "Hourly",
                      label: `Hourly (${chosenFleetVehicle.cost_per_hour.toLocaleString()} LKR/hr)`,
                    },
                  ]}
                  placeholder="Select basis"
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor={`${roomSlug}-veh-duration`} className="form-label">
                  Duration ({rentalType === "Daily" ? "Days" : "Hours"})
                </label>
                <input
                  id={`${roomSlug}-veh-duration`}
                  type="number"
                  min={1}
                  max={30}
                  value={durationCount}
                  onChange={(e) => setDurationCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className={styles.inputControl}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor={`${roomSlug}-veh-pickup`} className="form-label">Pickup Date &amp; Time</label>
                <input
                  id={`${roomSlug}-veh-pickup`}
                  type="text"
                  placeholder={`${order.check_in} 09:00`}
                  value={pickupAt}
                  onChange={(e) => setPickupAt(e.target.value)}
                  className={styles.inputControl}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor={`${roomSlug}-veh-return`} className="form-label">Return Date &amp; Time</label>
                <input
                  id={`${roomSlug}-veh-return`}
                  type="text"
                  placeholder={`${order.check_in} 17:00`}
                  value={returnAt}
                  onChange={(e) => setReturnAt(e.target.value)}
                  className={styles.inputControl}
                />
              </div>

              <div className={styles.fieldGroup} style={{ justifyContent: "flex-end" }}>
                <label
                  htmlFor={`${roomSlug}-veh-driver`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    padding: "0.48rem 0.75rem",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border)",
                    backgroundColor: "var(--bg-card)",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <input
                    id={`${roomSlug}-veh-driver`}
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
                  </strong>
                </div>

                <div style={{ display: "flex", gap: "0.65rem" }}>
                  <button
                    type="button"
                    onClick={() => setShowVehicleModal(false)}
                    className="btn btn-secondary"
                    style={{ padding: "0.48rem 1rem", fontSize: "0.82rem" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.35rem",
                      padding: "0.48rem 1.15rem",
                      fontSize: "0.82rem",
                    }}
                    id={`${roomSlug}-veh-add-btn`}
                  >
                    <Plus size={15} /> Save
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Add Additional Price Popup Modal */}
      {showAdditionalModal && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${roomSlug}-additional-modal-title`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className={styles.modalCard}
          >
            <div className={styles.modalHeader}>
              <div>
                <h3 id={`${roomSlug}-additional-modal-title`} className={styles.modalTitle}>
                  Add Additional Price · {roomLabel}
                </h3>
                <p className={styles.modalSubtitle}>
                  Record extra charges or modifications for this suite before check-out.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdditionalModal(false)}
                className={styles.modalCloseBtn}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveAdditionalCharge} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
              {additionalError && (
                <div className={styles.modalError} role="alert">
                  {additionalError}
                </div>
              )}

              <div className={styles.fieldGroup}>
                <label htmlFor={`${roomSlug}-additional-ref`} className="form-label">
                  Reference of Changes
                </label>
                <input
                  id={`${roomSlug}-additional-ref`}
                  type="text"
                  value={additionalRef}
                  onChange={(e) => {
                    setAdditionalRef(e.target.value);
                    if (additionalError) setAdditionalError("");
                  }}
                  placeholder="e.g., Extra mattress, Mini bar, Room damage, Late checkout"
                  className={styles.inputControl}
                  style={{ width: "100%", boxSizing: "border-box" }}
                  autoFocus
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor={`${roomSlug}-additional-amount`} className="form-label">
                  Price (LKR)
                </label>
                <input
                  id={`${roomSlug}-additional-amount`}
                  type="number"
                  min={1}
                  step="any"
                  value={additionalAmount}
                  onChange={(e) => {
                    setAdditionalAmount(e.target.value);
                    if (additionalError) setAdditionalError("");
                  }}
                  placeholder="e.g., 2500"
                  className={styles.inputControl}
                  style={{ width: "100%", boxSizing: "border-box" }}
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setShowAdditionalModal(false)}
                  className="btn btn-secondary"
                  style={{ padding: "0.52rem 1.05rem", fontSize: "0.84rem" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ padding: "0.52rem 1.25rem", fontSize: "0.84rem" }}
                  id={`${roomSlug}-additional-save-btn`}
                >
                  Save
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </motion.section>
  );
}

/**
 * Dedicated Stay-In Management Detail Page (/front-desk/check-in/[id]).
 * Renders one complete RoomStayManagementCard per suite included in the booking,
 * followed by booking stay notes, running balance, and Finish Stay & Check Out.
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
    addAdditionalChargeToStay,
    removeAdditionalChargeFromStay,
    updateStayNotes,
  } = useFrontDesk();

  const order = orders.find((o) => o.id === params.id);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState("");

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

  const handleSaveNotes = () => {
    const res = updateStayNotes(order.id, notesDraft ?? (order.special_requests || ""));
    setFeedbackMsg(res.message);
  };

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

      {/* One Complete Self-Contained Room Management Card Per Room in the Booking */}
      {order.room_labels.map((roomLabel, idx) => (
        <RoomStayManagementCard
          key={roomLabel}
          order={order}
          roomLabel={roomLabel}
          isFirstRoom={idx === 0}
          onAddFood={(item) => {
            const res = addFoodOrderToStay(order.id, item);
            setFeedbackMsg(res.message);
          }}
          onRemoveFood={(foodId) => {
            const res = removeFoodOrderFromStay(order.id, foodId);
            setFeedbackMsg(res.message);
          }}
          onAddVehicle={(veh) => {
            const res = addVehicleToStay(order.id, veh);
            setFeedbackMsg(res.message);
          }}
          onRemoveVehicle={(vehId) => {
            const res = removeVehicleFromStay(order.id, vehId);
            setFeedbackMsg(res.message);
          }}
          onAddAdditionalCharge={(charge) => {
            const res = addAdditionalChargeToStay(order.id, charge);
            setFeedbackMsg(res.message);
          }}
          onRemoveAdditionalCharge={(chargeId) => {
            const res = removeAdditionalChargeFromStay(order.id, chargeId);
            setFeedbackMsg(res.message);
          }}
        />
      ))}

      {/* Stay Notes & Live Running Balance + Finish & Check Out */}
      <section className={styles.sectionCard} aria-label="Stay notes and finish check-out">
        <div className={styles.roomCardHeader}>
          <h2 className={styles.roomCardTitle} style={{ fontSize: "1.1rem" }}>
            <StickyNote size={18} color="var(--primary-gold)" />
            Stay Notes &amp; Running Account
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
              <div className={styles.summaryBlockLabel}>Additional Charges</div>
              <div className={styles.summaryBlockValue}>
                {liveBreakdown.additionalChargesTotal.toLocaleString()} LKR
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
