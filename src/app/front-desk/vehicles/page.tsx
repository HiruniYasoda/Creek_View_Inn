"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Car,
  Check,
  Clock,
  Navigation,
  Search,
  X,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import type { VehicleRequestQueueStatus } from "@/components/front-desk/frontDeskTypes";
import styles from "./page.module.css";

/**
 * Front Desk Vehicle Reservations Management Page (/front-desk/vehicles).
 * Supports reviewing awaiting requests, confirming vehicles, dispatching,
 * completing returns, and cancelling requests for both in-house & walk-in renters.
 */
export default function FrontDeskVehiclesPage() {
  const {
    vehicleRequests,
    confirmVehicleRequest,
    dispatchVehicleRequest,
    completeVehicleRequest,
    cancelVehicleRequest,
  } = useFrontDesk();

  const [statusTab, setStatusTab] = useState<"all" | VehicleRequestQueueStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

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
            Review awaiting transport reservations, confirm fleet dispatches, and track active hotel &amp; walk-in rentals.
          </p>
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
            {displayedRequests.map((req) => (
              <motion.article
                key={req.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={styles.requestCard}
                id={`veh-card-${req.rental_number}`}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", minWidth: "240px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                    <span className={styles.refBadge}>{req.rental_number}</span>
                    {req.customer_type === "in_house_booking" ? (
                      <span className={styles.typePillInHouse}>
                        In-House · {req.booking_reference} ({req.room_label})
                      </span>
                    ) : (
                      <span className={styles.typePillExternal}>External Walk-In</span>
                    )}
                  </div>
                  <strong style={{ color: "var(--text-primary)", fontSize: "1rem" }}>
                    {req.customer_name}
                  </strong>
                  <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    NIC: {req.customer_nic} · {req.customer_phone}
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.84rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontWeight: 700, color: "var(--text-primary)" }}>
                    <Car size={15} color="var(--primary-gold)" />
                    {req.model_name} ({req.vehicle_number})
                  </div>
                  <div style={{ color: "var(--text-secondary)" }}>
                    {req.rental_type} · {req.duration_label} · {req.with_driver ? "With Driver" : "Self-Drive"}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    From {req.pickup_at} to {req.return_at}
                  </div>
                  {req.notes && (
                    <div style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                      Note: {req.notes}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.55rem" }}>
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

                  <div className={styles.actionsRow}>
                    {req.status === "awaiting" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleAction(confirmVehicleRequest(req.id))}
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
                        onClick={() => handleAction(completeVehicleRequest(req.id))}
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
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
