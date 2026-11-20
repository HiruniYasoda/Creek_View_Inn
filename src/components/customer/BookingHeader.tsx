"use client";

import React from "react";
import Link from "next/link";
import { BedDouble, ArrowRight, Calendar, ShoppingBag } from "lucide-react";

interface BookingHeaderProps {
  selectedCount: number;
  totalAmount: number;
  nightsCount: number;
  onProceedToConfirmation: () => void;
}

export default function BookingHeader({
  selectedCount,
  totalAmount,
  nightsCount,
  onProceedToConfirmation,
}: BookingHeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-[#0c1016]/95 backdrop-blur-md border-b border-[#c5a880]/20 shadow-md transition-all font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
        
        {/* Brand / Logo */}
        <Link 
          href="/" 
          className="flex items-center gap-3 group shrink-0"
        >
          <div className="w-10 h-10 rounded-full bg-[#c5a880]/10 border border-[#c5a880]/50 flex items-center justify-center text-[#c5a880] group-hover:scale-105 transition-transform">
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3zm0 2.84L18 11v7h-2v-6H8v6H6v-7l6-5.16z" />
            </svg>
          </div>
          <div>
            <span className="text-lg sm:text-xl font-serif tracking-wider text-white block font-medium">
              Creek View Inn
            </span>
            <span className="text-[10px] tracking-[0.3em] text-[#c5a880] uppercase block">
              Nuwara Eliya • Reservations
            </span>
          </div>
        </Link>

        {/* Center / Cart Summary (Desktop) */}
        <div className="hidden md:flex items-center gap-4 bg-zinc-900/90 border border-zinc-800 rounded-full py-1.5 px-4 text-xs text-zinc-300">
          <div className="flex items-center gap-1.5 text-zinc-400">
            <Calendar className="w-3.5 h-3.5 text-[#c5a880]" />
            <span>
              {nightsCount} {nightsCount === 1 ? "Night" : "Nights"}
            </span>
          </div>
          <span className="text-zinc-700">|</span>
          <div className="flex items-center gap-1.5">
            <BedDouble className="w-3.5 h-3.5 text-[#c5a880]" />
            <span className="font-medium text-white">
              {selectedCount} {selectedCount === 1 ? "Room" : "Rooms"} Selected
            </span>
          </div>
          {selectedCount > 0 && (
            <>
              <span className="text-zinc-700">|</span>
              <span className="font-bold text-[#c5a880] text-sm">
                ${totalAmount.toFixed(0)} Total
              </span>
            </>
          )}
        </div>

        {/* Right CTA: Top Confirmation Button */}
        <div className="flex items-center gap-3">
          <button
            onClick={onProceedToConfirmation}
            disabled={selectedCount === 0}
            className={`relative group px-4 sm:px-6 py-2.5 rounded-full text-xs sm:text-sm font-semibold tracking-wide transition-all duration-300 flex items-center gap-2 shadow-lg ${
              selectedCount > 0
                ? "bg-gradient-to-r from-[#b38235] to-[#c5a880] text-black hover:from-[#c5a880] hover:to-[#dfc7a7] hover:shadow-[#c5a880]/20 hover:scale-[1.02] cursor-pointer"
                : "bg-zinc-800 text-zinc-500 border border-zinc-700/60 cursor-not-allowed opacity-80"
            }`}
          >
            <ShoppingBag className={`w-4 h-4 ${selectedCount > 0 ? "text-black" : "text-zinc-500"}`} />
            <span>
              {selectedCount > 0 
                ? `Proceed to Confirmation (${selectedCount})` 
                : "Select Room(s) to Confirm"}
            </span>
            {selectedCount > 0 && (
              <ArrowRight className="w-4 h-4 text-black group-hover:translate-x-1 transition-transform" />
            )}
            
            {/* Pulsing indicator when rooms are selected */}
            {selectedCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#c5a880] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-[#b38235]"></span>
              </span>
            )}
          </button>
        </div>

      </div>
    </header>
  );
}

