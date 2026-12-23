"use client";

import Parallax from "@/components/Parallax";
import styles from "./CourseStart.module.css";

const subjects = [
  {
    key: "sepolia",
    title: (
      <>
        Swap <em>gating</em>
      </>
    ),
    desc: "A Uniswap v4 beforeSwap hook calls the on-chain BNN. Only an allow verdict passes — risk or defer reverts the entire swap atomically.",
    cta: "Try the gate",
    ctaLabel: "Try the swap gate demo",
    href: "/demos/gate",
    chain: "Ethereum Sepolia",
    revealClass: "io-reveal",
  },
  {
    key: "hedera",
    title: (
      <>
        Agent <em>guardrails</em>
      </>
    ),
    desc: "An off-chain agent, gated by the same BNN, executes bounded SaucerSwap actions — with spend caps, allowlisted routes, and operator approval before large trades.",
    cta: "See the agent",
    ctaLabel: "See the agent demo",
    href: "/demos/agent",
    chain: "Hedera",
    revealClass: "io-reveal io-reveal-2",
  },
  {
    key: "discovery",
    title: (
      <>
        Discovery <em>&amp; audit</em>
      </>
    ),
    desc: "ENS records resolve live contracts and endpoints at runtime — nothing hardcoded. HCS records every decision, receipt, and cost with explorer links.",
    cta: "Explore discovery",
    ctaLabel: "Explore ENS discovery",
    href: "/demos/discovery",
    chain: "ENS + HCS",
    testnet: true,
    revealClass: "io-reveal io-reveal-3",
  },
];

export default function CourseStart() {
  return (
    <section id="start" className={`io-section ${styles.sec}`}>
      <div className="io-container">
        <Parallax className={styles.headerWrap}>
          <div className={styles.header}>
            <p className="io-eyebrow io-reveal">Where it runs</p>
            <h2 className="io-center io-reveal io-reveal-2">
              One model, three <em>surfaces</em>.
            </h2>
            <p className="io-lead io-center io-reveal io-reveal-3">
              The same integer BNN evaluates to the same score
              everywhere&thinsp;&mdash;&thinsp;on a Uniswap hook, inside an
              agent, or resolved through ENS.
            </p>
          </div>
        </Parallax>

        <div className={styles.gridWrap}>
          <div className="io-glow" />
          <div className={styles.grid}>
            {subjects.map((s, i) => (
              <Parallax
                key={s.key}
                className={`${styles.card} ${i === 2 ? styles.cardFull : ""} ${s.revealClass}`}
              >
                <div className={styles.body}>
                  <div className={styles.titleRow}>
                    <h3>{s.title}</h3>
                    <span className="io-pill">{s.chain}</span>
                    {s.testnet && <span className="io-pill">testnet</span>}
                  </div>
                  <p className={styles.desc}>{s.desc}</p>
                  <a href={s.href} className={styles.cta} aria-label={s.ctaLabel}>
                    {s.cta} <span aria-hidden="true">&rarr;</span>
                  </a>
                </div>
              </Parallax>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
