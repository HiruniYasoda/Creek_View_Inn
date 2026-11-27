"use client";

import React, { useState } from "react";
import Image from "next/image";
import { X, Check, Users, Bed, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import type { Room } from "@/types/database.types";

interface RoomGalleryModalProps {
  room: Room | null;
  onClose: () => void;
  isAdded: boolean;
  onToggleReservation: (roomId: string) => void;
  fallbackImages: string[];
}

export default function RoomGalleryModal({
  room,
  onClose,
  isAdded,
  onToggleReservation,
  fallbackImages,
}: RoomGalleryModalProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  if (!room) return null;

  const validRoomImages = (room.image_drive_ids && room.image_drive_ids.length > 0)
    ? room.image_drive_ids
    : fallbackImages;

  const images = validRoomImages.length > 0 ? validRoomImages : fallbackImages;
  const isFamily = room.capacity >= 4;

  const amenitiesList = typeof room.amenities === "string"
    ? room.amenities.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const nextImage = () => {
    setActiveImageIdx((prev) => (prev + 1) % images.length);
  };

  const prevImage = () => {
    setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs animate-fade-in font-sans">
      <div 
        className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white text-zinc-900 rounded-2xl border border-zinc-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-20 p-2 rounded-full bg-white/80 hover:bg-white text-zinc-600 hover:text-zinc-900 border border-zinc-200 shadow-sm transition-all"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Gallery Image Display */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100">
          <Image
            src={images[activeImageIdx]}
            alt={room.name}
            fill
            className="object-cover transition-opacity duration-300"
            sizes="(max-width: 1024px) 100vw, 800px"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />

          {/* Navigation Arrows */}
          {images.length > 1 && (
            <>
              <button
                onClick={prevImage}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 text-zinc-800 hover:bg-white shadow-md transition"
                aria-label="Previous"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={nextImage}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 text-zinc-800 hover:bg-white shadow-md transition"
                aria-label="Next"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {/* Pagination Dots */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
                {images.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIdx(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === activeImageIdx ? "w-5 bg-[#b38235]" : "w-1.5 bg-white/70"
                    }`}
                  />
                ))}
              </div>
            </>
          )}

          {/* Top Badges */}
          <div className="absolute top-3.5 left-3.5 flex gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-[#b38235] text-white shadow-xs">
              Room {room.room_number}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border shadow-xs ${
              isFamily 
                ? "bg-amber-50 text-amber-900 border-amber-300" 
                : "bg-emerald-50 text-emerald-900 border-emerald-300"
            }`}>
              {isFamily ? "Family Suite" : "Double Suite"}
            </span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[#b38235] font-bold">
                {room.floor}
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950">
                {room.name}
              </h2>
            </div>
            
            <div className="text-left sm:text-right">
              <span className="text-2xl font-extrabold text-[#b38235]">
                Rs. {Number(room.price_per_night || 0).toLocaleString()}
              </span>
              <span className="text-xs text-zinc-500 ml-1">LKR / night</span>
            </div>
          </div>

          {/* Highlights */}
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
              <div className="flex items-center gap-1.5 text-zinc-500 mb-0.5">
                <Users className="w-3.5 h-3.5 text-[#b38235]" />
                <span>Guests</span>
              </div>
              <p className="font-bold text-zinc-900">{room.capacity} People</p>
            </div>

            <div className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
              <div className="flex items-center gap-1.5 text-zinc-500 mb-0.5">
                <Bed className="w-3.5 h-3.5 text-[#b38235]" />
                <span>Bedding</span>
              </div>
              <p className="font-bold text-zinc-900">{isFamily ? "Family Beds" : "Double Bed"}</p>
            </div>

            <div className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
              <div className="flex items-center gap-1.5 text-zinc-500 mb-0.5">
                <Sparkles className="w-3.5 h-3.5 text-[#b38235]" />
                <span>Floor</span>
              </div>
              <p className="font-bold text-zinc-900">{room.floor}</p>
            </div>
          </div>

          {/* Description */}
          <div>
            <h4 className="text-xs uppercase tracking-wider text-zinc-500 font-semibold mb-1.5">
              Suite Overview
            </h4>
            <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
              {room.description || "Enjoy peaceful creek views, mist-filled mountain air, and unmatched serenity."}
            </p>
          </div>

          {/* Amenities */}
          <div>
            <h4 className="text-xs uppercase tracking-wider text-zinc-500 font-semibold mb-2">
              Room Amenities & Features
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {amenitiesList.length > 0 ? (
                amenitiesList.map((facility, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-zinc-50 text-zinc-700 border border-zinc-200"
                  >
                    <Check className="w-3 h-3 text-[#b38235]" />
                    {facility}
                  </span>
                ))
              ) : (
                <span className="text-xs text-zinc-400">Balcony, Wi-Fi, Hot Water, Mountain View</span>
              )}
            </div>
          </div>

          {/* Bottom Actions */}
          <div className="pt-3 flex items-center justify-between gap-3 border-t border-zinc-100">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-zinc-300 text-zinc-700 hover:bg-zinc-50 text-xs font-semibold"
            >
              Close
            </button>

            <button
              onClick={() => onToggleReservation(room.id)}
              className={`px-5 py-2.5 rounded-lg text-xs font-bold tracking-wide transition-all shadow-xs flex items-center gap-1.5 ${
                isAdded
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-[#b38235] hover:bg-[#9a6e2a] text-white"
              }`}
            >
              {isAdded ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  Added to Stay (Click to Remove)
                </>
              ) : (
                <>+ Add This Room to Reservation</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
