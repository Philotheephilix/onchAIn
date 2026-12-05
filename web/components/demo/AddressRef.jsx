"use client";

import { useState } from "react";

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
function LinkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6.5 9.5l3.5-3.5M7.5 5h3V8M9.5 11.5H5A.5.5 0 0 1 4.5 11V6.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * AddressRef — shows a friendly label + copy + explorer-link icons for an on-chain
 * address. Never renders the raw hex as display text.
 */
export default function AddressRef({ label = "Contract", address, href }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };
  const iconBtn = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "30px",
    height: "30px",
    borderRadius: "8px",
    border: "1px solid var(--line)",
    background: "var(--card)",
    color: "var(--ink-2)",
    cursor: "pointer",
    textDecoration: "none",
    transition: "color .15s var(--ease), border-color .15s var(--ease)",
  };
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
      {label && (
        <span style={{ fontFamily: "var(--mono)", fontSize: "13px", color: "var(--ink)", letterSpacing: ".01em" }}>{label}</span>
      )}
      <button
        type="button"
        onClick={copy}
        title={copied ? "Copied" : "Copy address"}
        aria-label={copied ? "Address copied" : "Copy address"}
        style={{ ...iconBtn, color: copied ? "var(--green)" : "var(--ink-2)" }}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer" title="View on explorer" aria-label="View on explorer" style={iconBtn}>
          <LinkIcon />
        </a>
      )}
    </span>
  );
}
