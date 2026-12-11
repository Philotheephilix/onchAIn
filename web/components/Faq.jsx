"use client";

import { useState, useCallback, useId } from "react";
import Parallax from "@/components/Parallax";
import styles from "./Faq.module.css";

const ITEMS = [
  {
    q: "Can I deploy my own model today?",
    a: "Not yet. Self-serve upload is in development. Join the waitlist and we will reach out as we open access. In the meantime, you can try reference models running on-chain in the live examples.",
  },
  {
    q: "Can I deploy an LLM?",
    a: "No. Large language models have billions of weights, which is gigabytes of data, and running one takes far more computation than a contract call allows. onchAIn is for small ML models. The largest model running today is the on-chain chatbot, a tiny 2-layer transformer with a 64 KB INT8 weight payload and a 96-token context.",
  },
  {
    q: "What kinds of models fit?",
    a: "Small models that run on integer math: classifiers, risk and fraud scorers, anomaly detectors and other compact networks. Binary (1-bit) and INT8 networks work today. The live risk classifier is a binary network with about 74,000 one-bit weights. If yours doesn't fit, we'll tell you before anything is deployed.",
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
