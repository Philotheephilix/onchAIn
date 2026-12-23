"use client";

import { useState, useCallback, useId } from "react";
import Parallax from "@/components/Parallax";
import styles from "./Faq.module.css";

const ITEMS = [
  {
    q: "Does the model actually run on-chain?",
    a: "Yes. The BNN is integer-only — XNOR and popcount over packed weights. It evaluates inside the contract, reading model bytes stored on-chain. No server, no floating point, and anyone can re-run it to get the same result.",
  },
  {
    q: "What runs off-chain?",
    a: "An agent handles scheduling, transaction signing, feature preparation, price quotes, and HCS logging. The inference itself — input packing through verdict — runs entirely on-chain.",
  },
  {
    q: "What happens when a swap is flagged?",
    a: "On Sepolia, the Uniswap v4 beforeSwap hook reverts the entire swap atomically. On Hedera, the agent withholds execution. Both are fail-closed: if the BNN doesn’t return allow, nothing happens.",
  },
  {
    q: "Is this a production fraud detector?",
    a: "No. Inputs are synthetic and admitted on-chain. This is a deterministic prototype on testnet showing that on-chain inference works — not a trained classifier for real markets.",
  },
  {
    q: "How does ENS fit in?",
    a: "ENS records resolve the live contracts, chain-specific addresses, and agent endpoints at runtime. Nothing is hardcoded — the app discovers its own infrastructure on every load.",
  },
  {
    q: "Where are decisions logged?",
    a: "On Hedera Consensus Service. Every verdict, receipt hash, gas cost, and action outcome is recorded with explorer links anyone can audit.",
  },
];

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
