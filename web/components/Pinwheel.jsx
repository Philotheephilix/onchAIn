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
      <polygon points="32,8 37,10.9 16.2,22.9 11.2,20" fill="#52525B" />
      <polygon points="11.2,20 16.2,22.9 16.2,46.9 11.2,44" fill="#18181B" />
      <polygon points="39.9,12.6 44.9,15.4 24.1,27.4 19.1,24.6" fill="#52525B" />
      <polygon points="19.1,24.6 24.1,27.4 24.1,51.4 19.1,48.6" fill="#18181B" />
      <polygon points="47.8,17.1 52.8,20 32,32 27,29.1" fill="#FF7048" />
      <polygon points="27,29.1 32,32 32,56 27,53.1" fill="#C73812" />
      <polygon points="52.8,20 52.8,44 32,56 32,32" fill="#F04E23" />
    </svg>
  );
}
