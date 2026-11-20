"use client";

import React, { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { 
  Calendar, 
  Users, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight, 
  ShieldCheck, 
  MapPin, 
  Clock, 
  X,
  Info
} from "lucide-react";
import BookingHeader from "@/components/customer/BookingHeader";
import RoomCard from "@/components/customer/RoomCard";
import RoomGalleryModal from "@/components/customer/RoomGalleryModal";
import type { Room } from "@/types/database.types";

// Luxury hotel suite photos tailored for Nuwara Eliya mountain creek ambiance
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
  const [guestCount, setGuestCount] = useState<number>(2);

  // Set initial dates inside useEffect to satisfy Next.js prerendering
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
  
  // 3. Modal / Confirmation State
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

  // Compute number of nights
  const nightsCount = useMemo(() => {
    if (!checkIn || !checkOut) return 1;
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 1;
  }, [checkIn, checkOut]);

  // Compute total amount for selected rooms
  const totalAmount = useMemo(() => {
    const selectedRooms = rooms.filter((r) => selectedRoomIds.includes(r.id));
    const perNightTotal = selectedRooms.reduce((acc, r) => acc + Number(r.room_price), 0);
    return perNightTotal * nightsCount;
  }, [rooms, selectedRoomIds, nightsCount]);

  // Handle Add / Remove Room for Reservation (Add to Cart style)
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
    <div className="min-h-screen bg-[#090d12] text-zinc-100 flex flex-col font-sans">
      
      {/* 1. TOP STICKY HEADER WITH CONFIRMATION BUTTON */}
      <BookingHeader
        selectedCount={selectedRoomIds.length}
        totalAmount={totalAmount}
        nightsCount={nightsCount}
        onProceedToConfirmation={() => setShowConfirmationDrawer(true)}
      />

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
        
        {/* 2. HERO INTRO & DATE SELECTION ENGINE */}
        <section className="relative rounded-3xl overflow-hidden p-6 sm:p-10 border border-[#c5a880]/30 bg-gradient-to-br from-[#121820] via-[#0d1218] to-[#090d12] shadow-2xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#c5a880]/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10 max-w-3xl mb-8">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-widest bg-[#c5a880]/15 text-[#c5a880] border border-[#c5a880]/30 mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              Direct Resort Reservations
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold text-white tracking-tight leading-tight">
              Select Your Stay & Reserve Your Suite
            </h1>
            <p className="mt-3 text-sm sm:text-base text-zinc-400 max-w-2xl leading-relaxed">
              Experience the tranquility of Nuwara Eliya. Choose your check-in dates below to browse available suites and add rooms to your reservation.
            </p>
          </div>

          {/* DATE SELECTOR BAR */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 sm:p-5 rounded-2xl bg-black/40 border border-zinc-800 backdrop-blur-md">
            
            {/* Check-In Date */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#c5a880]" />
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
                className="w-full bg-[#161c24] border border-zinc-700/80 rounded-xl px-4 py-2.5 text-sm font-medium text-white focus:outline-none focus:border-[#c5a880] transition-colors"
              />
            </div>

            {/* Check-Out Date */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#c5a880]" />
                Check-out Date
              </label>
              <input
                type="date"
                min={checkIn || todayMin}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full bg-[#161c24] border border-zinc-700/80 rounded-xl px-4 py-2.5 text-sm font-medium text-white focus:outline-none focus:border-[#c5a880] transition-colors"
              />
            </div>

            {/* Adults / Guests */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#c5a880]" />
                Total Adults
              </label>
              <select
                value={guestCount}
                onChange={(e) => setGuestCount(Number(e.target.value))}
                className="w-full bg-[#161c24] border border-zinc-700/80 rounded-xl px-4 py-2.5 text-sm font-medium text-white focus:outline-none focus:border-[#c5a880] transition-colors"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10].map((num) => (
                  <option key={num} value={num} className="bg-[#161c24] text-white">
                    {num} {num === 1 ? "Adult" : "Adults"}
                  </option>
                ))}
              </select>
            </div>

          </div>

          {/* Stay summary alert bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400 pt-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#c5a880]" />
              <span>Standard Check-in: <strong>14:00</strong> | Check-out: <strong>11:00</strong></span>
            </div>
            <div className="flex items-center gap-2 text-zinc-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>
                Selected: <strong>{nightsCount} {nightsCount === 1 ? "Night" : "Nights"}</strong>{" "}
                {checkIn && checkOut && (
                  <span>({checkIn} &rarr; {checkOut})</span>
                )}
              </span>
            </div>
          </div>
        </section>

        {/* 3. AVAILABLE ROOMS LISTING */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-800 pb-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-[#c5a880] font-semibold">
                Available Accommodations
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-white mt-1">
                Explore Available Suites ({rooms.length})
              </h2>
            </div>
            
            <p className="text-xs text-zinc-400">
              Select one or multiple rooms to add to your reservation cart.
            </p>
          </div>

          {/* Loading Skeleton */}
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-96 rounded-2xl bg-zinc-900/60 animate-pulse border border-zinc-800" />
              ))}
            </div>
          )}

          {/* Rooms Grid */}
          {!loading && rooms.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 sm:gap-8">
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

          {/* Empty fallback */}
          {!loading && rooms.length === 0 && (
            <div className="p-12 text-center rounded-2xl bg-zinc-900/40 border border-zinc-800">
              <p className="text-lg text-zinc-400">No rooms available at the moment.</p>
            </div>
          )}
        </section>

      </div>

      {/* 4. ROOM GALLERY & DETAILS MODAL */}
      <RoomGalleryModal
        room={galleryRoom}
        onClose={() => setGalleryRoom(null)}
        isAdded={galleryRoom ? selectedRoomIds.includes(galleryRoom.id) : false}
        onToggleReservation={handleToggleReservation}
        fallbackImages={galleryRoom ? (SUITE_FALLBACK_IMAGES[galleryRoom.room_number] || DEFAULT_IMAGES) : DEFAULT_IMAGES}
      />

      {/* 5. CONFIRMATION PREVIEW DRAWER / MODAL */}
      {showConfirmationDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-xl bg-[#11161d] text-zinc-100 rounded-2xl border border-[#c5a880]/40 p-6 sm:p-8 shadow-2xl space-y-6">
            
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#c5a880]/20 flex items-center justify-center text-[#c5a880]">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-serif font-bold text-white">Review Your Reservation</h3>
                  <p className="text-xs text-zinc-400">Ready for guest confirmation</p>
                </div>
              </div>
              <button
                onClick={() => setShowConfirmationDrawer(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Stay details */}
            <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-2 text-sm">
              <div className="flex justify-between text-zinc-400">
                <span>Check-in:</span>
                <span className="text-white font-medium">{checkIn} (from 14:00)</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Check-out:</span>
                <span className="text-white font-medium">{checkOut} (until 11:00)</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Duration:</span>
                <span className="text-[#c5a880] font-semibold">{nightsCount} Nights</span>
              </div>
            </div>

            {/* Selected Rooms List */}
            <div>
              <h4 className="text-xs uppercase tracking-wider text-zinc-400 font-semibold mb-2">
                Selected Rooms ({selectedRoomsList.length})
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {selectedRoomsList.map((room) => (
                  <div
                    key={room.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/50 border border-zinc-800/80 text-sm"
                  >
                    <div>
                      <span className="text-xs text-[#c5a880] font-bold mr-2">Room {room.room_number}</span>
                      <span className="text-white font-medium">{room.name}</span>
                    </div>
                    <span className="text-zinc-300 font-bold">
                      ${(Number(room.room_price) * nightsCount).toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Total Calculation */}
            <div className="p-4 rounded-xl bg-[#090d12] border border-[#c5a880]/30 flex items-center justify-between">
              <div>
                <p className="text-xs uppercase text-zinc-400 font-medium">Estimated Total</p>
                <p className="text-xs text-zinc-500">Includes all {nightsCount} nights</p>
              </div>
              <span className="text-3xl font-bold text-[#c5a880]">
                ${totalAmount.toFixed(0)}
              </span>
            </div>

            {/* Info notice about confirmation step */}
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-950/40 border border-blue-500/30 text-xs text-blue-200">
              <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <span>
                You have reached the reservation summary! Tell me what fields/content you want on the final confirmation step (e.g. Guest Name, NIC, Phone, Advance deposit) and we will plug it in right here!
              </span>
            </div>

            {/* Close / Action button */}
            <button
              onClick={() => setShowConfirmationDrawer(false)}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#b38235] to-[#c5a880] text-black font-bold text-sm tracking-wide hover:from-[#c5a880] hover:to-[#dfc7a7] transition-all"
            >
              Close & Continue Browsing
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
