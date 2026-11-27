"use client";

import { use, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BedDouble, Users, MapPin, ChevronLeft, ChevronRight, Calendar, Image as ImageIcon, Eye, X, ShoppingBag } from "lucide-react";
import { supabase } from "@/lib/supabase";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import RoomAddCartButton from "@/components/RoomAddCartButton";
import ReservationCartBar from "@/components/ReservationCartBar";
import styles from "./page.module.css";

// Dynamic routing page props
interface PageProps {
  params: Promise<{ id: string }>;
}



const SAMPLE_PHOTOS: Record<string, { interior: string[]; bathroom: string[] }> = {
  "Family Room": {
    interior: [
      "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1590490360182-c33d57733427?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1611891405914-ee7266898957?q=80&w=1000&auto=format&fit=crop",
    ],
    bathroom: [
      "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1620626011761-996317b8d101?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?q=80&w=1000&auto=format&fit=crop",
    ]
  },
  "Double Room": {
    interior: [
      "https://images.unsplash.com/photo-1590490360182-c33d57733427?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1566665797739-1674de7a421a?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1618773928121-c32242e63f39?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1591088398332-8a7791972843?q=80&w=1000&auto=format&fit=crop",
    ],
    bathroom: [
      "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1604014237800-1c9102c219da?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1507652313519-d4e9174996dd?q=80&w=1000&auto=format&fit=crop",
    ]
  },
  "Deluxe Room": {
    interior: [
      "https://images.unsplash.com/photo-1618773928121-c32242e63f39?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1582719478250-c89cae4db85b?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1608198399988-341f712c3711?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1540518614846-7eded433c457?q=80&w=1000&auto=format&fit=crop",
    ],
    bathroom: [
      "https://images.unsplash.com/photo-1507652313519-d4e9174996dd?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1620626011761-996317b8d101?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?q=80&w=1000&auto=format&fit=crop",
    ]
  },
  "Standard Room": {
    interior: [
      "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1591088398332-8a7791972843?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1582719508461-905c673771fd?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1566665797739-1674de7a421a?q=80&w=1000&auto=format&fit=crop",
    ],
    bathroom: [
      "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?q=80&w=1000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?q=80&w=1000&auto=format&fit=crop",
    ]
  }
};

export default function RoomPhotosPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const rawRoomId = resolvedParams.id;
  const roomId = decodeURIComponent(rawRoomId);

  const [room, setRoom] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"interior" | "bathroom">("interior");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Search parameters availability check
  const searchParams = useSearchParams();
  const checkInParam = searchParams.get("checkIn") || "";
  const checkOutParam = searchParams.get("checkOut") || "";
  const [paramsAvailability, setParamsAvailability] = useState<"available" | "unavailable" | "loading" | null>(null);

  useEffect(() => {
    async function checkQueryAvailability() {
      if (!room || !checkInParam || !checkOutParam) return;
      setParamsAvailability("loading");
      try {
        const { data, error } = await supabase
          .from("bookings")
          .select("id")
          .eq("room_id", room.id)
          .neq("status", "cancelled")
          .lt("check_in", checkOutParam)
          .gt("check_out", checkInParam);

        if (error) throw error;

        if (data && data.length > 0) {
          setParamsAvailability("unavailable");
        } else {
          setParamsAvailability("available");
        }
      } catch (err) {
        console.error("Query availability check error:", err);
        setParamsAvailability(null);
      }
    }
    checkQueryAvailability();
  }, [room, checkInParam, checkOutParam]);

  // Check Availability States
  const [showAvailabilityModal, setShowAvailabilityModal] = useState(false);
  const [checkInDate, setCheckInDate] = useState("");
  const [checkOutDate, setCheckOutDate] = useState("");
  const [checking, setChecking] = useState(false);
  const [availabilityResult, setAvailabilityResult] = useState<"available" | "unavailable" | null>(null);
  const [checkError, setCheckError] = useState("");

  const handleCheckAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInDate || !checkOutDate) {
      setCheckError("Please select both check-in and check-out dates.");
      return;
    }
    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);
    if (checkIn >= checkOut) {
      setCheckError("Check-out date must be after the check-in date.");
      return;
    }
    setChecking(true);
    setCheckError("");
    setAvailabilityResult(null);

    try {
      // Overlap logic: check_in < checkOut AND check_out > checkIn
      const { data, error } = await supabase
        .from("bookings")
        .select("id")
        .eq("room_id", room.id)
        .neq("status", "cancelled")
        .lt("check_in", checkOutDate)
        .gt("check_out", checkInDate);

      if (error) throw error;

      if (data && data.length > 0) {
        setAvailabilityResult("unavailable");
      } else {
        setAvailabilityResult("available");
      }
    } catch (err: any) {
      console.error("Availability check error:", err);
      setCheckError("Failed to check availability. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    async function fetchRoom() {
      if (!roomId) return;
      try {
        console.log("Loading room query for id/code/number:", roomId);

        let query = supabase.from("rooms").select("*");
        const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(roomId);

        if (isUUID) {
          query = query.eq("id", roomId);
        } else {
          query = query.or(`room_code.eq."${roomId}",room_number.eq."${roomId}"`);
        }

        const { data, error } = await query.maybeSingle();

        if (error) {
          console.error("Supabase load error:", error);
        }

        if (data && data.name) {
          setRoom({
            id: data.id,
            name: data.name,
            room_number: data.room_number,
            room_type: data.room_type,
            floor: data.floor,
            capacity: data.capacity,
            price_per_night: Number(data.price_per_night) || 0,
            description: data.description,
            amenities: data.amenities || [],
            image_drive_ids: data.image_drive_ids && data.image_drive_ids.length > 0
              ? data.image_drive_ids.map((id: string) => id.startsWith("http") ? id : `https://lh3.googleusercontent.com/d/${id}`)
              : [],
            bathroom_image_ids: data.bathroom_image_ids && data.bathroom_image_ids.length > 0
              ? data.bathroom_image_ids.map((id: string) => id.startsWith("http") ? id : `https://lh3.googleusercontent.com/d/${id}`)
              : []
          });
        } else {
          setRoom(null);
        }
      } catch (error) {
        console.error("Error fetching room details:", error);
        setRoom(null);
      } finally {
        setLoading(false);
      }
    }
    fetchRoom();
  }, [roomId]);

  // Derive photos based on room data and active category tab
  const roomFallbackPhotos = (room && SAMPLE_PHOTOS[room.room_type]) || SAMPLE_PHOTOS["Double Room"];
  const currentPhotos: string[] = room
    ? (activeTab === "interior"
        ? (room.image_drive_ids && room.image_drive_ids.length > 0 ? room.image_drive_ids : roomFallbackPhotos.interior)
        : (room.bathroom_image_ids && room.bathroom_image_ids.length > 0 ? room.bathroom_image_ids : roomFallbackPhotos.bathroom))
    : [];

  const handlePrevImage = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (lightboxIndex === null || currentPhotos.length === 0) return;
    setLightboxIndex((prev) => (prev === null ? 0 : (prev - 1 + currentPhotos.length) % currentPhotos.length));
  }, [lightboxIndex, currentPhotos.length]);

  const handleNextImage = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (lightboxIndex === null || currentPhotos.length === 0) return;
    setLightboxIndex((prev) => (prev === null ? 0 : (prev + 1) % currentPhotos.length));
  }, [lightboxIndex, currentPhotos.length]);

  // Keyboard navigation & body scroll lock for lightbox modal
  useEffect(() => {
    if (lightboxIndex === null) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) => (prev === null ? 0 : (prev - 1 + currentPhotos.length) % currentPhotos.length));
      } else if (e.key === "ArrowRight") {
        setLightboxIndex((prev) => (prev === null ? 0 : (prev + 1) % currentPhotos.length));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxIndex, currentPhotos.length]);

  if (loading) {
    return (
      <>
        <Header />
        <div className={styles.loadingContainer}>
          <div className={styles.spinner}></div>
          <p>Loading luxury room details...</p>
        </div>
        <Footer />
      </>
    );
  }

  if (!room) {
    return (
      <>
        <Header />
        <div className={styles.errorContainer}>
          <h2>Room Not Found</h2>
          <p>The requested room category could not be loaded.</p>
          <Link href="/rooms" className="btn btn-primary">Back to Rooms</Link>
        </div>
        <Footer />
      </>
    );
  }

  // Determine balcony status
  const hasBalcony = room.amenities && room.amenities.some((a: string) =>
    a.toLowerCase().includes("balcony") && !a.toLowerCase().includes("no balcony")
  );

  const guestsParam = searchParams.get("guests") || "";
  const backQuery = new URLSearchParams();
  if (checkInParam) backQuery.append("checkIn", checkInParam);
  if (checkOutParam) backQuery.append("checkOut", checkOutParam);
  if (guestsParam) backQuery.append("guests", guestsParam);
  const backUrl = `/rooms${backQuery.toString() ? `?${backQuery.toString()}` : ""}`;

  return (
    <>
      <Header />

      {/* Main Content */}
      <main className={styles.main}>
        <div className="container">
          {/* Back Button */}
          <div style={{ marginTop: "1rem" }}>
            <Link href={backUrl} className="backBtn" id="room-detail-back-btn">
              <ChevronLeft size={16} /> Back to Filtered Rooms
            </Link>
          </div>

          {/* Room Summary Header */}
          <div className={styles.header}>
            <div className={styles.titleArea}>
              <span className={styles.roomTypeTag}>{room.room_type || "Double Room"}</span>
              <h1 className={styles.roomNumberLarge}>{room.room_number ? `Room ${room.room_number}` : room.name || "Room"}</h1>
              <div style={{ marginTop: "0.6rem" }}>
                <RoomAddCartButton room={room} variant="detailPage" />
              </div>
            </div>

            {/* Middle: Horizontal boxes for Floor, Capacity, Balcony */}
            <div className={styles.headerBoxes}>
              <div className={styles.headerBox}>
                <span className={styles.boxLabel}>Floor</span>
                <span className={styles.boxValue}>{room.floor || "First Floor"}</span>
              </div>
              <div className={styles.headerBox}>
                <span className={styles.boxLabel}>Capacity</span>
                <span className={styles.boxValue}>{room.capacity || 2} Guests</span>
              </div>
              <div className={styles.headerBox}>
                <span className={styles.boxLabel}>Balcony</span>
                <span className={styles.boxValue}>{hasBalcony ? "With Balcony" : "No Balcony"}</span>
              </div>
            </div>

            <div className={styles.priceArea}>
              <div className={styles.priceContainer}>
                <span className={styles.priceAmount}>{(room.price_per_night || 12000).toLocaleString()}</span>
                <span className={styles.priceUnit}> LKR / night</span>
              </div>
              <button onClick={() => setShowAvailabilityModal(true)} className="btn btn-primary">
                <Calendar size={16} style={{ marginRight: "0.5rem" }} />
                Check Availability
              </button>
            </div>

            {paramsAvailability === "loading" && (
              <div className={styles.statusAlertInfo}>Checking availability for your search...</div>
            )}
            {paramsAvailability === "available" && (
              <div className={styles.statusAlertSuccess}>
                <p style={{ fontWeight: 600 }}>✓ Available from <strong>{checkInParam} (2 PM)</strong> to <strong>{checkOutParam} (11 PM)</strong></p>
                <Link
                  href={`/reservation?room=${room.id}&checkIn=${checkInParam}&checkOut=${checkOutParam}`}
                  className="btn btn-primary"
                  style={{ marginTop: "0.75rem", display: "inline-flex", width: "100%", justifyContent: "center" }}
                >
                  Book Now
                </Link>
              </div>
            )}
            {paramsAvailability === "unavailable" && (
              <div className={styles.statusAlertError}>
                ✗ Unavailable for your selected dates from <strong>{checkInParam} (2 PM)</strong> to <strong>{checkOutParam} (11 PM)</strong>
              </div>
            )}
          </div>


          {/* Gallery Section (Full Width) */}
          <div className={styles.galleryFullWidth}>
            <div className={styles.galleryCard}>
              <div className={styles.galleryHeader}>
                <div className={styles.galleryTitleGroup}>
                  <ImageIcon size={20} className={styles.galleryIcon} />
                  <h2 className={styles.galleryTitle}>Gallery</h2>
                </div>

                {/* Category tabs */}
                <div className={styles.tabs}>
                  <button
                    className={`${styles.tabBtn} ${activeTab === "interior" ? styles.activeTab : ""}`}
                    onClick={() => {
                      setActiveTab("interior");
                      setLightboxIndex(null);
                    }}
                  >
                    Room Interior
                  </button>
                  <button
                    className={`${styles.tabBtn} ${activeTab === "bathroom" ? styles.activeTab : ""}`}
                    onClick={() => {
                      setActiveTab("bathroom");
                      setLightboxIndex(null);
                    }}
                  >
                    Bathroom
                  </button>
                </div>
              </div>

              {/* Hot water notice for bathroom tab */}
              {activeTab === "bathroom" && (
                <div className={styles.hotWaterNotice}>
                  <span>Hot water available</span>
                </div>
              )}

              {/* Photo Grid */}
              <div className={styles.photoGrid}>
                {currentPhotos.map((photoUrl: string, index: number) => (
                  <div
                    key={index}
                    className={styles.photoWrapper}
                    onClick={() => setLightboxIndex(index)}
                  >
                    <div
                      className={styles.photo}
                      style={{ backgroundImage: `url(${photoUrl})` }}
                      role="img"
                      aria-label={`${room.name || "Room"} ${activeTab === "interior" ? "interior" : "bathroom"} photo ${index + 1}`}
                    />
                    <div className={styles.photoOverlay}>
                      <Eye size={24} className={styles.eyeIcon} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Provided Amenities Card (Horizontal) */}
          <div className={styles.amenitiesCard}>
            <h2 className={styles.amenitiesTitle}>Provided Amenities</h2>
            <div className={styles.amenitiesListHorizontal}>
              {room.amenities && room.amenities.length > 0 ? (
                room.amenities.map((amenity: string, idx: number) => (
                  <span key={idx} className={styles.amenityBadgeLarge}>
                    {amenity}
                  </span>
                ))
              ) : (
                <>
                  <span className={styles.amenityBadgeLarge}>Free WiFi</span>
                  <span className={styles.amenityBadgeLarge}>Hot Water</span>
                  <span className={styles.amenityBadgeLarge}>LED TV</span>
                  <span className={styles.amenityBadgeLarge}>Complimentary Tea/Coffee</span>
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Lightbox Modal */}
      {lightboxIndex !== null && currentPhotos[lightboxIndex] && (
        <div
          className={styles.lightbox}
          onClick={() => setLightboxIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Room photo preview"
        >
          {/* Close Button */}
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => setLightboxIndex(null)}
            aria-label="Close preview"
            title="Close (Esc)"
          >
            <X size={26} />
          </button>

          {/* Left / Previous Arrow */}
          {currentPhotos.length > 1 && (
            <button
              type="button"
              className={`${styles.navBtn} ${styles.prevBtn}`}
              onClick={handlePrevImage}
              aria-label="Previous photo"
              title="Previous photo (Left arrow)"
            >
              <ChevronLeft size={30} />
            </button>
          )}

          {/* Lightbox Image Content */}
          <div className={styles.lightboxContent} onClick={(e) => e.stopPropagation()}>
            <img
              src={currentPhotos[lightboxIndex]}
              alt={`${room.name || "Room"} ${activeTab === "interior" ? "interior" : "bathroom"} photo ${lightboxIndex + 1}`}
              className={styles.lightboxImage}
            />
          </div>

          {/* Right / Next Arrow */}
          {currentPhotos.length > 1 && (
            <button
              type="button"
              className={`${styles.navBtn} ${styles.nextBtn}`}
              onClick={handleNextImage}
              aria-label="Next photo"
              title="Next photo (Right arrow)"
            >
              <ChevronRight size={30} />
            </button>
          )}

          {/* Image Counter Badge */}
          {currentPhotos.length > 1 && (
            <div className={styles.lightboxCounter} onClick={(e) => e.stopPropagation()}>
              <span>{lightboxIndex + 1} / {currentPhotos.length}</span>
            </div>
          )}
        </div>
      )}

      {/* Availability Check Modal */}
      {showAvailabilityModal && (
        <div className={styles.availabilityModalBackdrop} onClick={() => {
          setShowAvailabilityModal(false);
          setAvailabilityResult(null);
          setCheckError("");
        }}>
          <div className={styles.availabilityModal} onClick={(e) => e.stopPropagation()}>
            <button className={styles.modalCloseBtn} onClick={() => {
              setShowAvailabilityModal(false);
              setAvailabilityResult(null);
              setCheckError("");
            }}>
              <X size={24} />
            </button>
            <h3 className={styles.modalTitle}>Check Room Availability</h3>
            <p className={styles.modalSubtitle}>Select dates to check availability for {room.room_number ? `Room ${room.room_number}` : room.name}.</p>

            <form onSubmit={handleCheckAvailability} className={styles.modalForm}>
              <div className={styles.inputGroup}>
                <label className={styles.inputLabel}>Check-in Date</label>
                <input
                  type="date"
                  className={styles.dateInput}
                  required
                  min={new Date().toISOString().split("T")[0]}
                  value={checkInDate}
                  onChange={(e) => {
                    setCheckInDate(e.target.value);
                    setAvailabilityResult(null);
                    setCheckError("");
                  }}
                />
              </div>
              <div className={styles.inputGroup}>
                <label className={styles.inputLabel}>Check-out Date</label>
                <input
                  type="date"
                  className={styles.dateInput}
                  required
                  min={checkInDate ? new Date(new Date(checkInDate).getTime() + 86400000).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]}
                  value={checkOutDate}
                  onChange={(e) => {
                    setCheckOutDate(e.target.value);
                    setAvailabilityResult(null);
                    setCheckError("");
                  }}
                />
              </div>

              {checkError && <div className={styles.errorMessage}>{checkError}</div>}

              <button type="submit" disabled={checking} className={`btn btn-primary ${styles.checkBtn}`}>
                {checking ? "Checking Availability..." : "Check Availability"}
              </button>
            </form>

            {availabilityResult !== null && (
              <div className={styles.resultArea}>
                {availabilityResult === "available" ? (
                  <div className={styles.availableBox}>
                    <p className={styles.successText}>This room is available for your dates.</p>
                    <Link
                      href={`/reservation?room=${room.id}&checkIn=${checkInDate}&checkOut=${checkOutDate}`}
                      className="btn btn-primary"
                      style={{ width: "100%", justifyContent: "center", display: "inline-flex", marginTop: "1rem" }}
                    >
                      <Calendar size={16} style={{ marginRight: "0.5rem" }} />
                      Book & Reserve Now
                    </Link>
                  </div>
                ) : (
                  <div className={styles.unavailableBox}>
                    <p className={styles.errorText}>❌ Unavailable: This room has conflicting bookings during those dates.</p>
                    <p className={styles.suggestText}>Please try checking other dates or check different room categories.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating E-Commerce Cart Bar */}
      <ReservationCartBar />

      <Footer />
    </>
  );
}
