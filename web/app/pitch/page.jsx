"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Pinwheel from "@/components/Pinwheel";
import Slide01 from "@/components/pitch/Slide01";
import Slide02 from "@/components/pitch/Slide02";
import Slide03 from "@/components/pitch/Slide03";
import Slide04 from "@/components/pitch/Slide04";
import Slide05 from "@/components/pitch/Slide05";
import Slide06 from "@/components/pitch/Slide06";
import Slide07 from "@/components/pitch/Slide07";
import Slide08 from "@/components/pitch/Slide08";
import Slide09 from "@/components/pitch/Slide09";
import Slide10 from "@/components/pitch/Slide10";
import styles from "./page.module.css";

const TITLES = ["onchAIn", "The problem", "Why now", "The primitive", "Model families", "Hard benchmarks", "Horizontal markets", "Business model", "The grant ask", "Builder + verification"];
const SLIDES = [Slide01, Slide02, Slide03, Slide04, Slide05, Slide06, Slide07, Slide08, Slide09, Slide10];
const interactive = "input, textarea, select, button, a, [role='button'], [data-pitch-gesture='local'], [contenteditable]:not([contenteditable='false'])";

function Arrow({ next }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={next ? "M9 6L15 12L9 18" : "M15 6L9 12L15 18"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export default function PitchDeck() {
  const [slide, setSlide] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenAvailable, setFullscreenAvailable] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const deckRef = useRef(null);
  const slideRefs = useRef([]);
  const go = useCallback(delta => setSlide(previous => Math.max(0, Math.min(SLIDES.length - 1, previous + delta))), []);

  useEffect(() => {
    const onHash = () => {
      const match = window.location.hash.match(/^#slide-(\d+)$/);
      if (match) setSlide(Math.max(0, Math.min(SLIDES.length - 1, Number(match[1]) - 1)));
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    const oldTitle = document.title;
    document.title = "onchAIn";
    setFullscreenAvailable(Boolean(document.fullscreenEnabled && deckRef.current?.requestFullscreen));
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => { document.title = oldTitle; document.removeEventListener("fullscreenchange", onChange); window.removeEventListener("hashchange", onHash); };
  }, []);

  useEffect(() => {
    if (slideRefs.current[slide]) slideRefs.current[slide].scrollTop = 0;
  }, [slide]);

  useEffect(() => {
    const onKey = event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.target?.isContentEditable || event.target?.closest?.(interactive)) return;
      if (["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) event.preventDefault();
      if (event.key === "ArrowRight") go(1);
      else if (event.key === "ArrowLeft") go(-1);
      else if (event.key === "Home") setSlide(0);
      else if (event.key === "End") setSlide(SLIDES.length - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  useEffect(() => {
    let gesture = null;
    const deck = deckRef.current;
    const start = event => {
      if (event.touches.length !== 1 || event.target?.closest?.(interactive)) { gesture = null; return; }
      const touch = event.touches[0];
      gesture = { x: touch.clientX, y: touch.clientY, id: touch.identifier };
    };
    const move = event => { if (event.touches.length !== 1) gesture = null; };
    const cancel = () => { gesture = null; };
    const end = event => {
      const origin = gesture; gesture = null;
      if (!origin || event.touches.length || event.changedTouches.length !== 1) return;
      const touch = event.changedTouches[0];
      if (touch.identifier !== origin.id) return;
      const dx = origin.x - touch.clientX, dy = origin.y - touch.clientY;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx > 0 ? 1 : -1);
    };
    const handlers = { touchstart: start, touchmove: move, touchend: end, touchcancel: cancel };
    Object.entries(handlers).forEach(([name, handler]) => deck.addEventListener(name, handler, { passive: true }));
    return () => Object.entries(handlers).forEach(([name, handler]) => deck.removeEventListener(name, handler));
  }, [go]);

  async function toggleFullscreen() {
    setFullscreenError("");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await deckRef.current.requestFullscreen();
    } catch { setFullscreenError("Fullscreen unavailable. You can still present in this window."); }
  }

  return <main ref={deckRef} className={styles.deck} aria-label="onchAIn marketing and fundraising pitch" aria-roledescription="slide deck">
    <header className={styles.header}>
      <a href="/" className={styles.brand} aria-label="onchAIn home"><Pinwheel size={30} /><span>onchAIn</span></a>
      <a href="/onchain-pitch.pdf" download="onchain-pitch.pdf" className={styles.download}>Download PDF ↓</a>
      <a href="https://getonchain.tech" className={styles.live}><span aria-hidden="true" /> Explore the app ↗</a>
    </header>
    <div className={styles.viewport}>
      <div className={styles.track} style={{ transform: `translateX(-${slide * 100}vw)` }}>
        {SLIDES.map((Component, index) => <div key={TITLES[index]} ref={element => { slideRefs.current[index] = element; }} className={styles.slideWrap} aria-hidden={index !== slide ? "true" : undefined} {...(index !== slide ? { inert: "" } : {})}><Component /></div>)}
      </div>
    </div>
    <div className={styles.srOnly} aria-live="polite" aria-atomic="true">Slide {slide + 1} of {SLIDES.length}: {TITLES[slide]}</div>
    <footer className={styles.footer}>
      <div className={styles.progress} style={{ width: `${(slide + 1) * 10}%` }} />
      <div className={styles.slideLabel}><strong>{TITLES[slide]}</strong></div>
      <nav className={styles.dots} aria-label="Slide navigation">{TITLES.map((title, index) => <button key={title} className={`${styles.dot} ${index === slide ? styles.dotActive : ""}`} onClick={() => setSlide(index)} aria-label={`Go to slide ${index + 1}: ${title}`} aria-current={index === slide ? "step" : undefined}><span /></button>)}</nav>
      <div className={styles.controls}>
        <span className={styles.hint}>← → to navigate</span>
        <button className={styles.arrowBtn} onClick={() => go(-1)} aria-label="Previous slide" disabled={slide === 0}><Arrow /></button>
        <button className={styles.arrowBtn} onClick={() => go(1)} aria-label="Next slide" disabled={slide === 9}><Arrow next /></button>
        {fullscreenAvailable && <button className={styles.arrowBtn} onClick={toggleFullscreen} aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 3H3V8M16 3H21V8M3 16V21H8M21 16V21H16" stroke="currentColor" strokeWidth="1.5" /></svg></button>}
      </div>
    </footer>
    {fullscreenError && <div role="status" className={styles.error}>{fullscreenError}</div>}
  </main>;
}
