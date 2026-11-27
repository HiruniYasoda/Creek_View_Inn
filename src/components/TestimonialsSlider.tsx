"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Star, ChevronLeft, ChevronRight, Quote } from "lucide-react";
import styles from "./TestimonialsSlider.module.css";

export interface TestimonialItem {
  id?: string;
  name: string;
  text: string;
  rating?: number;
  avatarUrl?: string;
}

interface TestimonialsSliderProps {
  testimonials: TestimonialItem[];
  autoSlideInterval?: number; // default 5000ms (5 seconds)
}

export default function TestimonialsSlider({
  testimonials,
  autoSlideInterval = 5000,
}: TestimonialsSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const total = testimonials.length;

  const nextSlide = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % total);
  }, [total]);

  const prevSlide = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const goToSlide = (idx: number) => {
    setCurrentIndex(idx);
  };

  useEffect(() => {
    if (total <= 1 || isPaused) return;
    const timer = setInterval(() => {
      nextSlide();
    }, autoSlideInterval);

    return () => clearInterval(timer);
  }, [total, isPaused, autoSlideInterval, nextSlide]);

  if (!testimonials || testimonials.length === 0) {
    return null;
  }

  const current = testimonials[currentIndex];

  return (
    <div
      className={styles.sliderContainer}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      id="testimonials-slider"
    >
      <div className={styles.cardWrapper}>
        <div
          key={current.id || `testimonial-slide-${currentIndex}`}
          className={styles.testimonialCard}
          id={`testimonial-active-${currentIndex}`}
        >
          <Quote size={26} className={styles.quoteIcon} />
          
          <p className={styles.quoteText}>"{current.text}"</p>

          <div className={styles.authorSection}>
            <div className={styles.authorAvatar}>
              {current.avatarUrl ? (
                <img
                  src={current.avatarUrl}
                  alt={current.name}
                  className={styles.authorAvatarImg}
                />
              ) : (
                (current.name || "")
                  .split(" ")
                  .map((n: string) => n[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2)
              )}
            </div>

            <div className={styles.authorMeta}>
              <span className={styles.authorName}>{current.name}</span>
              <div className={styles.authorRating}>
                {Array.from({ length: Number(current.rating || 5) }).map((_, i) => (
                  <Star
                    key={i}
                    size={12}
                    style={{ fill: "#ffc107", color: "#ffc107" }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {total > 1 && (
        <div className={styles.controlsRow}>
          <button
            type="button"
            className={styles.navBtn}
            onClick={prevSlide}
            aria-label="Previous testimonial"
            id="testimonial-prev-btn"
          >
            <ChevronLeft size={20} />
          </button>

          <div className={styles.indicators}>
            {testimonials.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`${styles.indicatorDot} ${
                  idx === currentIndex ? styles.indicatorDotActive : ""
                }`}
                onClick={() => goToSlide(idx)}
                aria-label={`Go to testimonial ${idx + 1}`}
                id={`testimonial-indicator-${idx}`}
              />
            ))}
          </div>

          <button
            type="button"
            className={styles.navBtn}
            onClick={nextSlide}
            aria-label="Next testimonial"
            id="testimonial-next-btn"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}
    </div>
  );
}
