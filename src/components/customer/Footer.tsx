import React from "react";
import Link from "next/link";
import { MapPin, Phone, Mail, MessageSquare } from "lucide-react";

export default function CustomerFooter() {
  return (
    <footer className="bg-[#0b0f14] text-zinc-300 border-t border-[#c5a880]/20 pt-16 pb-8 font-sans">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 pb-12 border-b border-zinc-800/80">
          
          {/* Brand Column */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#c5a880]/10 border border-[#c5a880]/40 flex items-center justify-center text-[#c5a880]">
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3zm0 2.84L18 11v7h-2v-6H8v6H6v-7l6-5.16z" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-serif tracking-wider text-white">Creek View Inn</h3>
                <p className="text-xs tracking-[0.25em] text-[#c5a880] uppercase">Nuwara Eliya</p>
              </div>
            </div>
            
            <p className="text-sm text-zinc-400 leading-relaxed max-w-sm">
              Elevating the art of luxury hospitality in the heart of Nuwara Eliya. Embrace nature, comfort, and unmatched serenity.
            </p>

            {/* Social Links */}
            <div className="flex items-center gap-3 pt-2">
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-[#c5a880] hover:border-[#c5a880]/50 transition-colors"
                aria-label="Facebook"
              >
                <span className="font-bold text-sm">f</span>
              </a>
              <a
                href="#reviews"
                className="w-9 h-9 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-[#c5a880] hover:border-[#c5a880]/50 transition-colors"
                aria-label="Reviews"
              >
                <MessageSquare className="w-4 h-4" />
              </a>
              <a
                href="mailto:creekviewiinn@gmail.com"
                className="w-9 h-9 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-[#c5a880] hover:border-[#c5a880]/50 transition-colors"
                aria-label="Email Us"
              >
                <Mail className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold tracking-wider text-[#c5a880] uppercase mb-4">
              Quick Links
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a href="https://creek-view-inn.vercel.app/about" className="hover:text-[#c5a880] transition-colors">
                  Our Story
                </a>
              </li>
              <li>
                <a href="https://creek-view-inn.vercel.app/rooms" className="hover:text-[#c5a880] transition-colors">
                  Luxury Rooms
                </a>
              </li>
              <li>
                <a href="https://creek-view-inn.vercel.app/restaurant" className="hover:text-[#c5a880] transition-colors">
                  Dining Experience
                </a>
              </li>
              <li>
                <a href="https://creek-view-inn.vercel.app/travel-guide" className="hover:text-[#c5a880] transition-colors">
                  Travel Guide
                </a>
              </li>
              <li>
                <span className="text-[#c5a880] font-medium">Reservations</span>
              </li>
              <li>
                <a href="https://creek-view-inn.vercel.app/vehicle-rental" className="hover:text-[#c5a880] transition-colors">
                  Vehicle Rentals
                </a>
              </li>
              <li>
                <a href="https://creek-view-inn.vercel.app/contact" className="hover:text-[#c5a880] transition-colors">
                  Contact Us
                </a>
              </li>
            </ul>
          </div>

          {/* Get In Touch */}
          <div>
            <h4 className="text-sm font-semibold tracking-wider text-[#c5a880] uppercase mb-4">
              Get In Touch
            </h4>
            <ul className="space-y-3.5 text-sm">
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#c5a880] shrink-0 mt-0.5" />
                <span>Creek View Inn, Nuwara Eliya, Sri Lanka</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#c5a880] shrink-0" />
                <a href="tel:+94765235639" className="hover:text-[#c5a880] transition-colors">
                  +94 76 523 5639
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#c5a880] shrink-0" />
                <a href="mailto:creekviewiinn@gmail.com" className="hover:text-[#c5a880] transition-colors">
                  creekviewiinn@gmail.com
                </a>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p>
            © 2026 Creek View Inn. All rights reserved. Powered by{" "}
            <a
              href="https://www.alyxra.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-400 hover:text-[#c5a880] font-medium transition-colors"
            >
              ALYXRA
            </a>
          </p>
          <Link
            href="/frontdesk"
            className="text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            Staff Login
          </Link>
        </div>
      </div>
    </footer>
  );
}

