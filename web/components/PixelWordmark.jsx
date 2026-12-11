"use client";

/* Pixel-art "onchAIn" wordmark for the footer, drawn on a canvas.
   - The letters assemble pixel by pixel the first time the footer scrolls into view.
   - A diagonal scan sweeps across now and then, like data moving through the grid.
   - Background pixels flicker like bits, and the pointer lights up the pixels near it.
   - A click or tap sends a ripple out from that point.
   The loop runs only while the footer is on screen and the tab is visible.
   With reduced motion it draws one still frame and nothing moves. */

import { useEffect, useRef } from "react";
import styles from "./PixelWordmark.module.css";

/* 5×7 glyphs. Lowercase letters sit on the bottom five rows. */
const GLYPHS = {
  o: [".....", ".....", ".###.", "#...#", "#...#", "#...#", ".###."],
  n: [".....", ".....", "####.", "#...#", "#...#", "#...#", "#...#"],
  c: [".....", ".....", ".####", "#....", "#....", "#....", ".####"],
  h: ["#....", "#....", "####.", "#...#", "#...#", "#...#", "#...#"],
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
};
const WORD = ["o", "n", "c", "h", "A", "I", "n"];
const ACCENT = new Set([4, 5]); // the "AI"
const GLYPH_W = 5;
const GLYPH_H = 7;
const GAP = 1;
const WORD_COLS = WORD.length * GLYPH_W + (WORD.length - 1) * GAP; // 41
const ROWS = GLYPH_H + 4; // 2 rows of margin above and below, for the glow

/* Colors for the light page background. */
const INK = "29,28,26";
const ORANGE = "255,90,31";
const GLOW = "255,158,100";
const BIT = 0.045; // resting opacity of a background pixel

function wordMask() {
  const cells = [];
  WORD.forEach((ch, i) => {
    const x0 = i * (GLYPH_W + GAP);
    GLYPHS[ch].forEach((row, y) => {
      for (let x = 0; x < GLYPH_W; x++) {
        if (row[x] === "#") cells.push({ x: x0 + x, y, accent: ACCENT.has(i) });
      }
    });
  });
  return cells;
}

export default function PixelWordmark() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !ctx) return;

    const mask = wordMask();
    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduce = reduceQuery.matches;

    let W = 0, H = 0, cell = 0, cols = 0, gap = 1, offX = 0, offY = 2;
    let kind = new Int8Array(0); // 0 background, 1 letter, 2 accent letter
    let seed = new Float32Array(0);
    let born = new Float32Array(0);

    let raf = 0;
    let onScreen = false;
    let introAt = -1;
    const pointer = { x: -1e4, y: -1e4 };
    const ripples = [];

    function layout() {
      const rect = wrap.getBoundingClientRect();
      W = Math.max(1, Math.floor(rect.width));
      H = Math.max(1, Math.floor(rect.height));
      cell = Math.max(4, Math.floor(H / ROWS));
      cols = Math.max(WORD_COLS + 2, Math.floor(W / cell));
      gap = Math.max(1, Math.round(cell * 0.16));
      offX = Math.floor((cols - WORD_COLS) / 2);
      offY = Math.floor((ROWS - GLYPH_H) / 2);

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const n = cols * ROWS;
      kind = new Int8Array(n);
      seed = new Float32Array(n);
      born = new Float32Array(n);
      for (let i = 0; i < n; i++) seed[i] = Math.random();
      for (const c of mask) {
        const i = (c.y + offY) * cols + (c.x + offX);
        kind[i] = c.accent ? 2 : 1;
        // letters assemble left to right with some scatter
        born[i] = (c.x / WORD_COLS) * 700 + Math.random() * 450;
      }
    }

    function draw(now) {
      const still = reduce || introAt < 0;
      const t = still ? 1e6 : now - introAt;
      const originX = (W - cols * cell) / 2;
      const size = cell - gap;
      ctx.clearRect(0, 0, W, H);

      // the scan: a soft diagonal band crossing every 5.2 s, after the intro
      const period = 5200;
      const span = cols + ROWS + 24;
      const scan = still || t < 1400 ? -1e4 : ((t - 1400) % period) / period * span - 12;

      // live ripples
      for (let r = ripples.length - 1; r >= 0; r--) {
        if (now - ripples[r].t0 > 1400) ripples.splice(r, 1);
      }

      const px = (pointer.x - originX) / cell;
      const py = pointer.y / cell;

      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const k = kind[i];
          const s = seed[i];

          // glow from the scan, the pointer and ripples (0..1)
          let glow = 0;
          if (!still) {
            const d = x + y * 0.55 - scan;
            if (d > -5 && d < 5) glow = Math.max(glow, Math.exp(-(d * d) / 5) * 0.9);
            const dx = x + 0.5 - px, dy = y + 0.5 - py;
            const pd = Math.sqrt(dx * dx + dy * dy);
            if (pd < 5) glow = Math.max(glow, (1 - pd / 5) ** 2);
            for (const rp of ripples) {
              const age = now - rp.t0;
              const radius = age * 0.03;
              const rx = x + 0.5 - rp.x, ry = y + 0.5 - rp.y;
              const band = Math.abs(Math.sqrt(rx * rx + ry * ry) - radius);
              if (band < 1.2) glow = Math.max(glow, (1 - band / 1.2) * (1 - age / 1400));
            }
          }

          const gx = originX + x * cell + gap / 2;
          const gy = y * cell + gap / 2;

          if (k === 0) {
            // background bit: faint, a few flicker
            let a = BIT;
            if (!still && s > 0.9) a += ((Math.sin(t * (0.0015 + s * 0.002) + s * 40) + 1) / 2) * 0.12;
            ctx.fillStyle = `rgba(${INK},${a})`;
            ctx.fillRect(gx, gy, size, size);
            if (glow > 0.02) {
              ctx.fillStyle = `rgba(${GLOW},${glow * 0.6})`;
              ctx.fillRect(gx, gy, size, size);
            }
          } else {
            // letter pixel: fades in during the intro, then holds
            const p = Math.min(1, Math.max(0, (t - born[i]) / 240));
            if (p <= 0) {
              ctx.fillStyle = `rgba(${INK},${BIT})`;
              ctx.fillRect(gx, gy, size, size);
              continue;
            }
            const flash = p < 1 ? 1 - p : 0;
            const base = k === 2 ? ORANGE : INK;
            ctx.fillStyle = `rgba(${base},${(k === 2 ? 1 : 0.92) * p})`;
            ctx.fillRect(gx, gy, size, size);
            const g = Math.max(glow, flash);
            if (g > 0.02) {
              ctx.fillStyle = `rgba(${k === 2 ? GLOW : ORANGE},${g * 0.8})`;
              ctx.fillRect(gx, gy, size, size);
            }
          }
        }
      }
    }

    function loop(now) {
      draw(now);
      raf = window.requestAnimationFrame(loop);
    }
    function startLoop() {
      if (raf || reduce || !onScreen || document.hidden) return;
      if (introAt < 0) introAt = performance.now();
      raf = window.requestAnimationFrame(loop);
    }
    function stopLoop() {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    }
    function redrawStill() {
      if (reduce || !raf) draw(performance.now());
    }

    layout();
    draw(performance.now());

    const ro = new ResizeObserver(() => { layout(); redrawStill(); });
    ro.observe(wrap);

    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) startLoop(); else stopLoop();
    }, { threshold: 0.15 });
    io.observe(wrap);

    const onVisibility = () => (document.hidden ? stopLoop() : startLoop());
    document.addEventListener("visibilitychange", onVisibility);

    const onReduce = (e) => {
      reduce = e.matches;
      if (reduce) { stopLoop(); draw(performance.now()); } else startLoop();
    };
    reduceQuery.addEventListener("change", onReduce);

    const toLocal = (e) => {
      const r = wrap.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e) => { const p = toLocal(e); pointer.x = p.x; pointer.y = p.y; };
    const onLeave = () => { pointer.x = -1e4; pointer.y = -1e4; };
    const onDown = (e) => {
      if (reduce) return;
      const p = toLocal(e);
      const originX = (W - cols * cell) / 2;
      ripples.push({ x: (p.x - originX) / cell, y: p.y / cell, t0: performance.now() });
      if (ripples.length > 4) ripples.shift();
    };
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerleave", onLeave);
    wrap.addEventListener("pointerdown", onDown);

    return () => {
      stopLoop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduceQuery.removeEventListener("change", onReduce);
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.removeEventListener("pointerdown", onDown);
    };
  }, []);

  return (
    <div ref={wrapRef} className={styles.wrap} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
