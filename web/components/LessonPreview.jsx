import Parallax from "@/components/Parallax";
import styles from "./LessonPreview.module.css";

const rows = [
  {
    label: "Model execution",
    offchain: "Server-side, trust the API",
    onchain: "Inside the transaction, verifiable",
  },
  {
    label: "Latency gap",
    offchain: "Request → response → act (async)",
    onchain: "Evaluate and act in one atomic step",
  },
  {
    label: "Reproducibility",
    offchain: "Floating point, non-deterministic",
    onchain: "Integer-only, identical on every chain",
  },
  {
    label: "Trust assumption",
    offchain: "Oracle operator is honest",
    onchain: "Weights are on-chain, anyone can re-run",
  },
  {
    label: "Failure mode",
    offchain: "Oracle down → stale or missing data",
    onchain: "No external call → no downtime dependency",
  },
];

export default function LessonPreview() {
  return (
    <section id="how" className={`io-section ${styles.sec}`}>
      <div className="io-container">
        <Parallax className={styles.parallaxRoot}>
          <p className={`io-eyebrow io-center io-reveal ${styles.eyebrow}`}>
            Why on-chain
          </p>
          <h2 className="io-center io-reveal io-reveal-2">
            No oracle. No timing <em>gap</em>.
          </h2>
          <p className={`io-lead io-center io-reveal io-reveal-3 ${styles.lead}`}>
            Most on-chain AI sends a request off-chain and trusts whatever comes
            back. onchAIn runs the model inside the transaction&thinsp;&mdash;&thinsp;same
            weights, same math, same result every time.
          </p>

          <div className={`io-reveal io-reveal-3 ${styles.tableWrap}`}>
            <table className={styles.compareTable}>
              <thead>
                <tr>
                  <th className={styles.labelCol}></th>
                  <th className={styles.offchainCol}>Off-chain oracle</th>
                  <th className={styles.onchainCol}>On-chain BNN</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label}>
                    <td className={styles.labelCell}>{r.label}</td>
                    <td className={styles.offchainCell}>{r.offchain}</td>
                    <td className={styles.onchainCell}>{r.onchain}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Parallax>
      </div>
    </section>
  );
}
