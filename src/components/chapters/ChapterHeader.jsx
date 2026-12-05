import { useLayoutEffect, useRef } from 'react';
import { gsap, MEDIA } from '@animations';
import { getImageSrc } from '@utils';
import { SmartImage } from '../ui/SmartImage.jsx';

const CONTOUR_SETS = {
  Hills: {
    stroke: 'rgba(110, 231, 183, 0.42)',
    glow: 'radial-gradient(ellipse 65% 80% at 24% 52%, rgba(16, 185, 129, 0.24) 0%, rgba(16, 185, 129, 0.06) 45%, transparent 78%)',
    accentHex: '#34d399',
    borderGlow: 'rgba(52, 211, 153, 0.55)',
    titleAura: 'radial-gradient(ellipse 72% 68% at 28% 55%, rgba(16, 185, 129, 0.28) 0%, transparent 72%)',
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
    stroke: 'rgba(125, 211, 252, 0.42)',
    glow: 'radial-gradient(ellipse 65% 80% at 24% 52%, rgba(56, 189, 248, 0.24) 0%, rgba(56, 189, 248, 0.06) 45%, transparent 78%)',
    accentHex: '#38bdf8',
    borderGlow: 'rgba(56, 189, 248, 0.55)',
    titleAura: 'radial-gradient(ellipse 72% 68% at 28% 55%, rgba(56, 189, 248, 0.28) 0%, transparent 72%)',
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
    stroke: 'rgba(134, 239, 172, 0.4)',
    glow: 'radial-gradient(ellipse 65% 80% at 24% 52%, rgba(34, 197, 94, 0.22) 0%, rgba(34, 197, 94, 0.06) 45%, transparent 78%)',
    accentHex: '#4ade80',
    borderGlow: 'rgba(74, 222, 128, 0.55)',
    titleAura: 'radial-gradient(ellipse 72% 68% at 28% 55%, rgba(34, 197, 94, 0.28) 0%, transparent 72%)',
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
    stroke: 'rgba(252, 211, 77, 0.42)',
    glow: 'radial-gradient(ellipse 65% 80% at 24% 52%, rgba(245, 158, 11, 0.22) 0%, rgba(245, 158, 11, 0.06) 45%, transparent 78%)',
    accentHex: '#fbbf24',
    borderGlow: 'rgba(251, 191, 36, 0.55)',
    titleAura: 'radial-gradient(ellipse 72% 68% at 28% 55%, rgba(245, 158, 11, 0.28) 0%, transparent 72%)',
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
    <header
      ref={bannerRef}
      data-chapter-banner
      className="relative isolate overflow-hidden rounded-4xl border border-transparent bg-ink px-5 pt-6 pb-7 text-white transition-colors duration-300 will-change-transform dark:border-white/[0.08] dark:bg-[#090c12] sm:px-10 sm:pt-10 sm:pb-10 lg:px-14 lg:pt-12 lg:pb-14"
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
        className="pointer-events-none absolute inset-0 z-10 rounded-4xl p-px opacity-0"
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

      <div className="flex items-center justify-between gap-4 text-[11px] font-semibold tracking-[0.24em] uppercase">
        <span className="flex items-center gap-2 text-white/70">
          <span className={`h-2 w-2 rounded-full ${chapter.dotClass}`} aria-hidden="true" />
          Chapter {chapter.number}
        </span>
        <span className="rounded-full border border-white/20 px-3 py-1 text-white/80 dark:border-white/[0.12]">
          {count} destinations
        </span>
      </div>

      {/* Draw-in architectural hairline divider (scaleX: 0 → 1) */}
      <div
        data-chapter-rule
        aria-hidden="true"
        className="mt-5 h-px w-full origin-left bg-gradient-to-r from-white/40 via-white/15 to-transparent"
      />

      <div className="relative mt-7 flex flex-col gap-6 lg:mt-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -left-8 -z-10 h-44 w-72 -translate-y-1/2 rounded-full opacity-75 blur-3xl dark:opacity-100"
            style={{ background: contour.titleAura }}
          />
          <h2 className="flex items-end gap-2.5 font-display sm:gap-5">
            <span data-chapter-number-scrub className="inline-block will-change-transform">
              <span className="inline-block overflow-hidden pt-[0.04em] pb-[0.16em] -mb-[0.16em]">
                <span
                  data-chapter-number
                  className="block leading-[1.08] font-black tracking-[-0.06em] text-transparent [-webkit-text-stroke:1.5px_rgb(255_255_255/0.55)] will-change-transform"
                  style={{ fontSize: 'clamp(2.5rem, 9.5vw, 9.5rem)' }}
                >
                  {chapter.number}
                </span>
              </span>
            </span>
            <span
              data-chapter-title-scrub
              className="inline-block will-change-transform dark:[text-shadow:0_0_28px_rgba(255,255,255,0.14)]"
            >
              <span className="inline-block overflow-hidden pt-[0.04em] pb-[0.16em] -mb-[0.16em]">
                <span
                  data-chapter-title
                  className="block leading-[1.08] font-black tracking-[-0.06em] will-change-transform"
                  style={{ fontSize: 'clamp(2.5rem, 9.5vw, 9.5rem)' }}
                >
                  {chapter.title}
                </span>
              </span>
            </span>
          </h2>
        </div>

        <div data-chapter-desc className="max-w-md will-change-transform lg:pb-2">
          <p className="flex flex-wrap gap-x-1.5 text-[11px] font-semibold tracking-[0.22em] text-white/60 uppercase">
            {kickerWords.map((word, idx) => (
              <span key={`${word}-${idx}`} className="inline-block overflow-hidden">
                <span data-chapter-word className="inline-block will-change-transform">
                  {word}
                </span>
              </span>
            ))}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-white/85 sm:text-base">{chapter.intro}</p>

          {/* Compact frosted-glass studio micro-quote & telemetry HUD pill */}
          <div
            data-chapter-hud-pill
            className="mt-4 inline-flex max-w-full flex-col items-start gap-1 rounded-2xl border border-white/15 bg-black/35 px-3.5 py-2 backdrop-blur-md will-change-transform dark:border-white/[0.1] dark:bg-[#050507]/65"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: contour.accentHex,
                  boxShadow: `0 0 8px ${contour.accentHex}`,
                }}
                aria-hidden="true"
              />
              <span className="text-[11px] font-medium text-white/90">{contour.quote}</span>
            </div>
            <span className="pl-3.5 font-mono text-[10px] tracking-[0.12em] text-white/60 uppercase tabular-nums">
              {contour.telemetry}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
