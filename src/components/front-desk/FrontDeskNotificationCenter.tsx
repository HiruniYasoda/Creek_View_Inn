"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  MessageSquare,
  X,
} from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";
import type { NotificationSeverity } from "./frontDeskTypes";
import styles from "./FrontDeskNotificationCenter.module.css";

function renderSeverityIcon(severity: NotificationSeverity) {
  if (severity === "error") {
    return <AlertTriangle size={15} color="#dc2626" />;
  }
  if (severity === "warning") {
    return <AlertTriangle size={15} color="#d97706" />;
  }
  if (severity === "whatsapp") {
    return <MessageSquare size={15} color="#16a34a" />;
  }
  return <CheckCircle2 size={15} color="#16a34a" />;
}

/**
 * Navbar Notification Bell + Dropdown showing WhatsApp Bot & Portal alerts,
 * plus 1-click simulation controls for testing WhatsApp ✅ reaction & error popups.
 */
export function FrontDeskNotificationBell() {
  const {
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    simulateWhatsAppBotCommand,
  } = useFrontDesk();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <div className={styles.bellWrap} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={styles.bellBtn}
        aria-label={`Operations notifications (${unreadNotificationCount} unread)`}
        title="Operations & WhatsApp Bot Notifications"
        id="front-desk-notif-bell-btn"
      >
        <Bell size={17} />
        {unreadNotificationCount > 0 && (
          <span className={styles.unreadBadge} id="front-desk-notif-badge">
            {unreadNotificationCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className={styles.dropdownPanel}
            id="front-desk-notif-dropdown"
          >
            <div className={styles.dropdownHeader}>
              <h3 className={styles.dropdownTitle}>
                Notifications ({unreadNotificationCount} unread)
              </h3>
              {unreadNotificationCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className={styles.markReadBtn}
                  id="front-desk-mark-all-read-btn"
                >
                  Mark all read
                </button>
              )}
            </div>

            {/* Preview buttons demonstrating Hybrid WhatsApp Bot emoji + web popup */}
            <div className={styles.simulateBar}>
              <button
                type="button"
                onClick={() => {
                  simulateWhatsAppBotCommand("confirm_success");
                  setOpen(false);
                }}
                className={styles.simBtnSuccess}
                id="sim-wa-success-btn"
              >
                Preview WA ✅ Confirm
              </button>
              <button
                type="button"
                onClick={() => {
                  simulateWhatsAppBotCommand("conflict_error");
                  setOpen(false);
                }}
                className={styles.simBtnError}
                id="sim-wa-error-btn"
              >
                Preview WA Error Alert
              </button>
            </div>

            <div className={styles.listBody}>
              {notifications.length === 0 ? (
                <div style={{ padding: "1.25rem", textAlign: "center", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  No notifications yet.
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => markNotificationRead(n.id)}
                    className={`${styles.notifRow} ${!n.read ? styles.notifRowUnread : ""}`}
                  >
                    <div className={styles.notifTopLine}>
                      <span className={styles.notifHeading}>
                        {renderSeverityIcon(n.severity)}
                        {n.title}
                      </span>
                      <span className={styles.notifTime}>{n.created_at}</span>
                    </div>
                    <div className={styles.notifMsg}>{n.message}</div>
                    {n.href && (
                      <Link
                        href={n.href}
                        onClick={() => setOpen(false)}
                        className={styles.notifLink}
                      >
                        Open Screen →
                      </Link>
                    )}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Floating screen popup toast rendered inside FrontDeskLayout whenever a new
 * WhatsApp Bot action, error, or booking notification arrives.
 */
export function FrontDeskToastViewport() {
  const { activeToast, dismissToast, markNotificationRead } = useFrontDesk();

  const severityClass =
    activeToast?.severity === "error"
      ? styles.toastError
      : activeToast?.severity === "warning"
      ? styles.toastWarning
      : activeToast?.severity === "whatsapp"
      ? styles.toastWhatsapp
      : styles.toastSuccess;

  return (
    <div className={styles.toastContainer} aria-live="polite">
      <AnimatePresence>
        {activeToast && (
          <motion.div
            key={activeToast.id}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className={`${styles.toastCard} ${severityClass}`}
            role="alert"
            id="front-desk-live-toast"
          >
            <div className={styles.toastHeader}>
              <div className={styles.toastTitle}>
                {renderSeverityIcon(activeToast.severity)}
                <span>{activeToast.title}</span>
              </div>
              <button
                type="button"
                onClick={dismissToast}
                className={styles.toastClose}
                aria-label="Dismiss notification popup"
              >
                <X size={15} />
              </button>
            </div>

            <p className={styles.toastBody}>{activeToast.message}</p>

            <div className={styles.toastFooter}>
              <span style={{ color: "var(--text-muted)" }}>
                {activeToast.source === "whatsapp_bot"
                  ? "Via WhatsApp Bot"
                  : activeToast.source === "system"
                  ? "Operations Monitor"
                  : "Front Desk Action"}{" "}
                · {activeToast.created_at}
              </span>

              {activeToast.href && (
                <Link
                  href={activeToast.href}
                  onClick={() => {
                    markNotificationRead(activeToast.id);
                    dismissToast();
                  }}
                  style={{ color: "var(--primary-gold)", fontWeight: 700, textDecoration: "none" }}
                >
                  View →
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
