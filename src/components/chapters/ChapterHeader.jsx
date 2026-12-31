import { useLayoutEffect, useRef } from 'react';
import { gsap, MEDIA } from '@animations';
import { getImageSrc } from '@utils';
import { SmartImage } from '../ui/SmartImage.jsx';
import { ArchitecturalRule } from '../ui/ArchitecturalRule.jsx';

const CONTOUR_SETS = {
  Hills: {
    stroke: 'rgba(76, 140, 100, 0.45)',
    glow: 'radial-gradient(ellipse 65% 80% at 24% 52%, rgba(45, 90, 61, 0.24) 0%, rgba(45, 90, 61, 0.06) 45%, transparent 78%)',
    accentHex: '#4C8C64',
    borderGlow: 'rgba(76, 140, 100, 0.5)',
    titleAura: 'radial-gradient(ellipse 72% 68% at 28% 55%, rgba(45, 90, 61, 0.26) 0%, transparent 72%)',
    quote: 'Cloud sea rises over the eastern ridges at dawn',
    telemetry: '23.38° N · 92.29° E · 548m',
    paths: [
      'M -40 230 C 120 110, 260 215, 430 115 C 600 20, 770 175, 960 85 C 1080 30, 1160 90, 1240 60',
      'M -40 265 C 150 145, 290 250, 460 155 C 630 60, 800 210, 990 120 C 1100 68, 1175 125, 1240 100',
      'M -40 300 C 180 185, 320 285, 500 195 C 670 105, 840 245, 1020 160 C 1125 110, 1190 160, 1240 140',
      'M -40 185 C 100 80, 240 175, 405 78 C 575 -15, 745 135, 935 45 C 1055 -10, 1150 55, 1240 25',
    ],
  },
  Sea: {
    stroke: 'rgba(74, 152, 176, 0.45)',
    glow: 'radial-gradient(ellipse 65% 80% at 24% 52%, rgba(29, 91, 110, 0.24) 0%, rgba(29, 91, 110, 0.06) 45%, transparent 78%)',
    accentHex: '#4A98B0',
    borderGlow: 'rgba(74, 152, 176, 0.5)',
    titleAura: 'radial-gradient(ellipse 72% 68% at 28% 55%, rgba(29, 91, 110, 0.26) 0%, transparent 72%)',
    quote: 'Unbroken golden tide facing the Bay of Bengal',
    telemetry: '21.42° N · 91.97° E · 120km Coast',
    paths: [
      'M -40 190 Q 180 130, 400 190 T 840 190 T 1240 180',
      'M -40 230 Q 210 170, 430 230 T 870 230 T 1240 220',
      'M -40 270 Q 240 215, 460 270 T 900 270 T 1240 260',
      'M -40 150 Q 150 95, 370 150 T 810 150 T 1240 140',
    ],
  },
  Forest: {
    stroke: 'rgba(63, 135, 107, 0.44)',
    glow: 'radial-gradient(ellipse 65% 80% at 24% 52%, rgba(30, 77, 59, 0.24) 0%, rgba(30, 77, 59, 0.06) 45%, transparent 78%)',
    accentHex: '#3F876B',
    borderGlow: 'rgba(63, 135, 107, 0.5)',
    titleAura: 'radial-gradient(ellipse 72% 68% at 28% 55%, rgba(30, 77, 59, 0.26) 0%, transparent 72%)',
    quote: 'Tidal emerald canopy breathing with the monsoon',
    telemetry: '21.95° N · 89.18° E · Biosphere',
    paths: [
      'M -40 215 C 160 170, 270 260, 470 185 C 660 115, 810 235, 1010 155 C 1115 115, 1185 160, 1240 135',
      'M -40 250 C 190 205, 310 295, 510 220 C 700 150, 850 265, 1045 190 C 1140 152, 1195 195, 1240 175',
      'M -40 285 C 220 245, 350 325, 550 255 C 740 185, 890 295, 1080 225 C 1165 192, 1210 225, 1240 212',
      'M -40 175 C 130 130, 240 220, 435 145 C 625 75, 780 195, 975 115 C 1090 72, 1170 120, 1240 95',
    ],
  },
  Heritage: {
    stroke: 'rgba(212, 114, 86, 0.45)',
    glow: 'radial-gradient(ellipse 65% 80% at 24% 52%, rgba(168, 75, 49, 0.24) 0%, rgba(168, 75, 49, 0.06) 45%, transparent 78%)',
    accentHex: '#D47256',
    borderGlow: 'rgba(212, 114, 86, 0.5)',
    titleAura: 'radial-gradient(ellipse 72% 68% at 28% 55%, rgba(168, 75, 49, 0.26) 0%, transparent 72%)',
    quote: 'Terracotta brick holding twenty-three centuries',
    telemetry: '25.03° N · 88.97° E · 8th C. CE',
    paths: [
      'M -40 220 C 140 140, 300 140, 480 220 C 660 140, 820 140, 1000 220 C 1100 175, 1175 175, 1240 205',
      'M -40 255 C 140 175, 300 175, 480 255 C 660 175, 820 175, 1000 255 C 1100 210, 1175 210, 1240 240',
      'M -40 290 C 140 210, 300 210, 480 290 C 660 210, 820 210, 1000 290 C 1100 245, 1175 245, 1240 275',
      'M -40 185 C 140 105, 300 105, 480 185 C 660 105, 820 105, 1000 185 C 1100 140, 1175 140, 1240 170',
    ],
  },
};

const ZERO_MASK = 'radial-gradient(circle 0px at 0px 0px, transparent 0%, transparent 100%)';

// [Graphic #1] Crisp static SVG background line-art per chapter (zero noise, zero turbulence)
const CHAPTER_LINE_ART = {
  Hills: (
    <g fill="none" stroke="currentColor" strokeWidth="0.9" vectorEffect="non-scaling-stroke">
      <ellipse cx="960" cy="170" rx="310" ry="155" />
      <ellipse cx="960" cy="170" rx="255" ry="126" />
      <ellipse cx="960" cy="170" rx="200" ry="96" />
      <ellipse cx="960" cy="170" rx="145" ry="68" />
      <ellipse cx="960" cy="170" rx="90" ry="42" />
      <ellipse cx="960" cy="170" rx="44" ry="20" />
    </g>
  ),
  Sea: (
    <g fill="none" stroke="currentColor" strokeWidth="0.9" vectorEffect="non-scaling-stroke">
      <path d="M 600 90 C 760 40, 960 150, 1240 85" />
      <path d="M 560 132 C 740 78, 960 192, 1240 128" />
      <path d="M 520 174 C 720 116, 960 234, 1240 172" />
      <path d="M 480 216 C 700 156, 960 276, 1240 216" />
      <path d="M 440 258 C 680 198, 960 318, 1240 260" />
    </g>
  ),
  Forest: (
    <g fill="none" stroke="currentColor" strokeWidth="0.9" vectorEffect="non-scaling-stroke">
      <path d="M 960 340 L 960 170 L 820 90 L 760 20" />
      <path d="M 960 170 L 1090 95 L 1140 20" />
      <path d="M 960 245 L 840 185 L 740 195" />
      <path d="M 960 225 L 1080 165 L 1185 170" />
      <path d="M 820 90 L 850 18" />
      <path d="M 1090 95 L 1035 18" />
      <path d="M 840 185 L 810 125" />
      <path d="M 1080 165 L 1125 110" />
    </g>
  ),
  Heritage: (
    <g fill="none" stroke="currentColor" strokeWidth="0.85" vectorEffect="non-scaling-stroke">
      <path d="M 780 60 H 1160 M 780 110 H 1160 M 780 160 H 1160 M 780 210 H 1160 M 780 260 H 1160" />
      <path d="M 830 60 V 260 M 885 60 V 260 M 940 60 V 260 M 995 60 V 260 M 1050 60 V 260 M 1105 60 V 260" />
      <polygon points="940,60 1050,160 940,260 830,160" />
      <polygon points="940,102 1005,160 940,218 875,160" />
      <polygon points="940,132 972,160 940,188 908,160" />
    </g>
  ),
};

// [Graphic #16] Static cartographic ruler tick coordinates along chapter hairline
const RULER_TICKS = Array.from({ length: 51 }, (_, i) => ({
  x: i * 24,
  major: i % 5 === 0,
}));

/** Bold typographic banner with cursor spotlight lens, chapter-specific glow, self-drawing contours, and HUD telemetry pill. */
export function ChapterHeader({ chapter, count, coverUrl }) {
  const kickerWords = chapter.kicker.split(' ');
  const contour = CONTOUR_SETS[chapter.category] ?? CONTOUR_SETS.Hills;
  const bannerRef = useRef(null);
  const bgWrapRef = useRef(null);
  const spotlightPhotoRef = useRef(null);
  const spotlightBorderRef = useRef(null);

  useLayoutEffect(() => {
    const banner = bannerRef.current;
    const bgWrap = bgWrapRef.current;
    const photoOverlay = spotlightPhotoRef.current;
    const borderOverlay = spotlightBorderRef.current;
    if (!banner || !bgWrap || !photoOverlay || !borderOverlay) return undefined;

    const mm = gsap.matchMedia(bannerRef);

    mm.add(
      {
        finePointer: '(pointer: fine)',
        motion: MEDIA.motion,
      },
      (ctx) => {
        const { finePointer, motion } = ctx.conditions;
        if (!finePointer || !motion) return undefined;

        const lens = { x: 0, y: 0, bx: 0, by: 0, r: 0, o: 0 };

        const paint = () => {
          banner.style.setProperty('--mx', `${lens.bx.toFixed(1)}px`);
          banner.style.setProperty('--my', `${lens.by.toFixed(1)}px`);
          banner.style.setProperty('--mr', `${lens.r.toFixed(1)}px`);

          const maskVal =
            lens.r > 0.5
              ? `radial-gradient(circle ${lens.r.toFixed(1)}px at ${lens.x.toFixed(1)}px ${lens.y.toFixed(1)}px, rgba(0,0,0,1) 42%, rgba(0,0,0,0.45) 72%, rgba(0,0,0,0) 100%)`
              : ZERO_MASK;
          photoOverlay.style.maskImage = maskVal;
          photoOverlay.style.webkitMaskImage = maskVal;

          borderOverlay.style.background = `radial-gradient(250px circle at ${lens.bx.toFixed(1)}px ${lens.by.toFixed(1)}px, ${contour.borderGlow}, transparent 72%)`;
          borderOverlay.style.opacity = lens.o.toFixed(3);
        };

        paint();

        const setX = gsap.quickTo(lens, 'x', { duration: 0.34, ease: 'power3.out', onUpdate: paint });
        const setY = gsap.quickTo(lens, 'y', { duration: 0.34, ease: 'power3.out', onUpdate: paint });
        const setBx = gsap.quickTo(lens, 'bx', { duration: 0.34, ease: 'power3.out', onUpdate: paint });
        const setBy = gsap.quickTo(lens, 'by', { duration: 0.34, ease: 'power3.out', onUpdate: paint });

        const resolveCoords = (e) => {
          const bannerRect = banner.getBoundingClientRect();
          const bgRect = bgWrap.getBoundingClientRect();
          return {
            bx: e.clientX - bannerRect.left,
            by: e.clientY - bannerRect.top,
            x: e.clientX - bgRect.left,
            y: e.clientY - bgRect.top,
          };
        };

        const onPointerEnter = (e) => {
          const coords = resolveCoords(e);
          lens.x = coords.x;
          lens.y = coords.y;
          lens.bx = coords.bx;
          lens.by = coords.by;
          gsap.to(lens, { r: 220, o: 1, duration: 0.42, ease: 'power3.out', overwrite: 'auto', onUpdate: paint });
        };

        const onPointerMove = (e) => {
          const coords = resolveCoords(e);
          setX(coords.x);
          setY(coords.y);
          setBx(coords.bx);
          setBy(coords.by);
          if (lens.r < 10) {
            gsap.to(lens, { r: 220, o: 1, duration: 0.42, ease: 'power3.out', overwrite: 'auto', onUpdate: paint });
          }
        };

        const onPointerLeave = () => {
          gsap.to(lens, { r: 0, o: 0, duration: 0.45, ease: 'power3.out', overwrite: 'auto', onUpdate: paint });
        };

        banner.addEventListener('pointerenter', onPointerEnter, { passive: true });
        banner.addEventListener('pointermove', onPointerMove, { passive: true });
        banner.addEventListener('pointerleave', onPointerLeave, { passive: true });

        return () => {
          banner.removeEventListener('pointerenter', onPointerEnter);
          banner.removeEventListener('pointermove', onPointerMove);
          banner.removeEventListener('pointerleave', onPointerLeave);
        };
      }
    );

    return () => mm.revert();
  }, [contour.borderGlow]);

  return (
    <>
    <header
      ref={bannerRef}
      data-chapter-banner
      className="relative isolate w-full overflow-hidden rounded-none border-y border-white/10 bg-[#141413] py-14 text-[#F2EFE9] dark:bg-[#0B0D10] sm:py-20 lg:py-24"
    >
      <div
        ref={bgWrapRef}
        data-chapter-bg
        aria-hidden="true"
        className="absolute inset-x-0 -top-[15%] -bottom-[15%] -z-10 opacity-35 will-change-transform"
      >
        <SmartImage
          src={getImageSrc(coverUrl, 'card')}
          fallbackSrc={coverUrl}
          alt=""
          className="h-full w-full bg-ink"
          imgClassName="h-full w-full object-cover grayscale-[68%] brightness-[0.9]"
        />
        {/* Dual-tone cursor spotlight layer revealing full vibrancy directly under pointer */}
        <div
          ref={spotlightPhotoRef}
          data-chapter-spotlight-photo
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-95"
          style={{ maskImage: ZERO_MASK, WebkitMaskImage: ZERO_MASK }}
        >
          <SmartImage
            src={getImageSrc(coverUrl, 'card')}
            fallbackSrc={coverUrl}
            alt=""
            className="h-full w-full bg-ink"
            imgClassName="h-full w-full object-cover saturate-[1.35] contrast-[1.08] brightness-[1.06]"
          />
        </div>
      </div>

      {/* Crisp hairline spotlight border illumination */}
      <div
        ref={spotlightBorderRef}
        data-chapter-spotlight-border
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-2xl p-px opacity-0"
        style={{
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          maskComposite: 'exclude',
        }}
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/85 to-ink/40 dark:from-[#050507] dark:via-[#050507]/84 dark:to-[#050507]/42"
      />

      {/* Chapter-specific inner atmosphere glow shifted via ScrollTrigger */}
      <div
        data-chapter-glow
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-[15%] inset-y-0 -z-10 will-change-transform"
        style={{ background: contour.glow }}
      />

      {/* Custom chapter-specific SVG topographic contour lines drawn on scroll entry */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 320"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-45"
      >
        {contour.paths.map((d, idx) => (
          <path
            key={idx}
            data-chapter-contour
            d={d}
            fill="none"
            stroke={idx === 1 ? contour.stroke : 'rgba(255,255,255,0.36)'}
            strokeWidth={idx === 1 ? 1.45 : 0.9}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      {/* [Graphic #1] Crisp static chapter-specific vector line-art (zero noise) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 320"
        preserveAspectRatio="xMaxYMid slice"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full text-[#F2EFE9] opacity-[0.05]"
      >
        {CHAPTER_LINE_ART[chapter.category] ?? CHAPTER_LINE_ART.Hills}
      </svg>

      {/* Monumental Whisper-Quiet Bengali Numeral Graphic Anchor (`০১`–`০৪`) */}
      {chapter.numberBn && (
        <span
          aria-hidden="true"
          data-chapter-bn-numeral
          className="pointer-events-none absolute -top-6 right-4 -z-[5] leading-none font-medium text-[#F2EFE9] opacity-[0.045] select-none sm:right-10 lg:right-16"
          style={{
            fontFamily: "'Noto Serif Bengali', 'Hind Siliguri', serif",
            fontSize: 'clamp(10rem, 23vw, 22rem)',
          }}
        >
          {chapter.numberBn}
        </span>
      )}

      <div className="relative mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
      <div className="flex items-center justify-between gap-4 font-mono text-[10px] font-medium tracking-[0.22em] uppercase md:text-[11px]">
        <span className="flex items-center gap-2 text-[#F2EFE9]/65">
          <span className={`h-2 w-2 rounded-full ${chapter.dotClass}`} aria-hidden="true" />
          Chapter {chapter.number}
        </span>
        <span className="rounded-full border border-white/15 px-3 py-1 text-[#F2EFE9]/75 tabular-nums">
          {count} destinations
        </span>
      </div>

      {/* Draw-in architectural hairline divider (scaleX: 0 → 1) + [Graphic #16] Cartographic Ruler-Tick Scale */}
      <div className="relative mt-5">
        <div
          data-chapter-rule
          aria-hidden="true"
          className="h-px w-full origin-left bg-gradient-to-r from-white/35 via-white/15 to-transparent"
        />
        <svg
          aria-hidden="true"
          data-chapter-ruler-ticks
          viewBox="0 0 1200 10"
          preserveAspectRatio="none"
          className="pointer-events-none block h-2.5 w-full text-[#F2EFE9] opacity-20"
        >
          {RULER_TICKS.map((tick) => (
            <line
              key={tick.x}
              x1={tick.x}
              y1={0}
              x2={tick.x}
              y2={tick.major ? 10 : 5}
              stroke="currentColor"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>

      <div className="relative mt-10 grid grid-cols-1 gap-8 lg:mt-14 lg:grid-cols-12 lg:items-end lg:gap-10">
        <div className="relative lg:col-span-7">
          <h2 className="flex items-end gap-4 font-display sm:gap-6">
            <span data-chapter-number-scrub className="inline-block will-change-transform">
              <span
                data-chapter-mask
                className="inline-block overflow-hidden px-[0.15em] -mx-[0.15em] py-[0.14em] -my-[0.14em]"
              >
                <span
                  data-chapter-number
                  className="block leading-[1.12] font-bold tracking-[-0.02em] text-transparent [-webkit-text-stroke:1.5px_rgb(242_239_233/0.52)] will-change-transform"
                  style={{ fontSize: 'clamp(3.25rem, 7.2vw, 7.5rem)' }}
                >
                  {chapter.number}
                </span>
              </span>
            </span>
            <span
              data-chapter-title-scrub
              className="inline-block will-change-transform"
            >
              <span
                data-chapter-mask
                className="inline-block overflow-hidden px-[0.12em] -mx-[0.12em] py-[0.14em] -my-[0.14em]"
              >
                <span
                  data-chapter-title
                  className="block leading-[1.12] font-bold tracking-[-0.025em] will-change-transform"
                  style={{ fontSize: 'clamp(3.25rem, 7.2vw, 7.5rem)' }}
                >
                  {chapter.title}
                </span>
              </span>
            </span>
          </h2>
        </div>

        <div data-chapter-desc className="lg:col-span-5 lg:col-start-8 lg:pb-2">
          <p className="flex flex-wrap gap-x-1.5 font-mono text-[10px] font-medium tracking-[0.22em] text-[#F2EFE9]/60 uppercase md:text-[11px]">
            {kickerWords.map((word, idx) => (
              <span
                key={`${word}-${idx}`}
                data-chapter-mask
                className="inline-block overflow-hidden px-[0.08em] -mx-[0.08em] py-[0.12em] -my-[0.12em]"
              >
                <span data-chapter-word className="inline-block will-change-transform">
                  {word}
                </span>
              </span>
            ))}
          </p>
          <p className="editorial-drop-cap editorial-hanging mt-3 text-sm leading-relaxed text-[#F2EFE9]/82 first-letter:text-[#F2EFE9] sm:text-base">
            {chapter.intro}
          </p>

          {/* Compact shadow-free studio micro-quote & telemetry block */}
          <div
            data-chapter-hud-pill
            className="mt-5 inline-flex max-w-full flex-col items-start gap-1 rounded-lg border border-white/15 bg-[#090A0C]/85 px-3.5 py-2.5"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: contour.accentHex }}
                aria-hidden="true"
              />
              <span className="editorial-hanging font-serif text-[16px] leading-snug italic text-[#F2EFE9]/95">{contour.quote}</span>
            </div>
            <span className="pl-3.5 font-mono text-[10px] tracking-[0.16em] text-[#F2EFE9]/55 uppercase tabular-nums">
              {contour.telemetry}
            </span>
          </div>
        </div>
      </div>
      </div>
    </header>

    {/* Quiet Architectural Chapter Epigraph Strip */}
    {chapter.epigraphEn && (
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-8">
        <div
          data-chapter-epigraph={chapter.id}
          className="mt-5 flex flex-col justify-between gap-2 pb-4 sm:flex-row sm:items-baseline"
        >
          <div
            data-chapter-epigraph-mask
            className="overflow-hidden px-[0.1em] -mx-[0.1em] py-[0.15em] -my-[0.15em]"
          >
            <div data-chapter-epigraph-inner className="flex min-w-0 items-baseline gap-3.5 will-change-transform">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 shrink-0 self-center rounded-full"
                style={{ backgroundColor: chapter.accent }}
              />
              <span
                className="shrink-0 py-[0.04em] text-xl leading-[1.2] font-medium tracking-normal text-ink dark:text-[#F2EFE9] sm:text-2xl"
                style={{ fontFamily: "'Noto Serif Bengali', 'Hind Siliguri', serif" }}
              >
                {chapter.epigraphBn}
              </span>
              <span className="text-ink-soft/40" aria-hidden="true">
                ·
              </span>
              <p className="font-sans text-base leading-[1.25] text-ink-soft dark:text-[#9C978E] sm:text-lg">
                {Array.isArray(chapter.epigraphParts) ? (
                  <>
                    {chapter.epigraphParts[0]}
                    <em className="font-serif text-[1.2em] italic text-ink dark:text-[#F2EFE9]">
                      {chapter.epigraphParts[1]}
                    </em>
                    {chapter.epigraphParts[2]}
                  </>
                ) : (
                  <span className="font-serif italic">{chapter.epigraphEn}</span>
                )}
              </p>
            </div>
          </div>

          <span
            className="shrink-0 font-mono text-[10px] font-medium tracking-[0.22em] uppercase tabular-nums text-ink-soft/60 dark:text-[#9C978E]/70 md:text-[11px]"
          >
            CH. {chapter.number} — {String(count).padStart(2, '0')} PLACES
          </span>
        </div>
        {/* [Micro-Craft #13] Architectural hairline drawing rule */}
        <ArchitecturalRule className="bg-[var(--hairline-editorial)]" />
      </div>
    )}
    </>
  );
}
