import PixelWordmark from "@/components/PixelWordmark";
import styles from "./Footer.module.css";
import { AUTHOR } from "@/lib/seo";

/* The footer is just the pixel-art wordmark on the page background,
   with one quiet line for the legal pages and the author credit. */
export default function Footer() {
  return (
    <footer className={styles.footer}>
      <PixelWordmark />
      <div className={`io-container ${styles.legalRow}`}>
        <span className={styles.legalItem}>&copy; 2026 onchAIn</span>
        <span className={styles.legalItem}>
          Built by{" "}
          <a href={AUTHOR.url} rel="author" className={styles.legalLink}>{AUTHOR.name}</a>
        </span>
        <a href="/terms" className={styles.legalLink}>Terms</a>
        <a href="/privacy" className={styles.legalLink}>Privacy</a>
      </div>
    </footer>
  );
}
