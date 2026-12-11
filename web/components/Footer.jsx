import Pinwheel from "@/components/Pinwheel";
import styles from "./Footer.module.css";
import { AUTHOR } from "@/lib/seo";

const columns = [
  {
    heading: "Product",
    links: [
      { label: "Why onchAIn", href: "/#why" },
      { label: "How it works", href: "/#how" },
      { label: "ETHGlobal", href: "/#recognition" },
      { label: "Join the waitlist", href: "/#waitlist" },
      { label: "Request a model", href: "/request" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    heading: "Live examples",
    links: [
      { label: "Determinism check", href: "/demos/classifier" },
      { label: "Guarded swap", href: "/demos/gate" },
      { label: "On-chain chatbot", href: "/demos/chatbot" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      {/* ---- top: paper band with link columns ---- */}
      <div className={styles.topBand}>
        <div className={`io-container ${styles.topInner}`}>
          <div className={styles.grid}>
            {/* brand blurb */}
            <div className={styles.brandCol}>
              <a href="/" className={styles.brand}>
                <Pinwheel size={26} />
                <span className={styles.brandName}>onch<em>AI</em>n</span>
              </a>
              <p className={styles.tagline}>Verifiable inference for your own models.</p>
            </div>

            {/* link columns */}
            {columns.map((col) => (
              <div key={col.heading} className={styles.linkCol}>
                <p className={styles.colHeading}>{col.heading}</p>
                <ul className={styles.colList}>
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <a href={l.href} className={styles.colLink}
                        {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ---- bottom: deep dark band with giant wordmark ---- */}
      <div className={styles.deepBand}>
        <div className={styles.deepInner}>
          <div className={styles.wordmarkRow}>
            <span className={styles.wordmark}>
              onch<em>AI</em>n
            </span>
            <span className={styles.wordmarkPin}>
              <Pinwheel className={styles.wordmarkPinwheel} />
            </span>
          </div>

          <div className={`io-container ${styles.legalRow}`}>
            <span className={styles.legalItem}>&copy; 2026 onchAIn</span>
            <span className={styles.legalItem}>
              Built by{" "}
              <a href={AUTHOR.url} rel="author" className={styles.legalLink}>{AUTHOR.name}</a>
            </span>
            <a href="/terms" className={styles.legalLink}>Terms</a>
            <a href="/privacy" className={styles.legalLink}>Privacy</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
