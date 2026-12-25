"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { supabase } from "@/lib/supabase";
import {
  DEFAULT_FRONT_DESK_SETTINGS,
  PREVIEW_FLEET_VEHICLES,
  PREVIEW_FRONT_DESK_ROOMS,
  PREVIEW_MENU_CATALOG,
  PREVIEW_RESERVATIONS,
  PREVIEW_VEHICLE_REQUESTS,
  findOrderConflicts,
  type CreateVehicleRequestPayload,
  type FrontDeskFleetVehicleItem,
  type FrontDeskMenuCatalogItem,
  type FrontDeskNotificationItem,
  type FrontDeskReservationItem,
  type FrontDeskRoomItem,
  type FrontDeskSettingsPreview,
  type FrontDeskVehicleRequestItem,
  type ManualBookPayload,
} from "@/components/front-desk/frontDeskTypes";

import type { CheckOutSettlementPayload } from "@/lib/frontDeskCheckout";

interface ActionResult {
  ok: boolean;
  message: string;
}

interface FrontDeskContextValue {
  orders: FrontDeskReservationItem[];
  rooms: FrontDeskRoomItem[];
  vehicleRequests: FrontDeskVehicleRequestItem[];
  menuCatalog: FrontDeskMenuCatalogItem[];
  fleetVehicles: FrontDeskFleetVehicleItem[];
  settings: FrontDeskSettingsPreview;
  dbReady: boolean;
  isHydrating: boolean;
  migrationMissingTables: string[];
  refreshFromServer: () => Promise<void>;
  pendingCount: number;
  awaitingVehicleCount: number;
  confirmOrder: (
    orderId: string,
    releaseCompetingIds?: string[],
    paymentCollected?: boolean,
    paidAmount?: number
  ) => ActionResult;
  rejectOrder: (orderId: string) => ActionResult;
  restoreExpiredOrder: (orderId: string) => ActionResult;
  extendOrderHold: (orderId: string, extraHours?: number) => ActionResult;
  bookManualRoom: (payload: ManualBookPayload) => ActionResult;
  verifyArrivalNic: (orderId: string, verifiedNic?: string) => ActionResult;
  updateArrivalBooking: (
    orderId: string,
    payload: {
      roomIds: string[];
      guestsCount: number;
      adultsCount?: number;
      childrenCount?: number;
      checkIn?: string;
      checkOut?: string;
      nicVerified?: boolean;
      specialRequests?: string;
    }
  ) => ActionResult;
  confirmCheckIn: (
    orderId: string,
    options?: { paymentCollected?: boolean }
  ) => ActionResult;
  cancelArrivalOrder: (
    orderId: string,
    reasonType: "guest_cancelled" | "no_show",
    note?: string
  ) => ActionResult;
  checkOutRoom: (roomId: string, paymentCollected?: boolean) => ActionResult;
  checkOutOrder: (orderId: string, settlement: CheckOutSettlementPayload) => ActionResult;
  cancelAllForRoom: (roomId: string) => ActionResult;
  confirmVehicleRequest: (requestId: string, paymentCollected?: boolean) => ActionResult;
  dispatchVehicleRequest: (requestId: string) => ActionResult;
  completeVehicleRequest: (requestId: string, paymentCollected?: boolean) => ActionResult;
  cancelVehicleRequest: (requestId: string) => ActionResult;
  verifyVehicleNic: (requestId: string, verifiedNic?: string) => ActionResult;
  updateVehicleRequest: (
    requestId: string,
    payload: {
      customer_name?: string;
      customer_phone?: string;
      vehicle_number: string;
      model_name: string;
      rental_type: "HOURLY" | "DAILY";
      duration_label: string;
      with_driver: boolean;
      pickup_at: string;
      return_at: string;
      total_cost: number;
      notes?: string;
    }
  ) => ActionResult;
  createVehicleRequest: (payload: CreateVehicleRequestPayload) => ActionResult;
  addFoodOrderToStay: (
    orderId: string,
    item: {
      food_code: string;
      item_name: string;
      meal_category: "Breakfast" | "Lunch" | "Dinner" | "Beverage" | "All Day";
      room_label: string;
      quantity: number;
      unit_price: number;
    }
  ) => ActionResult;
  removeFoodOrderFromStay: (orderId: string, foodId: string) => ActionResult;
  addVehicleToStay: (
    orderId: string,
    vehicle: {
      vehicle_number: string;
      model_name: string;
      rental_type: "Hourly" | "Daily";
      duration_label: string;
      with_driver: boolean;
      pickup_at: string;
      return_at: string;
      total_cost: number;
      room_label?: string;
    }
  ) => ActionResult;
  removeVehicleFromStay: (orderId: string, vehicleId: string) => ActionResult;
  addAdditionalChargeToStay: (
    orderId: string,
    charge: {
      room_label: string;
      reference: string;
      amount: number;
    }
  ) => ActionResult;
  removeAdditionalChargeFromStay: (orderId: string, chargeId: string) => ActionResult;
  updateStayNotes: (orderId: string, notes: string) => ActionResult;
  updateSettings: (next: FrontDeskSettingsPreview) => void;
  notifications: FrontDeskNotificationItem[];
  unreadNotificationCount: number;
  activeToast: FrontDeskNotificationItem | null;
  pushNotification: (
    item: Omit<FrontDeskNotificationItem, "id" | "created_at" | "read">
  ) => void;
  dismissToast: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  simulateWhatsAppBotCommand: (mode: "confirm_success" | "conflict_error") => void;
}

const FrontDeskContext = createContext<FrontDeskContextValue | undefined>(undefined);

/**
 * Shared state provider for the entire Front Desk portal (/front-desk/*).
 * Automatically derives live room availability (Available / Pending Hold / Occupied)
 * from active reservation orders so Confirm, Reject/Cancel, Restore, Book Room, and Check Out
 * immediately reflect across all screens.
 */
const INITIAL_PREVIEW_NOTIFICATIONS: FrontDeskNotificationItem[] = [
  {
    id: "notif-1",
    title: "Delayed Check-In Alert (Past 8:00 PM)",
    message: "CVI-8104 (David Miller · Room 08) passed the 8:00 PM check-in cutoff and has not checked in yet.",
    severity: "warning",
    source: "system",
    booking_reference: "CVI-8104",
    href: "/front-desk/arrivals",
    created_at: "20:05",
    read: false,
  },
  {
    id: "notif-2",
    title: "WhatsApp Bot Hybrid Channel Ready",
    message: "Replies use ✅ emoji reactions on success; errors trigger instant alerts here and on WhatsApp.",
    severity: "whatsapp",
    source: "whatsapp_bot",
    href: "/front-desk/pending-holds",
    created_at: "14:00",
    read: false,
  },
];

export function FrontDeskProvider({ children }: { children: React.ReactNode }) {
  const [baseRooms, setBaseRooms] = useState<FrontDeskRoomItem[]>([]);
  const [orders, setOrders] = useState<FrontDeskReservationItem[]>([]);
  const [vehicleRequests, setVehicleRequests] = useState<FrontDeskVehicleRequestItem[]>([]);
  const [menuCatalog, setMenuCatalog] = useState<FrontDeskMenuCatalogItem[]>([]);
  const [fleetVehicles, setFleetVehicles] = useState<FrontDeskFleetVehicleItem[]>([]);
  const [settings, setSettings] = useState<FrontDeskSettingsPreview>(DEFAULT_FRONT_DESK_SETTINGS);
  const [dbReady, setDbReady] = useState<boolean>(false);
  const [isHydrating, setIsHydrating] = useState<boolean>(true);
  const [migrationMissingTables, setMigrationMissingTables] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<FrontDeskNotificationItem[]>([]);
  const [activeToast, setActiveToast] = useState<FrontDeskNotificationItem | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dbReadyRef = useRef<boolean>(false);
  const realtimeRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    dbReadyRef.current = dbReady;
  }, [dbReady]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (realtimeRefreshTimerRef.current) clearTimeout(realtimeRefreshTimerRef.current);
    };
  }, []);

  const loadPreviewFallback = useCallback(() => {
    setDbReady(false);
    setBaseRooms((prev) => (prev.length > 0 ? prev : PREVIEW_FRONT_DESK_ROOMS));
    setOrders((prev) => (prev.length > 0 ? prev : PREVIEW_RESERVATIONS));
    setVehicleRequests((prev) => (prev.length > 0 ? prev : PREVIEW_VEHICLE_REQUESTS));
    setMenuCatalog((prev) => (prev.length > 0 ? prev : PREVIEW_MENU_CATALOG));
    setFleetVehicles((prev) => (prev.length > 0 ? prev : PREVIEW_FLEET_VEHICLES));
    setNotifications((prev) => (prev.length > 0 ? prev : INITIAL_PREVIEW_NOTIFICATIONS));
  }, []);

  const refreshFromServer = useCallback(async () => {
    try {
      const res = await fetch("/api/front-desk/bootstrap", {
        cache: "no-store",
      });
      if (!res.ok) {
        loadPreviewFallback();
        setIsHydrating(false);
        return;
      }
      const data = await res.json();
      if (!data?.ok) {
        loadPreviewFallback();
        setIsHydrating(false);
        return;
      }

      if (Array.isArray(data.menuCatalog) && data.menuCatalog.length > 0) {
        setMenuCatalog(data.menuCatalog);
      } else {
        setMenuCatalog(PREVIEW_MENU_CATALOG);
      }
      if (Array.isArray(data.fleetVehicles) && data.fleetVehicles.length > 0) {
        setFleetVehicles(data.fleetVehicles);
      } else {
        setFleetVehicles(PREVIEW_FLEET_VEHICLES);
      }
      if (data.settings) {
        setSettings(data.settings);
      }

      if (data.dbReady) {
        setDbReady(true);
        setMigrationMissingTables([]);
        setBaseRooms(Array.isArray(data.rooms) ? data.rooms : []);
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setVehicleRequests(Array.isArray(data.vehicleRequests) ? data.vehicleRequests : []);
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      } else {
        loadPreviewFallback();
        setMigrationMissingTables(
          Array.isArray(data.migrationMissingTables) ? data.migrationMissingTables : []
        );
      }
    } catch (err) {
      console.warn("FrontDesk bootstrap sync skipped (preview fallback active):", err);
      loadPreviewFallback();
    } finally {
      setIsHydrating(false);
    }
  }, [loadPreviewFallback]);

  // Initial hydration from Next.js API + Supabase
  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshFromServer();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshFromServer]);

  // Live Supabase Realtime listener when migrated tables are ready
  useEffect(() => {
    if (!dbReady) return;

    const scheduleSync = () => {
      if (realtimeRefreshTimerRef.current) clearTimeout(realtimeRefreshTimerRef.current);
      realtimeRefreshTimerRef.current = setTimeout(() => {
        void refreshFromServer();
      }, 350);
    };

    const channel = supabase
      .channel("front-desk-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, scheduleSync)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "vehicle_bookings" },
        scheduleSync
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "booking_food_orders" },
        scheduleSync
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "booking_additional_charges" },
        scheduleSync
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "front_desk_notifications" },
        scheduleSync
      )
      .subscribe();

    return () => {
      if (realtimeRefreshTimerRef.current) clearTimeout(realtimeRefreshTimerRef.current);
      void supabase.removeChannel(channel);
    };
  }, [dbReady, refreshFromServer]);

  const persistMutation = useCallback(
    async (
      url: string,
      options: RequestInit,
      onSuccess?: (payload: Record<string, unknown>) => void
    ) => {
      if (!dbReadyRef.current) return;
      try {
        const res = await fetch(url, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
          },
        });
        const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok || payload.ok === false) {
          const errMessage =
            typeof payload.message === "string"
              ? payload.message
              : "Server rejected update; resyncing view.";
          setActiveToast({
            id: `toast-err-${Date.now()}`,
            title: "Sync Error",
            message: errMessage,
            severity: "error",
            source: "system",
            created_at: new Date().toTimeString().slice(0, 5),
            read: false,
          });
          await refreshFromServer();
          return;
        }
        onSuccess?.(payload);
      } catch (err) {
        console.warn("Front Desk API sync failed:", err);
      }
    },
    [refreshFromServer]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const pushNotification = (
    item: Omit<FrontDeskNotificationItem, "id" | "created_at" | "read">
  ) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const nextItem: FrontDeskNotificationItem = {
      ...item,
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      created_at: nowTime,
      read: false,
    };
    setNotifications((prev) => [nextItem, ...prev.slice(0, 29)]);
    setActiveToast(nextItem);

    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setActiveToast((curr) => (curr?.id === nextItem.id ? null : curr));
    }, 6500);
  };

  const dismissToast = () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setActiveToast(null);
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    void persistMutation("/api/front-desk/notifications", {
      method: "PATCH",
      body: JSON.stringify({ action: "mark_read", id }),
    });
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    void persistMutation("/api/front-desk/notifications", {
      method: "PATCH",
      body: JSON.stringify({ action: "mark_all_read" }),
    });
  };

  // Live countdown ticker: decrements active hold timers every minute & frees rooms on 5h expiry
  useEffect(() => {
    const interval = setInterval(() => {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.status !== "pending" || typeof order.hold_minutes_remaining !== "number") {
            return order;
          }
          const nextMinutes = order.hold_minutes_remaining - 1;
          if (nextMinutes <= 0) {
            return {
              ...order,
              status: "cancelled",
              hold_minutes_remaining: 0,
              auto_expired: true,
              expired_reason: `Auto-removed after ${settings.hold_duration_hours} hours without payment · ${order.room_labels.join(", ")} freed`,
            };
          }
          return { ...order, hold_minutes_remaining: nextMinutes };
        })
      );
    }, 60000);

    return () => clearInterval(interval);
  }, [settings.hold_duration_hours]);

  // Derive live status of every room directly from active confirmed, checked-in & pending orders
  const rooms = useMemo<FrontDeskRoomItem[]>(() => {
    return baseRooms.map((baseRoom) => {
      const confirmedOrder = orders.find(
        (o) =>
          (o.status === "confirmed" || o.status === "checked_in") &&
          o.room_ids.includes(baseRoom.id)
      );
      if (confirmedOrder) {
        return {
          ...baseRoom,
          live_status: "occupied",
          current_guest: confirmedOrder.guest_name,
          current_ref: confirmedOrder.booking_reference,
        };
      }

      const pendingOrder = orders.find(
        (o) => o.status === "pending" && o.room_ids.includes(baseRoom.id)
      );
      if (pendingOrder) {
        return {
          ...baseRoom,
          live_status: "pending_hold",
          current_guest: pendingOrder.guest_name,
          current_ref: pendingOrder.booking_reference,
        };
      }

      return {
        ...baseRoom,
        live_status: "available",
        current_guest: undefined,
        current_ref: undefined,
      };
    });
  }, [baseRooms, orders]);

  // Count active awaiting holds & vehicle requests for top badges
  const pendingCount = useMemo(
    () => orders.filter((o) => o.status === "pending").length,
    [orders]
  );

  const awaitingVehicleCount = useMemo(
    () => vehicleRequests.filter((v) => v.status === "awaiting").length,
    [vehicleRequests]
  );

  // Confirm an order (keeping suite total fixed; recording the actual verified paidAmount)
  const confirmOrder = (
    orderId: string,
    releaseCompetingIds: string[] = [],
    paymentCollected = true,
    paidAmount?: number
  ): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, message: "Order not found." };

    const priorCompleted = (target.payment_records ?? []).filter(
      (r) => r.status === "Completed"
    );
    const priorCompletedSum = priorCompleted.reduce((sum, r) => sum + r.amount, 0);
    const verifiedPaidNow =
      paymentCollected
        ? typeof paidAmount === "number" && Number.isFinite(paidAmount) && paidAmount >= 0
          ? Math.round(paidAmount)
          : Math.max(0, target.total_price - priorCompletedSum)
        : 0;
    const nextTotalPaid = priorCompletedSum + verifiedPaidNow;
    const isFullySettled = nextTotalPaid >= target.total_price && target.total_price > 0;
    const isPartialPaid = paymentCollected && verifiedPaidNow > 0 && nextTotalPaid < target.total_price;

    const { confirmedConflicts } = findOrderConflicts(target, orders);
    if (confirmedConflicts.length > 0) {
      const conflictMsg = `Cannot confirm ${target.booking_reference}: overlaps confirmed stay ${confirmedConflicts[0].booking_reference}.`;
      pushNotification({
        title: `Confirmation Blocked · ${target.booking_reference}`,
        message: conflictMsg,
        severity: "error",
        source: "front_desk",
        booking_reference: target.booking_reference,
        href: "/front-desk/pending-holds",
      });
      return {
        ok: false,
        message: conflictMsg,
      };
    }

    const nowStamp = new Date().toISOString().slice(0, 16).replace("T", " ");

    setOrders((prev) =>
      prev.map((order) => {
        if (order.id === orderId) {
          // Keep existing Completed payments; replace unverified Pending slips with actual verifiedPaidNow
          const nextRecords =
            paymentCollected && verifiedPaidNow > 0
              ? [
                  ...priorCompleted,
                  {
                    id: `pay-confirm-${order.id}-${Date.now()}`,
                    paid_at: nowStamp,
                    method: isPartialPaid
                      ? "Advance Deposit (Verified at Front Desk)"
                      : "Verified at Front Desk",
                    reference_no: order.booking_reference,
                    amount: verifiedPaidNow,
                    verified_by: "Front Desk Officer",
                    status: "Completed" as const,
                  },
                ]
              : priorCompleted;

          const paymentNote = !paymentCollected
            ? "[Confirmed Without Payment — Awaiting Payment]"
            : isPartialPaid
            ? `[Advance Paid: ${verifiedPaidNow.toLocaleString()} LKR · Balance Due: ${Math.max(
                0,
                target.total_price - nextTotalPaid
              ).toLocaleString()} LKR]`
            : "";
          const noteParts = [order.special_requests, paymentNote].filter(Boolean);

          return {
            ...order,
            status: "confirmed",
            auto_expired: false,
            expired_reason: undefined,
            hold_minutes_remaining: undefined,
            payment_settled: isFullySettled,
            payment_records: nextRecords,
            special_requests: noteParts.length > 0 ? noteParts.join(" · ") : undefined,
          };
        }
        if (releaseCompetingIds.includes(order.id)) {
          return {
            ...order,
            status: "cancelled",
            special_requests: "[Auto-cancelled after verified competing guest payment]",
          };
        }
        return order;
      })
    );

    const statusLabel = !paymentCollected
      ? "(Without Payment — Awaiting Payment)"
      : isPartialPaid
      ? `(Paid ${verifiedPaidNow.toLocaleString()} LKR · Balance ${Math.max(
          0,
          target.total_price - nextTotalPaid
        ).toLocaleString()} LKR Due)`
      : `(Payment Verified: ${verifiedPaidNow.toLocaleString()} LKR)`;

    const msg = `Booking ${target.booking_reference} confirmed ${statusLabel}! Rooms (${target.room_labels.join(
      ", "
    )}) marked Occupied.${
      releaseCompetingIds.length > 0 ? ` Released ${releaseCompetingIds.length} competing hold(s).` : ""
    }`;

    pushNotification({
      title: `Booking Confirmed · ${target.booking_reference}`,
      message: `${target.guest_name} (${target.room_labels.join(", ")}) ${statusLabel}.`,
      severity: isFullySettled ? "success" : "warning",
      source: "front_desk",
      booking_reference: target.booking_reference,
      href: "/front-desk/arrivals",
    });

    void persistMutation(`/api/front-desk/bookings/${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({
        action: "confirm",
        releaseCompetingIds,
        paymentCollected,
        paidAmount: verifiedPaidNow,
      }),
    });

    return {
      ok: true,
      message: msg,
    };
  };

  // Reject / cancel a reservation and release its rooms back to Available (if no competing hold remains)
  const rejectOrder = (orderId: string): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, message: "Order not found." };

    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status: "cancelled",
              auto_expired: false,
              special_requests: "[Cancelled / Rejected by Front Desk Officer]",
            }
          : order
      )
    );

    void persistMutation(`/api/front-desk/bookings/${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "reject" }),
    });

    return {
      ok: true,
      message: `Reservation ${target.booking_reference} cancelled and suite availability updated.`,
    };
  };

  // Restore an expired hold back into active Pending Holds and update room availability
  const restoreExpiredOrder = (orderId: string): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, message: "Expired order not found." };

    const { confirmedConflicts } = findOrderConflicts(target, orders);
    if (confirmedConflicts.length > 0) {
      return {
        ok: false,
        message: `Cannot restore ${target.booking_reference}: suite is already confirmed to ${confirmedConflicts[0].guest_name}.`,
      };
    }

    const freshHoldMinutes = Math.max(1, settings.hold_duration_hours) * 60;
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status: "pending",
              auto_expired: false,
              expired_reason: undefined,
              hold_minutes_remaining: freshHoldMinutes,
            }
          : order
      )
    );

    void persistMutation(`/api/front-desk/bookings/${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "restore" }),
    });

    return {
      ok: true,
      message: `Restored ${target.booking_reference} to Pending Holds (+${settings.hold_duration_hours}h) and updated room availability.`,
    };
  };

  // Add extra hold hours to an active pending reservation
  const extendOrderHold = (orderId: string, extraHours = 2): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, message: "Order not found." };

    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              hold_minutes_remaining: Math.max(0, order.hold_minutes_remaining ?? 0) + extraHours * 60,
            }
          : order
      )
    );

    void persistMutation(`/api/front-desk/bookings/${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "extend_hold", hours: extraHours }),
    });

    return { ok: true, message: `Extended hold timer by +${extraHours} hours for ${target.booking_reference}.` };
  };

  // Multi-room walk-in / phone Hold or Direct Book created from /front-desk/book page
  const bookManualRoom = (payload: ManualBookPayload): ActionResult => {
    const selectedSuites = baseRooms.filter((r) =>
      payload.roomIds.includes(r.id)
    );
    if (selectedSuites.length === 0) {
      return { ok: false, message: "Please select at least one room." };
    }

    const start = new Date(payload.checkIn).getTime();
    const end = new Date(payload.checkOut).getTime();
    const nights =
      !isNaN(start) && !isNaN(end) && end > start
        ? Math.ceil((end - start) / (1000 * 60 * 60 * 24))
        : 1;

    const nightlyTotal = selectedSuites.reduce((sum, s) => sum + s.price_per_night, 0);
    const totalPrice = nightlyTotal * nights;
    const totalCapacity = selectedSuites.reduce((sum, s) => sum + s.capacity, 0);
    const isDirectBook = payload.actionType === "book";
    const isPaid = payload.paymentCollected !== false;
    const collectedAmount = isPaid
      ? typeof payload.paidAmount === "number" &&
        Number.isFinite(payload.paidAmount) &&
        payload.paidAmount >= 0
        ? Math.round(payload.paidAmount)
        : totalPrice
      : 0;
    const isFullySettled = isPaid && collectedAmount >= totalPrice && totalPrice > 0;
    const refNumber = `CVI-M${String(orders.length + 101)}`;
    const nowStamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    const tempOrderId = `manual-${Date.now()}`;

    const newOrder: FrontDeskReservationItem = {
      id: tempOrderId,
      booking_reference: refNumber,
      guest_name: payload.guestName.trim() || "Walk-In Guest",
      guest_nic: payload.guestNic.trim() || "WALK-IN",
      guest_phone: payload.guestPhone.trim() || "N/A",
      guest_email: payload.guestEmail?.trim() || "walkin@creekviewinn.lk",
      room_ids: selectedSuites.map((s) => s.id),
      room_labels: selectedSuites.map((s) => s.name),
      check_in: payload.checkIn || "2026-12-04",
      check_out: payload.checkOut || "2026-12-05",
      nights,
      guests_count: payload.guestsCount && payload.guestsCount > 0 ? payload.guestsCount : totalCapacity,
      total_price: totalPrice,
      status: isDirectBook ? "confirmed" : "pending",
      hold_minutes_remaining: isDirectBook ? undefined : settings.hold_duration_hours * 60,
      payment_settled: isFullySettled,
      payment_records:
        isPaid && collectedAmount > 0
          ? [
              {
                id: `pay-manual-${orders.length + 1}-${Date.now()}`,
                paid_at: nowStamp,
                method:
                  collectedAmount < totalPrice
                    ? "Advance Payment (Front Desk)"
                    : "Collected at Front Desk",
                reference_no: payload.guestNic.trim() || refNumber,
                amount: collectedAmount,
                verified_by: "Front Desk Officer",
                status: "Completed",
              },
            ]
          : [],
      special_requests:
        payload.specialRequests?.trim() ||
        (isDirectBook
          ? isFullySettled
            ? "Front desk manual booking (Payment verified)"
            : isPaid && collectedAmount > 0
            ? `Front desk manual booking (Paid ${collectedAmount.toLocaleString()} LKR · Balance ${(
                totalPrice - collectedAmount
              ).toLocaleString()} LKR Due)`
            : "Front desk manual booking (Confirmed without payment — Awaiting Payment)"
          : isPaid && collectedAmount > 0
          ? `Front desk pending hold (Deposit paid: ${collectedAmount.toLocaleString()} LKR)`
          : "Front desk pending hold (Placed without payment)"),
    };

    // Guard against overlapping confirmed reservations
    const { confirmedConflicts } = findOrderConflicts(newOrder, orders);
    if (confirmedConflicts.length > 0 && isDirectBook) {
      return {
        ok: false,
        message: `Cannot book: one or more selected suites overlap confirmed stay ${confirmedConflicts[0].booking_reference}.`,
      };
    }

    setOrders((prev) => [newOrder, ...prev]);

    void persistMutation(
      "/api/front-desk/bookings",
      {
        method: "POST",
        body: JSON.stringify({
          guest_name: newOrder.guest_name,
          guest_nic: newOrder.guest_nic,
          guest_phone: newOrder.guest_phone,
          guest_email: newOrder.guest_email,
          room_ids: newOrder.room_ids,
          room_labels: newOrder.room_labels,
          check_in: newOrder.check_in,
          check_out: newOrder.check_out,
          adults_count: newOrder.guests_count,
          children_count: 0,
          total_price: newOrder.total_price,
          paid_amount: collectedAmount,
          special_requests: payload.specialRequests?.trim() || "",
          mode: isDirectBook ? "confirm" : "hold",
          payment_collected: isPaid,
        }),
      },
      (res) => {
        if (typeof res.bookingId === "string" || typeof res.booking_reference === "string") {
          setOrders((prev) =>
            prev.map((o) =>
              o.id === tempOrderId
                ? {
                    ...o,
                    id: typeof res.bookingId === "string" ? res.bookingId : o.id,
                    booking_reference:
                      typeof res.booking_reference === "string"
                        ? res.booking_reference
                        : o.booking_reference,
                  }
                : o
            )
          );
        }
      }
    );

    return {
      ok: true,
      message: `${selectedSuites.map((s) => s.name).join(", ")} ${
        isDirectBook ? "booked (Confirmed)" : `placed on ${settings.hold_duration_hours}h Hold`
      } for ${newOrder.guest_name} (Ref: ${refNumber})${
        isPaid ? " · Payment Settled" : " · Awaiting Payment"
      }.`,
    };
  };

  // Mark guest NIC/Passport as scanned/verified at reception desk
  const verifyArrivalNic = (orderId: string, verifiedNic?: string): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, message: "Reservation not found." };

    const cleanNic = verifiedNic?.trim();
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              nic_verified: true,
              guest_nic: cleanNic || order.guest_nic,
            }
          : order
      )
    );

    void persistMutation(`/api/front-desk/bookings/${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "verify_nic", verifiedNic: cleanNic }),
    });

    return {
      ok: true,
      message: `NIC / Passport scanned & verified for ${target.guest_name} (${
        cleanNic || target.guest_nic
      }).`,
    };
  };

  // Update rooms, guest count, or stay dates on an arriving reservation and recalculate total price
  const updateArrivalBooking = (
    orderId: string,
    payload: {
      roomIds: string[];
      guestsCount: number;
      adultsCount?: number;
      childrenCount?: number;
      checkIn?: string;
      checkOut?: string;
      nicVerified?: boolean;
      specialRequests?: string;
    }
  ): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, message: "Reservation not found." };

    const selectedSuites = baseRooms.filter((r) =>
      payload.roomIds.includes(r.id)
    );
    if (selectedSuites.length === 0) {
      return { ok: false, message: "Please select at least one room." };
    }

    const nextCheckIn = payload.checkIn || target.check_in;
    const nextCheckOut = payload.checkOut || target.check_out;
    const start = new Date(nextCheckIn).getTime();
    const end = new Date(nextCheckOut).getTime();
    if (isNaN(start) || isNaN(end) || end <= start) {
      return { ok: false, message: "Check-Out date must be after Check-In date." };
    }

    const nextNights = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
    const nightlyTotal = selectedSuites.reduce((sum, s) => sum + s.price_per_night, 0);
    const nextTotalPrice = nightlyTotal * nextNights;

    const candidateOrder: FrontDeskReservationItem = {
      ...target,
      room_ids: selectedSuites.map((s) => s.id),
      room_labels: selectedSuites.map((s) => s.name),
      check_in: nextCheckIn,
      check_out: nextCheckOut,
      nights: nextNights,
      guests_count: Math.max(1, payload.guestsCount),
      total_price: nextTotalPrice,
    };

    const { confirmedConflicts } = findOrderConflicts(candidateOrder, orders);
    if (confirmedConflicts.length > 0) {
      return {
        ok: false,
        message: `Cannot update rooms: overlaps confirmed stay ${confirmedConflicts[0].booking_reference}.`,
      };
    }

    const completedPaid = (target.payment_records ?? [])
      .filter((p) => p.status === "Completed")
      .reduce((sum, p) => sum + p.amount, 0);

    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              room_ids: candidateOrder.room_ids,
              room_labels: candidateOrder.room_labels,
              check_in: candidateOrder.check_in,
              check_out: candidateOrder.check_out,
              nights: candidateOrder.nights,
              guests_count: candidateOrder.guests_count,
              adults_count: payload.adultsCount ?? order.adults_count,
              children_count: payload.childrenCount ?? order.children_count,
              total_price: candidateOrder.total_price,
              nic_verified:
                payload.nicVerified !== undefined ? payload.nicVerified : order.nic_verified,
              special_requests:
                payload.specialRequests !== undefined
                  ? payload.specialRequests
                  : order.special_requests,
              payment_settled:
                completedPaid > 0
                  ? completedPaid >= candidateOrder.total_price
                  : order.payment_settled === true && candidateOrder.total_price <= target.total_price,
            }
          : order
      )
    );

    void persistMutation(`/api/front-desk/bookings/${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({
        action: "update_arrival",
        roomIds: candidateOrder.room_ids,
        roomLabels: candidateOrder.room_labels,
        checkIn: candidateOrder.check_in,
        checkOut: candidateOrder.check_out,
        guestsCount: candidateOrder.guests_count,
        adultsCount: payload.adultsCount,
        childrenCount: payload.childrenCount,
        totalPrice: nextTotalPrice,
        nicVerified: payload.nicVerified,
        specialRequests: payload.specialRequests,
      }),
    });

    return {
      ok: true,
      message: `Updated ${target.booking_reference}: ${candidateOrder.room_labels.join(
        ", "
      )} · ${candidateOrder.guests_count} Visitors · New Total ${nextTotalPrice.toLocaleString()} LKR.`,
    };
  };

  // Check in an arriving confirmed reservation into currently in-house stay status
  const confirmCheckIn = (
    orderId: string,
    options?: { paymentCollected?: boolean }
  ): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, message: "Reservation not found." };
    if (target.status !== "confirmed") {
      return { ok: false, message: "Only confirmed arrivals can be checked in." };
    }

    const nowTime = new Date().toTimeString().slice(0, 5);
    const nowStamp = new Date().toISOString().slice(0, 16).replace("T", " ");

    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;

        const existingPayments = order.payment_records ?? [];
        const completedPaid = existingPayments
          .filter((p) => p.status === "Completed")
          .reduce((sum, p) => sum + p.amount, 0);
        const baseSettled =
          completedPaid > 0 ? completedPaid : order.payment_settled === true ? order.total_price : 0;
        const remainingRoomDue = Math.max(0, order.total_price - baseSettled);

        const nextPayments =
          options?.paymentCollected && remainingRoomDue > 0
            ? [
                ...existingPayments,
                {
                  id: `pay-checkin-${order.id}-${Date.now()}`,
                  paid_at: nowStamp,
                  method: "Collected at Check-In",
                  reference_no: `CI-${order.booking_reference}`,
                  amount: remainingRoomDue,
                  verified_by: "Front Desk Officer",
                  status: "Completed" as const,
                },
              ]
            : existingPayments;

        const nextSettled =
          Boolean(options?.paymentCollected) || baseSettled >= order.total_price;

        return {
          ...order,
          status: "checked_in",
          check_in_time: order.check_in_time || nowTime,
          payment_records: nextPayments,
          payment_settled: nextSettled,
        };
      })
    );

    const paymentNote =
      options?.paymentCollected === false
        ? " (Confirmed without payment — Awaiting Payment at Check-Out)"
        : "";

    void persistMutation(`/api/front-desk/bookings/${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({
        action: "check_in",
        paymentCollected: options?.paymentCollected,
      }),
    });

    return {
      ok: true,
      message: `${target.guest_name} (${target.booking_reference}) checked in to ${target.room_labels.join(
        ", "
      )}${paymentNote}.`,
    };
  };

  // Cancel a confirmed arrival (Guest Cancelled or No-Show past 8:00 PM) and release its suites
  const cancelArrivalOrder = (
    orderId: string,
    reasonType: "guest_cancelled" | "no_show",
    note?: string
  ): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, message: "Reservation not found." };
    if (target.status !== "confirmed") {
      return { ok: false, message: "Only confirmed arrivals can be cancelled or marked No-Show." };
    }

    const reasonLabel =
      reasonType === "no_show"
        ? "Marked No-Show (Did not arrive before 8:00 PM cutoff)"
        : "Guest Cancelled prior to check-in";
    const extraNote = note?.trim() ? ` · ${note.trim()}` : "";

    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status: "cancelled",
              auto_expired: false,
              special_requests: `${
                order.special_requests ? `${order.special_requests} · ` : ""
              }[${reasonLabel}${extraNote}]`,
            }
          : order
      )
    );

    void persistMutation(`/api/front-desk/bookings/${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "cancel_arrival", reasonType, note }),
    });

    return {
      ok: true,
      message: `${target.booking_reference} (${target.guest_name}) ${
        reasonType === "no_show" ? "marked No-Show" : "cancelled"
      } — ${target.room_labels.join(", ")} released back to Available.`,
    };
  };

  // Check out guest from an occupied suite and immediately return it to Available
  const checkOutRoom = (roomId: string, paymentCollected = true): ActionResult => {
    const suite = baseRooms.find((r) => r.id === roomId);
    const affectedOrders = orders.filter(
      (order) =>
        (order.status === "confirmed" || order.status === "checked_in") &&
        order.room_ids.includes(roomId)
    );

    setOrders((prev) =>
      prev.map((order) => {
        if (
          (order.status !== "confirmed" && order.status !== "checked_in") ||
          !order.room_ids.includes(roomId)
        ) {
          return order;
        }
        if (order.room_ids.length <= 1) {
          return {
            ...order,
            status: "checked_out",
            payment_settled: paymentCollected ? true : order.payment_settled,
          };
        }
        const remainingIds = order.room_ids.filter((id) => id !== roomId);
        const remainingLabels = order.room_labels.filter((lbl) => lbl !== suite?.name);
        return { ...order, room_ids: remainingIds, room_labels: remainingLabels };
      })
    );

    affectedOrders.forEach((order) => {
      void persistMutation(`/api/front-desk/bookings/${order.id}/check-out`, {
        method: "POST",
        body: JSON.stringify({
          includeServiceCharge: false,
          paymentCollected,
          roomId: order.room_ids.length > 1 ? roomId : undefined,
        }),
      });
    });

    return {
      ok: true,
      message: `${
        paymentCollected ? "Payment confirmed & " : "Checked out without payment: "
      }${suite?.name || "Suite"} released to Available.`,
    };
  };

  // Complete full check-out for an active stay, recording final settlement & releasing all suites
  const checkOutOrder = (
    orderId: string,
    settlement: CheckOutSettlementPayload
  ): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) {
      return { ok: false, message: "Reservation not found." };
    }
    if (target.status !== "confirmed" && target.status !== "checked_in") {
      return { ok: false, message: "Only active confirmed or checked-in stays can be checked out." };
    }

    const isPaid = settlement.paymentCollected !== false;
    const nowStamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    const serviceTag = settlement.includeServiceCharge
      ? `Includes 10% Service Charge (${settlement.serviceChargeAmount.toLocaleString()} LKR)`
      : "No Service Charge added";
    const discountVal = Math.max(0, Math.round(settlement.discountAmount || 0));
    const discountTag =
      discountVal > 0
        ? ` · Discount: -${discountVal.toLocaleString()} LKR${
            settlement.discountReason?.trim() ? ` (${settlement.discountReason.trim()})` : ""
          }`
        : "";
    const paymentTag = isPaid
      ? `Settled ${settlement.netPaidNow.toLocaleString()} LKR`
      : `Checked Out Without Payment (Balance Unpaid: ${settlement.netPaidNow.toLocaleString()} LKR)`;
    const noteSuffix = settlement.note?.trim() ? ` · Note: ${settlement.note.trim()}` : "";

    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;

        const existingPayments = order.payment_records ?? [];
        const nextPayments =
          isPaid && settlement.netPaidNow > 0
            ? [
                ...existingPayments,
                {
                  id: `pay-checkout-${order.id}`,
                  paid_at: nowStamp,
                  method: settlement.paymentMethod || "Cash / Card at Front Desk",
                  reference_no: `CHK-${order.booking_reference}`,
                  amount: settlement.netPaidNow,
                  verified_by: "Front Desk Officer",
                  status: "Completed" as const,
                },
              ]
            : existingPayments;

        return {
          ...order,
          status: "checked_out",
          payment_settled: isPaid,
          payment_records: nextPayments,
          special_requests: `${
            order.special_requests ? `${order.special_requests} · ` : ""
          }[Checked Out: ${paymentTag} · ${serviceTag}${discountTag}${noteSuffix}]`,
        };
      })
    );

    // Close linked vehicle requests in queue on check-out
    setVehicleRequests((prev) =>
      prev.map((vr) =>
        vr.booking_reference === target.booking_reference &&
        (vr.status === "awaiting" || vr.status === "confirmed" || vr.status === "active")
          ? {
              ...vr,
              status: "completed",
              payment_settled: isPaid ? true : vr.payment_settled,
            }
          : vr
      )
    );

    void persistMutation(`/api/front-desk/bookings/${orderId}/check-out`, {
      method: "POST",
      body: JSON.stringify({
        includeServiceCharge: settlement.includeServiceCharge,
        discountAmount: discountVal,
        discountReason: settlement.discountReason || "",
        settlementNote: settlement.note || "",
        paymentCollected: isPaid,
      }),
    });

    return {
      ok: true,
      message: `${
        isPaid ? "Check-out confirmed" : "Checked out without payment"
      } for ${target.guest_name} (${target.booking_reference}) — ${target.room_labels.join(
        ", "
      )} released to Available.`,
    };
  };

  // Cancel all active pending/confirmed reservations attached to a specific room and free it
  const cancelAllForRoom = (roomId: string): ActionResult => {
    const suite = baseRooms.find((r) => r.id === roomId);
    const matchingCount = orders.filter(
      (o) =>
        (o.status === "pending" || o.status === "confirmed" || o.status === "checked_in") &&
        o.room_ids.includes(roomId)
    ).length;

    if (matchingCount === 0) {
      return { ok: false, message: `No active reservations found for ${suite?.name || "this suite"}.` };
    }

    setOrders((prev) =>
      prev.map((order) => {
        if (
          (order.status === "pending" || order.status === "confirmed" || order.status === "checked_in") &&
          order.room_ids.includes(roomId)
        ) {
          return {
            ...order,
            status: "cancelled",
            auto_expired: false,
            special_requests: `[Cancelled via ${suite?.name || "Room"} Inspect]`,
          };
        }
        return order;
      })
    );

    void persistMutation("/api/front-desk/bookings", {
      method: "PATCH",
      body: JSON.stringify({ action: "cancel_room_active", roomId }),
    });

    return {
      ok: true,
      message: `Cancelled ${matchingCount} reservation(s) for ${suite?.name || "Suite"} — room is now Available.`,
    };
  };

  // Vehicle reservation queue actions
  const confirmVehicleRequest = (
    requestId: string,
    paymentCollected = true
  ): ActionResult => {
    const target = vehicleRequests.find((v) => v.id === requestId);
    if (!target) return { ok: false, message: "Vehicle request not found." };

    const isPaid = Boolean(target.payment_settled) || paymentCollected;
    setVehicleRequests((prev) =>
      prev.map((v) =>
        v.id === requestId
          ? {
              ...v,
              status: "confirmed",
              payment_settled: isPaid,
            }
          : v
      )
    );

    void persistMutation(`/api/front-desk/vehicles/${requestId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "confirm", paymentCollected: isPaid }),
    });

    return {
      ok: true,
      message: `Vehicle reservation ${target.rental_number} (${target.model_name}) confirmed ${
        isPaid ? "(Payment Verified)" : "(Without Payment — Awaiting Payment)"
      }.`,
    };
  };

  const dispatchVehicleRequest = (requestId: string): ActionResult => {
    const target = vehicleRequests.find((v) => v.id === requestId);
    if (!target) return { ok: false, message: "Vehicle request not found." };
    setVehicleRequests((prev) =>
      prev.map((v) => (v.id === requestId ? { ...v, status: "active" } : v))
    );
    void persistMutation(`/api/front-desk/vehicles/${requestId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "dispatch" }),
    });
    return {
      ok: true,
      message: `${target.model_name} (${target.vehicle_number}) marked Active / Dispatched.`,
    };
  };

  const completeVehicleRequest = (
    requestId: string,
    paymentCollected = true
  ): ActionResult => {
    const target = vehicleRequests.find((v) => v.id === requestId);
    if (!target) return { ok: false, message: "Vehicle request not found." };
    const isPaid = Boolean(target.payment_settled) || paymentCollected;

    setVehicleRequests((prev) =>
      prev.map((v) =>
        v.id === requestId
          ? {
              ...v,
              status: "completed",
              payment_settled: isPaid,
            }
          : v
      )
    );
    void persistMutation(`/api/front-desk/vehicles/${requestId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "complete", paymentCollected: isPaid }),
    });
    return {
      ok: true,
      message: `Vehicle rental ${target.rental_number} marked Completed${
        isPaid ? " & Payment Settled" : " (Checked In Unpaid — Awaiting Payment)"
      }.`,
    };
  };

  const cancelVehicleRequest = (requestId: string): ActionResult => {
    const target = vehicleRequests.find((v) => v.id === requestId);
    if (!target) return { ok: false, message: "Vehicle request not found." };
    setVehicleRequests((prev) =>
      prev.map((v) => (v.id === requestId ? { ...v, status: "cancelled" } : v))
    );
    void persistMutation(`/api/front-desk/vehicles/${requestId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "cancel" }),
    });
    return {
      ok: true,
      message: `Vehicle request ${target.rental_number} cancelled.`,
    };
  };

  const verifyVehicleNic = (requestId: string, verifiedNic?: string): ActionResult => {
    const target = vehicleRequests.find((v) => v.id === requestId);
    if (!target) return { ok: false, message: "Vehicle request not found." };
    const cleanNic = verifiedNic?.trim();

    setVehicleRequests((prev) =>
      prev.map((v) =>
        v.id === requestId
          ? {
              ...v,
              nic_verified: true,
              customer_nic: cleanNic || v.customer_nic,
            }
          : v
      )
    );
    void persistMutation(`/api/front-desk/vehicles/${requestId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "verify_nic", verifiedNic: cleanNic }),
    });
    return {
      ok: true,
      message: `NIC / License verified for ${target.customer_name} (${
        cleanNic || target.customer_nic
      }).`,
    };
  };

  const updateVehicleRequest = (
    requestId: string,
    payload: {
      customer_name?: string;
      customer_phone?: string;
      vehicle_number: string;
      model_name: string;
      rental_type: "HOURLY" | "DAILY";
      duration_label: string;
      with_driver: boolean;
      pickup_at: string;
      return_at: string;
      total_cost: number;
      notes?: string;
    }
  ): ActionResult => {
    const target = vehicleRequests.find((v) => v.id === requestId);
    if (!target) return { ok: false, message: "Vehicle request not found." };

    setVehicleRequests((prev) =>
      prev.map((v) =>
        v.id === requestId
          ? {
              ...v,
              customer_name: payload.customer_name?.trim() || v.customer_name,
              customer_phone: payload.customer_phone?.trim() || v.customer_phone,
              vehicle_number: payload.vehicle_number,
              model_name: payload.model_name,
              rental_type: payload.rental_type,
              duration_label: payload.duration_label,
              with_driver: payload.with_driver,
              pickup_at: payload.pickup_at,
              return_at: payload.return_at,
              total_cost: Math.max(0, Math.round(payload.total_cost)),
              notes: payload.notes,
              // Unsettle if new cost exceeds old cost
              payment_settled:
                v.payment_settled === true && payload.total_cost <= v.total_cost,
            }
          : v
      )
    );

    void persistMutation(`/api/front-desk/vehicles/${requestId}`, {
      method: "PATCH",
      body: JSON.stringify({
        action: "edit",
        ...payload,
      }),
    });

    return {
      ok: true,
      message: `Updated ${target.rental_number}: ${payload.model_name} · ${payload.duration_label} · New Total ${payload.total_cost.toLocaleString()} LKR.`,
    };
  };

  const createVehicleRequest = (
    payload: CreateVehicleRequestPayload
  ): ActionResult => {
    const rentalNumber = `VR-2026-${106 + vehicleRequests.length}`;
    const isConfirmed = Boolean(payload.confirmImmediately);
    const isPaid = Boolean(payload.paymentCollected);
    const tempVehId = `vr-req-${Date.now()}`;
    const linkedStay =
      payload.customer_type === "in_house_booking" && payload.booking_reference
        ? orders.find((o) => o.booking_reference === payload.booking_reference)
        : undefined;

    const nextItem: FrontDeskVehicleRequestItem = {
      id: tempVehId,
      rental_number: rentalNumber,
      customer_type: payload.customer_type,
      booking_reference: payload.booking_reference,
      room_label: payload.room_label,
      customer_name: payload.customer_name.trim() || "Walk-In Renter",
      customer_nic: payload.customer_nic.trim() || "WALK-IN",
      customer_phone: payload.customer_phone.trim() || "N/A",
      vehicle_number: payload.vehicle_number,
      model_name: payload.model_name,
      rental_type: payload.rental_type,
      duration_label: payload.duration_label,
      with_driver: payload.with_driver,
      pickup_at: payload.pickup_at,
      return_at: payload.return_at,
      total_cost: Math.max(0, Math.round(payload.total_cost)),
      status: isConfirmed ? "confirmed" : "awaiting",
      nic_verified: false,
      payment_settled: isPaid,
      notes: payload.notes?.trim() || undefined,
    };

    setVehicleRequests((prev) => [nextItem, ...prev]);

    // Sync unified In-House vehicle rental directly onto guest stay folio for Check-Out
    if (linkedStay) {
      setOrders((prev) =>
        prev.map((order) =>
          order.id === linkedStay.id
            ? {
                ...order,
                vehicle_reservations: [
                  ...(order.vehicle_reservations ?? []),
                  {
                    id: tempVehId,
                    vehicle_number: nextItem.vehicle_number,
                    model_name: nextItem.model_name,
                    rental_type: nextItem.rental_type === "HOURLY" ? "Hourly" : "Daily",
                    duration_label: nextItem.duration_label,
                    with_driver: nextItem.with_driver,
                    pickup_at: nextItem.pickup_at,
                    return_at: nextItem.return_at,
                    total_cost: nextItem.total_cost,
                    room_label: nextItem.room_label,
                    status: isConfirmed ? "Reserved" : "Active",
                  },
                ],
              }
            : order
        )
      );
    }

    void persistMutation(
      "/api/front-desk/vehicles",
      {
        method: "POST",
        body: JSON.stringify({
          customer_type: payload.customer_type,
          booking_id: linkedStay?.id,
          booking_reference: payload.booking_reference,
          customer_name: nextItem.customer_name,
          customer_nic: nextItem.customer_nic,
          customer_phone: nextItem.customer_phone,
          room_label: payload.room_label,
          vehicle_number: payload.vehicle_number,
          model_name: payload.model_name,
          rental_type: payload.rental_type,
          duration_label: payload.duration_label,
          with_driver: payload.with_driver,
          pickup_at: payload.pickup_at,
          return_at: payload.return_at,
          total_cost: nextItem.total_cost,
          notes: payload.notes,
          status: isConfirmed ? "confirmed" : "awaiting",
          payment_settled: isPaid,
        }),
      },
      (res) => {
        const persisted = res.vehicle as { id?: string; rental_number?: string } | undefined;
        if (persisted?.id) {
          setVehicleRequests((prev) =>
            prev.map((v) =>
              v.id === tempVehId
                ? { ...v, id: persisted.id!, rental_number: persisted.rental_number || v.rental_number }
                : v
            )
          );
          if (linkedStay) {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === linkedStay.id
                  ? {
                      ...o,
                      vehicle_reservations: (o.vehicle_reservations ?? []).map((vr) =>
                        vr.id === tempVehId ? { ...vr, id: persisted.id! } : vr
                      ),
                    }
                  : o
              )
            );
          }
        }
      }
    );

    return {
      ok: true,
      message: `${rentalNumber} (${nextItem.model_name}) ${
        isConfirmed ? "confirmed" : "placed in Awaiting Queue"
      } for ${nextItem.customer_name} (${
        isPaid ? "Payment Settled" : "Awaiting Payment"
      }).`,
    };
  };

  // In-house Stay-In management: add/remove per-room food orders, vehicles, and notes
  const addFoodOrderToStay = (
    orderId: string,
    item: {
      food_code: string;
      item_name: string;
      meal_category: "Breakfast" | "Lunch" | "Dinner" | "Beverage" | "All Day";
      room_label: string;
      quantity: number;
      unit_price: number;
    }
  ): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, message: "Stay record not found." };

    const nowStamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    const nextFoodId = `fd-${target.id}-${Date.now()}`;

    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              food_orders: [
                ...(order.food_orders ?? []),
                {
                  id: nextFoodId,
                  food_code: item.food_code,
                  item_name: item.item_name,
                  meal_category: item.meal_category,
                  room_label: item.room_label,
                  quantity: Math.max(1, item.quantity),
                  unit_price: item.unit_price,
                  ordered_at: nowStamp,
                },
              ],
            }
          : order
      )
    );

    void persistMutation(
      `/api/front-desk/bookings/${orderId}/food`,
      {
        method: "POST",
        body: JSON.stringify(item),
      },
      (res) => {
        const saved = res.item as { id?: string } | undefined;
        if (saved?.id) {
          setOrders((prev) =>
            prev.map((order) =>
              order.id === orderId
                ? {
                    ...order,
                    food_orders: (order.food_orders ?? []).map((f) =>
                      f.id === nextFoodId ? { ...f, id: saved.id! } : f
                    ),
                  }
                : order
            )
          );
        }
      }
    );

    return {
      ok: true,
      message: `Added ${item.quantity}× ${item.item_name} to ${item.room_label}.`,
    };
  };

  const removeFoodOrderFromStay = (orderId: string, foodId: string): ActionResult => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              food_orders: (order.food_orders ?? []).filter((f) => f.id !== foodId),
            }
          : order
      )
    );
    void persistMutation(`/api/front-desk/bookings/${orderId}/food?foodId=${encodeURIComponent(foodId)}`, {
      method: "DELETE",
    });
    return { ok: true, message: "Food item removed from stay order." };
  };

  const addVehicleToStay = (
    orderId: string,
    vehicle: {
      vehicle_number: string;
      model_name: string;
      rental_type: "Hourly" | "Daily";
      duration_label: string;
      with_driver: boolean;
      pickup_at: string;
      return_at: string;
      total_cost: number;
      room_label?: string;
    }
  ): ActionResult => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, message: "Stay record not found." };

    const nextVehicleId = `vh-${target.id}-${Date.now()}`;
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              vehicle_reservations: [
                ...(order.vehicle_reservations ?? []),
                {
                  id: nextVehicleId,
                  vehicle_number: vehicle.vehicle_number,
                  model_name: vehicle.model_name,
                  rental_type: vehicle.rental_type,
                  duration_label: vehicle.duration_label,
                  with_driver: vehicle.with_driver,
                  pickup_at: vehicle.pickup_at,
                  return_at: vehicle.return_at,
                  total_cost: vehicle.total_cost,
                  room_label: vehicle.room_label,
                  status: "Reserved",
                },
              ],
            }
          : order
      )
    );

    void persistMutation(
      "/api/front-desk/vehicles",
      {
        method: "POST",
        body: JSON.stringify({
          customer_type: "in_house_booking",
          booking_id: orderId,
          booking_reference: target.booking_reference,
          customer_name: target.guest_name,
          customer_nic: target.guest_nic,
          customer_phone: target.guest_phone,
          room_label: vehicle.room_label || target.room_labels.join(" & "),
          vehicle_number: vehicle.vehicle_number,
          model_name: vehicle.model_name,
          rental_type: vehicle.rental_type === "Hourly" ? "HOURLY" : "DAILY",
          duration_label: vehicle.duration_label,
          with_driver: vehicle.with_driver,
          pickup_at: vehicle.pickup_at,
          return_at: vehicle.return_at,
          total_cost: vehicle.total_cost,
          status: "confirmed",
          payment_settled: false,
        }),
      },
      (res) => {
        const saved = res.vehicle as { id?: string } | undefined;
        if (saved?.id) {
          setOrders((prev) =>
            prev.map((order) =>
              order.id === orderId
                ? {
                    ...order,
                    vehicle_reservations: (order.vehicle_reservations ?? []).map((v) =>
                      v.id === nextVehicleId ? { ...v, id: saved.id! } : v
                    ),
                  }
                : order
            )
          );
        }
      }
    );

    return {
      ok: true,
      message: `Attached ${vehicle.model_name} (${vehicle.vehicle_number}) to ${
        vehicle.room_label || target.booking_reference
      }.`,
    };
  };

  const removeVehicleFromStay = (orderId: string, vehicleId: string): ActionResult => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              vehicle_reservations: (order.vehicle_reservations ?? []).filter(
                (v) => v.id !== vehicleId
              ),
            }
          : order
      )
    );
    setVehicleRequests((prev) => prev.filter((v) => v.id !== vehicleId));
    void persistMutation(`/api/front-desk/vehicles/${vehicleId}`, {
      method: "DELETE",
    });
    return { ok: true, message: "Vehicle reservation removed from stay." };
  };

  const addAdditionalChargeToStay = (
    orderId: string,
    charge: {
      room_label: string;
      reference: string;
      amount: number;
    }
  ): ActionResult => {
    const cleanRef = charge.reference.trim();
    if (!cleanRef) {
      return { ok: false, message: "Please enter a reference for the additional charge." };
    }
    if (!Number.isFinite(charge.amount) || charge.amount <= 0) {
      return { ok: false, message: "Additional price must be greater than 0 LKR." };
    }

    const target = orders.find((o) => o.id === orderId);
    if (!target) {
      return { ok: false, message: "Reservation not found." };
    }

    const nowStamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    const nextChargeId = `add-chg-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              additional_charges: [
                ...(order.additional_charges ?? []),
                {
                  id: nextChargeId,
                  room_label: charge.room_label,
                  reference: cleanRef,
                  amount: Math.round(charge.amount),
                  added_at: nowStamp,
                },
              ],
            }
          : order
      )
    );

    void persistMutation(
      `/api/front-desk/bookings/${orderId}/charges`,
      {
        method: "POST",
        body: JSON.stringify(charge),
      },
      (res) => {
        const saved = res.charge as { id?: string } | undefined;
        if (saved?.id) {
          setOrders((prev) =>
            prev.map((order) =>
              order.id === orderId
                ? {
                    ...order,
                    additional_charges: (order.additional_charges ?? []).map((c) =>
                      c.id === nextChargeId ? { ...c, id: saved.id! } : c
                    ),
                  }
                : order
            )
          );
        }
      }
    );

    return {
      ok: true,
      message: `Added ${Math.round(charge.amount).toLocaleString()} LKR (${cleanRef}) to ${charge.room_label}.`,
    };
  };

  const removeAdditionalChargeFromStay = (
    orderId: string,
    chargeId: string
  ): ActionResult => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              additional_charges: (order.additional_charges ?? []).filter(
                (c) => c.id !== chargeId
              ),
            }
          : order
      )
    );
    void persistMutation(
      `/api/front-desk/bookings/${orderId}/charges?chargeId=${encodeURIComponent(chargeId)}`,
      { method: "DELETE" }
    );
    return { ok: true, message: "Additional charge removed from stay." };
  };

  const updateStayNotes = (orderId: string, notes: string): ActionResult => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId ? { ...order, special_requests: notes } : order
      )
    );
    void persistMutation(`/api/front-desk/bookings/${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "update_notes", notes }),
    });
    return { ok: true, message: "Stay notes updated." };
  };

  // Update dynamic booking settings (WhatsApp number & hold duration)
  const updateSettings = (next: FrontDeskSettingsPreview) => {
    setSettings(next);
    void persistMutation("/api/front-desk/settings", {
      method: "PATCH",
      body: JSON.stringify(next),
    });
  };

  // Preview how WhatsApp Bot Hybrid actions appear on the officer's web screen
  const simulateWhatsAppBotCommand = (mode: "confirm_success" | "conflict_error") => {
    if (mode === "confirm_success") {
      const pendingTarget = orders.find((o) => o.status === "pending");
      if (pendingTarget) {
        const res = confirmOrder(pendingTarget.id, [], true);
        if (res.ok) {
          pushNotification({
            title: `WhatsApp Bot: ✅ Confirmed ${pendingTarget.booking_reference}`,
            message: `Officer WhatsApp command processed (emoji ✅ reacted on WhatsApp). ${pendingTarget.guest_name} is now in Arrivals.`,
            severity: "whatsapp",
            source: "whatsapp_bot",
            booking_reference: pendingTarget.booking_reference,
            href: "/front-desk/arrivals",
          });
          return;
        }
      }
      pushNotification({
        title: "WhatsApp Bot: ✅ Command Processed",
        message: "Officer command verified and synced with ✅ reaction on WhatsApp (no paid text message used).",
        severity: "whatsapp",
        source: "whatsapp_bot",
        href: "/front-desk/arrivals",
      });
      return;
    }

    pushNotification({
      title: "WhatsApp Bot Error: Confirmation Failed",
      message:
        "Suite overlap / invalid slip detected on CVI-8501. Detailed error message sent to officer on WhatsApp & flagged here.",
      severity: "error",
      source: "whatsapp_bot",
      booking_reference: "CVI-8501",
      href: "/front-desk/pending-holds",
    });
  };

  return (
    <FrontDeskContext.Provider
      value={{
        orders,
        rooms,
        vehicleRequests,
        menuCatalog,
        fleetVehicles,
        settings,
        dbReady,
        isHydrating,
        migrationMissingTables,
        refreshFromServer,
        pendingCount,
        awaitingVehicleCount,
        confirmOrder,
        rejectOrder,
        restoreExpiredOrder,
        extendOrderHold,
        bookManualRoom,
        verifyArrivalNic,
        updateArrivalBooking,
        confirmCheckIn,
        cancelArrivalOrder,
        checkOutRoom,
        checkOutOrder,
        cancelAllForRoom,
        confirmVehicleRequest,
        dispatchVehicleRequest,
        completeVehicleRequest,
        cancelVehicleRequest,
        verifyVehicleNic,
        updateVehicleRequest,
        createVehicleRequest,
        addFoodOrderToStay,
        removeFoodOrderFromStay,
        addVehicleToStay,
        removeVehicleFromStay,
        addAdditionalChargeToStay,
        removeAdditionalChargeFromStay,
        updateStayNotes,
        updateSettings,
        notifications,
        unreadNotificationCount,
        activeToast,
        pushNotification,
        dismissToast,
        markNotificationRead,
        markAllNotificationsRead,
        simulateWhatsAppBotCommand,
      }}
    >
      {children}
    </FrontDeskContext.Provider>
  );
}

/**
 * Hook to access shared Front Desk state and synchronized availability actions.
 */
export function useFrontDesk() {
  const ctx = useContext(FrontDeskContext);
  if (!ctx) {
    throw new Error("useFrontDesk must be used inside FrontDeskProvider");
  }
  return ctx;
}
