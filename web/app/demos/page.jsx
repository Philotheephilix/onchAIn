import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Parallax from "@/components/Parallax";
import { DEMOS } from "@/lib/config";
import styles from "./page.module.css";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/demos",
  title: "Live examples — onchAIn",
  description:
    "Reference models running on onchAIn today: a guarded swap, an on-chain chatbot, a Hugging Face BERT spam filter and a cross-chain determinism check.",
});

/* ------------------------------------------------------------------ */
/*  Per-demo animated SVG motifs — each one is unique original artwork */
/* ------------------------------------------------------------------ */

/** Chatbot (F) — speech-bubble with streaming cursor */
function MotifChatbot() {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dm-salmonG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EFC4BC" />
          <stop offset="100%" stopColor="#D9A69C" />
        </linearGradient>
      </defs>
      {/* bubble body */}
      <rect x="10" y="8" width="100" height="52" rx="14"
        fill="url(#dm-salmonG)" stroke="var(--il-stroke)"
        strokeWidth="1.4" strokeOpacity=".6" />
      {/* bubble tail */}
      <path d="M30 60 L26 72 L42 60" fill="url(#dm-salmonG)"
        stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".6"
        strokeLinejoin="round" />
      {/* text lines */}
      <line x1="24" y1="24" x2="68" y2="24"
        stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".28" strokeLinecap="round" />
      <line x1="24" y1="34" x2="84" y2="34"
        stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".22" strokeLinecap="round" />
      <line x1="24" y1="44" x2="52" y2="44"
        stroke="var(--il-stroke)" strokeWidth="1.6" strokeOpacity=".18" strokeLinecap="round" />
      {/* streaming cursor */}
      <rect x="55" y="40" width="8" height="10" rx="2" fill="var(--accent)" opacity=".7">
        <animate attributeName="opacity" values=".7;.2;.7" dur="1.2s" repeatCount="indefinite" />
      </rect>
      {/* token dots flowing in */}
      <circle cx="78" cy="44" r="2" fill="var(--accent)" opacity=".4">
        <animate attributeName="cx" values="90;78" dur="1.8s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;.5;0" dur="1.8s" repeatCount="indefinite" />
      </circle>
      <circle cx="88" cy="44" r="1.5" fill="var(--accent)" opacity=".3">
        <animate attributeName="cx" values="98;88" dur="1.8s" begin=".4s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;.4;0" dur="1.8s" begin=".4s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

/** Classifier (A) — binary grid with popcount highlight */
function MotifClassifier() {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dm-lavG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D6CDEF" />
          <stop offset="100%" stopColor="#B9ACD8" />
        </linearGradient>
      </defs>
      {/* card bg */}
      <rect x="8" y="6" width="104" height="68" rx="12"
        fill="url(#dm-lavG)" stroke="var(--il-stroke)"
        strokeWidth="1.4" strokeOpacity=".5" />
      {/* binary grid: 4x6 cells */}
      {[0, 1, 2, 3].map((row) =>
        [0, 1, 2, 3, 4, 5].map((col) => {
          const on = [
            [1, 0, 1, 1, 0, 1],
            [0, 1, 1, 0, 1, 0],
            [1, 1, 0, 1, 0, 1],
            [0, 1, 0, 1, 1, 0],
          ][row][col];
          const x = 18 + col * 15;
          const y = 16 + row * 15;
          return (
            <rect key={`b-${row}-${col}`}
              x={x} y={y} width="11" height="11" rx="2.5"
              fill={on ? "var(--il-paper)" : "var(--il-stroke)"}
              fillOpacity={on ? ".85" : ".08"}
              stroke="var(--il-stroke)" strokeWidth=".6" strokeOpacity=".15" />
          );
        })
      )}
      {/* scanning highlight row */}
      <rect x="16" y="30" width="92" height="13" rx="3"
        fill="var(--accent)" opacity=".12">
        <animate attributeName="y" values="15;30;45;60;15" dur="3s" repeatCount="indefinite" />
        <animate attributeName="opacity" values=".12;.18;.12;.08;.12" dur="3s" repeatCount="indefinite" />
      </rect>
      {/* verdict badge */}
      <rect x="68" y="52" width="38" height="16" rx="8"
        fill="var(--green)" fillOpacity=".8" />
      <line x1="76" y1="60" x2="80" y2="64"
        stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="80" y1="64" x2="98" y2="54"
        stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Gate (B) — Uniswap-style swap arrows with shield gate */
function MotifGate() {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dm-mintG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#CEE4D2" />
          <stop offset="100%" stopColor="#A8C4AD" />
        </linearGradient>
      </defs>
      {/* bg panel */}
      <rect x="8" y="6" width="104" height="68" rx="12"
        fill="url(#dm-mintG)" stroke="var(--il-stroke)"
        strokeWidth="1.4" strokeOpacity=".5" />
      {/* swap arrow top */}
      <line x1="20" y1="30" x2="48" y2="30"
        stroke="var(--il-stroke)" strokeWidth="2" strokeOpacity=".4" strokeLinecap="round" />
      <polyline points="42,25 48,30 42,35"
        fill="none" stroke="var(--il-stroke)" strokeWidth="2" strokeOpacity=".4" strokeLinecap="round" strokeLinejoin="round" />
      {/* swap arrow bottom (reverse) */}
      <line x1="48" y1="50" x2="20" y2="50"
        stroke="var(--il-stroke)" strokeWidth="2" strokeOpacity=".4" strokeLinecap="round" />
      <polyline points="26,45 20,50 26,55"
        fill="none" stroke="var(--il-stroke)" strokeWidth="2" strokeOpacity=".4" strokeLinecap="round" strokeLinejoin="round" />
      {/* shield / gate */}
      <path d="M68 18 L68 18 Q68 12 74 12 L84 12 Q90 12 90 18 L90 38 Q90 52 79 56 Q68 52 68 38 Z"
        fill="var(--il-paper)" fillOpacity=".85"
        stroke="var(--il-stroke)" strokeWidth="1.5" strokeOpacity=".5" />
      {/* shield lock icon */}
      <rect x="75" y="28" width="8" height="8" rx="2"
        fill="var(--accent)" fillOpacity=".7" />
      <path d="M76 28 L76 24 Q76 20 79 20 Q82 20 82 24 L82 28"
        fill="none" stroke="var(--accent)" strokeWidth="1.4" strokeOpacity=".6" strokeLinecap="round" />
      {/* gate status glow */}
      <circle cx="79" cy="48" r="3" fill="var(--green)" opacity=".7">
        <animate attributeName="r" values="3;4;3" dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values=".7;.4;.7" dur="2s" repeatCount="indefinite" />
      </circle>
      {/* through arrow */}
      <line x1="94" y1="40" x2="110" y2="40"
        stroke="var(--accent)" strokeWidth="1.8" strokeOpacity=".5" strokeLinecap="round"
        strokeDasharray="4 3">
        <animate attributeName="strokeDashoffset" values="0;-7" dur="1s" repeatCount="indefinite" />
      </line>
    </svg>
  );
}

/** Spam filter (S) — message envelope passing a filter, tagged ham or spam */
function MotifSpam() {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dm-sandG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EADFC2" />
          <stop offset="100%" stopColor="#D2C39C" />
        </linearGradient>
      </defs>
      {/* bg panel */}
      <rect x="8" y="6" width="104" height="68" rx="12"
        fill="url(#dm-sandG)" stroke="var(--il-stroke)"
        strokeWidth="1.4" strokeOpacity=".5" />
      {/* envelope sliding toward the filter */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="-6 0;6 0;-6 0" dur="3.2s" repeatCount="indefinite" />
        <rect x="18" y="26" width="34" height="24" rx="4"
          fill="var(--il-paper)" fillOpacity=".9"
          stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity=".5" />
        <polyline points="18,28 35,40 52,28"
          fill="none" stroke="var(--il-stroke)" strokeWidth="1.3" strokeOpacity=".45" strokeLinejoin="round" />
      </g>
      {/* filter bars */}
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={68} y1={20 + i * 12} x2={68} y2={28 + i * 12}
          stroke="var(--il-stroke)" strokeWidth="2.2" strokeOpacity=".35" strokeLinecap="round" />
      ))}
      {/* verdict pills */}
      <rect x="78" y="22" width="26" height="13" rx="6.5" fill="var(--green)" fillOpacity=".8">
        <animate attributeName="fill-opacity" values=".8;.25;.8" dur="3.2s" repeatCount="indefinite" />
      </rect>
      <rect x="78" y="45" width="26" height="13" rx="6.5" fill="var(--bad)" fillOpacity=".25">
        <animate attributeName="fill-opacity" values=".25;.8;.25" dur="3.2s" repeatCount="indefinite" />
      </rect>
      <line x1="84" y1="28.5" x2="98" y2="28.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="84" y1="51.5" x2="98" y2="51.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

const MOTIFS = {
  chatbot: MotifChatbot,
  classifier: MotifClassifier,
  gate: MotifGate,
  spam: MotifSpam,
};

/* ------------------------------------------------------------------ */
/*  Demo Card                                                          */
/* ------------------------------------------------------------------ */
function DemoCard({ demo, index }) {
  const Motif = MOTIFS[demo.slug];
  const isLive = demo.status === "live";

  return (
    <Parallax as="div" className={`io-card ${styles.card}`}>
      <Link href={`/demos/${demo.slug}`} className={styles.cardLink} aria-label={`${demo.title} demo`}>
        {/* animated SVG motif */}
        <div className={`${styles.motif} io-reveal`}>
          {Motif && <Motif />}
        </div>

        {/* tag + kicker */}
        <div className={`${styles.meta} io-reveal io-reveal-2`}>
          <span className={styles.kicker}>{demo.kicker}</span>
        </div>

        {/* title with italic word */}
        <h3 className={`${styles.title} io-reveal io-reveal-2`}>
          {demo.title.includes(" ") ? (
            <>
              {demo.title.split(" ").slice(0, -1).join(" ")}{" "}
              <em>{demo.title.split(" ").at(-1)}</em>
            </>
          ) : (
            <em>{demo.title}</em>
          )}
        </h3>

        {/* chain + status badges */}
        <div className={`${styles.badges} io-reveal io-reveal-3`}>
          <span className={styles.chainPill}>
            <span className={styles.chainDot} />
            {demo.chain}
          </span>
          {isLive ? (
            <span className={styles.statusLive}>
              <span className={styles.liveIndicator} />
              live
            </span>
          ) : demo.status === "inactive" ? (
            <span className={styles.statusSoon}>inactive</span>
          ) : (
            <span className={styles.statusSoon}>soon</span>
          )}
        </div>

        {/* blurb */}
        <p className={`${styles.blurb} io-reveal io-reveal-3`}>{demo.blurb}</p>

        {/* open affordance */}
        <span className={`${styles.openLink} io-reveal io-reveal-4`}>
          Open <span className={styles.openArrow}>&rarr;</span>
        </span>
      </Link>
    </Parallax>
  );
}

/* ------------------------------------------------------------------ */
/*  Demos Hub Page                                                     */
/* ------------------------------------------------------------------ */
export default function DemosHub() {
  return (
    <>
      <Nav />
      <main>
        <section className={`io-section ${styles.hub}`}>
          <div className="io-container">
            {/* back to home */}
            <Link href="/" className={styles.back}>
              <span className={styles.backArrow}>&larr;</span> Home
            </Link>

            {/* header */}
            <div className={`${styles.header} io-reveal`}>
              <span className="io-eyebrow">Live examples</span>
              <h1>See it run <em>on-chain</em>.</h1>
              <p className={`io-lead ${styles.lead}`}>
                Reference models we run on onchAIn today. Each page calls real
                contracts, so what you see is what the chain returns.
              </p>
            </div>

            {/* card grid */}
            <div className={styles.grid}>
              {DEMOS.map((demo, i) => (
                <DemoCard key={demo.slug} demo={demo} index={i} />
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
