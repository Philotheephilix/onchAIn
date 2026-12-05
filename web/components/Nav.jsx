"use client";

import { useState, useEffect } from "react";
import Pinwheel from "@/components/Pinwheel";
import styles from "./Nav.module.css";

const LINKS = [
  { label: "Overview", href: "/#top" },
  { label: "How it works", href: "/#how" },
  { label: "Surfaces", href: "/#start" },
  { label: "Demos", href: "/demos" },
  { label: "Audit", href: "/#more" },
  { label: "FAQ", href: "/#faq" },
];

export default function Nav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  /* close mobile sheet on Escape key */
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={styles.wrap}>
      <div className={styles.bar}>
        <a className={styles.logo} href="/" aria-label="onchAIn — home">
          <Pinwheel size={24} />
          <span className={styles.word}>onch<em>AI</em>n</span>
        </a>

        <nav className={styles.pill} aria-label="Primary">
          {LINKS.map((l) => (
            <a key={l.href} className={styles.link} href={l.href}>{l.label}</a>
          ))}
        </nav>

        <div className={styles.actions}>
          <a className={styles.signin} href="https://github.com/Philotheephilix/onchAIn" target="_blank" rel="noopener noreferrer">Docs</a>
          <a className="io-btn io-btn--primary" href="https://github.com/Philotheephilix/onchAIn#readme" target="_blank" rel="noopener noreferrer">Read the spec</a>
        </div>

        <button
          className={styles.burger}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span className={styles.burgerLine} data-open={open} />
        </button>
      </div>

      <nav className={styles.sheet} data-open={open} aria-label="Menu" aria-hidden={!open}>
        <div className={styles.sheetInner}>
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>{l.label}</a>
          ))}
          <div className={styles.sheetDivide} />
          <a className={styles.sheetSignin} href="https://github.com/Philotheephilix/onchAIn" target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>Docs</a>
          <a className="io-btn io-btn--primary" href="https://github.com/Philotheephilix/onchAIn#readme" target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>Read the spec</a>
        </div>
      </nav>
    </header>
  );
}
