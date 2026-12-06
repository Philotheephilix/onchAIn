"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Pinwheel from "@/components/Pinwheel";
import styles from "./page.module.css";

const TOTAL_SLIDES = 4;

/* ------------------------------------------------------------------ */
/*  Slide 1 — Intro                                                    */
/* ------------------------------------------------------------------ */
function SlideIntro() {
  return (
    <section className={`${styles.slide} ${styles.slide1}`}>
      <Pinwheel size={80} className={styles.heroPinwheel} />
      <h1 className={styles.heroTitle}>
        onch<em>AI</em>n
      </h1>
      <p className={styles.heroTagline}>Run ML models on-chain</p>
      <span className={styles.heroUrl}>getonchain.tech</span>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Pitch Deck Shell                                                   */
/* ------------------------------------------------------------------ */
export default function PitchDeck() {
  const [slide, setSlide] = useState(0);
  const touchStartX = useRef(0);

  const go = useCallback((delta) => {
    setSlide((prev) => Math.max(0, Math.min(TOTAL_SLIDES - 1, prev + delta)));
  }, []);

  /* keyboard navigation */
  useEffect(() => {
    function onKeyDown(e) {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        go(-1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go]);

  /* touch swipe navigation */
  useEffect(() => {
    function onTouchStart(e) {
      touchStartX.current = e.touches[0].clientX;
    }
    function onTouchEnd(e) {
      const delta = touchStartX.current - e.changedTouches[0].clientX;
      if (Math.abs(delta) > 50) {
        go(delta > 0 ? 1 : -1);
      }
    }
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [go]);

  /* document title */
  useEffect(() => {
    document.title = "onchAIn — Pitch";
  }, []);

  return (
    <div className={styles.deck}>
      <div
        className={styles.track}
        style={{ transform: `translateX(-${slide * 100}vw)` }}
      >
        <SlideIntro />
        {/* Slides 2-4: placeholders for later tasks */}
        <section className={styles.slide} />
        <section className={styles.slide} />
        <section className={styles.slide} />
      </div>

      {/* Left arrow */}
      <button
        className={`${styles.arrowBtn} ${styles.arrowLeft} ${slide === 0 ? styles.arrowHidden : ""}`}
        onClick={() => go(-1)}
        aria-label="Previous slide"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <path
            d="M15 6L9 12L15 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* Right arrow */}
      <button
        className={`${styles.arrowBtn} ${styles.arrowRight} ${slide === TOTAL_SLIDES - 1 ? styles.arrowHidden : ""}`}
        onClick={() => go(1)}
        aria-label="Next slide"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <path
            d="M9 6L15 12L9 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {/* Dot indicators */}
      <div className={styles.dots}>
        {Array.from({ length: TOTAL_SLIDES }, (_, i) => (
          <button
            key={i}
            className={`${styles.dot} ${i === slide ? styles.dotActive : ""}`}
            onClick={() => setSlide(i)}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
