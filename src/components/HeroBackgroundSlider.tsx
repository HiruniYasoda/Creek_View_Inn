"use client";

import { useEffect, useState } from "react";
import styles from "./HeroBackgroundSlider.module.css";

const IMAGES = ["/hero1.webp", "/hero2.webp"];

export default function HeroBackgroundSlider() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev === 0 ? 1 : 0));
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={styles.sliderContainer}>
      {IMAGES.map((src, index) => (
        <div
          key={src}
          className={`${styles.slide} ${index === activeIndex ? styles.active : ""}`}
          style={{ backgroundImage: `url(${src})` }}
        />
      ))}
    </div>
  );
}
