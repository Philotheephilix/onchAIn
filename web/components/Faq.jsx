"use client";

import { useState, useCallback, useId } from "react";
import Parallax from "@/components/Parallax";
import styles from "./Faq.module.css";

const ITEMS = [
  {
    q: "Can I deploy my own model today?",
    a: "Not yet. Self-serve upload is in development. Join the waitlist and we will reach out as we open access. In the meantime, every layer it builds on (on-chain inference, ENS discovery and the Hedera audit log) is live in the examples.",
  },
  {
    q: "What kinds of models fit?",
    a: "Small models that can run on integer math: binarized networks like the risk classifier, and compact INT8 transformers like the on-chain chatbot. Large models will not fit in a contract call, and we will tell you up front if yours doesn't.",
  },
  {
    q: "Does the model really run on-chain?",
    a: "Yes. The classifier is integer-only and evaluates packed inputs inside the contract, reading authenticated model bytes stored on-chain. No server or floating point is needed to reproduce a verdict.",
  },
  {
    q: "So there’s no off-chain component?",
    a: "There is one: an off-chain agent handles scheduling, transaction signing, feature preparation, quotes, and HCS submissions. The inference itself runs on-chain.",
  },
  {
    q: "What happens on a risky swap?",
    a: "On Sepolia the Uniswap v4 hook reverts the entire swap atomically when the verdict isn’t allow. On Hedera the agent simply doesn’t execute the action.",
  },
  {
    q: "Are the reference models production risk engines?",
    a: "No. Inputs are synthetic and admitted on-chain; it’s a deterministic prototype on testnet, not a trained real-market oracle.",
  },
  {
    q: "What is ENS used for?",
    a: "Live discovery. ENS records resolve the current contracts, chain-specific addresses, and endpoints — the app reads them at runtime instead of hardcoding.",
  },
  {
    q: "Where can I verify decisions?",
    a: "On Hedera Consensus Service: decisions, receipts, and costs are recorded with explorer links.",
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
