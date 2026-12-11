import Parallax from "@/components/Parallax";
import styles from "./ValueProps.module.css";

const POINTS = [
  {
    title: <>Verifiable by <em>anyone</em></>,
    desc: "The model's bytes live on-chain with a content hash. Run the same input on any chain and you get the same answer, so results can be checked, not trusted.",
  },
  {
    title: <>No servers to <em>run</em></>,
    desc: "Inference happens inside the contract with integer math. No GPU fleet, no API keys, no oracle sitting between your users and the result.",
  },
  {
    title: <>Composable by <em>default</em></>,
    desc: "Any contract can call your model mid-transaction, for example a swap hook that blocks a risky trade before it executes.",
  },
];

export default function ValueProps() {
  return (
    <section id="why" className={`io-section ${styles.sec}`}>
      <Parallax className="io-container">
        <h2 className={`io-center io-reveal ${styles.title}`}>
          AI your contracts can <em>trust</em>.
        </h2>
        <ul className={styles.grid}>
          {POINTS.map((p, i) => (
            <li key={i} className={`io-reveal io-reveal-${i + 2} ${styles.item}`}>
              <h3>{p.title}</h3>
              <p>{p.desc}</p>
            </li>
          ))}
        </ul>
      </Parallax>
    </section>
  );
}
