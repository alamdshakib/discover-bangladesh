/**
 * Bespoke boxless monochrome architectural "Delta / DB" monogram for Discover Bangladesh:
 * - Pure vector geometry (3 balanced strokes, `strokeWidth="1.75"`, `currentColor`)
 * - Vertical stem flowing into asymmetric upper/lower river-delta confluence arcs
 * - Zero outer boxes, zero circles, zero waves, zero red discs, zero gradients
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
      aria-label={decorative ? undefined : 'Discover Bangladesh monogram'}
      shapeRendering="geometricPrecision"
      className={className}
    >
      <path
        d="M5.5 4.5V23.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 4.5H12.2C18 4.5 21.4 7.2 21.4 10.9C21.4 14.1 18.6 16.2 13.8 16.4"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.2 14H14.4C20.2 14 23.5 16.6 23.5 19.9C23.5 22.3 21.2 23.5 16.8 23.5H5.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Refined pipe-free monochrome editorial wordmark lockup:
 * boxless Delta/DB monogram + `DISCOVER` (uppercase sans) + italic `Instrument Serif` `Bangladesh`.
 */
export function BrandWordmark({ markSize = 28, className = '', compactMobile = false }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-2.5 ${className}`}>
      <BrandLogoMark size={markSize} className="shrink-0" />
      <span className="inline-flex items-baseline">
        <span className="font-sans text-[11px] leading-none font-semibold tracking-[0.20em] uppercase opacity-80">
          DISCOVER
        </span>
        <span
          className={`ml-1.5 font-serif text-[21px] leading-none font-normal tracking-[-0.01em] italic py-[0.06em] ${
            compactMobile ? 'hidden sm:inline' : 'inline'
          }`}
        >
          Bangladesh
        </span>
        {compactMobile && (
          <span className="ml-1.5 font-serif text-[19px] leading-none font-normal italic py-[0.06em] sm:hidden">
            BD
          </span>
        )}
      </span>
    </span>
  );
}
