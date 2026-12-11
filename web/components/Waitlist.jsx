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
          model: form.get("model"),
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
            <h2>Bring your <em>model</em>.</h2>
            <p className="io-lead">
              Self-serve upload is coming soon. Join the waitlist and we&apos;ll
              reach out as we open access, starting with teams whose models fit
              the integer-only runtime.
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

              <label className={styles.srOnly} htmlFor="wl-model">What model would you deploy?</label>
              <input
                id="wl-model"
                name="model"
                type="text"
                maxLength={280}
                placeholder="What model would you deploy? (optional)"
                className={styles.input}
              />

              {/* honeypot: hidden from people, filled by bots */}
              <div className={styles.hp} aria-hidden="true">
                <label htmlFor="wl-website">Website</label>
                <input id="wl-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
              </div>

              <button type="submit" className={`io-btn io-btn--accent ${styles.submit}`} disabled={state === "sending"}>
                {state === "sending" ? "Joining…" : "Join the waitlist"}
              </button>

              <p className={styles.fine}>
                We only use your email to contact you about onchAIn access.{" "}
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
