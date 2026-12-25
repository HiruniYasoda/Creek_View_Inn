import React from "react";
import { FrontDeskPortalShell } from "@/components/front-desk/FrontDeskNavbar";
import styles from "@/components/front-desk/FrontDeskNavbar.module.css";
import FrontDeskAuthGuard from "@/components/front-desk/FrontDeskAuthGuard";
import FrontDeskDbBanner, { FrontDeskHydrationGate } from "@/components/front-desk/FrontDeskDbBanner";
import { FrontDeskToastViewport } from "@/components/front-desk/FrontDeskNotificationCenter";
import { FrontDeskProvider } from "@/context/FrontDeskContext";

/**
 * Shared Front Desk & Budget Portal layout wrapping all screens with auth guard,
 * categorized Left Sidebar navigation, synchronized FrontDeskProvider state, and live officer notifications.
 */
export default function FrontDeskLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <FrontDeskAuthGuard>
      <FrontDeskProvider>
        <FrontDeskPortalShell>
          <FrontDeskDbBanner />
          <main className={styles.mainContentArea}>
            <FrontDeskHydrationGate>{children}</FrontDeskHydrationGate>
          </main>
        </FrontDeskPortalShell>
        <FrontDeskToastViewport />
      </FrontDeskProvider>
    </FrontDeskAuthGuard>
  );
}
