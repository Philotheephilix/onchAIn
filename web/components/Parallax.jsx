"use client";

import { useRef, useEffect } from "react";

/**
 * Parallax — interactive wrapper for illustrations.
 * - Tracks the pointer over the element and exposes --mx / --my (range -1..1)
 *   so child layers can drift: transform: translate3d(calc(var(--mx)*8px), calc(var(--my)*6px), 0)
 * - Marks itself data-anim="on" once mounted, and data-inview="true" when scrolled into view,
 *   driving the global .io-reveal transitions.
 * - Fully disabled under prefers-reduced-motion (content simply shows).
 */
export default function Parallax({ as: Tag = "div", className, children, style }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce) {
      el.dataset.inview = "true";
      return;
    }

    el.dataset.anim = "on";

    // reveal on view, with a safety fallback so content is never stuck hidden
    let io;
    const show = () => { el.dataset.inview = "true"; };
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) => entries.forEach((e) => { if (e.isIntersecting) show(); }),
        { threshold: 0.16, rootMargin: "0px 0px -8% 0px" }
      );
      io.observe(el);
    } else {
      show();
    }
    const fallback = window.setTimeout(show, 1600);

    // pointer parallax (rAF-throttled)
    let raf = 0;
    const onMove = (ev) => {
      const r = el.getBoundingClientRect();
      const mx = ((ev.clientX - r.left) / r.width - 0.5) * 2;
      const my = ((ev.clientY - r.top) / r.height - 0.5) * 2;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--mx", Math.max(-1, Math.min(1, mx)).toFixed(3));
        el.style.setProperty("--my", Math.max(-1, Math.min(1, my)).toFixed(3));
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--mx", "0");
        el.style.setProperty("--my", "0");
      });
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);

    return () => {
      if (io) io.disconnect();
      window.clearTimeout(fallback);
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <Tag ref={ref} className={className} style={style} data-parallax>
      {children}
    </Tag>
  );
}
