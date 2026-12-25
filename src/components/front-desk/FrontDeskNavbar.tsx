"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BedDouble,
  CalendarClock,
  CalendarPlus,
  Car,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  Receipt,
  TrendingUp,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useFrontDesk } from "@/context/FrontDeskContext";
import { computeBudgetProgress } from "@/lib/frontDeskFinance";
import { FrontDeskNotificationBell } from "./FrontDeskNotificationCenter";
import ThemeSwitcher from "./ThemeSwitcher";
import styles from "./FrontDeskNavbar.module.css";

interface SidebarNavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: number | string;
  badgeTone?: "default" | "alert" | "live";
  matchExact?: boolean;
}

/**
 * Categorized Left Sidebar + Top Utility Shell wrapping the Front Desk & Budget Portal.
 */
export function FrontDeskPortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    orders,
    pendingCount,
    awaitingVehicleCount,
    dbReady,
    budgetCategories,
    hotelExpenses,
    recurringBills,
    pettyCashShifts,
  } = useFrontDesk();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [opsOpen, setOpsOpen] = useState(true);
  const [financeOpen, setFinanceOpen] = useState(true);
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileDrawerOpen(false);
  }

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/admin/login");
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonth = todayIso.slice(0, 7);

  const confirmedArrivalsCount = useMemo(
    () => orders.filter((o) => o.status === "confirmed").length,
    [orders]
  );
  const stayInCount = useMemo(
    () => orders.filter((o) => o.status === "checked_in").length,
    [orders]
  );

  const budgetAlertCount = useMemo(() => {
    const progress = computeBudgetProgress(budgetCategories, hotelExpenses, currentMonth);
    return progress.items.filter((i) => i.alertLevel !== "safe").length;
  }, [budgetCategories, hotelExpenses, currentMonth]);

  const dueBillsCount = useMemo(
    () => recurringBills.filter((b) => b.is_active && b.next_due_date <= todayIso).length,
    [recurringBills, todayIso]
  );

  const hasOpenShift = useMemo(
    () => pettyCashShifts.some((s) => s.status === "open"),
    [pettyCashShifts]
  );

  const hotelOpsItems: SidebarNavItem[] = [
    {
      label: "Dashboard",
      href: "/front-desk",
      icon: <LayoutDashboard size={16} />,
      matchExact: true,
    },
    {
      label: "Room Availability",
      href: "/front-desk#quick-availability",
      icon: <BedDouble size={16} />,
    },
    {
      label: "Pending Holds",
      href: "/front-desk/pending-holds",
      icon: <Clock size={16} />,
      badge: pendingCount > 0 ? pendingCount : undefined,
      badgeTone: "alert",
    },
    {
      label: "Arrivals (Check-In)",
      href: "/front-desk/arrivals",
      icon: <UserCheck size={16} />,
      badge: confirmedArrivalsCount > 0 ? confirmedArrivalsCount : undefined,
    },
    {
      label: "Stay-In Management",
      href: "/front-desk/check-in",
      icon: <KeyRound size={16} />,
      badge: stayInCount > 0 ? stayInCount : undefined,
      badgeTone: "live",
    },
    {
      label: "Check Out",
      href: "/front-desk/check-out",
      icon: <LogOut size={16} />,
    },
    {
      label: "Book Room",
      href: "/front-desk/book",
      icon: <CalendarPlus size={16} />,
    },
    {
      label: "Reservations",
      href: "/front-desk/reservations",
      icon: <FileText size={16} />,
    },
    {
      label: "Vehicle Reservations",
      href: "/front-desk/vehicles",
      icon: <Car size={16} />,
      badge: awaitingVehicleCount > 0 ? awaitingVehicleCount : undefined,
      badgeTone: "alert",
    },
  ];

  const budgetFinanceItems: SidebarNavItem[] = [
    {
      label: "Revenue & Receivables",
      href: "/front-desk/budget",
      icon: <TrendingUp size={16} />,
      matchExact: true,
    },
    {
      label: "Expenses Ledger",
      href: "/front-desk/budget/expenses",
      icon: <Receipt size={16} />,
    },
    {
      label: "Category Budgets",
      href: "/front-desk/budget/limits",
      icon: <PieChart size={16} />,
      badge: budgetAlertCount > 0 ? `${budgetAlertCount}!` : undefined,
      badgeTone: "alert",
    },
    {
      label: "Recurring Bills",
      href: "/front-desk/budget/bills",
      icon: <CalendarClock size={16} />,
      badge: dueBillsCount > 0 ? dueBillsCount : undefined,
      badgeTone: "alert",
    },
    {
      label: "Petty Cash & Shifts",
      href: "/front-desk/budget/petty-cash",
      icon: <Wallet size={16} />,
      badge: hasOpenShift ? "OPEN" : undefined,
      badgeTone: "live",
    },
  ];

  const isItemActive = (item: SidebarNavItem) => {
    if (item.href.includes("#")) return false;
    if (item.matchExact) return pathname === item.href;
    return pathname?.startsWith(item.href) ?? false;
  };

  // Derive top utility bar breadcrumb label from active route
  const breadcrumb = (() => {
    if (pathname?.startsWith("/front-desk/budget")) {
      const matched = budgetFinanceItems.find((i) =>
        i.matchExact ? pathname === i.href : pathname.startsWith(i.href)
      );
      return {
        section: "Budget & Finance",
        title: matched?.label || "Revenue & Financial Management",
      };
    }
    const matchedOp = hotelOpsItems.find((i) =>
      i.matchExact ? pathname === i.href : !i.href.includes("#") && pathname?.startsWith(i.href)
    );
    return {
      section: "Hotel Operations",
      title: matchedOp?.label || "Front Desk Portal",
    };
  })();

  const renderLinkItem = (item: SidebarNavItem) => {
    const active = isItemActive(item);
    const badgeClass =
      item.badgeTone === "alert"
        ? styles.badgePillAlert
        : item.badgeTone === "live"
        ? styles.badgePillLive
        : styles.badgePill;

    return (
      <Link
        key={item.href}
        href={item.href}
        className={active ? styles.navItemActive : styles.navItem}
        id={`sidebar-link-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
      >
        <span className={styles.navItemLeft}>
          {item.icon}
          <span className={styles.navItemLabel}>{item.label}</span>
        </span>
        {item.badge !== undefined && <span className={badgeClass}>{item.badge}</span>}
      </Link>
    );
  };

  return (
    <div className={styles.portalShell}>
      {/* Fixed Categorized Left Sidebar (Slide-Out on Mobile) */}
      <aside
        className={`${styles.sidebar} ${mobileDrawerOpen ? styles.sidebarOpen : ""}`}
        aria-label="Front Desk & Budget Navigation"
        id="front-desk-left-sidebar"
      >
        <div className={styles.sidebarHeader}>
          <Link href="/front-desk" className={styles.logoLink} id="front-desk-logo-link">
            <Image
              src="/logo dark.webp"
              alt="Creek View Inn Logo"
              width={40}
              height={40}
              className={styles.logoImgDark}
              priority
            />
            <Image
              src="/logo light.webp"
              alt="Creek View Inn Logo"
              width={40}
              height={40}
              className={styles.logoImgLight}
              priority
            />
            <div className={styles.logoTextGroup}>
              <span className={styles.logoTitle} id="front-desk-logo-title">
                Creek View Inn
              </span>
              <span className={styles.logoSubtitle}>Operations &amp; Finance</span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className={styles.mobileCloseBtn}
            aria-label="Close sidebar menu"
            id="front-desk-drawer-close"
          >
            <X size={16} />
          </button>
        </div>

        <nav className={styles.sidebarScroll} role="navigation" id="front-desk-sidebar-nav">
          {/* Group 1: Hotel Operations */}
          <div className={styles.navGroup}>
            <button
              type="button"
              onClick={() => setOpsOpen((prev) => !prev)}
              className={styles.groupHeaderBtn}
              aria-expanded={opsOpen}
              id="sidebar-group-hotel-ops"
            >
              <span>Hotel Operations</span>
              {opsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {opsOpen && hotelOpsItems.map(renderLinkItem)}
          </div>

          {/* Group 2: Budget & Finance */}
          <div className={styles.navGroup}>
            <button
              type="button"
              onClick={() => setFinanceOpen((prev) => !prev)}
              className={styles.groupHeaderBtn}
              aria-expanded={financeOpen}
              id="sidebar-group-budget-finance"
            >
              <span>Budget &amp; Finance</span>
              {financeOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
            {financeOpen && budgetFinanceItems.map(renderLinkItem)}
          </div>
        </nav>

        <div className={styles.sidebarFooter}>
          <span style={{ display: "inline-flex", alignItems: "center" }}>
            <span
              className={styles.syncDot}
              style={{ backgroundColor: dbReady ? "#16a34a" : "#d97706" }}
            />
            {dbReady ? "Supabase Live" : "Preview Mode"}
          </span>
          <span style={{ fontWeight: 600 }}>Nuwara Eliya</span>
        </div>
      </aside>

      {/* Mobile Dimmed Backdrop */}
      <div
        className={`${styles.mobileBackdrop} ${
          mobileDrawerOpen ? styles.mobileBackdropOpen : ""
        }`}
        onClick={() => setMobileDrawerOpen(false)}
        id="front-desk-mobile-overlay"
      />

      {/* Right Column: Slim Top Bar + Page Body */}
      <div className={styles.mainColumn}>
        <header className={styles.topBar} role="banner" id="main-header">
          <div className={styles.topBarLeft}>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className={styles.burgerBtn}
              aria-label="Open navigation sidebar"
              id="front-desk-mobile-toggle"
            >
              <Menu size={19} />
            </button>

            <div className={styles.topBreadcrumb}>
              <span className={styles.breadcrumbSection}>{breadcrumb.section}</span>
              <span className={styles.breadcrumbTitle}>{breadcrumb.title}</span>
            </div>
          </div>

          <div className={styles.topBarActions}>
            <FrontDeskNotificationBell />
            <ThemeSwitcher />
            <button
              type="button"
              onClick={handleLogout}
              className={`btn btn-secondary ${styles.logoutBtn}`}
              title="Log out Front Desk session"
              id="front-desk-logout-btn"
            >
              <LogOut size={14} />
              <span className={styles.logoutLabel}>Log Out</span>
            </button>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}

export default FrontDeskPortalShell;
