import Parallax from "@/components/Parallax";
import styles from "./BuildFlow.module.css";

/* The developer flow. Upload, compile and naming are not self-serve yet, so
   they are marked "coming soon"; on-chain calls are live in the examples. */
const STEPS = [
  {
    n: "01",
    title: <>Upload your <em>model</em></>,
    desc: "Bring a small ML model, like a classifier or risk scorer, trained in the tools you already use. onchAIn checks that it fits the integer-only runtime before anything is deployed.",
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
    status: "soon",
  },
  {
    n: "04",
    title: <>Call it from <em>any chain</em></>,
    desc: "Contracts and apps call inference directly with eth_call. The same bytes give the same answer on every chain, so anyone can check a result.",
    status: "live",
    href: "/demos/classifier",
    cta: "See the determinism check",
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
            Self-serve model upload is in development. The on-chain inference
            it builds on already runs today on Ethereum and Hedera testnets.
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
