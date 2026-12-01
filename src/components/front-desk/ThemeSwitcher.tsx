"use client";

import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import styles from "./ThemeSwitcher.module.css";

/**
 * Light/Dark theme toggle button for the front desk header bar.
 */
export default function ThemeSwitcher() {
  // Read current theme mode and updater from shared ThemeContext
  const { theme, setTheme } = useTheme();

  // Switch between light hospitality surface and dark night-shift mode
  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={styles.trigger}
      aria-label="Switch visual theme"
      title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
      id="front-desk-theme-toggle"
    >
      {theme === "light" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
