import React from "react";
import FrontDeskNavbar from "@/components/front-desk/FrontDeskNavbar";

/**
 * Shared Front Desk Portal layout wrapping all front desk screens with the top navbar.
 */
export default function FrontDeskLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "var(--bg-secondary)",
        color: "var(--text-primary)",
      }}
    >
      {/* Fixed luxury-style top navigation bar */}
      <FrontDeskNavbar />

      {/* Main content container offset below fixed header */}
      <main style={{ maxWidth: "var(--max-width)", margin: "0 auto", padding: "2rem 1.25rem 4rem" }}>
        {children}
      </main>
    </div>
  );
}
