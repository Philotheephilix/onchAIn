/**
 * NetworkBadge — consistent live / simulation / preview status pill for demos.
 * status: "live" (green, dot) · "sim" (dashed accent) · "inactive" / "preview" (muted).
 */
export default function NetworkBadge({ status = "live", chain, href }) {
  const label =
    status === "live" ? (chain ? `Live · ${chain}` : "Live")
    : status === "sim" ? "Simulation"
    : status === "inactive" ? (chain ? `Inactive · ${chain}` : "Inactive")
    : "Preview";

  const p = {
    live: { color: "var(--green)", bg: "color-mix(in srgb, var(--green) 12%, transparent)", ring: "color-mix(in srgb, var(--green) 38%, transparent)", dashed: false },
    sim: { color: "var(--accent)", bg: "color-mix(in srgb, var(--accent) 10%, transparent)", ring: "color-mix(in srgb, var(--accent) 45%, transparent)", dashed: true },
    preview: { color: "var(--ink-3)", bg: "var(--card-2)", ring: "var(--line)", dashed: false },
    inactive: { color: "var(--ink-3)", bg: "var(--card-2)", ring: "var(--line)", dashed: false },
  }[status] || {};

  const style = {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "4px 11px 5px",
    borderRadius: "999px",
    font: "600 12px/1 var(--mono)",
    letterSpacing: ".02em",
    whiteSpace: "nowrap",
    color: p.color,
    background: p.bg,
    boxShadow: `inset 0 0 0 1px ${p.ring}`,
    borderStyle: p.dashed ? "dashed" : undefined,
    textDecoration: "none",
  };

  const inner = (
    <>
      {status === "live" && (
        <span aria-hidden="true" style={{ width: "6px", height: "6px", borderRadius: "999px", background: "var(--green)", display: "inline-block" }} />
      )}
      {label}
    </>
  );

  if (href) {
    return <a href={href} target="_blank" rel="noopener noreferrer" style={style}>{inner}</a>;
  }
  return <span style={style}>{inner}</span>;
}
