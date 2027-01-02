import { formatCoordinates } from '@utils';

const DIVISION_BENGALI_MAP = {
  Dhaka: 'ঢাকা',
  Chattogram: 'চট্টগ্রাম',
  Sylhet: 'সিলেট',
  Khulna: 'খুলনা',
  Rajshahi: 'রাজশাহী',
  Barishal: 'বরিশাল',
  Rangpur: 'রংপুর',
  Mymensingh: 'ময়মনসিংহ',
};

/**
 * Bespoke Monochrome Bengali Archival Coordinate Stamp:
 * - Thin double-hairline museum border with corner registration ticks.
 * - Crisp Bengali + English division header, exact GPS coordinates, and `BD · ARCHIVE`.
 */
export function ArchivalStamp({ spot, className = '' }) {
  if (!spot) return null;

  const bnDivision = DIVISION_BENGALI_MAP[spot.division] ?? 'বাংলাদেশ';
  const coords = formatCoordinates(spot.coordinates);

  return (
    <div
      data-archival-stamp
      className={`relative inline-flex flex-col border border-ink/25 bg-[#FAF5EC]/80 px-3 py-2 text-ink dark:border-white/25 dark:bg-white/[0.03] dark:text-stone-100 ${className}`}
    >
      {/* Inner hairline border */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[3px] border border-ink/12 dark:border-white/12"
      />

      {/* Corner archival registration ticks */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -inset-[1px] h-[calc(100%+2px)] w-[calc(100%+2px)] text-ink dark:text-stone-100"
      >
        <path
          d="M0 9 V0 H9 M91 0 H100 V9 M100 91 V100 H91 M9 100 H0 V91"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className="relative z-10 flex items-baseline justify-between gap-3">
        <span
          className="text-xs leading-[1.35] pb-0.5 font-semibold"
          style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
        >
          {bnDivision}
        </span>
        <span className="font-mono text-[9px] font-semibold tracking-[0.2em] uppercase opacity-70">
          {spot.division}
        </span>
      </div>

      <span className="relative z-10 my-1 block h-px w-full bg-ink/15 dark:bg-white/15" />

      <div className="relative z-10 flex items-center justify-between gap-3 font-mono text-[9px] font-medium tracking-[0.14em] uppercase tabular-nums opacity-85">
        <span>{coords}</span>
        <span className="opacity-65">BD · ARCHIVE</span>
      </div>
    </div>
  );
}
