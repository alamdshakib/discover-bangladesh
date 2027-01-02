import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import { gsap, MEDIA } from '@animations';
import { getSolarTimes } from '@utils';

const ARC_P0 = { x: 28, y: 84 };
const ARC_P1 = { x: 180, y: 12 };
const ARC_P2 = { x: 332, y: 84 };
const ARC_PATH_D = `M ${ARC_P0.x} ${ARC_P0.y} Q ${ARC_P1.x} ${ARC_P1.y} ${ARC_P2.x} ${ARC_P2.y}`;
const ARC_AREA_D = `${ARC_PATH_D} L ${ARC_P2.x} ${ARC_P2.y} L ${ARC_P0.x} ${ARC_P0.y} Z`;

function quadPoint(t) {
  const clamped = Math.max(0, Math.min(1, t));
  const omt = 1 - clamped;
  return {
    x: omt * omt * ARC_P0.x + 2 * omt * clamped * ARC_P1.x + clamped * clamped * ARC_P2.x,
    y: omt * omt * ARC_P0.y + 2 * omt * clamped * ARC_P1.y + clamped * clamped * ARC_P2.y,
  };
}

/**
 * Apple-Weather-style glassmorphic Solar & Golden Hour Photography Telemetry Card.
 * Computes exact Bangladesh Standard Time (UTC+6) solar windows offline from GPS coordinates
 * and animates the sun orb smoothly along the horizon trajectory via GSAP.
 */
export function GoldenHourArc({ spot, className = '' }) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const uid = useId().replace(/:/g, '');
  const strokeGradId = `solar-stroke-${uid}`;
  const fillGradId = `solar-fill-${uid}`;

  const cardRef = useRef(null);
  const progressPathRef = useRef(null);
  const orbGroupRef = useRef(null);

  // Refresh telemetry once every 60 seconds while mounted
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const solar = useMemo(() => {
    if (!spot?.coordinates) return null;
    return getSolarTimes(spot.coordinates.lat, spot.coordinates.lng, new Date(nowMs));
  }, [spot, nowMs]);

  // Animate glowing amber-gold daylight arc & Sun orb along the curved SVG trajectory
  useLayoutEffect(() => {
    if (!solar) return undefined;
    const progressPath = progressPathRef.current;
    const orbGroup = orbGroupRef.current;
    if (!progressPath || !orbGroup) return undefined;

    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    const totalLen = typeof progressPath.getTotalLength === 'function' ? progressPath.getTotalLength() : 320;
    const targetProgress = solar.isDaylight ? solar.sunProgress : solar.nowMin < solar.sunriseMin ? 0 : 1;

    const placeOrb = (t) => {
      const pt = quadPoint(t);
      orbGroup.setAttribute('transform', `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)})`);
    };

    if (reduce) {
      progressPath.style.strokeDasharray = `${totalLen}`;
      progressPath.style.strokeDashoffset = `${totalLen * (1 - targetProgress)}`;
      placeOrb(targetProgress);
      return undefined;
    }

    const ctx = gsap.context(() => {
      const proxy = { t: 0 };
      gsap.set(progressPath, { strokeDasharray: totalLen, strokeDashoffset: totalLen });
      placeOrb(0);

      gsap.to(progressPath, {
        strokeDashoffset: totalLen * (1 - targetProgress),
        duration: 1.05,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(proxy, {
        t: targetProgress,
        duration: 1.05,
        ease: 'power3.out',
        overwrite: 'auto',
        onUpdate: () => placeOrb(proxy.t),
      });
    }, cardRef);

    return () => ctx.revert();
  }, [spot?.id, solar]);

  if (!solar) return null;

  const isNight = !solar.isDaylight;

  return (
    <div
      ref={cardRef}
      data-detail-stagger
      data-golden-hour-arc
      className={`dark-top-rim rounded-2xl border border-line bg-[#EAE0D0]/65 p-4 transition-colors duration-300 dark:border-white/[0.09] dark:bg-[#111317] sm:p-5 ${className}`}
    >
      {/* Header Row: Title + Live Golden Hour Status & Phase Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-medium text-ink-soft dark:text-zinc-400">
          <Sun className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" strokeWidth={1.25} aria-hidden="true" />
          <span>Solar &amp; Golden Hour</span>
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-solar-status-badge
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase tabular-nums ${
              solar.isGoldenHour
                ? 'border-amber-700/30 bg-amber-500/10 text-amber-800 dark:border-amber-300/30 dark:bg-amber-400/10 dark:text-amber-200'
                : 'border-line bg-canvas text-ink-soft dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-300'
            }`}
          >
            <Sun className="h-3 w-3 shrink-0 text-amber-700 dark:text-amber-300" strokeWidth={1.25} aria-hidden="true" />
            <span>{solar.statusBadge}</span>
          </span>

          <span
            data-solar-phase
            className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas px-2.5 py-1 font-mono text-[10px] font-semibold text-ink-soft dark:border-white/10 dark:bg-[#181B21] dark:text-slate-300"
          >
            {isNight ? (
              <Moon className="h-3 w-3 text-slate-500 dark:text-sky-300" strokeWidth={1.25} aria-hidden="true" />
            ) : (
              <Sun className="h-3 w-3 text-amber-500 dark:text-amber-300" strokeWidth={1.25} aria-hidden="true" />
            )}
            <span>{solar.phaseLabel}</span>
          </span>
        </div>
      </div>

      {/* [Graphic #3] Razor-sharp Sky-Spectrum SVG Solar Trajectory & Horizon Arc */}
      <div className="relative mt-3 overflow-hidden rounded-xl border border-line/70 bg-card/60 px-2 pt-2 pb-1 dark:border-white/[0.07] dark:bg-[#090A0C]">
        <svg
          viewBox="0 0 360 112"
          role="img"
          aria-label={`Solar trajectory for ${spot.name}: Sunrise ${solar.sunrise}, Sunset ${solar.sunset}`}
          className="h-auto w-full overflow-visible"
        >
          <defs>
            {/* Atmospheric sky spectrum: Dawn Indigo → Golden Amber → Daylight Ivory → Dusk Terracotta */}
            <linearGradient id={strokeGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3B4D7A" />
              <stop offset="24%" stopColor="#D99B43" />
              <stop offset="52%" stopColor="#F2EFE9" />
              <stop offset="78%" stopColor="#D47256" />
              <stop offset="100%" stopColor="#7A3E36" />
            </linearGradient>
            <linearGradient id={fillGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#D99B43" stopOpacity="0.16" />
              <stop offset="65%" stopColor="#D47256" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#D47256" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Subtle sky tint under daylight curve */}
          <path d={ARC_AREA_D} fill={`url(#${fillGradId})`} />

          {/* Crisp 1px horizon hairline with Sunrise / Noon / Sunset graduation ticks */}
          <line
            x1="12"
            y1="84"
            x2="348"
            y2="84"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1"
            className="text-ink dark:text-[#F2EFE9]"
          />
          <line x1="28" y1="80" x2="28" y2="88" stroke="currentColor" strokeOpacity="0.32" strokeWidth="1" className="text-ink dark:text-[#F2EFE9]" />
          <line x1="180" y1="80" x2="180" y2="88" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1" className="text-ink dark:text-[#F2EFE9]" />
          <line x1="332" y1="80" x2="332" y2="88" stroke="currentColor" strokeOpacity="0.32" strokeWidth="1" className="text-ink dark:text-[#F2EFE9]" />

          {/* Muted full daylight trajectory track */}
          <path
            d={ARC_PATH_D}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.16"
            strokeWidth="1.75"
            strokeLinecap="round"
            className="text-ink dark:text-[#F2EFE9]"
          />

          {/* Razor-sharp sky-spectrum daylight progress arc */}
          <path
            ref={progressPathRef}
            data-solar-progress-arc
            d={ARC_PATH_D}
            fill="none"
            stroke={`url(#${strokeGradId})`}
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity={isNight ? 0.4 : 0.96}
          />

          {/* Horizon Sunrise & Sunset Geometric Anchor Dots */}
          <circle cx={ARC_P0.x} cy={ARC_P0.y} r="2.8" fill="#D99B43" />
          <circle cx={ARC_P2.x} cy={ARC_P2.y} r="2.8" fill="#D47256" />

          {/* Crisp Geometric Sun / Twilight Marker (zero SVG blur glow) */}
          <g ref={orbGroupRef} data-solar-orb transform={`translate(${ARC_P0.x}, ${ARC_P0.y})`}>
            <circle
              r="8.5"
              fill="none"
              stroke={isNight ? '#7AA2C4' : '#D99B43'}
              strokeWidth="1"
              opacity="0.7"
            />
            <circle
              r="4.2"
              fill={isNight ? '#9CC0DF' : '#F2EFE9'}
              stroke={isNight ? '#3B4D7A' : '#D47256'}
              strokeWidth="1.25"
            />
          </g>

          {/* Horizon End Micro-Labels */}
          <text
            x="28"
            y="102"
            textAnchor="middle"
            fill="currentColor"
            opacity="0.58"
            fontSize="9"
            fontWeight="600"
            className="font-mono text-ink tabular-nums dark:text-slate-300"
          >
            {solar.sunrise}
          </text>
          <text
            x="180"
            y="102"
            textAnchor="middle"
            fill="currentColor"
            opacity="0.45"
            fontSize="8.5"
            fontWeight="600"
            letterSpacing="0.12em"
            className="font-mono text-ink uppercase dark:text-slate-400"
          >
            NOON · {solar.solarNoon}
          </text>
          <text
            x="332"
            y="102"
            textAnchor="middle"
            fill="currentColor"
            opacity="0.58"
            fontSize="9"
            fontWeight="600"
            className="font-mono text-ink tabular-nums dark:text-slate-300"
          >
            {solar.sunset}
          </text>
        </svg>
      </div>

      {/* 4 Monospace Photography Callouts */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-line/80 bg-card/60 px-3 py-2.5 dark:border-white/[0.07] dark:bg-[#181B21]">
          <p className="flex items-center gap-1 font-mono text-[9.5px] font-semibold tracking-[0.14em] text-mist uppercase">
            <Sunrise className="h-3 w-3 text-amber-500" strokeWidth={1.25} aria-hidden="true" />
            <span>Sunrise</span>
          </p>
          <p
            data-solar-sunrise
            className="mt-1 font-mono text-xs font-bold text-ink tabular-nums dark:text-slate-100"
          >
            {solar.sunrise}
          </p>
        </div>

        <div className="rounded-xl border border-amber-700/25 bg-amber-500/[0.06] px-3 py-2.5 dark:border-amber-300/25 dark:bg-amber-400/[0.06]">
          <p className="flex items-center gap-1 font-mono text-[9.5px] font-semibold tracking-[0.14em] text-amber-800 uppercase dark:text-amber-200">
            <Sun className="h-3 w-3" strokeWidth={1.25} aria-hidden="true" />
            <span>Golden Hour</span>
          </p>
          <p
            data-solar-golden
            className="mt-1 font-mono text-[11px] font-bold text-amber-900 tabular-nums dark:text-amber-200"
          >
            {solar.activeGoldenWindow}
          </p>
        </div>

        <div className="rounded-xl border border-line/80 bg-card/60 px-3 py-2.5 dark:border-white/[0.07] dark:bg-[#181B21]">
          <p className="flex items-center gap-1 font-mono text-[9.5px] font-semibold tracking-[0.14em] text-mist uppercase">
            <Sunset className="h-3 w-3 text-orange-500" strokeWidth={1.25} aria-hidden="true" />
            <span>Sunset</span>
          </p>
          <p
            data-solar-sunset
            className="mt-1 font-mono text-xs font-bold text-ink tabular-nums dark:text-slate-100"
          >
            {solar.sunset}
          </p>
        </div>

        <div className="rounded-xl border border-line/80 bg-card/60 px-3 py-2.5 dark:border-white/[0.07] dark:bg-[#181B21]">
          <p className="font-mono text-[9.5px] font-semibold tracking-[0.14em] text-mist uppercase">Daylight</p>
          <p
            data-solar-daylight
            className="mt-1 font-mono text-xs font-bold text-ink tabular-nums dark:text-slate-100"
          >
            {solar.daylightLabel}
          </p>
        </div>
      </div>

      {/* Compact Blue Hour / Twilight Footer Strip */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] text-mist tabular-nums dark:text-slate-400">
        <span>Blue Hour Dawn · {solar.dawn}</span>
        <span>Blue Hour Dusk · {solar.dusk}</span>
      </div>
    </div>
  );
}
