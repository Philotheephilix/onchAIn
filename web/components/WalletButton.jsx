"use client";

import { useState, useRef, useEffect } from "react";
import { useWallet } from "@/lib/wallet";
import s from "./WalletButton.module.css";

function truncate(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function ChainDot({ chainId }) {
  const color = chainId === 296 ? "var(--green)" : chainId === 11155111 ? "var(--blue)" : "var(--ink-3)";
  return <span className={s.dot} style={{ background: color }} />;
}

function WalletIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={s.icon}>
      <rect x="1" y="4" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <path d="M3 4V3.5C3 2.67 3.67 2 4.5 2H11.5C12.33 2 13 2.67 13 3.5V4" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="11.5" cy="9" r="1.25" fill="currentColor" />
    </svg>
  );
}

export default function WalletButton({ variant = "desktop" }) {
  const { address, chainId, chainName, connected, connecting, error, connect, disconnect } = useWallet();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setDropdownOpen(false);
    };
    const onKey = (e) => { if (e.key === "Escape") setDropdownOpen(false); };
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [dropdownOpen]);

  if (!connected) {
    return (
      <button
        className={`${s.connectBtn} ${variant === "mobile" ? s.mobile : ""}`}
        onClick={connect}
        disabled={connecting}
        type="button"
      >
        <WalletIcon />
        {connecting ? "Connecting..." : "Connect"}
        {error && <span className={s.error} title={error}>!</span>}
      </button>
    );
  }

  if (variant === "mobile") {
    return (
      <div className={s.mobileConnected}>
        <ChainDot chainId={chainId} />
        <span className={s.mobileAddr}>{truncate(address)}</span>
        <button className={s.disconnectBtn} onClick={disconnect} type="button">
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div className={s.wrapper} ref={ref}>
      <button
        className={s.pillBtn}
        id="wallet-pill-btn"
        onClick={() => setDropdownOpen((o) => !o)}
        aria-expanded={dropdownOpen}
        aria-haspopup="menu"
        type="button"
      >
        <ChainDot chainId={chainId} />
        <span className={s.addr}>{truncate(address)}</span>
      </button>

      {dropdownOpen && (
        <div className={s.dropdown} role="menu" aria-labelledby="wallet-pill-btn">
          <div className={s.dropdownHeader}>
            <span className={s.dropdownLabel}>Connected</span>
            <span className={s.dropdownChain}>
              <ChainDot chainId={chainId} />
              {chainName}
            </span>
          </div>
          <div className={s.dropdownAddr}>{address}</div>
          <button className={s.dropdownDisconnect} role="menuitem" onClick={() => { disconnect(); setDropdownOpen(false); }} type="button">
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
