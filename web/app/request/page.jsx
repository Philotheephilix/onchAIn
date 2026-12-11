import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import ModelRequestForm from "@/components/ModelRequestForm";
import styles from "./page.module.css";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/request",
  title: "Request a model — onchAIn",
  description:
    "Tell us which small ML model you'd like to call from a smart contract, like a fraud classifier or risk scorer.",
});

export default function RequestPage() {
  return (
    <>
      <Nav />
      <main>
        <section className={`io-section ${styles.page}`}>
          <div className="io-container">
            <Link href="/" className={styles.back}>&larr; Home</Link>

            <div className={styles.panel}>
              <div className={styles.copy}>
                <p className="io-eyebrow">Model requests</p>
                <h1>Request a <em>model</em>.</h1>
                <p className="io-lead">
                  No model of your own yet? Tell us what you&apos;d want a smart
                  contract to be able to ask, and we&apos;ll use the requests to
                  decide which reference models to build next.
                </p>
                <ul className={styles.list}>
                  <li>Small ML models fit: classifiers, scorers, anomaly detectors.</li>
                  <li>LLMs and other large models don&apos;t fit in a contract call.</li>
                  <li>No email or sign-up needed.</li>
                </ul>
              </div>
              <ModelRequestForm />
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
