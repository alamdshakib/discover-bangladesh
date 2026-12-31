/**
 * Minimal monochrome Swiss/Editorial archival seal for Discover Bangladesh:
 * - Architectural hairline square frame (`rx="1.5"`, `1.1px` `currentColor` stroke)
 * - Optically centered Bengali letter `ব` representing Bangladesh
 * Zero circles, zero red discs, zero waves, zero gradients.
 */
export function BrandLogoMark({ size = 28, className = '', decorative = true }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden={decorative ? 'true' : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Discover Bangladesh archival seal'}
      shapeRendering="geometricPrecision"
      className={className}
    >
      <rect
        x="0.75"
        y="0.75"
        width="26.5"
        height="26.5"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.1"
      />
      <text
        x="14"
        y="15"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        fontSize="16.5"
        fontWeight="500"
        style={{
          fontFamily: "'Noto Serif Bengali', 'Hind Siliguri', 'Nirmala UI', Georgia, serif",
        }}
      >
        ব
      </text>
    </svg>
  );
}

/**
 * Paired monochrome editorial lockup: square `ব` archival seal + `DISCOVER | Bangladesh`.
 */
export function BrandWordmark({ markSize = 28, className = '', compactMobile = false }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-3 ${className}`}>
      <BrandLogoMark size={markSize} className="shrink-0" />
      <span className="inline-flex items-center gap-2.5">
        <span className="font-sans text-[11px] leading-none font-semibold tracking-[0.22em] uppercase">
          DISCOVER
        </span>
        <span aria-hidden="true" className="h-3 w-px bg-current opacity-25" />
        <span
          className={`font-serif text-[19px] leading-none font-normal tracking-[-0.01em] italic py-[0.08em] ${
            compactMobile ? 'hidden sm:inline' : 'inline'
          }`}
        >
          Bangladesh
        </span>
        {compactMobile && (
          <span className="font-serif text-[18px] leading-none font-normal italic py-[0.08em] sm:hidden">
            BD
          </span>
        )}
      </span>
    </span>
  );
}
