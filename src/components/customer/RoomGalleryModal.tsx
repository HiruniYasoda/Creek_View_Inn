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

  const validRoomImages = (room.image_urls && room.image_urls.length > 0 && !room.image_urls[0].startsWith('/images/'))
    ? room.image_urls
    : fallbackImages;

  const images = validRoomImages.length > 0 ? validRoomImages : fallbackImages;

  const isFamily = room.capacity >= 4;

  const nextImage = () => {
    setActiveImageIdx((prev) => (prev + 1) % images.length);
  };

  const prevImage = () => {
    setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-in">
      <div 
        className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#11161d] text-zinc-100 rounded-2xl border border-[#c5a880]/30 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2.5 rounded-full bg-black/60 text-zinc-300 hover:text-white hover:bg-black/90 transition-all border border-zinc-700"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Image Gallery Showcase */}
        <div className="relative aspect-[16/10] sm:aspect-[21/9] w-full overflow-hidden bg-zinc-950">
          <Image
            src={images[activeImageIdx]}
            alt={room.name}
            fill
            className="object-cover transition-opacity duration-300"
            sizes="(max-width: 1200px) 100vw, 1000px"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#11161d] via-transparent to-black/30" />

          {/* Gallery navigation controls */}
          {images.length > 1 && (
            <>
              <button
                onClick={prevImage}
                className="absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/80 border border-zinc-700 transition"
                aria-label="Previous image"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={nextImage}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/80 border border-zinc-700 transition"
                aria-label="Next image"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              {/* Dots */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
                {images.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIdx(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === activeImageIdx ? "w-6 bg-[#c5a880]" : "w-2 bg-white/40"
                    }`}
                  />
                ))}
              </div>
            </>
          )}

          {/* Badges on Gallery */}
          <div className="absolute top-4 left-4 flex gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase bg-[#c5a880] text-black">
              Room {room.room_number}
            </span>
            <span className={`px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase border ${
              isFamily 
                ? "bg-amber-950/70 border-amber-500/50 text-amber-200" 
                : "bg-emerald-950/70 border-emerald-500/50 text-emerald-200"
            }`}>
              {isFamily ? "Family Suite" : "Double Deluxe Suite"}
            </span>
          </div>
        </div>

        {/* Room Details Content */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
            <div>
              <span className="text-xs uppercase tracking-widest text-[#c5a880]">
                {room.floor}
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif text-white font-semibold">
                {room.name}
              </h2>
            </div>
            
            <div className="text-left sm:text-right">
              <div className="flex items-baseline gap-1 sm:justify-end">
                <span className="text-3xl font-bold text-[#c5a880]">
                  ${Number(room.room_price).toFixed(0)}
                </span>
                <span className="text-xs text-zinc-400">/ night</span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">Taxes & breakfast options available</p>
            </div>
          </div>

          {/* Capacity & Highlights */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-900/80 border border-zinc-800">
              <Users className="w-5 h-5 text-[#c5a880]" />
              <div>
                <p className="text-xs text-zinc-400">Capacity</p>
                <p className="text-sm font-medium text-white">{room.capacity} Adults</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-900/80 border border-zinc-800">
              <Bed className="w-5 h-5 text-[#c5a880]" />
              <div>
                <p className="text-xs text-zinc-400">Bedding</p>
                <p className="text-sm font-medium text-white">
                  {isFamily ? "2 Queen Beds" : "1 King Bed"}
                </p>
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 flex items-center gap-2.5 p-3 rounded-xl bg-zinc-900/80 border border-zinc-800">
              <Sparkles className="w-5 h-5 text-[#c5a880]" />
              <div>
                <p className="text-xs text-zinc-400">Location</p>
                <p className="text-sm font-medium text-white">{room.floor}</p>
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <h4 className="text-sm uppercase tracking-wider text-zinc-400 font-semibold mb-2">
              About This Suite
            </h4>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
              {room.description || "Enjoy the tranquil natural creek views and soothing whispers of flowing water in this exquisitely furnished suite."}
            </p>
          </div>

          {/* Facilities / Amenities */}
          <div>
            <h4 className="text-sm uppercase tracking-wider text-zinc-400 font-semibold mb-3">
              Room Facilities & Amenities
            </h4>
            <div className="flex flex-wrap gap-2">
              {room.facilities && room.facilities.length > 0 ? (
                room.facilities.map((facility, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900/90 text-zinc-200 border border-zinc-800 hover:border-[#c5a880]/40 transition"
                  >
                    <Check className="w-3.5 h-3.5 text-[#c5a880]" />
                    {facility}
                  </span>
                ))
              ) : (
                <span className="text-xs text-zinc-500">Free Wi-Fi, Balcony, King Bed, Mountain Air</span>
              )}
            </div>
          </div>

          {/* Modal Bottom Actions */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-zinc-800">
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl border border-zinc-700 text-zinc-300 hover:bg-zinc-800 transition text-sm font-medium"
            >
              Back to Room List
            </button>

            <button
              onClick={() => onToggleReservation(room.id)}
              className={`w-full sm:w-auto px-8 py-3 rounded-xl text-sm font-bold tracking-wide transition-all shadow-lg flex items-center justify-center gap-2 ${
                isAdded
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-gradient-to-r from-[#b38235] to-[#c5a880] hover:from-[#c5a880] hover:to-[#dfc7a7] text-black"
              }`}
            >
              {isAdded ? (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  Added to Reservation (Click to Remove)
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

