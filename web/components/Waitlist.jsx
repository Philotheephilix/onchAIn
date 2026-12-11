"use client";

import { useState } from "react";
import Parallax from "@/components/Parallax";
import styles from "./Waitlist.module.css";

const ROLE_OPTIONS = [
  { value: "", label: "What best describes you? (optional)" },
  { value: "app-builder", label: "I'm building an app or protocol" },
  { value: "model-author", label: "I train or ship ML models" },
  { value: "protocol", label: "I work on chain infrastructure" },
  { value: "curious", label: "Just curious" },
];

/* Keep these values in step with MODEL_TYPES and MODEL_SIZES in lib/waitlist.js. */
const MODEL_TYPE_OPTIONS = [
  { value: "", label: "What kind of model? (optional)" },
  { value: "classifier", label: "Classifier (fraud, spam, risk)" },
  { value: "scorer", label: "Scoring or regression model" },
  { value: "anomaly", label: "Anomaly detector" },
  { value: "ranking", label: "Ranking or recommendation" },
  { value: "tiny-sequence", label: "Tiny sequence or text model" },
  { value: "other", label: "Something else" },
];

const MODEL_SIZE_OPTIONS = [
  { value: "", label: "Roughly how many weights? (optional)" },
  { value: "under-10k", label: "Under 10,000" },
  { value: "10k-100k", label: "10,000 to 100,000" },
  { value: "100k-1m", label: "100,000 to 1 million" },
  { value: "over-1m", label: "Over 1 million" },
  { value: "unsure", label: "Not sure" },
];

export default function Waitlist() {
  const [state, setState] = useState("idle"); // idle | sending | done | error
  const [message, setMessage] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    if (state === "sending") return;
    const form = new FormData(e.currentTarget);
    setState("sending");
    setMessage("");
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          role: form.get("role"),
          modelType: form.get("modelType"),
          modelSize: form.get("modelSize"),
          model: form.get("model"),
          updates: form.get("updates") === "on",
          website: form.get("website"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setState("done");
        setMessage(data.message || "You're on the list.");
      } else {
        setState("error");
        setMessage(data.error || "Something went wrong. Please try again.");
      }
    } catch {
      setState("error");
      setMessage("Couldn't reach the server. Please try again.");
    }
  }

  return (
    <section id="waitlist" className={`io-section ${styles.sec}`}>
      <Parallax className="io-container">
        <div className={`${styles.panel} io-reveal`}>
          <div className={styles.copy}>
            <p className="io-eyebrow">Early access</p>
            <h2>Bring your <em>ML model</em>.</h2>
            <p className="io-lead">
              onchAIn is built for compact ML models, like classifiers, risk
              scorers and anomaly detectors. It doesn&apos;t run LLMs. Self-serve
              upload is coming soon, and we&apos;ll reach out first to teams whose
              models fit the integer-only runtime.
            </p>
          </div>

          {state === "done" ? (
            <p className={styles.done} role="status">{message}</p>
          ) : (
            <form className={styles.form} onSubmit={onSubmit}>
              <label className={styles.srOnly} htmlFor="wl-email">Email</label>
              <input
                id="wl-email"
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="you@example.com"
                className={styles.input}
              />

              <label className={styles.srOnly} htmlFor="wl-role">Your role</label>
              <select id="wl-role" name="role" className={styles.input} defaultValue="">
                {ROLE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>

              <label className={styles.srOnly} htmlFor="wl-model-type">What kind of model?</label>
              <select id="wl-model-type" name="modelType" className={styles.input} defaultValue="">
                {MODEL_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>

              <label className={styles.srOnly} htmlFor="wl-model-size">Roughly how many weights?</label>
              <select
                id="wl-model-size"
                name="modelSize"
                className={styles.input}
                defaultValue=""
                aria-describedby="wl-size-hint"
              >
                {MODEL_SIZE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <p id="wl-size-hint" className={styles.hint}>
                Today&apos;s live models have up to about 75,000 weights. Models with
                millions or billions of weights, including LLMs, won&apos;t fit.
              </p>

              <label className={styles.srOnly} htmlFor="wl-model">Describe your model</label>
              <input
                id="wl-model"
                name="model"
                type="text"
                maxLength={280}
                placeholder="Describe it, e.g. a fraud classifier on 20 features (optional)"
                className={styles.input}
              />

              <label className={styles.check}>
                <input type="checkbox" name="updates" />
                <span>Email me product updates and launch news</span>
              </label>

              {/* honeypot: hidden from people, filled by bots */}
              <div className={styles.hp} aria-hidden="true">
                <label htmlFor="wl-website">Website</label>
                <input id="wl-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
              </div>

              <button type="submit" className={`io-btn io-btn--accent ${styles.submit}`} disabled={state === "sending"}>
                {state === "sending" ? "Joining…" : "Join the waitlist"}
              </button>

              <p className={styles.fine}>
                We use your email to contact you about onchAIn access, and for
                product updates only if you tick the box.{" "}
                <a href="/privacy">Privacy</a>
              </p>
              {state === "error" && <p className={styles.error} role="alert">{message}</p>}
            </form>
          )}
        </div>
      </Parallax>
    </section>
  );
}
