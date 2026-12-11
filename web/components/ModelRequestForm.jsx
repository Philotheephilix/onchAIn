"use client";

import { useState } from "react";
import { MODEL_TYPE_OPTIONS, CHAIN_OPTIONS } from "@/lib/form-options";
import styles from "./Waitlist.module.css";

const MODEL_TYPES = [{ value: "", label: "What kind of model? (optional)" }, ...MODEL_TYPE_OPTIONS];
const CHAINS = [{ value: "", label: "Where would you call it? (optional)" }, ...CHAIN_OPTIONS];

export default function ModelRequestForm() {
  const [state, setState] = useState("idle"); // idle | sending | done | error
  const [message, setMessage] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    if (state === "sending") return;
    const form = new FormData(e.currentTarget);
    setState("sending");
    setMessage("");
    try {
      const res = await fetch("/api/model-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: form.get("idea"),
          inputs: form.get("inputs"),
          modelType: form.get("modelType"),
          chain: form.get("chain"),
          email: form.get("email"),
          website: form.get("website"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setState("done");
        setMessage(data.message || "Thanks, we've got your request.");
      } else {
        setState("error");
        setMessage(data.error || "Something went wrong. Please try again.");
      }
    } catch {
      setState("error");
      setMessage("Couldn't reach the server. Please try again.");
    }
  }

  if (state === "done") {
    return <p className={styles.done} role="status">{message}</p>;
  }

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <label className={styles.srOnly} htmlFor="mr-idea">What should the model do?</label>
      <textarea
        id="mr-idea"
        name="idea"
        required
        minLength={10}
        maxLength={600}
        rows={4}
        placeholder="What should the model do? e.g. flag likely wash trades before a swap settles"
        className={`${styles.input} ${styles.textarea}`}
      />

      <label className={styles.srOnly} htmlFor="mr-inputs">What would it take as input?</label>
      <input
        id="mr-inputs"
        name="inputs"
        type="text"
        maxLength={280}
        placeholder="What would it take as input? e.g. trade size, wallet age (optional)"
        className={styles.input}
      />

      <label className={styles.srOnly} htmlFor="mr-type">What kind of model?</label>
      <select id="mr-type" name="modelType" className={styles.input} defaultValue="">
        {MODEL_TYPES.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>

      <label className={styles.srOnly} htmlFor="mr-chain">Where would you call it?</label>
      <select id="mr-chain" name="chain" className={styles.input} defaultValue="">
        {CHAINS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>

      <label className={styles.srOnly} htmlFor="mr-email">Email</label>
      <input
        id="mr-email"
        name="email"
        type="email"
        maxLength={254}
        autoComplete="email"
        placeholder="Email, if you'd like to hear back (optional)"
        className={styles.input}
      />

      {/* honeypot: hidden from people, filled by bots */}
      <div className={styles.hp} aria-hidden="true">
        <label htmlFor="mr-website">Website</label>
        <input id="mr-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <button type="submit" className={`io-btn io-btn--accent ${styles.submit}`} disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Request this model"}
      </button>

      <p className={styles.fine}>
        We only use your email to reply about this request.{" "}
        <a href="/privacy">Privacy</a>
      </p>
      {state === "error" && <p className={styles.error} role="alert">{message}</p>}
    </form>
  );
}
