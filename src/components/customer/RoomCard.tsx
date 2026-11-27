"use client";

import React from "react";
import Image from "next/image";
import { Users, Eye, Check, Plus } from "lucide-react";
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
  
  // Safe image URL resolver
  const imageUrl = (room.image_drive_ids && room.image_drive_ids.length > 0)
    ? room.image_drive_ids[0]
    : fallbackImage;

  const pricePerNight = Number(room.price_per_night || 0);
  const totalPrice = pricePerNight * (nightsCount > 0 ? nightsCount : 1);

  const amenitiesList = typeof room.amenities === "string"
    ? room.amenities.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  return (
    <div
      className={`group relative flex flex-col rounded-xl overflow-hidden bg-white border transition-all duration-200 ${
        isAdded
          ? "border-emerald-500 shadow-md ring-2 ring-emerald-500/20"
          : "border-zinc-200 hover:border-[#b38235]/60 hover:shadow-md"
      }`}
    >
      {/* Compact Image Container */}
      <div className="relative aspect-[16/11] w-full overflow-hidden bg-zinc-100">
        <Image
          src={imageUrl}
          alt={room.name}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-60" />

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[#b38235] text-white shadow-xs">
            Room {room.room_number}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide border shadow-xs ${
              isFamily
                ? "bg-amber-50 text-amber-900 border-amber-300"
                : "bg-emerald-50 text-emerald-900 border-emerald-300"
            }`}
          >
            {isFamily ? "Family" : "Double"}
          </span>
        </div>

        {/* Selected Ribbon */}
        {isAdded && (
          <div className="absolute top-2.5 right-2.5 bg-emerald-600 text-white px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-xs">
            <Check className="w-3 h-3 stroke-[3]" />
            Added
          </div>
        )}
      </div>

      {/* Room Details Content */}
      <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3">
        <div>
          {/* Floor & Capacity */}
          <div className="flex items-center justify-between text-[11px] text-zinc-500 mb-1">
            <span className="font-medium text-zinc-600">{room.floor}</span>
            <span className="flex items-center gap-1 font-semibold text-zinc-700">
              <Users className="w-3 h-3 text-[#b38235]" />
              Up to {room.capacity} Guests
            </span>
          </div>

          {/* Suite Title */}
          <h3 className="text-sm font-bold text-zinc-900 group-hover:text-[#b38235] transition-colors line-clamp-1">
            {room.name}
          </h3>

          {/* Amenities Pills */}
          <div className="mt-2 flex flex-wrap gap-1">
            {amenitiesList.slice(0, 3).map((facility, idx) => (
              <span
                key={idx}
                className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-100 text-zinc-600 font-medium border border-zinc-200/60"
              >
                {facility}
              </span>
            ))}
            {amenitiesList.length > 3 && (
              <span className="px-1 py-0.5 text-[10px] text-[#b38235] font-semibold">
                +{amenitiesList.length - 3}
              </span>
            )}
          </div>
        </div>

        {/* Pricing & Buttons Row */}
        <div className="pt-2.5 border-t border-zinc-100">
          <div className="flex items-baseline justify-between mb-2.5">
            <div>
              <span className="text-base font-extrabold text-zinc-950">
                Rs. {pricePerNight.toLocaleString()}
              </span>
              <span className="text-[11px] text-zinc-500 ml-1">LKR / night</span>
            </div>
            {nightsCount > 1 && (
              <span className="text-[11px] font-semibold text-zinc-600">
                Rs. {totalPrice.toLocaleString()} ({nightsCount}n)
              </span>
            )}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => onViewDetails(room)}
              className="px-2.5 py-1.5 rounded-lg border border-zinc-300 text-zinc-700 hover:text-zinc-950 hover:bg-zinc-50 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
            >
              <Eye className="w-3 h-3 text-zinc-500" />
              View
            </button>

            <button
              onClick={() => onToggleReservation(room.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold tracking-wide transition-all shadow-xs flex items-center justify-center gap-1 ${
                isAdded
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-[#b38235] hover:bg-[#9a6e2a] text-white"
              }`}
            >
              {isAdded ? (
                <>
                  <Check className="w-3 h-3 stroke-[3]" />
                  Added
                </>
              ) : (
                <>
                  <Plus className="w-3 h-3 stroke-[2.5]" />
                  Add
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
