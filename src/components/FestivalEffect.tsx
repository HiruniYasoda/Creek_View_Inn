"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface FestivalConfig {
  enabled: boolean;
  mode: "snow" | "rain";
  intensity?: "light" | "medium" | "heavy";
}

export default function FestivalEffect() {
  const pathname = usePathname();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [config, setConfig] = useState<FestivalConfig | null>(null);

  // Do not render festival effect on admin panel pages
  const isAdmin = pathname?.startsWith("/admin");

  useEffect(() => {
    let isMounted = true;

    async function loadFestivalSettings() {
      try {
        const { data } = await supabase
          .from("site_content")
          .select("content")
          .eq("id", "festival_effect")
          .single();

        if (isMounted && data?.content) {
          setConfig(data.content);
        }
      } catch (err) {
        console.error("Error loading festival settings:", err);
      }
    }

    loadFestivalSettings();

    // Check periodically for live updates when admin saves
    const interval = setInterval(loadFestivalSettings, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (isAdmin || !config || !config.enabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const mode = config.mode || "snow";
    const intensity = config.intensity || "light";

    // Set particle count according to mode and intensity
    let count = 45;
    if (mode === "snow") {
      count = intensity === "heavy" ? 140 : intensity === "medium" ? 80 : 45;
    } else {
      count = intensity === "heavy" ? 180 : intensity === "medium" ? 110 : 65;
    }

    interface Particle {
      x: number;
      y: number;
      size: number;
      speedY: number;
      speedX: number;
      opacity: number;
      swing: number;
      swingSpeed: number;
      length?: number;
    }

    const particles: Particle[] = [];
    for (let i = 0; i < count; i++) {
      if (mode === "snow") {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          size: Math.random() * 2.8 + 1.2,
          speedY: Math.random() * 1.2 + 0.6,
          speedX: Math.random() * 0.6 - 0.3,
          opacity: Math.random() * 0.5 + 0.45,
          swing: Math.random() * Math.PI * 2,
          swingSpeed: Math.random() * 0.02 + 0.01,
        });
      } else {
        // Rain particle
        particles.push({
          x: Math.random() * (width + 100) - 50,
          y: Math.random() * height,
          size: Math.random() * 1.2 + 0.8,
          length: Math.random() * 12 + 10,
          speedY: Math.random() * 7 + 8,
          speedX: -1.5,
          opacity: Math.random() * 0.35 + 0.25,
          swing: 0,
          swingSpeed: 0,
        });
      }
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      if (mode === "snow") {
        for (const p of particles) {
          p.swing += p.swingSpeed;
          p.x += Math.sin(p.swing) * 0.7 + p.speedX;
          p.y += p.speedY;

          if (p.y > height) {
            p.y = -10;
            p.x = Math.random() * width;
          }
          if (p.x > width) p.x = 0;
          if (p.x < 0) p.x = width;

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity})`;
          ctx.shadowBlur = 3;
          ctx.shadowColor = "rgba(255, 255, 255, 0.4)";
          ctx.fill();
        }
      } else {
        // Rain
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "rgba(186, 230, 253, 0.4)";
        for (const p of particles) {
          p.x += p.speedX;
          p.y += p.speedY;

          if (p.y > height) {
            p.y = -20;
            p.x = Math.random() * (width + 100) - 50;
          }

          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.speedX * 2, p.y + (p.length || 15));
          ctx.stroke();
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [config, isAdmin]);

  if (isAdmin || !config || !config.enabled) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      id="festival-weather-canvas"
      aria-hidden="true"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 9999,
      }}
    />
  );
}
