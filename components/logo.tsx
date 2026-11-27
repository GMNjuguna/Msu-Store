/**
 * Msu Store brand mark — pure SVG, no raster source.
 * Swap this file to change the logo everywhere (top bar, loading, favicons are
 * generated from the same mark by scripts/generate-assets.mjs).
 */
export function LogoMark({
  size = 32,
  className = "",
  gradientId = "msu-store-red",
  title = "Msu Store",
}: {
  size?: number;
  className?: string;
  gradientId?: string;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={className}
      role="img"
      aria-label={title}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" style={{ stopColor: "var(--accent-hover)" }} />
          <stop offset="100%" style={{ stopColor: "var(--accent)" }} />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="46" height="46" rx="11" fill={`url(#${gradientId})`} />
      <rect x="3" y="3" width="42" height="42" rx="9" fill="none" stroke="#fff" strokeOpacity="0.22" />
      {/* Shopping cart — classic market symbol */}
      <path d="M8 13h4.2l3.4 16h18.6" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 18.5h21l-3.2 11.5H18.7Z" fill="#fff" />
      <path d="M21 18.5v11.5M26 18.5v11.5M31 18.5v11.5M17.5 22.5h18" style={{ stroke: "var(--accent)" }} strokeOpacity="0.75" strokeWidth="1.5" />
      <circle cx="21" cy="34.5" r="2.4" fill="#fff" />
      <circle cx="32" cy="34.5" r="2.4" fill="#fff" />
    </svg>
  );
}

const TONE_CLASS = {
  auto: "brand-word-auto",
  dark: "brand-word-dark",
  light: "brand-word-light",
} as const;

export function LogoWordmark({
  tone = "auto",
  className = "",
}: {
  tone?: keyof typeof TONE_CLASS;
  className?: string;
}) {
  const font = { fontFamily: "var(--font-jakarta), system-ui, sans-serif" } as const;
  return (
    <svg
      width="142"
      height="38"
      viewBox="0 0 142 38"
      className={className}
      role="img"
      aria-label="Msu Store"
      xmlns="http://www.w3.org/2000/svg"
    >
      <text
        x="0"
        y="23"
        style={font}
        fontSize="24"
        fontWeight="800"
        letterSpacing="-0.035em"
        xmlSpace="preserve"
      >
        <tspan className="brand-word-accent">Msu</tspan>
        <tspan className={TONE_CLASS[tone]}> Store</tspan>
      </text>
      <text x="1" y="35" style={font} fontSize="7" fontWeight="700" letterSpacing="0.28em" className="brand-subtext">
        CAMPUS MARKETPLACE
      </text>
      <circle cx="137" cy="9" r="3" className="brand-word-accent" />
    </svg>
  );
}

/** Horizontal lockup used in the top bar. `compact` hides the wordmark on phones. */
export function LogoHorizontal({
  tone = "auto",
  compact = false,
  size = 32,
  className = "",
}: {
  tone?: keyof typeof TONE_CLASS;
  compact?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      <LogoWordmark tone={tone} className={compact ? "hidden sm:block" : ""} />
    </span>
  );
}
