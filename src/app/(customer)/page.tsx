"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  Calendar, 
  Users, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight, 
  Clock, 
  X,
  Info,
  Check
} from "lucide-react";
import BookingHeader from "@/components/customer/BookingHeader";
import RoomCard from "@/components/customer/RoomCard";
import RoomGalleryModal from "@/components/customer/RoomGalleryModal";
import type { Room } from "@/types/database.types";

// High-res photography matching Nuwara Eliya creek resort aesthetic
const SUITE_FALLBACK_IMAGES: Record<string, string[]> = {
  "101": [
    "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80",
  ],
  "102": [
    "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80",
  ],
  "201": [
    "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80",
  ],
  "202": [
    "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
  ],
};

const DEFAULT_IMAGES = [
  "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80",
];

export default function CustomerBookingPage() {
  // 1. Stay Dates & Guest State
  const [todayMin, setTodayMin] = useState<string>("");
  const [checkIn, setCheckIn] = useState<string>("");
  const [checkOut, setCheckOut] = useState<string>("");
  const [totalGuests, setTotalGuests] = useState<number>(2);

  // Set initial dates inside useEffect
  useEffect(() => {
    const d = new Date();
    const today = d.toISOString().split("T")[0];
    const next = new Date(d);
    next.setDate(next.getDate() + 2);
    setTodayMin(today);
    setCheckIn(today);
    setCheckOut(next.toISOString().split("T")[0]);
  }, []);

  // 2. Room Inventory & Cart State
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  
  // 3. Modal & Confirmation Drawer
  const [galleryRoom, setGalleryRoom] = useState<Room | null>(null);
  const [showConfirmationDrawer, setShowConfirmationDrawer] = useState<boolean>(false);

  // Fetch Rooms on Mount
  useEffect(() => {
    async function fetchRooms() {
      try {
        setLoading(true);
        const res = await fetch("/api/rooms");
        if (res.ok) {
          const json = await res.json();
          if (json.rooms && Array.isArray(json.rooms)) {
            setRooms(json.rooms);
          }
        }
      } catch (err) {
        console.error("Failed to load rooms:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchRooms();
  }, []);

  // Calculate nights
  const nightsCount = useMemo(() => {
    if (!checkIn || !checkOut) return 1;
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 1;
  }, [checkIn, checkOut]);

  // Calculate total amount
  const totalAmount = useMemo(() => {
    const selectedRooms = rooms.filter((r) => selectedRoomIds.includes(r.id));
    const perNightTotal = selectedRooms.reduce((acc, r) => acc + Number(r.price_per_night || 0), 0);
    return perNightTotal * nightsCount;
  }, [rooms, selectedRoomIds, nightsCount]);

  // Handle Add/Remove Room
  const handleToggleReservation = (roomId: string) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId)
        ? prev.filter((id) => id !== roomId)
        : [...prev, roomId]
    );
  };

  const selectedRoomsList = useMemo(() => {
    return rooms.filter((r) => selectedRoomIds.includes(r.id));
  }, [rooms, selectedRoomIds]);

  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-900 flex flex-col font-sans">
      
      {/* 1. TOP HEADER MATCHING creek-view-inn.vercel.app */}
      <BookingHeader
        selectedCount={selectedRoomIds.length}
        totalAmount={totalAmount}
        nightsCount={nightsCount}
        onProceedToConfirmation={() => setShowConfirmationDrawer(true)}
      />

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        
        {/* 2. DATE & GUEST SEARCH ENGINE (WHITE THEME, COMPACT) */}
        <section className="bg-white rounded-2xl border border-zinc-200/90 p-4 sm:p-6 shadow-xs">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-zinc-100">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#b38235] block mb-0.5">
                Creek View Inn • Nuwara Eliya
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">
                Reserve Your Stay
              </h1>
            </div>

            {/* TOP DISPLAY: NUMBER OF ROOMS AVAILABLE */}
            <div className="flex items-center gap-2 bg-amber-50/80 border border-[#b38235]/30 rounded-xl px-3.5 py-1.5 self-start sm:self-auto">
              <span className="w-2 h-2 rounded-full bg-[#b38235] animate-pulse"></span>
              <span className="text-xs font-bold text-[#b38235]">
                {rooms.length} Available Rooms
              </span>
            </div>
          </div>

          {/* DATE SELECTOR BAR */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            
            {/* Check-In Date */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#b38235]" />
                Check-in Date
              </label>
              <input
                type="date"
                min={todayMin}
                value={checkIn}
                onChange={(e) => {
                  setCheckIn(e.target.value);
                  if (e.target.value >= checkOut) {
                    const next = new Date(e.target.value);
                    next.setDate(next.getDate() + 1);
                    setCheckOut(next.toISOString().split("T")[0]);
                  }
                }}
                className="w-full bg-zinc-50 border border-zinc-300 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-zinc-900 focus:outline-none focus:border-[#b38235] transition-colors"
              />
            </div>

            {/* Check-Out Date */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#b38235]" />
                Check-out Date
              </label>
              <input
                type="date"
                min={checkIn || todayMin}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-300 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-zinc-900 focus:outline-none focus:border-[#b38235] transition-colors"
              />
            </div>

            {/* Total Guests (Total Count of People) */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#b38235]" />
                Total Guests
              </label>
              <select
                value={totalGuests}
                onChange={(e) => setTotalGuests(Number(e.target.value))}
                className="w-full bg-zinc-50 border border-zinc-300 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-zinc-900 focus:outline-none focus:border-[#b38235] transition-colors"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10].map((num) => (
                  <option key={num} value={num}>
                    {num} {num === 1 ? "Guest (Person)" : "Guests (People)"}
                  </option>
                ))}
              </select>
            </div>

          </div>

          {/* Stay Info Helper */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 pt-2">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#b38235]" />
              <span>Check-in from 14:00 • Check-out until 11:00</span>
            </div>
            {checkIn && checkOut && (
              <span className="font-semibold text-zinc-800">
                {nightsCount} {nightsCount === 1 ? "Night" : "Nights"} Stay Selected
              </span>
            )}
          </div>
        </section>

        {/* 3. AVAILABLE ROOMS LISTING - 3 TO 4 IN A ROW ON DESKTOP, 1 ON MOBILE */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-zinc-900">
              Select Your Rooms
            </h2>
            <span className="text-xs text-zinc-500">
              Showing {rooms.length} Suites
            </span>
          </div>

          {/* Loading Skeleton */}
          {loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-72 rounded-xl bg-zinc-200/60 animate-pulse" />
              ))}
            </div>
          )}

          {/* Room Cards Grid: 3 to 4 on web, 1 on mobile */}
          {!loading && rooms.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {rooms.map((room) => {
                const fallbackImg = SUITE_FALLBACK_IMAGES[room.room_number]?.[0] || DEFAULT_IMAGES[0];
                const isAdded = selectedRoomIds.includes(room.id);

                return (
                  <RoomCard
                    key={room.id}
                    room={room}
                    isAdded={isAdded}
                    nightsCount={nightsCount}
                    onViewDetails={(r) => setGalleryRoom(r)}
                    onToggleReservation={handleToggleReservation}
                    fallbackImage={fallbackImg}
                  />
                );
              })}
            </div>
          )}
        </section>

      </div>

      {/* 4. GALLERY MODAL */}
      <RoomGalleryModal
        room={galleryRoom}
        onClose={() => setGalleryRoom(null)}
        isAdded={galleryRoom ? selectedRoomIds.includes(galleryRoom.id) : false}
        onToggleReservation={handleToggleReservation}
        fallbackImages={galleryRoom ? (SUITE_FALLBACK_IMAGES[galleryRoom.room_number] || DEFAULT_IMAGES) : DEFAULT_IMAGES}
      />

      {/* 5. CONFIRMATION DRAWER (WHITE THEME) */}
      {showConfirmationDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in font-sans">
          <div className="relative w-full max-w-lg bg-white text-zinc-900 rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-2xl space-y-5">
            
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-amber-50 border border-[#b38235]/30 flex items-center justify-center text-[#b38235]">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-zinc-950">Reservation Summary</h3>
                  <p className="text-xs text-zinc-500">Ready for confirmation</p>
                </div>
              </div>
              <button
                onClick={() => setShowConfirmationDrawer(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Stay details */}
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-600">
                <span>Check-in:</span>
                <span className="text-zinc-900 font-semibold">{checkIn} (from 14:00)</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Check-out:</span>
                <span className="text-zinc-900 font-semibold">{checkOut} (until 11:00)</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Stay Duration:</span>
                <span className="text-[#b38235] font-bold">{nightsCount} Nights</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Guests:</span>
                <span className="text-zinc-900 font-semibold">{totalGuests} People</span>
              </div>
            </div>

            {/* Selected Rooms List */}
            <div>
              <h4 className="text-xs uppercase tracking-wider text-zinc-500 font-bold mb-2">
                Selected Rooms ({selectedRoomsList.length})
              </h4>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {selectedRoomsList.map((room) => (
                  <div
                    key={room.id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-50 border border-zinc-200/80 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#b38235] mr-1.5">Room {room.room_number}</span>
                      <span className="font-medium text-zinc-800">{room.name}</span>
                    </div>
                    <span className="font-bold text-zinc-900">
                      Rs. {(Number(room.price_per_night || 0) * nightsCount).toLocaleString()} LKR
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Total Calculation */}
            <div className="p-3.5 rounded-xl bg-amber-50/60 border border-[#b38235]/30 flex items-center justify-between">
              <div>
                <p className="text-xs uppercase font-bold text-zinc-700">Estimated Total</p>
                <p className="text-[11px] text-zinc-500">For {nightsCount} nights</p>
              </div>
              <span className="text-2xl font-extrabold text-[#b38235]">
                ${totalAmount.toFixed(0)}
              </span>
            </div>

            {/* Next Step Guide */}
            <div className="flex items-start gap-2 p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                Tell me what fields you would like to include on the confirmation page (e.g. Guest Name, NIC, Phone, Email, Payment options) and we will plug them right in!
              </span>
            </div>

            {/* Close Button */}
            <button
              onClick={() => setShowConfirmationDrawer(false)}
              className="w-full py-2.5 rounded-xl bg-zinc-900 text-white font-bold text-xs tracking-wide hover:bg-black transition-all"
            >
              Close & Continue Browsing
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
