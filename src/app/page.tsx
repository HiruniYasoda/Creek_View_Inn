import Link from "next/link";
import { Utensils, Hotel, Car, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import SearchBar from "@/components/SearchBar";
import HeroGreeting from "@/components/HeroGreeting";
import HeroBackgroundSlider from "@/components/HeroBackgroundSlider";
import TestimonialsSlider from "@/components/TestimonialsSlider";
import styles from "./page.module.css";

const DEFAULT_HERO = {
  title: "Welcome to Creek View Inn",
  subtitle: "A Peaceful Mountain Sanctuary Along the Flowing Creek",
  image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=1600&auto=format&fit=crop"
};

const DEFAULT_ABOUT = {
  title: "Our Story",
  description: "Nestled in the lush hills of Nuwara Eliya, Sri Lanka, Creek View Inn is a serene sanctuary designed for pure mountain relaxation. Our boutique accommodation offers guests a harmonious blend of cozy comfort and natural tranquility.",
  features: [
    "Quiet, scenic setting beside a natural mountain creek",
    "Minutes away from Nuwara Eliya town, Gregory Lake, and tea estates",
    "Attentive boutique hospitality with personalized care"
  ]
};

const DEFAULT_TESTIMONIALS = [
  { id: "1", name: "John Doe", text: "The sound of the creek, the cold breeze, and the outstanding hospitality of the staff made our Nuwara Eliya holiday unforgettable.", rating: 5 },
  { id: "2", name: "Sarah Jenkins", text: "Stunning boutique rooms. Cleanliness was exceptional. The location is very peaceful, yet close enough to the town center.", rating: 5 },
  { id: "3", name: "Priyantha Perera", text: "Loved Room 03. It was huge and perfect for my family. Extremely cozy beds and the hot water shower is a lifesaver in the cold weather!", rating: 5 }
];

export const revalidate = 0;

export default async function Home() {
  let hero = DEFAULT_HERO;
  let doubleRoomsCount = 4;
  let familyRoomsCount = 4;
  let testimonials: any[] = DEFAULT_TESTIMONIALS;

  try {
    const { data: heroData } = await supabase
      .from("site_content")
      .select("content")
      .eq("id", "home_hero")
      .single();

    if (heroData?.content) {
      hero = {
        title: heroData.content.title || DEFAULT_HERO.title,
        subtitle: heroData.content.subtitle || DEFAULT_HERO.subtitle,
        image: DEFAULT_HERO.image
      };
    }

    const { data: dbRooms } = await supabase
      .from("rooms")
      .select("room_type");

    if (dbRooms && dbRooms.length > 0) {
      doubleRoomsCount = dbRooms.filter((r: any) => r.room_type === "Double Room").length;
      familyRoomsCount = dbRooms.filter((r: any) => r.room_type === "Family Room").length;
    }

    const { data: testimonialsData } = await supabase
      .from("site_content")
      .select("content")
      .eq("id", "testimonials")
      .single();

    if (testimonialsData?.content && Array.isArray(testimonialsData.content.reviews)) {
      testimonials = testimonialsData.content.reviews;
    }
  } catch (error) {
    console.error("Error fetching homepage content:", error);
  }

  const categories = [
    {
      name: "Double Rooms",
      count: doubleRoomsCount,
      capacity: 2,
      description: "A comfortable double room, providing ample space and essential amenities for a pleasant stay for two guests.",
      image: "/double.webp"
    },
    {
      name: "Family Rooms",
      count: familyRoomsCount,
      capacity: 4,
      description: "Spacious and cozy family room with ample sleeping space and essential amenities for a comfortable stay.",
      image: "/family.webp"
    }
  ];

  return (
    <>
      {/* 1. HERO BANNER */}
      <section className={`${styles.hero} overlay`} id="home-hero-section">
        <HeroBackgroundSlider />
        <div className="container" style={{ position: "relative", zIndex: 2 }}>
          <div className={styles.heroGrid}>
            <div className={styles.heroContent}>
              <span className={`${styles.heroSubtitle} animate-fade-in`}>
                <HeroGreeting />
              </span>
              <h1 className={`${styles.heroTitle} animate-fade-in`}>
                {hero.title.includes("Welcome to") ? (
                  <>
                    Welcome to <br />
                    {hero.title.replace("Welcome to", "").trim()}
                  </>
                ) : (
                  hero.title
                )}
              </h1>
              <p className={`${styles.heroText} animate-fade-in`}>{hero.subtitle}</p>
              <div className="animate-fade-in" style={{ display: "flex", gap: "1rem", justifyContent: "flex-start" }}>
                <Link href="/rooms" className="btn btn-primary" id="hero-book-cta">Reserve Your Room</Link>
              </div>
            </div>
            <div className={styles.heroSearchWrap}>
              <SearchBar />
            </div>
          </div>
        </div>
      </section>

      {/* 2. SERVICES SECTION */}
      <section className="section section-light" id="services-section">
        <div className="container">
          <div className="section-title-wrap">
            <h2 className="section-title">Explore Our Services</h2>
            <p className="section-desc">
              Tailored boutique comforts and personalized hospitality designed for an effortless stay.
            </p>
          </div>

          <div className={styles.servicesGrid}>
            <div className={styles.serviceItem}>
              <div className={styles.serviceHeader}>
                <Hotel className={styles.serviceIcon} size={40} strokeWidth={1.5} />
                <h3 className={styles.serviceName}>Luxury Rooms</h3>
              </div>
              <p className={styles.serviceDesc}>
                Cozy boutique accommodations featuring warm bedding, mountain views, heating, and modern ensuite baths.
              </p>
            </div>

            <div className={styles.serviceItem}>
              <div className={styles.serviceHeader}>
                <Utensils className={styles.serviceIcon} size={40} strokeWidth={1.5} />
                <h3 className={styles.serviceName}>Food & Drinks</h3>
              </div>
              <p className={styles.serviceDesc}>
                Wholesome Sri Lankan specialties and international favorites freshly prepared and served creek-side.
              </p>
            </div>

            <div className={styles.serviceItem}>
              <div className={styles.serviceHeader}>
                <Car className={styles.serviceIcon} size={40} strokeWidth={1.5} />
                <h3 className={styles.serviceName}>Vehicle Rental</h3>
              </div>
              <p className={styles.serviceDesc}>
                Reliable on-site cars, vans, and bikes ready for exploring Nuwara Eliya and scenic tea country trails.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURED ROOMS PREVIEW SECTION */}
      <section className="section section-light" id="rooms-preview-section" style={{ borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
        <div className="container">
          <div className="section-title-wrap">
            <h2 className="section-title" id="rooms-preview-title">Featured Rooms</h2>
            <p className="section-desc">
              Thoughtfully appointed accommodations surrounded by cool mountain breezes and scenic nature.
            </p>
          </div>

          <div className={styles.roomsGrid}>
            {categories.map((cat, idx) => (
              <div
                key={idx}
                className={styles.roomCard}
                id={`room-category-${idx}`}
              >
                <Link
                  href="/rooms"
                  className={styles.cardLinkOverlay}
                  aria-label={`View details for ${cat.name}`}
                />

                <div
                  className={styles.roomImage}
                  style={{
                    backgroundImage: `url(${cat.image})`
                  }}
                >
                  <a
                    href="https://youtu.be/KOAE4tCJAkk?si=YR7TDUKFgPCv33my"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.imageOverlayIcon}
                    aria-label={`Play room preview video for ${cat.name}`}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="5 3 19 12 5 21 5 3" fill="currentColor" />
                    </svg>
                  </a>
                </div>
                <div className={styles.roomInfo}>
                  <h3 className={styles.roomTitle}>{cat.name}</h3>

                  <div className={styles.ratingRow}>
                    <span className="badge-forest">{cat.count} Available</span>
                    <span className={styles.guestsInfo}>
                      <Users size={14} className={styles.guestsIcon} />
                      <span>{cat.capacity} GUESTS</span>
                    </span>
                  </div>
                  <p className={styles.roomDesc}>{cat.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div style={{ textAlign: "center", marginTop: "2.5rem" }}>
            <Link href="/rooms" className="btn btn-secondary" id="view-all-rooms-btn">View All Rooms</Link>
          </div>
        </div>
      </section>

      {/* 4. DINING CTA SECTION */}
      <section className={`${styles.diningSection} overlay`} id="dining-teaser-section">
        <div className={styles.diningContent}>
          <span className="subtitle" style={{ color: "var(--primary-gold)" }}>Culinary Delight</span>
          <h2 className={styles.diningTitle}>The Creek Restaurant</h2>
          <p className={styles.diningText}>
            Savor authentic local recipes and comforting dining by the gentle sounds of the river stream.
          </p>
          <Link href="/rooms" className="btn btn-outline-white" id="dining-menu-cta">Explore Stays & Dining</Link>
        </div>
      </section>

      {/* 5. TESTIMONIALS SECTION */}
      <section className="section section-secondary" id="testimonials-section">
        <div className="container">
          <div className="section-title-wrap">
            <h2 className="section-title">What Our Guests Say</h2>
            <p className="section-desc">
              Memories and experiences shared by travelers who made Creek View Inn their mountain getaway.
            </p>
          </div>

          <TestimonialsSlider testimonials={testimonials} autoSlideInterval={5000} />
        </div>
      </section>
    </>
  );
}
