"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, ShoppingBag } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useReservation } from "@/context/ReservationContext";
import ThemeSwitcher from "./ThemeSwitcher";
import styles from "./Header.module.css";

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { selectedRooms } = useReservation();
  const [banner, setBanner] = useState<{ enableBanner: boolean; text: string; link: string; theme: string } | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [maintenanceActive, setMaintenanceActive] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    async function loadBannerAndMaintenance() {
      try {
        const { data } = await supabase
          .from("site_content")
          .select("id, content")
          .in("id", ["announcement_banner", "maintenance_mode"]);

        if (data) {
          const bannerItem = (data as any[]).find((d: any) => d.id === "announcement_banner");
          if (bannerItem?.content) {
            setBanner(bannerItem.content);
            if (typeof window !== "undefined") {
              const dismissedText = sessionStorage.getItem("cvi_banner_dismissed");
              if (dismissedText === bannerItem.content.text) {
                setBannerDismissed(true);
              }
            }
          }

          const maintItem = (data as any[]).find((d: any) => d.id === "maintenance_mode");
          if (maintItem?.content?.enabled) {
            setMaintenanceActive(true);
          }
        }
      } catch (err) {
        console.error("Failed to load header banner/maintenance status:", err);
      }
    }
    loadBannerAndMaintenance();
  }, []);

  const dismissBanner = () => {
    setBannerDismissed(true);
    if (banner?.text && typeof window !== "undefined") {
      sessionStorage.setItem("cvi_banner_dismissed", banner.text);
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 50) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };

    window.addEventListener("scroll", handleScroll);
    // Call once initially to set correct state if starting scrolled
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // Close drawer on path change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const toggleMobileMenu = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };

  const currentMenuItems = [
    { label: "Home", href: "/" },
    { label: "About", href: "/about" },
    { label: "Rooms", href: "/rooms" },
    { label: "Restaurant", href: "/restaurant" },
    { label: "Travel", href: "/travel-guide" },
    { label: "Contact", href: "/contact" },
  ];

  const isVehicleRentalPage = pathname?.startsWith("/vehicle-rental");

  const showAnnouncement = banner?.enableBanner && banner?.text && !bannerDismissed;
  const hasTopBanner = maintenanceActive || showAnnouncement;

  const headerClass = `${styles.header} ${scrolled ? styles.scrolled : ""} ${mobileMenuOpen ? styles.burgerOpen : ""}`;

  const getThemeClass = (theme?: string) => {
    switch (theme) {
      case "green": return styles.bannerGreen;
      case "blue": return styles.bannerBlue;
      case "red": return styles.bannerRed;
      case "gold":
      default:
        return styles.bannerGold;
    }
  };

  return (
    <>
      <div className={styles.topBannerContainer}>
        {maintenanceActive && (
          <aside className={`${styles.topBanner} ${styles.bannerMaintenance}`} id="public-maintenance-banner" aria-label="System maintenance notice">
            <div className={styles.bannerContent}>
              <span>⚠️ <strong>System Maintenance Active:</strong> Online reservation processing is currently undergoing maintenance. For inquiries, please call <strong>+94 77 123 4567</strong>.</span>
            </div>
          </aside>
        )}

        {showAnnouncement && (
          <aside className={`${styles.topBanner} ${getThemeClass(banner?.theme)}`} id="public-announcement-banner" aria-label="Website announcement">
            <div className={styles.bannerContent}>
              <span>{banner?.text}</span>
              {banner?.link && (
                <Link href={banner.link} className={styles.bannerLink}>
                  Learn More →
                </Link>
              )}
            </div>
            <button
              type="button"
              className={styles.bannerCloseBtn}
              onClick={dismissBanner}
              title="Dismiss Announcement"
              aria-label="Dismiss announcement"
            >
              <X size={14} />
            </button>
          </aside>
        )}
      </div>

      <header
        className={headerClass}
        role="banner"
        id="main-header"
        style={!scrolled && hasTopBanner ? { top: maintenanceActive && showAnnouncement ? "72px" : "36px" } : undefined}
      >
        <div className={styles.container}>
          {/* Logo */}
          <Link href="/" className={styles.logo} id="header-logo-link">
            <img
              src="/logo dark.webp"
              alt="Creek View Inn Logo"
              className={styles.logoImgDark}
            />
            <img
              src="/logo light.webp"
              alt="Creek View Inn Logo"
              className={styles.logoImgLight}
            />
            <div className={styles.logoTextContainer}>
              <span className={styles.logoText} id="header-logo-text">Creek View Inn</span>
              <span className={styles.logoSubtitle}>Nuwara Eliya</span>
            </div>
          </Link>

          {/* Desktop Navigation — hidden on vehicle rental page */}
          {!isVehicleRentalPage && (
            <nav className={styles.nav} role="navigation" id="desktop-nav">
              {currentMenuItems.map((item) => {
                const isActive =
                  item.href === "/" || item.href === "/vehicle-rental"
                    ? pathname === item.href
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={isActive ? styles.navLinkActive : styles.navLink}
                    id={`nav-link-${item.label.toLowerCase().replace(" ", "-")}`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}

          {/* Theme Switcher & CTA Book Button */}
          <div className={styles.cta} style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
            {isVehicleRentalPage ? (
              <Link
                href="/rooms"
                className={`btn btn-primary ${styles.ctaLink}`}
                style={{
                  fontSize: "0.75rem",
                  padding: "0.5rem 1.25rem",
                }}
                id="header-cta-hotel-button"
              >
                Book a Room
              </Link>
            ) : (
              <Link
                href="/vehicle-rental"
                className={`btn btn-primary ${styles.ctaLink}`}
                style={{
                  fontSize: "0.75rem",
                  padding: "0.5rem 1.25rem",
                }}
                id="header-cta-rental-button"
              >
                Rent a Vehicle
              </Link>
            )}
            {selectedRooms.length > 0 && (
              <Link
                href="/rooms"
                className="btn btn-primary"
                style={{
                  fontSize: "0.75rem",
                  padding: "0.45rem 0.9rem",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  backgroundColor: "#10b981",
                  borderColor: "#10b981",
                }}
                id="header-reservation-cart-badge"
              >
                <ShoppingBag size={14} />
                <span>{selectedRooms.length} {selectedRooms.length === 1 ? "Room" : "Rooms"}</span>
              </Link>
            )}
            <ThemeSwitcher />
          </div>

          {/* Hamburger Menu Button */}
          <button
            className={styles.burger}
            onClick={toggleMobileMenu}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            id="mobile-menu-toggle-btn"
          >
            <span className={styles.burgerLines}></span>
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      <div
        className={`${styles.mobileDrawer} ${mobileMenuOpen ? styles.mobileDrawerOpen : ""
          }`}
        id="mobile-drawer-menu"
      >
        <button
          className={styles.drawerClose}
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close menu"
          id="mobile-drawer-close-btn"
        >
          ✕
        </button>
        {!isVehicleRentalPage && currentMenuItems.map((item) => {
          const isActive =
            item.href === "/" || item.href === "/vehicle-rental"
              ? pathname === item.href
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={isActive ? styles.mobileNavLinkActive : styles.mobileNavLink}
              id={`mobile-nav-link-${item.label.toLowerCase().replace(" ", "-")}`}
            >
              {item.label}
            </Link>
          );
        })}
        <div style={{ marginTop: "2.2rem", display: "flex", flexDirection: "column", gap: "1.2rem" }}>
          {isVehicleRentalPage ? (
            <Link
              href="/rooms"
              className="btn btn-primary"
              style={{ width: "100%", textAlign: "center" }}
              id="mobile-drawer-hotel-btn"
            >
              Book a Room
            </Link>
          ) : (
            <Link
              href="/vehicle-rental"
              className="btn btn-primary"
              style={{ width: "100%", textAlign: "center" }}
              id="mobile-drawer-rental-btn"
            >
              Rent a Vehicle
            </Link>
          )}
        </div>
      </div>

      {/* Background Overlay */}
      <div
        className={`${styles.overlay} ${mobileMenuOpen ? styles.overlayOpen : ""}`}
        onClick={() => setMobileMenuOpen(false)}
        id="mobile-drawer-overlay"
      ></div>
    </>
  );
}
