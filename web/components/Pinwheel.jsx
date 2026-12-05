/**
 * Brand mark — onchAIn network glyph.
 * Strokes use currentColor so the mark adapts to light/dark contexts;
 * the core node stays the brand accent.
 */
export default function Pinwheel({ size = 48, className, title }) {
  const decorative = !title;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? "true" : undefined}
      aria-label={title || undefined}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 35 13.8 L 51 23 L 51 41.5" />
        <path d="M 48 46.8 L 32 56 L 16 46.8" />
        <path d="M 13 41.5 L 13 23 L 29 13.8" />
      </g>
      <g stroke="currentColor" strokeWidth="2.5">
        <circle cx="32" cy="12" r="3.5" />
        <circle cx="51" cy="45" r="3.5" />
        <circle cx="13" cy="45" r="3.5" />
      </g>
      <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="3 5">
        <line x1="13" y1="23" x2="22.5" y2="28.5" />
        <line x1="51" y1="23" x2="41.5" y2="28.5" />
        <line x1="32" y1="56" x2="32" y2="45" />
      </g>
      <circle cx="32" cy="34" r="6" fill="var(--accent)" />
    </svg>
  );
}
