import Parallax from "@/components/Parallax";
import styles from "./BuildFlow.module.css";

/* The developer flow. Upload and compile are not self-serve yet, so they are
   marked "coming soon"; discovery and audit are live today in the examples. */
const STEPS = [
  {
    n: "01",
    title: <>Upload your <em>model</em></>,
    desc: "Bring a small model trained in the tools you already use. onchAIn checks that it fits the integer-only runtime before anything is deployed.",
    status: "soon",
  },
  {
    n: "02",
    title: <>Compile to <em>integers</em></>,
    desc: "Weights are quantized and packed into contract storage with a content hash, so every call runs the exact bytes you published. No floating point anywhere.",
    status: "soon",
  },
  {
    n: "03",
    title: <>Get an <em>ENS</em> name</>,
    desc: "Each model is listed under ENS with its task, input and output schema, version and per-chain addresses. Apps find it by name, not by a hard-coded address.",
    status: "live",
    href: "/demos/discovery",
    cta: "See ENS discovery",
  },
  {
    n: "04",
    title: <>Call it and <em>audit</em> it</>,
    desc: "Contracts and apps call inference directly with eth_call. Every decision can be written to a hash-chained log on Hedera Consensus Service.",
    status: "live",
    href: "/demos/ledger",
    cta: "See the audit log",
  },
];

export default function BuildFlow() {
  return (
    <section id="how" className={`io-section ${styles.sec}`}>
      <Parallax className="io-container">
        <div className={styles.header}>
          <p className="io-eyebrow io-reveal">For developers</p>
          <h2 className="io-center io-reveal io-reveal-2">
            From weights to a <em>verifiable</em> endpoint.
          </h2>
          <p className="io-lead io-center io-reveal io-reveal-3">
            Self-serve model upload is in development. The discovery and audit
            layers it builds on are already running on mainnet ENS and Hedera.
          </p>
        </div>

        <ol className={styles.grid}>
          {STEPS.map((s, i) => (
            <li key={s.n} className={`${styles.card} io-reveal io-reveal-${Math.min(i + 1, 4)}`}>
              <div className={styles.top}>
                <span className={styles.num}>{s.n}</span>
                {s.status === "live" ? (
                  <span className={styles.live}><span className={styles.liveDot} aria-hidden="true" />live today</span>
                ) : (
                  <span className="io-pill pro">coming soon</span>
                )}
              </div>
              <h3>{s.title}</h3>
              <p className={styles.desc}>{s.desc}</p>
              {s.href ? (
                <a href={s.href} className={styles.cta}>
                  {s.cta} <span aria-hidden="true">&rarr;</span>
                </a>
              ) : (
                <a href="#waitlist" className={styles.cta}>
                  Get early access <span aria-hidden="true">&rarr;</span>
                </a>
              )}
            </li>
          ))}
        </ol>
      </Parallax>
    </section>
  );
}
