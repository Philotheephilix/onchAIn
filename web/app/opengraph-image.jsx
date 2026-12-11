import { ImageResponse } from "next/og";
import { RECOGNITION_LABEL } from "@/lib/site";

/* Share card for every page (Open Graph and X). 1200×630, built at build time. */
export const alt = "onchAIn: run small ML models on-chain";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#1D1C1A";
const INK2 = "#5E5B55";
const PAPER = "#F7F6F3";
const ACCENT = "#FF5A1F";

const BITS = "1011 0110 1101 0011 1010 0101 1110 0100";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          justifyContent: "space-between", background: PAPER, color: INK,
          padding: "64px 72px", fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>
            <div style={{ width: 22, height: 22, borderRadius: 6, background: ACCENT, marginRight: 16 }} />
            <span>onch</span>
            <span style={{ color: ACCENT }}>AI</span>
            <span>n</span>
          </div>
          <div
            style={{
              display: "flex", alignItems: "center", fontSize: 22, color: INK2,
              border: `2px solid ${INK}22`, borderRadius: 999, padding: "10px 22px",
            }}
          >
            <div style={{ width: 10, height: 10, borderRadius: 10, background: "#2FA36B", marginRight: 12 }} />
            {RECOGNITION_LABEL}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 92, fontWeight: 700, lineHeight: 1.02, letterSpacing: -3 }}>
            Run ML models
          </div>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 700, lineHeight: 1.02, letterSpacing: -3, color: ACCENT }}>
            on-chain.
          </div>
          <div style={{ fontSize: 30, color: INK2, marginTop: 28, maxWidth: 900, lineHeight: 1.35 }}>
            Classifiers and risk scorers as integer-only contract code that any smart contract can call and anyone can verify.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 22, color: INK2 }}>
          <span style={{ fontFamily: "monospace", letterSpacing: 2 }}>{BITS}</span>
          <span>getonchain.tech</span>
        </div>
      </div>
    ),
    size,
  );
}
