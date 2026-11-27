"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import styles from "./SearchBar.module.css";

export default function SearchBar() {
  const router = useRouter();
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("1");
  const [minDate, setMinDate] = useState("");

  useEffect(() => {
    setMinDate(new Date().toISOString().split("T")[0]);
  }, []);

  const handleSearch = (e: React.MouseEvent) => {
    e.preventDefault();
    const query = new URLSearchParams();
    if (checkIn) query.append("checkIn", checkIn);
    if (checkOut) query.append("checkOut", checkOut);
    if (guests) query.append("guests", guests);
    
    router.push(`/rooms?${query.toString()}`);
  };

  return (
    <div className={styles.searchBar} id="booking-search-bar">
      <div className={styles.searchField}>
        <label className={styles.searchLabel}>Check In</label>
        <input 
          type="date" 
          className={styles.searchInput} 
          id="search-checkin-date"
          value={checkIn}
          onChange={(e) => setCheckIn(e.target.value)}
          min={minDate || undefined}
        />
      </div>
      <div className={styles.searchField}>
        <label className={styles.searchLabel}>Check Out</label>
        <input 
          type="date" 
          className={styles.searchInput} 
          id="search-checkout-date"
          value={checkOut}
          onChange={(e) => setCheckOut(e.target.value)}
          min={checkIn || minDate || undefined}
        />
      </div>
      <div className={styles.searchField}>
        <label className={styles.searchLabel}>Guests</label>
        <select 
          className={styles.searchInput} 
          id="search-guests-count"
          value={guests}
          onChange={(e) => setGuests(e.target.value)}
        >
          <option value="1">1 Guest</option>
          <option value="2">2 Guests</option>
          <option value="3">3 Guests</option>
          <option value="4">4 Guests</option>
          <option value="5">5+ Guests</option>
        </select>
      </div>
      
      <button 
        type="button"
        onClick={handleSearch}
        className="btn btn-primary"
        style={{ width: "100%", height: "48px", fontSize: "0.85rem", marginTop: "0.5rem" }}
        id="search-submit-btn"
      >
        Show Available Rooms
      </button>
    </div>
  );
}
