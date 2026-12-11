"use client";

import { useState, useCallback, useId } from "react";
import Parallax from "@/components/Parallax";
import styles from "./Faq.module.css";
import { FAQ_ITEMS as ITEMS } from "@/lib/faq";

function ChevronIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M5 7 L9 11 L13 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Faq() {
  const [openSet, setOpenSet] = useState(new Set());
  const baseId = useId();

  const toggle = useCallback((index) => {
    setOpenSet((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }, []);

  return (
    <section id="faq" className={`io-section ${styles.sec}`}>
      <Parallax className={`io-container ${styles.wrap}`}>
        <div className={`${styles.header} io-reveal`}>
          <p className="io-eyebrow">FAQ</p>
          <h2>Frequently asked <em>questions</em>.</h2>
        </div>

        <div className={`${styles.list} io-reveal io-reveal-2`} role="list">
          {ITEMS.map((item, i) => {
            const isOpen = openSet.has(i);
            const panelId = `${baseId}-panel-${i}`;
            const triggerId = `${baseId}-trigger-${i}`;

            return (
              <div key={i} className={styles.item} role="listitem">
                <h3 className={styles.questionHeading}>
                  <button
                    id={triggerId}
                    className={styles.trigger}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggle(i)}
                    type="button"
                  >
                    <span className={styles.questionText}>{item.q}</span>
                    <span
                      className={`${styles.icon} ${isOpen ? styles.iconOpen : ""}`}
                      aria-hidden="true"
                    >
                      <ChevronIcon />
                    </span>
                  </button>
                </h3>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  className={`${styles.panel} ${isOpen ? styles.panelOpen : ""}`}
                >
                  <div className={styles.panelInner}>
                    <p className={styles.answer}>{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Parallax>
    </section>
  );
}
