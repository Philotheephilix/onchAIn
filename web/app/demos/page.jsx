import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Parallax from "@/components/Parallax";
import { DEMOS } from "@/lib/config";
import styles from "./page.module.css";

export const metadata = {
  title: "Demos — onchAIn",
  description:
    "Six surfaces of onchAIn — live demos calling real contracts and animated previews of upcoming deployments.",
};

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

/** Agent (C) — robot head with action pulse */
function MotifAgent() {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dm-kraftG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ECDEBB" />
          <stop offset="100%" stopColor="#D4BF94" />
        </linearGradient>
      </defs>
      {/* bg panel */}
      <rect x="8" y="6" width="104" height="68" rx="12"
        fill="url(#dm-kraftG)" stroke="var(--il-stroke)"
        strokeWidth="1.4" strokeOpacity=".5" />
      {/* antenna */}
      <line x1="60" y1="8" x2="60" y2="20"
        stroke="var(--il-stroke)" strokeWidth="1.4" strokeOpacity=".4" strokeLinecap="round" />
      <circle cx="60" cy="8" r="3" fill="var(--accent)" opacity=".6">
        <animate attributeName="opacity" values=".6;1;.6" dur="1.5s" repeatCount="indefinite" />
      </circle>
      {/* head */}
      <rect x="38" y="20" width="44" height="34" rx="10"
        fill="var(--il-paper)" stroke="var(--il-stroke)"
        strokeWidth="1.5" strokeOpacity=".55" />
      {/* eyes */}
      <circle cx="50" cy="34" r="4" fill="var(--blue)" opacity=".7" />
      <circle cx="70" cy="34" r="4" fill="var(--blue)" opacity=".7" />
      <circle cx="51" cy="33" r="1.5" fill="#fff" opacity=".5" />
      <circle cx="71" cy="33" r="1.5" fill="#fff" opacity=".5" />
      {/* mouth / speaker grille */}
      <line x1="52" y1="44" x2="68" y2="44"
        stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".25" strokeLinecap="round" />
      <line x1="54" y1="47" x2="66" y2="47"
        stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".15" strokeLinecap="round" />
      {/* action pulse rings */}
      <circle cx="98" cy="30" r="4" fill="none" stroke="var(--accent)" strokeWidth="1" opacity=".5">
        <animate attributeName="r" values="4;12" dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values=".5;0" dur="2s" repeatCount="indefinite" />
      </circle>
      <circle cx="98" cy="30" r="4" fill="none" stroke="var(--accent)" strokeWidth="1" opacity=".5">
        <animate attributeName="r" values="4;12" dur="2s" begin="1s" repeatCount="indefinite" />
        <animate attributeName="opacity" values=".5;0" dur="2s" begin="1s" repeatCount="indefinite" />
      </circle>
      <circle cx="98" cy="30" r="3" fill="var(--accent)" opacity=".4" />
      {/* trade arrow */}
      <line x1="30" y1="62" x2="90" y2="62"
        stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".2" strokeLinecap="round" />
      <polyline points="84,58 90,62 84,66"
        fill="none" stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Discovery (D) — ENS-style address resolution chain */
function MotifDiscovery() {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dm-tealG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9BC3C5" />
          <stop offset="100%" stopColor="#6E9B9D" />
        </linearGradient>
      </defs>
      {/* bg panel */}
      <rect x="8" y="6" width="104" height="68" rx="12"
        fill="url(#dm-tealG)" stroke="var(--il-stroke)"
        strokeWidth="1.4" strokeOpacity=".5" />
      {/* name label */}
      <rect x="16" y="16" width="56" height="18" rx="9"
        fill="var(--il-paper)" fillOpacity=".85"
        stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".3" />
      <text x="44" y="29" textAnchor="middle"
        fontFamily="var(--mono)" fontSize="8" fontWeight="700"
        fill="var(--il-stroke)" fillOpacity=".55">.eth</text>
      {/* resolution arrow */}
      <line x1="76" y1="25" x2="96" y2="25"
        stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".3" strokeLinecap="round"
        strokeDasharray="3 2">
        <animate attributeName="strokeDashoffset" values="0;-5" dur="1.2s" repeatCount="indefinite" />
      </line>
      <polyline points="92,21 96,25 92,29"
        fill="none" stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".3" strokeLinecap="round" strokeLinejoin="round" />
      {/* resolved contract node */}
      <rect x="80" y="14" width="22" height="22" rx="6"
        fill="var(--il-paper)" fillOpacity=".85"
        stroke="var(--il-stroke)" strokeWidth="1" strokeOpacity=".3" />
      <text x="91" y="29" textAnchor="middle"
        fontFamily="var(--mono)" fontSize="7" fontWeight="600"
        fill="var(--accent)" fillOpacity=".7">0x</text>
      {/* chain of three connected dots */}
      <circle cx="28" cy="55" r="6" fill="var(--il-paper)" stroke="var(--il-stroke)"
        strokeWidth="1.2" strokeOpacity=".45" />
      <line x1="34" y1="55" x2="52" y2="55"
        stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".25" strokeLinecap="round" />
      <circle cx="58" cy="55" r="6" fill="var(--il-paper)" stroke="var(--il-stroke)"
        strokeWidth="1.2" strokeOpacity=".45" />
      <line x1="64" y1="55" x2="82" y2="55"
        stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".25" strokeLinecap="round" />
      <circle cx="88" cy="55" r="6" fill="var(--accent)" opacity=".6">
        <animate attributeName="opacity" values=".6;.9;.6" dur="2.5s" repeatCount="indefinite" />
      </circle>
      <circle cx="88" cy="55" r="6" fill="none" stroke="var(--il-stroke)"
        strokeWidth="1.2" strokeOpacity=".45" />
      {/* traveling dot */}
      <circle r="2" fill="var(--accent)" opacity=".5">
        <animate attributeName="cx" values="28;58;88" dur="2s" repeatCount="indefinite" />
        <animate attributeName="cy" values="55;55;55" dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values=".3;.6;.3" dur="2s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

/** Ledger (E) — scrolling receipt tape */
function MotifLedger() {
  return (
    <svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dm-paperG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FCFBF8" />
          <stop offset="100%" stopColor="#F2F0EA" />
        </linearGradient>
      </defs>
      {/* tape bg */}
      <rect x="20" y="2" width="80" height="76" rx="4"
        fill="url(#dm-paperG)" stroke="var(--il-stroke)"
        strokeWidth="1.4" strokeOpacity=".4" />
      {/* perforated top edge */}
      {[30, 40, 50, 60, 70, 80, 90].map((x) => (
        <circle key={`perf-${x}`} cx={x} cy="4" r="1.2"
          fill="var(--paper)" stroke="var(--il-stroke)"
          strokeWidth=".5" strokeOpacity=".2" />
      ))}
      {/* receipt rows scrolling up */}
      <g>
        <animateTransform attributeName="transform" type="translate"
          values="0,0;0,-12" dur="3s" repeatCount="indefinite" />
        {/* row 1 */}
        <line x1="28" y1="18" x2="56" y2="18"
          stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".2" strokeLinecap="round" />
        <rect x="74" y="14" width="18" height="8" rx="4"
          fill="var(--green)" fillOpacity=".15" />
        <circle cx="80" cy="18" r="1.5" fill="var(--green)" opacity=".6" />
        {/* row 2 */}
        <line x1="28" y1="32" x2="62" y2="32"
          stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".2" strokeLinecap="round" />
        <rect x="74" y="28" width="18" height="8" rx="4"
          fill="var(--accent)" fillOpacity=".12" />
        <circle cx="80" cy="32" r="1.5" fill="var(--accent)" opacity=".5" />
        {/* row 3 */}
        <line x1="28" y1="46" x2="50" y2="46"
          stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".2" strokeLinecap="round" />
        <rect x="74" y="42" width="18" height="8" rx="4"
          fill="var(--green)" fillOpacity=".15" />
        <circle cx="80" cy="46" r="1.5" fill="var(--green)" opacity=".6" />
        {/* row 4 */}
        <line x1="28" y1="60" x2="58" y2="60"
          stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".2" strokeLinecap="round" />
        <rect x="74" y="56" width="18" height="8" rx="4"
          fill="var(--blue)" fillOpacity=".12" />
        <circle cx="80" cy="60" r="1.5" fill="var(--blue)" opacity=".5" />
        {/* row 5 */}
        <line x1="28" y1="74" x2="54" y2="74"
          stroke="var(--il-stroke)" strokeWidth="1.2" strokeOpacity=".2" strokeLinecap="round" />
        <rect x="74" y="70" width="18" height="8" rx="4"
          fill="var(--green)" fillOpacity=".15" />
        <circle cx="80" cy="74" r="1.5" fill="var(--green)" opacity=".6" />
      </g>
      {/* fade mask edges */}
      <rect x="20" y="2" width="80" height="12" rx="4"
        fill="var(--paper-2)" fillOpacity=".8" />
      <rect x="20" y="66" width="80" height="12" rx="4"
        fill="var(--paper-2)" fillOpacity=".8" />
      {/* timestamp column line */}
      <line x1="68" y1="12" x2="68" y2="68"
        stroke="var(--il-stroke)" strokeWidth=".5" strokeOpacity=".1"
        strokeDasharray="2 3" />
    </svg>
  );
}

const MOTIFS = {
  chatbot: MotifChatbot,
  classifier: MotifClassifier,
  gate: MotifGate,
  agent: MotifAgent,
  discovery: MotifDiscovery,
  ledger: MotifLedger,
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
          <span className={styles.tagChip}>{demo.tag}</span>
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
              <span className="io-eyebrow">Live demos</span>
              <h1>See it run <em>on-chain</em>.</h1>
              <p className={`io-lead ${styles.lead}`}>
                Six surfaces of onchAIn — the live ones call real contracts;
                the rest are animated previews that light up as they deploy.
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
