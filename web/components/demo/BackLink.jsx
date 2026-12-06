import Link from "next/link";

/** Standard demo back link — consistent across every demo page. */
export default function BackLink({ href = "/demos", label = "Demos" }) {
  return (
    <Link href={href} className="io-back">
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
        <path d="M10 3.5 5.5 8l4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </Link>
  );
}
