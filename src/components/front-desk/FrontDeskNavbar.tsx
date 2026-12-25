"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { FrontDeskNotificationBell } from "./FrontDeskNotificationCenter";
import ThemeSwitcher from "./ThemeSwitcher";
import styles from "./FrontDeskNavbar.module.css";

// Default front desk nav links (kept clean and easy to customize later)
const FRONT_DESK_NAV_ITEMS = [
  { label: "Home", href: "/front-desk" },
  { label: "Reservations", href: "/front-desk/reservations" },
  { label: "Vehicle Reservations", href: "/front-desk/vehicles" },
  { label: "Availability", href: "/front-desk#quick-availability" },
  { label: "Book Room", href: "/front-desk/book" },
  { label: "Check Out", href: "/front-desk/check-out" },
];

/**
 * Shared top navigation bar for Front Desk Portal, matching the main hotel website style.
 */
export default function FrontDeskNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const [prevPathname, setPrevPathname] = useState(pathname);
  const router = useRouter();

  // Close mobile drawer when route changes cleanly during render
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileMenuOpen(false);
  }

  // Sign out active staff session and return to login screen
  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/admin/login");
  };

  // Monitor scroll position to morph header into the floating rounded glass pill
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };

    window.addEventListener("scroll", handleScroll);
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const headerClass = `${styles.header} ${scrolled ? styles.scrolled : ""} ${mobileMenuOpen ? styles.burgerOpen : ""
    }`;

  // Determine whether a nav item matches the active route
  const isItemActive = (href: string) => {
    if (href === "/front-desk") {
      return pathname === "/front-desk";
    }
    if (href.includes("#") || href.includes("?")) {
      return false;
    }
    return pathname?.startsWith(href) ?? false;
  };

  return (
    <>
      {/* Main Fixed / Floating Header Bar */}
      <header className={headerClass} role="banner" id="main-header">
        <div className={styles.container}>
          {/* Brand Logo & Front Desk Subtitle */}
          <Link href="/front-desk" className={styles.logo} id="front-desk-logo-link">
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
              <span className={styles.logoText} id="front-desk-logo-title">
                Creek View Inn
              </span>
              <span className={styles.logoSubtitle}>Front Desk · Nuwara Eliya</span>
            </div>
          </Link>

          {/* Center Desktop Navigation */}
          <nav className={styles.nav} role="navigation" id="front-desk-desktop-nav">
            {FRONT_DESK_NAV_ITEMS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={isItemActive(item.href) ? styles.navLinkActive : styles.navLink}
                id={`front-desk-nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right CTA, Theme Switcher & Sign Out */}
          <div className={styles.cta}>

            <FrontDeskNotificationBell />
            <button
              type="button"
              onClick={handleLogout}
              className={`btn btn-secondary ${styles.ctaLink}`}
              style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
              title="Log out Front Desk session"
              id="front-desk-logout-btn"
            >
              <LogOut size={14} /> Log Out
            </button>
            <ThemeSwitcher />

            {/* Responsive Hamburger Button */}
            <button
              type="button"
              className={styles.burger}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              id="front-desk-mobile-toggle"
            >
              <span className={styles.burgerLines}></span>
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Mobile Navigation Drawer */}
      <div
        className={`${styles.mobileDrawer} ${mobileMenuOpen ? styles.mobileDrawerOpen : ""}`}
        id="front-desk-mobile-drawer"
      >
        <button
          type="button"
          className={styles.drawerClose}
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close menu"
          id="front-desk-drawer-close"
        >
          ✕
        </button>

        {FRONT_DESK_NAV_ITEMS.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className={isItemActive(item.href) ? styles.mobileNavLinkActive : styles.mobileNavLink}
            id={`front-desk-mobile-nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
          >
            {item.label}
          </Link>
        ))}

        <div style={{ marginTop: "1.5rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <Link
            href="/front-desk/reservations"
            className="btn btn-primary"
            style={{ width: "100%", textAlign: "center", textDecoration: "none" }}
            id="front-desk-mobile-cta"
          >
            View Queue
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="btn btn-secondary"
            style={{ width: "100%", textAlign: "center" }}
            id="front-desk-mobile-logout-btn"
          >
            Log Out
          </button>
        </div>
      </div>

      {/* Dimmed Backdrop Behind Mobile Drawer */}
      <div
        className={`${styles.overlay} ${mobileMenuOpen ? styles.overlayOpen : ""}`}
        onClick={() => setMobileMenuOpen(false)}
        id="front-desk-mobile-overlay"
      ></div>
    </>
  );
}
