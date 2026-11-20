"use client";

import React from "react";
import Image from "next/image";
import { Users, Eye, Check, Plus, Bed, Compass } from "lucide-react";
import type { Room } from "@/types/database.types";

interface RoomCardProps {
  room: Room;
  isAdded: boolean;
  nightsCount: number;
  onViewDetails: (room: Room) => void;
  onToggleReservation: (roomId: string) => void;
  fallbackImage: string;
}

export default function RoomCard({
  room,
  isAdded,
  nightsCount,
  onViewDetails,
  onToggleReservation,
  fallbackImage,
}: RoomCardProps) {
  const isFamily = room.capacity >= 4;
  const imageUrl = (room.image_urls && room.image_urls.length > 0 && !room.image_urls[0].startsWith('/images/'))
    ? room.image_urls[0]
    : fallbackImage;

  const pricePerNight = Number(room.room_price);
  const totalPrice = pricePerNight * (nightsCount > 0 ? nightsCount : 1);

  return (
    <div
      className={`group relative flex flex-col rounded-2xl overflow-hidden transition-all duration-300 border ${
        isAdded
          ? "bg-[#141a22] border-emerald-500/60 shadow-[0_0_25px_rgba(16,185,129,0.15)]"
          : "bg-[#0f141b] border-zinc-800 hover:border-[#c5a880]/50 hover:shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
      }`}
    >
      {/* Image Container with Badges */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
        <Image
          src={imageUrl}
          alt={room.name}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f141b] via-transparent to-black/30" />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex gap-2">
          {/* Room Number */}
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-[#c5a880] text-black shadow-md">
            Room {room.room_number}
          </span>
          {/* Family vs Double Badge */}
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide uppercase border shadow-md backdrop-blur-sm ${
              isFamily
                ? "bg-amber-950/80 border-amber-500/60 text-amber-200"
                : "bg-emerald-950/80 border-emerald-500/60 text-emerald-200"
            }`}
          >
            {isFamily ? "Family Suite" : "Double Suite"}
          </span>
        </div>

        {/* Added Indicator Badge */}
        {isAdded && (
          <div className="absolute top-3 right-3 bg-emerald-500 text-white px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 shadow-lg">
            <Check className="w-3.5 h-3.5 stroke-[3]" />
            Selected
          </div>
        )}

        {/* Quick View Floating Button */}
        <button
          onClick={() => onViewDetails(room)}
          className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-black/60 hover:bg-black/90 text-white border border-white/20 text-xs font-medium flex items-center gap-1.5 backdrop-blur-md transition-all hover:scale-105"
        >
          <Eye className="w-3.5 h-3.5 text-[#c5a880]" />
          View Gallery
        </button>
      </div>

      {/* Room Details Body */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div>
          {/* Floor & Meta */}
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
            <span className="flex items-center gap-1 text-[#c5a880] uppercase tracking-wider font-semibold">
              <Compass className="w-3.5 h-3.5" />
              {room.floor}
            </span>
            <span className="flex items-center gap-1 font-medium text-zinc-300">
              <Users className="w-3.5 h-3.5 text-[#c5a880]" />
              {room.capacity} Adults
            </span>
          </div>

          {/* Suite Title */}
          <h3 className="text-xl font-serif font-semibold text-white group-hover:text-[#c5a880] transition-colors line-clamp-1">
            {room.name}
          </h3>

          {/* Short Description */}
          <p className="text-xs text-zinc-400 mt-2 line-clamp-2 leading-relaxed">
            {room.description || "Tranquil creek views, fresh mountain breeze, and serene comfort."}
          </p>

          {/* Key Facilities Pills */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {room.facilities && room.facilities.slice(0, 3).map((facility, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 rounded-md text-[11px] bg-zinc-900 text-zinc-300 border border-zinc-800"
              >
                {facility}
              </span>
            ))}
            {room.facilities && room.facilities.length > 3 && (
              <span className="px-1.5 py-0.5 rounded-md text-[11px] text-[#c5a880] font-medium">
                +{room.facilities.length - 3} more
              </span>
            )}
          </div>
        </div>

        {/* Price & Action Area */}
        <div className="pt-3 border-t border-zinc-800/80">
          <div className="flex items-end justify-between mb-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Rate</p>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-[#c5a880]">
                  ${pricePerNight.toFixed(0)}
                </span>
                <span className="text-xs text-zinc-400">/ night</span>
              </div>
            </div>

            {nightsCount > 1 && (
              <div className="text-right">
                <p className="text-[11px] text-zinc-400">
                  {nightsCount} nights total:
                </p>
                <p className="text-sm font-bold text-white">
                  ${totalPrice.toFixed(0)}
                </p>
              </div>
            )}
          </div>

          {/* Action Buttons Row */}
          <div className="grid grid-cols-2 gap-2">
            {/* View Details Button */}
            <button
              onClick={() => onViewDetails(room)}
              className="px-3 py-2 rounded-xl border border-zinc-700 hover:border-[#c5a880]/60 text-zinc-300 hover:text-white hover:bg-zinc-800/50 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
            >
              <Eye className="w-3.5 h-3.5 text-[#c5a880]" />
              Details
            </button>

            {/* Add for Reservation (Add to Cart style) */}
            <button
              onClick={() => onToggleReservation(room.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold tracking-wide transition-all shadow-md flex items-center justify-center gap-1.5 ${
                isAdded
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-gradient-to-r from-[#b38235] to-[#c5a880] hover:from-[#c5a880] hover:to-[#dfc7a7] text-black"
              }`}
            >
              {isAdded ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  Added
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  Add to Stay
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

