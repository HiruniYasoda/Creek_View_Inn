"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

/**
 * Client-side session guard protecting Front Desk routes (/front-desk/*).
 * Redirects unauthenticated users back to the login portal.
 */
export default function FrontDeskAuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  // Verify active staff session on mount before rendering protected content
  useEffect(() => {
    async function verifySession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/admin/login");
        return;
      }

      setAuthorized(true);
    }

    verifySession();
  }, [router]);

  // Show minimal loading state while verifying session
  if (!authorized) {
    return (
      <div
        style={{
          minHeight: "60vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--text-muted)",
          fontSize: "0.9rem",
        }}
      >
        Verifying Front Desk Session...
      </div>
    );
  }

  return <>{children}</>;
}
