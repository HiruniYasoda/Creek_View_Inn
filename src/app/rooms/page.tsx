import Link from "next/link";
import { BedDouble, Users, MapPin, Eye, Calendar, Search, RotateCcw, Clock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import RoomAddCartButton from "@/components/RoomAddCartButton";
import ReservationCartBar from "@/components/ReservationCartBar";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }> | { [key: string]: string | string[] | undefined };
}) {
  let rooms: any[] = [];
  let isFiltered = false;

  const resolvedSearchParams = await searchParams;
  const checkIn = (resolvedSearchParams?.checkIn as string) || "";
  const checkOut = (resolvedSearchParams?.checkOut as string) || "";
  const guestsParam = (resolvedSearchParams?.guests as string) || "";
  const guestsCount = parseInt(guestsParam, 10) || 0;
  const todayStr = new Date().toISOString().split("T")[0];

  if (checkIn && checkOut) {
    isFiltered = true;
  }

  try {
    const { data: dbRooms } = await supabase
      .from("rooms")
      .select("*")
      .order("room_number", { ascending: true });

    let finalRooms = dbRooms || [];

    if (isFiltered && finalRooms.length > 0) {
      // Availability check:
      // overlap condition: check_in < checkOut AND check_out > checkIn
      const { data: overlappingBookings } = await supabase
        .from("bookings")
        .select("room_id, status, hold_expires_at, created_at")
        .neq("status", "cancelled")
        .lt("check_in", checkOut)
        .gt("check_out", checkIn);

      const confirmedRoomIds = new Set<string>();
      const pendingHoldRoomIds = new Set<string>();
      const now = Date.now();

      if (overlappingBookings) {
        for (const b of overlappingBookings) {
          const statusLower = (b.status || "").toLowerCase();
          if (statusLower === "confirmed") {
            confirmedRoomIds.add(b.room_id);
          } else if (statusLower === "pending") {
            const expiryTime = b.hold_expires_at 
              ? new Date(b.hold_expires_at).getTime() 
              : (new Date(b.created_at || now).getTime() + 5 * 3600 * 1000);
            if (expiryTime > now) {
              pendingHoldRoomIds.add(b.room_id);
            }
          }
        }
      }

      // Hide fully confirmed rooms from search results
      finalRooms = finalRooms.filter((room: any) => !confirmedRoomIds.has(room.id));

      // Tag active pending holds on rooms
      finalRooms = finalRooms.map((room: any) => ({
        ...room,
        hasPendingHold: pendingHoldRoomIds.has(room.id)
      }));
    }

    // Filter by guest capacity if provided
    if (guestsCount > 0 && finalRooms.length > 0) {
      finalRooms = finalRooms.filter((room: any) => Number(room.capacity) >= guestsCount);
    }

    if (finalRooms.length > 0) {
      rooms = finalRooms.map((room: any) => ({
        id: room.id,
        name: room.name,
        room_number: room.room_number,
        room_type: room.room_type,
        floor: room.floor,
        capacity: room.capacity,
        price_per_night: Number(room.price_per_night),
        description: room.description,
        amenities: room.amenities,
        hasPendingHold: Boolean(room.hasPendingHold),
        image_drive_ids: room.image_drive_ids && room.image_drive_ids.length > 0
          ? room.image_drive_ids.map((id: string) => id.startsWith("http") ? id : `https://lh3.googleusercontent.com/d/${id}`)
          : [],
        thumbnail_image_id: room.thumbnail_image_id
          ? (room.thumbnail_image_id.startsWith("http") ? room.thumbnail_image_id : `https://lh3.googleusercontent.com/d/${room.thumbnail_image_id}`)
          : ""
      }));
    }
  } catch (error) {
    console.error("Error fetching rooms list:", error);
  }

  const queryParams = new URLSearchParams();
  if (checkIn) queryParams.append("checkIn", checkIn);
  if (checkOut) queryParams.append("checkOut", checkOut);
  if (guestsParam) queryParams.append("guests", guestsParam);
  const backQueryStr = queryParams.toString() ? `?${queryParams.toString()}` : "";

  return (
    <>
      <Header />

      {/* Hero Header */}
      <section className={`${styles.hero} overlay`} id="rooms-hero-section">
        <div className={styles.heroBackground}></div>
        <div className={styles.heroContent}>
          <h1 className={styles.heroTitle} id="rooms-page-title">Luxury Rooms & Suites</h1>
          <p className={styles.heroText}>
            Comfortable highland suites with scenic mountain and creek views
          </p>
        </div>

        {/* Availability Filter — embedded at bottom of hero */}
        <div className={styles.heroFilterBar}>
          <form action="/rooms" method="GET" className={styles.filterForm}>
            <div className={styles.filterRow}>
              {/* Check-In Date Field */}
              <div className={styles.inputGroup}>
                <label htmlFor="checkIn" className={styles.inputLabel}>
                  <Calendar size={13} className={styles.inputLabelIcon} />
                  Check-in Date
                </label>
                <input
                  type="date"
                  id="checkIn"
                  name="checkIn"
                  defaultValue={checkIn}
                  min={todayStr}
                  className={styles.dateInput}
                  required
                />
              </div>

              <div className={styles.availDivider} aria-hidden="true" />

              {/* Check-Out Date Field */}
              <div className={styles.inputGroup}>
                <label htmlFor="checkOut" className={styles.inputLabel}>
                  <Calendar size={13} className={styles.inputLabelIcon} />
                  Check-out Date
                </label>
                <input
                  type="date"
                  id="checkOut"
                  name="checkOut"
                  defaultValue={checkOut}
                  min={checkIn || todayStr}
                  className={styles.dateInput}
                  required
                />
              </div>

              <div className={styles.availDivider} aria-hidden="true" />

              {/* Guests Count Field */}
              <div className={styles.inputGroup}>
                <label htmlFor="guests" className={styles.inputLabel}>
                  <Users size={13} className={styles.inputLabelIcon} />
                  Guests
                </label>
                <select
                  id="guests"
                  name="guests"
                  defaultValue={guestsParam || "1"}
                  className={styles.dateInput}
                  style={{ cursor: "pointer", background: "transparent" }}
                >
                  <option value="1">1 Guest</option>
                  <option value="2">2 Guests</option>
                  <option value="3">3 Guests</option>
                  <option value="4">4 Guests</option>
                  <option value="5">5+ Guests</option>
                </select>
              </div>

              {/* Action Buttons */}
              <div className={styles.filterActionGroup}>
                <button
                  type="submit"
                  className={styles.searchSubmitBtn}
                  id="rooms-search-submit-btn"
                >
                  <Search size={15} />
                  <span>Search</span>
                </button>
                {(isFiltered || guestsParam) && (
                  <Link
                    href="/rooms"
                    className={styles.searchClearBtn}
                    id="rooms-search-reset-btn"
                    title="Clear filter"
                  >
                    <RotateCcw size={14} />
                    <span>Reset</span>
                  </Link>
                )}
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Call to Action Bar */}
      <section className={styles.ctaBar} id="rooms-cta-bar">
        <div className="container">
          <div className={styles.ctaContent}>
            <p className={styles.ctaText}>
              Experience Mountain Living <span className={styles.ctaDivider}>–</span> <span className={styles.ctaSubtitle}>Cozy stays beside the flowing creek</span>
            </p>
            <Link href="/reservation" className="btn btn-primary" id="rooms-cta-btn">
              Reserve now
            </Link>
          </div>
        </div>
      </section>

      {/* Rooms Listing Grid */}
      <section className={styles.roomsSection} id="rooms-list-section">
        <div className="container">

          {(isFiltered || guestsParam) && (
            <div className={styles.filterAlert}>
              <p style={{ margin: 0 }}>
                Showing available rooms
                {checkIn && checkOut ? (
                  <> from <strong>{checkIn}</strong> to <strong>{checkOut}</strong></>
                ) : null}
                {guestsCount > 0 ? (
                  <> for <strong>{guestsCount} {guestsCount === 1 ? "Guest" : "Guests"}</strong></>
                ) : null}.
              </p>
              <Link href="/rooms" className={styles.clearFilterBtn}>
                Clear filters
              </Link>
            </div>
          )}

          <div className={styles.grid}>
            {rooms.length === 0 ? (
              <div style={{ textAlign: "center", gridColumn: "1 / -1", padding: "4rem 0" }}>
                <p style={{ color: "var(--text-secondary)" }}>No rooms available matching your criteria at the moment.</p>
              </div>
            ) : (
              rooms.map((room) => (
                <div key={room.id} className={styles.card} id={`room-item-${room.id}`}>
                  {/* The card overlay link covers the entire card at z-index 1 */}
                  <Link
                    href={`/rooms/${room.id}${backQueryStr}`}
                    className={styles.cardLinkOverlay}
                    aria-label={`View details and photos for ${room.name}`}
                  />

                  <div
                    className={styles.imageArea}
                    style={{
                      backgroundImage: room.thumbnail_image_id
                        ? `url(${room.thumbnail_image_id})`
                        : (room.image_drive_ids && room.image_drive_ids.length > 0
                          ? `url(${room.image_drive_ids[0]})`
                          : `url(https://images.unsplash.com/photo-1611891405914-ee7266898957?q=80&w=800)`)
                    }}
                  >
                    <span className={styles.typeTag}>{room.room_type}</span>
                    <span className={styles.priceTag}>{room.price_per_night.toLocaleString()} LKR</span>
                  </div>
                  <div className={styles.details}>
                    <h3 className={styles.name}>{room.name}</h3>

                    {room.hasPendingHold && (
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.35rem",
                          padding: "0.22rem 0.55rem",
                          borderRadius: "0.35rem",
                          backgroundColor: "#fef3c7",
                          border: "1px solid #fde047",
                          color: "#92400e",
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          marginBottom: "0.45rem"
                        }}
                        title="Another guest has requested a hold on this room. You may still add it as a backup request."
                      >
                        <Clock size={12} />
                        <span>1 Request Pending (Awaiting verification)</span>
                      </div>
                    )}

                    <div className={styles.meta}>
                      <div className={styles.metaItem}>
                        <MapPin size={14} style={{ color: "var(--primary-gold)" }} />
                        <span>{room.floor}</span>
                      </div>
                      <div className={styles.metaItem}>
                        <Users size={14} style={{ color: "var(--primary-gold)" }} />
                        <span>Up to {room.capacity} Guests</span>
                      </div>
                    </div>

                    <div className={styles.cardActions}>
                      <Link
                        href={`/rooms/${room.id}${backQueryStr}`}
                        className={`btn btn-secondary ${styles.actionBtn}`}
                        id={`view-room-${room.id}`}
                      >
                        View Room
                      </Link>
                      
                      {/* E-Commerce Add / Remove Cart Button */}
                      <RoomAddCartButton room={room} variant="cardAction" />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Floating E-Commerce Cart Bar */}
      <ReservationCartBar />

      <Footer />
    </>
  );
}
