"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { Database, Loader2, RefreshCw, X } from "lucide-react";
import { useFrontDesk } from "@/context/FrontDeskContext";

/**
 * Non-blocking banner displayed only when Front Desk or Budget SQL migration
 * tables are missing in the connected Supabase project.
 */
export default function FrontDeskDbBanner() {
  const pathname = usePathname();
  const {
    dbReady,
    isHydrating,
    migrationMissingTables,
    budgetDbReady,
    budgetMissingTables,
    refreshFromServer,
  } = useFrontDesk();
  const [dismissed, setDismissed] = useState(false);

  const showCoreWarning = !dbReady && migrationMissingTables.length > 0;
  const isOnBudgetPage = pathname?.startsWith("/front-desk/budget") ?? false;
  const showBudgetWarning = dbReady && isOnBudgetPage && !budgetDbReady && budgetMissingTables.length > 0;

  if (isHydrating || dismissed || (!showCoreWarning && !showBudgetWarning)) {
    return null;
  }

  const missingList = showCoreWarning ? migrationMissingTables : budgetMissingTables;
  const sqlFile = showCoreWarning ? "supabase_front_desk_migration.sql" : "supabase_budget_migration.sql";

  return (
    <div
      style={{
        backgroundColor: "rgba(217, 119, 6, 0.1)",
        borderBottom: "1px solid rgba(217, 119, 6, 0.32)",
        padding: "0.65rem 1.25rem",
        fontSize: "0.84rem",
        color: "var(--text-primary)",
      }}
      role="status"
      id="front-desk-db-migration-banner"
    >
      <div
        style={{
          maxWidth: "var(--max-width)",
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.75rem",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
          <Database size={16} color="#d97706" />
          <span>
            <strong>{showCoreWarning ? "Preview Mode Active:" : "Budget Migration Pending:"}</strong>{" "}
            Missing tables (<code>{missingList.join(", ")}</code>). Run <code>{sqlFile}</code> in
            Supabase SQL Editor to enable full persistence.
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={() => void refreshFromServer()}
            className="btn btn-secondary"
            style={{
              padding: "0.3rem 0.7rem",
              fontSize: "0.78rem",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
          >
            <RefreshCw size={13} /> Retry Sync
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss migration notice"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--text-muted)",
              display: "inline-flex",
              padding: "0.2rem",
            }}
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Waits for the initial live Supabase bootstrap before rendering page bodies,
 * preventing any mock-data flash or transient [id] "Not Found" state on load.
 */
export function FrontDeskHydrationGate({ children }: { children: React.ReactNode }) {
  const { isHydrating } = useFrontDesk();

  if (isHydrating) {
    return (
      <div
        style={{
          minHeight: "48vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.75rem",
          color: "var(--text-muted)",
          fontSize: "0.92rem",
        }}
        role="status"
        aria-live="polite"
      >
        <Loader2 size={26} color="var(--primary-gold)" className="animate-spin" />
        <span>Syncing live Front Desk data...</span>
      </div>
    );
  }

  return <>{children}</>;
}
