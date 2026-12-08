"use client";

import { useState, useEffect, useRef } from "react";
import {
  ROOT_DEFAULT,
  resolveDirectory,
  resolveModel,
} from "@/lib/ens-directory";
import AddressRef from "./AddressRef";

const CHAIN_EXPLORER = {
  296: "https://hashscan.io/testnet",
  11155111: "https://sepolia.etherscan.io",
};

const cardStyle = {
  padding: "16px 20px",
  borderRadius: "var(--radius)",
  border: "1px solid var(--line)",
  background: "var(--card)",
  fontFamily: "var(--sans)",
  fontSize: "13px",
  lineHeight: "1.5",
  color: "var(--ink-2)",
};

const titleStyle = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  marginBottom: "12px",
  fontFamily: "var(--mono)",
  fontSize: "11px",
  fontWeight: "600",
  letterSpacing: ".1em",
  textTransform: "uppercase",
  color: "var(--ink-3)",
};

const rowStyle = {
  display: "flex",
  gap: "10px",
  padding: "4px 0",
  borderBottom: "1px solid color-mix(in srgb, var(--line) 50%, transparent)",
  alignItems: "baseline",
  flexWrap: "wrap",
};

const keyStyle = {
  fontFamily: "var(--mono)",
  fontSize: "11px",
  fontWeight: "600",
  color: "var(--ink-3)",
  minWidth: "80px",
  flexShrink: 0,
};

const valStyle = {
  fontFamily: "var(--mono)",
  fontSize: "11px",
  color: "var(--ink)",
  wordBreak: "break-all",
};

const chainTagStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  padding: "2px 8px",
  borderRadius: "999px",
  background: "color-mix(in srgb, var(--accent) 8%, var(--card))",
  border: "1px solid color-mix(in srgb, var(--accent) 20%, transparent)",
  fontFamily: "var(--mono)",
  fontSize: "10px",
  fontWeight: "600",
  color: "var(--accent)",
  marginRight: "6px",
};

const dotStyle = (live) => ({
  width: "6px",
  height: "6px",
  borderRadius: "50%",
  background: live ? "var(--green)" : "var(--ink-3)",
  flexShrink: 0,
});

const spinnerStyle = {
  display: "inline-block",
  width: "14px",
  height: "14px",
  border: "2px solid var(--line)",
  borderTopColor: "var(--accent)",
  borderRadius: "50%",
  animation: "spin .7s linear infinite",
};

const hashStyle = {
  fontFamily: "var(--mono)",
  fontSize: "10px",
  color: "var(--ink-3)",
  wordBreak: "break-all",
};

const ensBadgeStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  padding: "2px 8px",
  borderRadius: "999px",
  background: "color-mix(in srgb, var(--blue, #5B8DEF) 8%, var(--card))",
  border: "1px solid color-mix(in srgb, var(--blue, #5B8DEF) 20%, transparent)",
  fontFamily: "var(--mono)",
  fontSize: "10px",
  fontWeight: "600",
  color: "var(--blue, #5B8DEF)",
};

export default function EnsModelCard({ modelSubname, style }) {
  const [model, setModel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const ctrlRef = useRef(null);

  useEffect(() => {
    if (!modelSubname) return;
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setLoading(true);
    setError(null);
    setModel(null);

    (async () => {
      try {
        const dir = await resolveDirectory(ROOT_DEFAULT, ctrl.signal);
        if (ctrl.signal.aborted) return;
        const resolved = await resolveModel(dir, modelSubname, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setModel(resolved);
      } catch (e) {
        if (e.name !== "AbortError" && !ctrl.signal.aborted) {
          setError(e.message);
        }
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    })();

    return () => ctrl.abort();
  }, [modelSubname]);

  if (loading) {
    return (
      <div style={{ ...cardStyle, ...style }}>
        <div style={titleStyle}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
            <path d="M8 5v3l2 1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
          ENS Model Record
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--ink-3)", fontSize: "12px" }}>
          <span style={spinnerStyle} aria-hidden="true" />
          Resolving {modelSubname} via Universal Resolver…
        </div>
      </div>
    );
  }

  if (error) {
    const isPending = /empty|not listed|invalid directory/i.test(error);
    return (
      <div style={{ ...cardStyle, ...style, borderColor: isPending ? "color-mix(in srgb, var(--accent) 25%, transparent)" : "color-mix(in srgb, var(--bad) 30%, transparent)" }}>
        <div style={titleStyle}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
            {isPending ? (
              <path d="M8 5v3l2 1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            ) : (
              <>
                <path d="M8 4.5v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <circle cx="8" cy="11.5" r=".75" fill="currentColor" />
              </>
            )}
          </svg>
          ENS Model Record
          <span style={ensBadgeStyle}>{modelSubname}</span>
        </div>
        {isPending ? (
          <div style={{ color: "var(--ink-3)", fontSize: "12px", fontFamily: "var(--mono)" }}>
            ENS records pending publication — domain migration in progress.
          </div>
        ) : (
          <div style={{ color: "var(--bad)", fontSize: "12px", fontFamily: "var(--mono)" }}>
            Failed to resolve: {error}
          </div>
        )}
      </div>
    );
  }

  if (!model) return null;

  const agentCtx = (() => {
    try { return JSON.parse(model.textRecords["agent-context"]); }
    catch { return null; }
  })();

  return (
    <div style={{ ...cardStyle, ...style }}>
      <div style={titleStyle}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
          <path d="M5.5 8.5l2 2 3.5-4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        ENS Model Record
        <span style={ensBadgeStyle}>{modelSubname}</span>
      </div>

      <div style={rowStyle}>
        <span style={keyStyle}>kind</span>
        <span style={valStyle}>{model.kind}</span>
      </div>
      <div style={rowStyle}>
        <span style={keyStyle}>task</span>
        <span style={valStyle}>{model.task}</span>
      </div>
      {agentCtx?.description && (
        <div style={rowStyle}>
          <span style={keyStyle}>description</span>
          <span style={valStyle}>{agentCtx.description}</span>
        </div>
      )}
      <div style={rowStyle}>
        <span style={keyStyle}>chains</span>
        <span style={{ ...valStyle, display: "flex", flexWrap: "wrap", gap: "4px" }}>
          {model.chains.map((c) => (
            <span key={c.chain} style={chainTagStyle}>
              <span style={dotStyle(!!c.address)} />
              {c.chain}
              {c.address && (
                <span style={{ opacity: 0.7, marginLeft: "2px" }}>
                  {c.address.slice(0, 6)}…{c.address.slice(-4)}
                </span>
              )}
            </span>
          ))}
        </span>
      </div>
      {model.chains.filter(c => c.address).map((c) => (
        <div key={c.chain} style={{ ...rowStyle, paddingLeft: "8px" }}>
          <span style={keyStyle}>{c.chain}</span>
          <AddressRef
            label={`View on ${c.chain === "hedera" ? "HashScan" : "Etherscan"}`}
            address={c.address}
            href={`${CHAIN_EXPLORER[c.chainId]}/${c.chainId === 296 ? "contract" : "address"}/${c.address}`}
          />
        </div>
      ))}
      <div style={rowStyle}>
        <span style={keyStyle}>model-hash</span>
        <span style={hashStyle}>
          {model.hash && !/^0x0+$/.test(model.hash) ? model.hash : "pending publication"}
        </span>
      </div>
      {model.textRecords.version && (
        <div style={rowStyle}>
          <span style={keyStyle}>version</span>
          <span style={valStyle}>{model.textRecords.version}</span>
        </div>
      )}
      <div style={{ ...rowStyle, borderBottom: "none" }}>
        <span style={keyStyle}>resolver</span>
        <AddressRef
          label="View"
          address={model.resolver}
          href={`${CHAIN_EXPLORER[11155111]}/address/${model.resolver}`}
        />
      </div>
    </div>
  );
}
