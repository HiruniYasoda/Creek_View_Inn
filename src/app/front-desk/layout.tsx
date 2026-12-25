import React from "react";
import FrontDeskNavbar from "@/components/front-desk/FrontDeskNavbar";
import FrontDeskAuthGuard from "@/components/front-desk/FrontDeskAuthGuard";
import FrontDeskDbBanner, { FrontDeskHydrationGate } from "@/components/front-desk/FrontDeskDbBanner";
import { FrontDeskToastViewport } from "@/components/front-desk/FrontDeskNotificationCenter";
import { FrontDeskProvider } from "@/context/FrontDeskContext";

/**
 * Shared Front Desk Portal layout wrapping all front desk screens with auth guard,
 * top navigation, synchronized FrontDeskProvider state, and live officer notifications.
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
      {/* Guard & shared FrontDeskProvider wrap Navbar + Main + Live Toast Viewport */}
      <FrontDeskAuthGuard>
        <FrontDeskProvider>
          <FrontDeskNavbar />
          <FrontDeskDbBanner />
          <main style={{ maxWidth: "var(--max-width)", margin: "0 auto", padding: "2rem 1.25rem 4rem" }}>
            <FrontDeskHydrationGate>{children}</FrontDeskHydrationGate>
          </main>
          <FrontDeskToastViewport />
        </FrontDeskProvider>
      </FrontDeskAuthGuard>
    </div>
  );
}
