import { useId } from 'react';

/**
 * Static inline SVG feTurbulence paper/film grain overlay:
 * - Zero animation loops -> zero GPU overhead.
 * - Gives `#FAF9F6` cotton paper texture (`opacity-[0.025]`) and `#0A0A0B` matte depth (`opacity-[0.035]`).
 */
export function ArchivalGrain() {
  const filterId = useId().replace(/:/g, '');

  return (
    <div
      data-archival-grain
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] h-full w-full opacity-[0.025] dark:opacity-[0.035]"
    >
      <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
        <filter id={filterId}>
          <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${filterId})`} />
      </svg>
    </div>
  );
}
