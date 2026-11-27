"use client";

import React, { createContext, useContext, useState, useEffect, useMemo } from "react";

export interface SelectedRoom {
  id: string;
  name: string;
  room_number: string;
  room_type: string;
  floor: string;
  capacity: number;
  price_per_night: number;
  thumbnail_image_id?: string;
  image_drive_ids?: string[];
}

interface ReservationContextType {
  selectedRooms: SelectedRoom[];
  checkIn: string;
  checkOut: string;
  guestsCount: string;
  nightsCount: number;
  totalAmount: number;
  setDatesAndGuests: (checkIn: string, checkOut: string, guestsCount: string) => void;
  setStayDates: (checkIn: string, checkOut: string) => void;
  setGuestsCount: (guests: string) => void;
  addRoom: (room: SelectedRoom) => void;
  removeRoom: (roomId: string) => void;
  toggleRoom: (room: SelectedRoom) => void;
  isRoomSelected: (roomId: string) => boolean;
  clearReservation: () => void;
  clearCart: () => void;
}

const ReservationContext = createContext<ReservationContextType | undefined>(undefined);

export function ReservationProvider({ children }: { children: React.ReactNode }) {
  const [selectedRooms, setSelectedRooms] = useState<SelectedRoom[]>([]);
  const [checkIn, setCheckIn] = useState<string>("");
  const [checkOut, setCheckOut] = useState<string>("");
  const [guestsCount, setGuestsCount] = useState<string>("1");
  const [isInitialized, setIsInitialized] = useState(false);

  // Load cart and dates from localStorage on mount
  useEffect(() => {
    try {
      const storedRooms = localStorage.getItem("cvi_cart_rooms");
      const storedCheckIn = localStorage.getItem("cvi_cart_checkin");
      const storedCheckOut = localStorage.getItem("cvi_cart_checkout");
      const storedGuests = localStorage.getItem("cvi_cart_guests");

      if (storedRooms) {
        const parsed = JSON.parse(storedRooms);
        // Automatically purge any stale legacy test rooms (e.g. old mock IDs from earlier testing)
        const cleaned = Array.isArray(parsed)
          ? parsed.filter((r) => r && r.id !== "standard-twin" && r.id !== "suite-deluxe" && r.id !== "room-03")
          : [];
        
        if (Array.isArray(parsed) && cleaned.length !== parsed.length) {
          localStorage.setItem("cvi_cart_rooms", JSON.stringify(cleaned));
        }
        setSelectedRooms(cleaned);
      }
      if (storedCheckIn) setCheckIn(storedCheckIn);
      if (storedCheckOut) setCheckOut(storedCheckOut);
      if (storedGuests) setGuestsCount(storedGuests);
    } catch (e) {
      console.error("Failed to restore reservation cart from localStorage:", e);
    } finally {
      setIsInitialized(true);
    }
  }, []);

  // Save to localStorage whenever state changes
  useEffect(() => {
    if (!isInitialized) return;
    try {
      localStorage.setItem("cvi_cart_rooms", JSON.stringify(selectedRooms));
      localStorage.setItem("cvi_cart_checkin", checkIn);
      localStorage.setItem("cvi_cart_checkout", checkOut);
      localStorage.setItem("cvi_cart_guests", guestsCount);
    } catch (e) {
      console.error("Failed to save reservation cart to localStorage:", e);
    }
  }, [selectedRooms, checkIn, checkOut, guestsCount, isInitialized]);

  const setDatesAndGuests = (newCheckIn: string, newCheckOut: string, newGuests: string) => {
    setCheckIn(newCheckIn);
    setCheckOut(newCheckOut);
    setGuestsCount(newGuests);
  };

  const setStayDates = (newCheckIn: string, newCheckOut: string) => {
    setCheckIn(newCheckIn);
    setCheckOut(newCheckOut);
  };

  const addRoom = (room: SelectedRoom) => {
    setSelectedRooms((prev) => {
      if (prev.some((r) => r.id === room.id)) return prev;
      return [...prev, room];
    });
  };

  const removeRoom = (roomId: string) => {
    setSelectedRooms((prev) => prev.filter((r) => r.id !== roomId));
  };

  const toggleRoom = (room: SelectedRoom) => {
    setSelectedRooms((prev) =>
      prev.some((r) => r.id === room.id)
        ? prev.filter((r) => r.id !== room.id)
        : [...prev, room]
    );
  };

  const isRoomSelected = (roomId: string) => {
    return selectedRooms.some((r) => r.id === roomId);
  };

  const clearReservation = () => {
    setSelectedRooms([]);
    try {
      localStorage.removeItem("cvi_cart_rooms");
    } catch (e) {
      console.error(e);
    }
  };

  const clearCart = clearReservation;

  const nightsCount = useMemo(() => {
    if (!checkIn || !checkOut) return 0;
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diffTime = end.getTime() - start.getTime();
    if (diffTime <= 0) return 0;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }, [checkIn, checkOut]);

  const totalAmount = useMemo(() => {
    const nights = nightsCount > 0 ? nightsCount : 1;
    const priceSum = selectedRooms.reduce((acc, r) => acc + (r.price_per_night || 0), 0);
    return nights * priceSum;
  }, [selectedRooms, nightsCount]);

  return (
    <ReservationContext.Provider
      value={{
        selectedRooms,
        checkIn,
        checkOut,
        guestsCount,
        nightsCount,
        totalAmount,
        setDatesAndGuests,
        setStayDates,
        setGuestsCount,
        addRoom,
        removeRoom,
        toggleRoom,
        isRoomSelected,
        clearReservation,
        clearCart,
      }}
    >
      {children}
    </ReservationContext.Provider>
  );
}

export function useReservation() {
  const context = useContext(ReservationContext);
  if (!context) {
    throw new Error("useReservation must be used within a ReservationProvider");
  }
  return context;
}
