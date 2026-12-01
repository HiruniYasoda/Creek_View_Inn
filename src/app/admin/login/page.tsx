"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import styles from "./page.module.css";

export default function AdminLogin() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Redirect authenticated staff to their respective portal (/front-desk vs /admin)
  useEffect(() => {
    async function checkUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const role = (session.user as any)?.user_metadata?.role;
        router.push(role === "front_desk" ? "/front-desk" : "/admin");
      }
    }
    checkUser();
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: username,
        password,
      });

      if (error) {
        throw error;
      }

      if (data.session) {
        const role = (data.session.user as any)?.user_metadata?.role;
        router.push(role === "front_desk" ? "/front-desk" : "/admin");
      }
    } catch (error: any) {
      console.error("Login error:", error);
      setErrorMsg(error.message || "Invalid login credentials. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.loginCard} id="admin-login-card">
        <h1 className={styles.title}>Creek View Inn</h1>
        <p className={styles.subtitle}>ADMIN PORTAL LOGIN</p>

        {errorMsg && (
          <div className={styles.errorBanner} id="login-error-banner">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin} id="admin-login-form">
          <div className="form-group">
            <label className="form-label" htmlFor="login-username">Username</label>
            <input
              type="text"
              id="login-username"
              className="form-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
            />
          </div>

          <div className="form-group" style={{ marginBottom: "2rem" }}>
            <label className="form-label" htmlFor="login-password">Password</label>
            <input
              type="password"
              id="login-password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`btn btn-primary ${styles.submitBtn}`}
            id="login-submit-button"
          >
            {loading ? "Authenticating..." : "Log In"}
          </button>
        </form>

        <Link href="https://creek-view-inn.vercel.app" className={styles.backLink} id="back-to-site-link">
          Back to Website
        </Link>
      </div>
    </div>
  );
}
