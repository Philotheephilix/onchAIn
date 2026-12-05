"use client";

import { useState } from "react";

function ExplorerIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6 3H4.5A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13h7a1.5 1.5 0 0 0 1.5-1.5V10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M8 8l5-5M10 3h3v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M3.5 10.5V3.5A1 1 0 0 1 4.5 2.5h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const btnStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "7px",
  padding: "6px 14px",
  borderRadius: "999px",
  border: "1px solid var(--line)",
  background: "var(--card)",
  fontFamily: "var(--mono)",
  fontSize: "12.5px",
  fontWeight: "600",
  letterSpacing: ".02em",
  color: "var(--ink-2)",
  cursor: "pointer",
  textDecoration: "none",
  transition: "color .15s var(--ease), border-color .15s var(--ease), background .15s var(--ease)",
  whiteSpace: "nowrap",
};

export default function AddressRef({ label = "View on explorer", address, href }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          title={`View ${label} on explorer`}
          aria-label={`View ${label} on explorer`}
          style={btnStyle}
          onMouseEnter={e => { e.currentTarget.style.borderColor = "var(--accent)"; e.currentTarget.style.color = "var(--accent)"; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--line)"; e.currentTarget.style.color = "var(--ink-2)"; }}
        >
          <ExplorerIcon />
          {label}
        </a>
      )}
      {address && (
        <button
          type="button"
          onClick={copy}
          title={copied ? "Copied!" : "Copy address"}
          aria-label={copied ? "Address copied" : "Copy contract address"}
          style={{
            ...btnStyle,
            color: copied ? "var(--green)" : "var(--ink-3)",
            borderColor: copied ? "var(--green)" : "var(--line)",
            padding: "6px 10px",
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copied" : "Copy"}
        </button>
      )}
    </span>
  );
}
