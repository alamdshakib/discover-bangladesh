/**
 * Minimalist architectural emblem for Discover Bangladesh:
 * - Thin geometric outer ring (`1.2px`)
 * - Off-center muted crimson sun disc (`#C8102E`)
 * - Minimalist river-horizon arc cutting cleanly across the lower third
 */
export function BrandLogoMark({ size = 44, className = '', decorative = true }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden={decorative ? 'true' : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Discover Bangladesh emblem'}
      shapeRendering="geometricPrecision"
      className={className}
    >
      <defs>
        <clipPath id="db-brand-ring-clip">
          <circle cx="24" cy="24" r="21" />
        </clipPath>
      </defs>

      <circle
        cx="24"
        cy="24"
        r="21.5"
        stroke="currentColor"
        strokeWidth="1.2"
      />

      <circle
        cx="21.5"
        cy="21"
        r="7.5"
        fill="#C8102E"
      />

      <g clipPath="url(#db-brand-ring-clip)">
        <path
          d="M 3 32 Q 24 27 45 32"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M 8 36.5 Q 24 33.5 40 36.5"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
