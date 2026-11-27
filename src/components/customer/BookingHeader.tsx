"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Sun, ArrowRight, Check, ShoppingBag, Menu, X } from "lucide-react";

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200/90 shadow-xs font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4">
        
        {/* Brand Logo - Exact from creek-view-inn.vercel.app */}
        <Link 
          href="/" 
          className="flex items-center gap-2.5 shrink-0 group"
        >
          {/* Creek View Inn Icon */}
          <div className="w-9 h-9 rounded-full bg-amber-50 border border-[#b38235]/30 flex items-center justify-center text-[#b38235]">
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3zm0 2.84L18 11v7h-2v-6H8v6H6v-7l6-5.16z" />
            </svg>
          </div>
          <div>
            <span className="text-base sm:text-lg font-bold text-zinc-900 tracking-tight leading-none block">
              Creek View Inn
            </span>
            <span className="text-[9px] tracking-[0.25em] text-[#b38235] font-bold uppercase block mt-0.5">
              NUWARA ELIYA
            </span>
          </div>
        </Link>

        {/* Center Desktop Navigation - Exact from creek-view-inn.vercel.app */}
        <nav className="hidden lg:flex items-center gap-7 text-xs font-medium text-zinc-600">
          <a href="https://creek-view-inn.vercel.app/" className="hover:text-zinc-900 transition-colors">
            Home
          </a>
          <a href="https://creek-view-inn.vercel.app/about" className="hover:text-zinc-900 transition-colors">
            About
          </a>
          <a href="https://creek-view-inn.vercel.app/rooms" className="hover:text-zinc-900 transition-colors">
            Rooms
          </a>
          <a href="https://creek-view-inn.vercel.app/restaurant" className="hover:text-zinc-900 transition-colors">
            Restaurant
          </a>
          <a href="https://creek-view-inn.vercel.app/travel-guide" className="hover:text-zinc-900 transition-colors">
            Travel
          </a>
          <a href="https://creek-view-inn.vercel.app/contact" className="hover:text-zinc-900 transition-colors">
            Contact
          </a>
          <span className="text-[#b38235] font-semibold">
            Reservation
          </span>
        </nav>

        {/* Right CTA Area: "Rent a Vehicle" Button + Theme Toggle + Confirmation Cart Button */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          
          {/* "Rent a Vehicle" Button (matches live site) */}
          <a
            href="https://creek-view-inn.vercel.app/vehicle-rental"
            className="hidden sm:inline-flex items-center px-4 py-2 rounded-full text-xs font-semibold bg-[#b38235] hover:bg-[#9a6e2a] text-white shadow-xs transition-all hover:scale-[1.02]"
          >
            Rent a Vehicle
          </a>

          {/* Theme Switcher Icon */}
          <button
            type="button"
            className="w-8 h-8 rounded-full border border-zinc-200 bg-zinc-50 flex items-center justify-center text-zinc-600 hover:text-zinc-900 transition-colors"
            title="Theme"
            aria-label="Toggle theme"
          >
            <Sun className="w-4 h-4 text-zinc-600" />
          </button>

          {/* Reservation / Confirmation Cart Button */}
          <button
            onClick={onProceedToConfirmation}
            disabled={selectedCount === 0}
            className={`relative px-3.5 sm:px-4 py-2 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 shadow-xs ${
              selectedCount > 0
                ? "bg-zinc-900 text-white hover:bg-black cursor-pointer hover:scale-[1.02]"
                : "bg-zinc-100 text-zinc-400 border border-zinc-200 cursor-not-allowed"
            }`}
          >
            <ShoppingBag className={`w-3.5 h-3.5 ${selectedCount > 0 ? "text-[#b38235]" : "text-zinc-400"}`} />
            <span>
              {selectedCount > 0 
                ? `Confirm (${selectedCount}) • $${totalAmount.toFixed(0)}` 
                : "Confirm"}
            </span>
            {selectedCount > 0 && (
              <ArrowRight className="w-3.5 h-3.5 text-white" />
            )}
            {selectedCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#b38235] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#b38235]"></span>
              </span>
            )}
          </button>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-1.5 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

        </div>

      </div>

      {/* Mobile Nav Dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-zinc-200 bg-white px-4 py-3 space-y-2 text-xs font-medium text-zinc-700">
          <a href="https://creek-view-inn.vercel.app/" className="block py-1 hover:text-zinc-950">Home</a>
          <a href="https://creek-view-inn.vercel.app/about" className="block py-1 hover:text-zinc-950">About</a>
          <a href="https://creek-view-inn.vercel.app/rooms" className="block py-1 hover:text-zinc-950">Rooms</a>
          <a href="https://creek-view-inn.vercel.app/restaurant" className="block py-1 hover:text-zinc-950">Restaurant</a>
          <a href="https://creek-view-inn.vercel.app/travel-guide" className="block py-1 hover:text-zinc-950">Travel</a>
          <a href="https://creek-view-inn.vercel.app/contact" className="block py-1 hover:text-zinc-950">Contact</a>
          <a href="https://creek-view-inn.vercel.app/vehicle-rental" className="block py-1 text-[#b38235] font-semibold">Rent a Vehicle</a>
        </div>
      )}
    </header>
  );
}
