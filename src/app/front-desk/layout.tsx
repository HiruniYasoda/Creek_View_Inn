import React from "react";
import FrontDeskNavbar from "@/components/front-desk/FrontDeskNavbar";
import FrontDeskAuthGuard from "@/components/front-desk/FrontDeskAuthGuard";
import { FrontDeskProvider } from "@/context/FrontDeskContext";

/**
 * Shared Front Desk Portal layout wrapping all front desk screens with auth guard,
 * top navigation, and synchronized FrontDeskProvider state.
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

      {/* Main content container protected by Front Desk session verification & shared state */}
      <main style={{ maxWidth: "var(--max-width)", margin: "0 auto", padding: "2rem 1.25rem 4rem" }}>
        <FrontDeskAuthGuard>
          <FrontDeskProvider>{children}</FrontDeskProvider>
        </FrontDeskAuthGuard>
      </main>
    </div>
  );
}
