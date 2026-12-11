"use client";

import { useState, useEffect } from "react";
import Pinwheel from "@/components/Pinwheel";
import { GITHUB_URL } from "@/lib/site";
import styles from "./Nav.module.css";

const LINKS = [
  { label: "How it works", href: "/#how" },
  { label: "Live examples", href: "/demos" },
  { label: "ETHGlobal", href: "/#recognition" },
  { label: "FAQ", href: "/#faq" },
];

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
    <header className={`${styles.wrap} ${scrolled ? styles.scrolled : ""}`}>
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
          <a className={styles.signin} href={GITHUB_URL} target="_blank" rel="noopener noreferrer">Docs</a>
          <a className="io-btn io-btn--primary" href="/#waitlist">Join the waitlist</a>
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
          <a className={styles.sheetSignin} href={GITHUB_URL} target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>Docs</a>
          <a className="io-btn io-btn--primary" href="/#waitlist" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>Join the waitlist</a>
        </div>
      </nav>
    </header>
  );
}
