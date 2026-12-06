import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { SECTION_IDS } from '@data';
import { useBangladeshTime, useLiveWeather, useMagnetic, useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, scrollToTarget } from '@animations';
import { formatCoordinates, getImageSrc, getSolarTimes } from '@utils';
import { WeatherConditionIcon } from './ui/WeatherBadge.jsx';

const HERO_SPOT_ID = 'sajek-valley';
const SECONDARY_SPOT_ID = 'coxs-bazar';

const SATELLITE_SPECS = [
  {
    spotId: 'nafakhum-waterfall',
    label: '01 · Hills',
    posClass: 'left-[4%] top-[52%] w-[clamp(180px,20vw,285px)]',
    aspectClass: 'aspect-[4/5]',
    yStart: 92,
    yEnd: -175,
    scaleStart: 1.06,
    scaleEnd: 1.12,
    enterAt: 0.34,
    exitAt: 0.76,
    zClass: 'z-[24]',
  },
  {
    spotId: 'saint-martins-island',
    label: '02 · Sea',
    posClass: 'right-[5%] top-[44%] w-[clamp(165px,17.5vw,245px)]',
    aspectClass: 'aspect-[4/5]',
    yStart: 86,
    yEnd: -124,
    scaleStart: 0.94,
    scaleEnd: 1.0,
    enterAt: 0.37,
    exitAt: 0.77,
    zClass: 'z-[22]',
  },
  {
    spotId: 'ratargul-swamp-forest',
    label: '03 · Forest',
    posClass: 'left-[13%] top-[60%] w-[clamp(145px,14.5vw,200px)]',
    aspectClass: 'aspect-[16/11]',
    yStart: 62,
    yEnd: -74,
    scaleStart: 0.88,
    scaleEnd: 0.93,
    enterAt: 0.39,
    exitAt: 0.79,
    zClass: 'z-[18]',
  },
  {
    spotId: 'paharpur-buddhist-vihara',
    label: '04 · Heritage',
    posClass: 'right-[9%] top-[58%] w-[clamp(175px,19vw,270px)]',
    aspectClass: 'aspect-[16/11]',
    yStart: 110,
    yEnd: -185,
    scaleStart: 1.04,
    scaleEnd: 1.1,
    enterAt: 0.41,
    exitAt: 0.78,
    zClass: 'z-[25]',
  },
];

const STATEMENT_WORDS = ['Eight', 'divisions.', 'Forty-eight', 'living', 'worlds.'];

function splitChars(text, keyPrefix) {
  return [...text].map((ch, idx) => (
    <span
      key={`${keyPrefix}-${idx}`}
      data-hero-char
      className="inline-block pb-[0.14em] -mb-[0.14em] will-change-transform"
    >
      {ch === ' ' ? '\u00A0' : ch}
    </span>
  ));
}

function getActMeta(progress) {
  if (progress < 0.42) return '01 ARRIVAL';
  if (progress < 0.8) return '02 DEPTH';
  return '03 RELEASE';
}

/**
 * Heavy Multi-Stage Pinned Hero Runway (`~380vh` desktop pin, streamlined vertical on `< 768px`):
 * - Shared full-bleed geometry (`#0A0A0B`, sajeks sunrise at `scale: 1.05`, matching vignettes)
 *   for zero-jump handoff from `SeamlessIntro`.
 * - Arrival: Split-character 3D baseline rise + 3-plane damped mouse parallax.
 * - Act A (`0% -> 45%`): Headline horizontal split (`Discover ←` / `→ Bangladesh`) & zoom push.
 * - Act B (`35% -> 80%`): Multi-depth parallax photo satellites + vertical `clip-path` wipe into
 *   Cox's Bazar twilight + staggered editorial statement.
 * - Act C (`80% -> 100%`): Curved cinema aperture release (`scale: 1 -> 0.94`, `borderRadius: 28px`).
 */
export function ReelCinemaStage() {
  const { spots, openSpot, openTripFinder, journeySpots } = useShowcase();
  const bstTime = useBangladeshTime();

  const rootRef = useRef(null);
  const pinStageRef = useRef(null);
  const apertureRef = useRef(null);
  const bgParallaxRef = useRef(null);
  const metaParallaxRef = useRef(null);
  const typeParallaxRef = useRef(null);
  const progressFillRef = useRef(null);
  const actLabelRef = useRef(null);
  const pctRef = useRef(null);
  const mobileWrapRef = useRef(null);

  const enterAtlasBtnRef = useMagnetic({ strengthX: 12, strengthY: 8 });
  const tripFinderBtnRef = useMagnetic({ strengthX: 10, strengthY: 7 });
  const [liveBadgeState] = useState(0);

  const { heroSpot, heroDesktopUrl, heroMobileUrl, secondarySpot, secondaryUrl, satellites } = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
    const primary = byId[HERO_SPOT_ID] ?? spots[0];
    const secondary = byId[SECONDARY_SPOT_ID] ?? spots[1] ?? primary;
    const rawPrimaryUrl = primary?.images?.gallery?.[1] ?? primary?.images?.cover ?? '';
    const rawSecondaryUrl = secondary?.images?.cover ?? '';

    const satItems = SATELLITE_SPECS.map((spec) => {
      const sp = byId[spec.spotId];
      if (!sp) return null;
      return {
        ...spec,
        spot: sp,
        cardUrl: getImageSrc(sp.images?.cover ?? '', 'card'),
      };
    }).filter(Boolean);

    return {
      heroSpot: primary,
      heroDesktopUrl: getImageSrc(rawPrimaryUrl, 'full'),
      heroMobileUrl: getImageSrc(rawPrimaryUrl, 'card'),
      secondarySpot: secondary,
      secondaryUrl: getImageSrc(rawSecondaryUrl, 'full'),
      satellites: satItems,
    };
  }, [spots]);

  const { weather, loading: weatherLoading } = useLiveWeather(heroSpot);
  const solar = useMemo(() => {
    void bstTime;
    void liveBadgeState;
    const coords = heroSpot?.coordinates;
    if (!coords) return null;
    return getSolarTimes(coords.lat, coords.lng, new Date());
  }, [heroSpot, bstTime, liveBadgeState]);

  const hasJourneyDock = journeySpots.length > 0;

  // Preload all Act A + Act B imagery immediately
  useEffect(() => {
    const urls = [heroDesktopUrl, secondaryUrl, ...satellites.map((s) => s.cardUrl)];
    urls.forEach((src) => {
      if (!src) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  }, [heroDesktopUrl, secondaryUrl, satellites]);

  // Split-character intro arrival + Desktop Pinned 3-Act Runway + 3-plane Mouse Parallax + Mobile
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !heroSpot) return undefined;

    const onIntroDone = () => ScrollTrigger.refresh();
    window.addEventListener('db:intro-done', onIntroDone, { once: true });

    // 1. Coordinated split-character + UI arrival overlapped with SeamlessIntro morph
    let introCleanup = null;
    const arrivalCtx = gsap.context(() => {
      if (window.matchMedia(MEDIA.reduceMotion).matches) return;
      const shouldWaitIntro = window.__dbIntroState === 'playing' && !window.__dbIntroRevealed;
      if (!shouldWaitIntro) return;

      const chars = root.querySelectorAll('[data-hero-char]');
      const fades = root.querySelectorAll('[data-hero-arrival-fade]');
      if (chars.length === 0 && fades.length === 0) return;

      gsap.set(chars, {
        yPercent: 115,
        rotateX: -35,
        opacity: 0,
        transformOrigin: '50% 100%',
      });
      gsap.set(fades, { y: 16, opacity: 0 });

      let didReveal = false;
      const runArrival = () => {
        if (didReveal) return;
        didReveal = true;

        if (chars.length > 0) {
          gsap.to(chars, {
            yPercent: 0,
            rotateX: 0,
            opacity: 1,
            duration: 0.78,
            stagger: 0.028,
            ease: 'expo.out',
            force3D: true,
            clearProps: 'transform,opacity',
          });
        }
        if (fades.length > 0) {
          gsap.to(fades, {
            y: 0,
            opacity: 1,
            duration: 0.56,
            stagger: 0.06,
            delay: 0.16,
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform,opacity',
          });
        }
      };

      const failsafeId = window.setTimeout(runArrival, 4000);
      window.addEventListener('db:intro-reveal', runArrival, { once: true });
      window.addEventListener('db:intro-done', runArrival, { once: true });

      introCleanup = () => {
        window.clearTimeout(failsafeId);
        window.removeEventListener('db:intro-reveal', runArrival);
        window.removeEventListener('db:intro-done', runArrival);
      };
    }, rootRef);

    // 2. Desktop 3-Act Pinned ScrollTrigger Scrub + Mobile Vertical Reveal
    const mm = gsap.matchMedia(rootRef);

    mm.add(
      {
        isDesktopStage: '(min-width: 768px)',
        finePointer: '(pointer: fine)',
        motion: MEDIA.motion,
      },
      (ctx) => {
        const { isDesktopStage, finePointer, motion } = ctx.conditions;
        if (!motion) return undefined;

        if (isDesktopStage) {
          const stage = pinStageRef.current;
          const aperture = apertureRef.current;
          if (!stage || !aperture) return undefined;

          const bgImg = stage.querySelector('[data-hero-bg-img]');
          const vignetteShift = stage.querySelector('[data-hero-vignette-shift]');
          const lineTop = stage.querySelector('[data-hero-line-top]');
          const lineBottom = stage.querySelector('[data-hero-line-bottom]');
          const subGroup = stage.querySelector('[data-hero-sub-group]');
          const secondaryWrap = stage.querySelector('[data-hero-bg-secondary]');
          const secondaryImg = stage.querySelector('[data-hero-bg-secondary-img]');
          const satNodes = satellites.map((_, i) => stage.querySelector(`[data-hero-satellite="${i}"]`));
          const statementWrap = stage.querySelector('[data-hero-statement-wrap]');
          const statementWords = stage.querySelectorAll('[data-hero-statement-word]');
          const statementSub = stage.querySelector('[data-hero-statement-sub]');

          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: stage,
              start: 'top top',
              end: '+=280%',
              pin: true,
              scrub: 1,
              anticipatePin: 1,
              onUpdate: (self) => {
                const p = Math.max(0, Math.min(1, self.progress));
                if (progressFillRef.current) {
                  progressFillRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
                }
                if (actLabelRef.current) {
                  actLabelRef.current.textContent = getActMeta(p);
                }
                if (pctRef.current) {
                  pctRef.current.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
                }
              },
            },
          });

          /* --- ACT A (0.00 -> 0.45): Typography Split & Fly-Through Zoom --- */
          if (bgImg) {
            tl.fromTo(bgImg, { scale: 1.05 }, { scale: 1.22, duration: 0.48, ease: 'none' }, 0);
          }
          if (vignetteShift) {
            tl.fromTo(vignetteShift, { opacity: 0 }, { opacity: 0.55, duration: 0.4, ease: 'none' }, 0.05);
          }
          if (lineTop) {
            tl.fromTo(
              lineTop,
              { xPercent: 0, scale: 1, opacity: 1 },
              { xPercent: -30, scale: 1.35, opacity: 0, duration: 0.38, ease: 'power2.in' },
              0.04
            );
          }
          if (lineBottom) {
            tl.fromTo(
              lineBottom,
              { xPercent: 0, scale: 1, opacity: 1 },
              { xPercent: 30, scale: 1.35, opacity: 0, duration: 0.38, ease: 'power2.in' },
              0.04
            );
          }
          if (subGroup) {
            tl.fromTo(
              subGroup,
              { y: 0, opacity: 1 },
              { y: -28, opacity: 0, duration: 0.24, ease: 'power2.in' },
              0.02
            );
            tl.fromTo(subGroup, { pointerEvents: 'auto' }, { pointerEvents: 'none', duration: 0.01 }, 0.25);
          }

          /* --- ACT B (0.35 -> 0.80): Parallax Photo Satellites & Clip-Path Curtain Wipe --- */
          if (secondaryWrap) {
            tl.fromTo(
              secondaryWrap,
              { clipPath: 'inset(100% 0% 0% 0%)' },
              { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.26, ease: 'power2.inOut' },
              0.36
            );
          }
          if (secondaryImg) {
            tl.fromTo(secondaryImg, { scale: 1.18 }, { scale: 1.04, duration: 0.48, ease: 'none' }, 0.36);
          }

          satNodes.forEach((node, idx) => {
            const spec = satellites[idx];
            if (!node || !spec) return;
            const travelDur = Math.max(0.28, spec.exitAt - spec.enterAt + 0.08);
            tl.fromTo(
              node,
              { yPercent: spec.yStart, scale: spec.scaleStart },
              { yPercent: spec.yEnd, scale: spec.scaleEnd, duration: travelDur, ease: 'none' },
              spec.enterAt
            );
            tl.fromTo(node, { opacity: 0 }, { opacity: 1, duration: 0.08, ease: 'power2.out' }, spec.enterAt);
            tl.to(node, { opacity: 0, duration: 0.08, ease: 'power2.in' }, spec.exitAt);
          });

          if (statementWrap) {
            tl.fromTo(
              statementWrap,
              { pointerEvents: 'none' },
              { pointerEvents: 'auto', duration: 0.01 },
              0.5
            );
          }
          if (statementWords.length > 0) {
            tl.fromTo(
              statementWords,
              { yPercent: 110, opacity: 0 },
              { yPercent: 0, opacity: 1, duration: 0.16, stagger: 0.022, ease: 'power3.out' },
              0.48
            );
          }
          if (statementSub) {
            tl.fromTo(
              statementSub,
              { y: 12, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.14, ease: 'power3.out' },
              0.58
            );
          }

          /* --- ACT C (0.80 -> 1.00): Curved Aperture Frame Release --- */
          tl.fromTo(
            aperture,
            { scale: 1, y: 0, borderRadius: '0px' },
            { scale: 0.94, y: -16, borderRadius: '28px', duration: 0.2, ease: 'power2.inOut' },
            0.8
          );

          // 3-plane damped mouse parallax on independent outer wrappers
          let cleanupParallax = null;
          if (finePointer) {
            const bgEl = bgParallaxRef.current;
            const metaEl = metaParallaxRef.current;
            const typeEl = typeParallaxRef.current;

            const bgX = bgEl ? gsap.quickTo(bgEl, 'x', { duration: 1.0, ease: 'power3.out' }) : null;
            const bgY = bgEl ? gsap.quickTo(bgEl, 'y', { duration: 1.0, ease: 'power3.out' }) : null;
            const metaX = metaEl ? gsap.quickTo(metaEl, 'x', { duration: 0.85, ease: 'power3.out' }) : null;
            const metaY = metaEl ? gsap.quickTo(metaEl, 'y', { duration: 0.85, ease: 'power3.out' }) : null;
            const typeX = typeEl ? gsap.quickTo(typeEl, 'x', { duration: 0.72, ease: 'power3.out' }) : null;
            const typeY = typeEl ? gsap.quickTo(typeEl, 'y', { duration: 0.72, ease: 'power3.out' }) : null;

            const onMove = (e) => {
              const rect = stage.getBoundingClientRect();
              if (!rect.width || !rect.height) return;
              const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
              const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
              bgX?.(-nx * 14);
              bgY?.(-ny * 10);
              metaX?.(nx * 8);
              metaY?.(ny * 6);
              typeX?.(-nx * 6);
              typeY?.(-ny * 4);
            };

            const onLeave = () => {
              bgX?.(0);
              bgY?.(0);
              metaX?.(0);
              metaY?.(0);
              typeX?.(0);
              typeY?.(0);
            };

            stage.addEventListener('pointermove', onMove, { passive: true });
            stage.addEventListener('pointerleave', onLeave);
            cleanupParallax = () => {
              stage.removeEventListener('pointermove', onMove);
              stage.removeEventListener('pointerleave', onLeave);
            };
          }

          return () => {
            cleanupParallax?.();
          };
        }

        // Streamlined non-pinned vertical reveal on mobile (< 768px)
        const mobileWrap = mobileWrapRef.current;
        if (!mobileWrap) return undefined;
        const cards = mobileWrap.querySelectorAll('[data-hero-mobile-card]');
        cards.forEach((card) => {
          gsap.fromTo(
            card,
            { y: 20, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.55,
              ease: 'power3.out',
              immediateRender: false,
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: card,
                start: 'top 92%',
                once: true,
                fastScrollEnd: true,
              },
            }
          );
        });
        return undefined;
      }
    );

    return () => {
      window.removeEventListener('db:intro-done', onIntroDone);
      introCleanup?.();
      arrivalCtx.revert();
      mm.revert();
    };
  }, [heroSpot, satellites]);

  if (!heroSpot) return null;

  return (
    <section
      id={SECTION_IDS.top}
      ref={rootRef}
      data-reel-cinema-stage
      aria-label="Discover Bangladesh — Kinetic Hero Showcase"
      className="relative bg-canvas text-white transition-colors duration-300 dark:bg-[#0A0A0B]"
    >
      <h1 className="sr-only">Discover Bangladesh — Explore the Beauty of Bengal</h1>

      {/* =====================================================================
          DESKTOP PINNED 3-ACT RUNWAY (~380vh total, motion enabled)
          ===================================================================== */}
      <div
        ref={pinStageRef}
        data-reel-pin-stage
        className="relative hidden h-screen w-full overflow-hidden bg-canvas dark:bg-[#0A0A0B] md:block motion-reduce:hidden"
      >
        <div
          ref={apertureRef}
          data-hero-aperture-frame
          className="relative h-full w-full overflow-hidden bg-[#0A0A0B] will-change-transform"
        >
          {/* PRIMARY HERO CANVAS (Matches SeamlessIntro Card 5 pixel-for-pixel at 0%) */}
          <div ref={bgParallaxRef} aria-hidden="true" className="pointer-events-none absolute -inset-4 z-0 will-change-transform">
            <img
              data-hero-bg-img
              src={heroDesktopUrl}
              alt=""
              loading="eager"
              fetchPriority="high"
              decoding="sync"
              draggable={false}
              className="h-full w-full scale-105 object-cover object-center will-change-transform"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(10, 10, 11, 0.58) 0%, rgba(10, 10, 11, 0.18) 38%, rgba(10, 10, 11, 0.34) 70%, rgba(10, 10, 11, 0.88) 100%)',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(10, 10, 11, 0) 35%, rgba(10, 10, 11, 0.62) 100%)',
              }}
            />
            <div data-hero-vignette-shift className="absolute inset-0 bg-[#0A0A0B] opacity-0" />
          </div>

          {/* ACT B SECONDARY LANDSCAPE: Clip-Path Curtain Wipe into Cox's Bazar */}
          <div
            data-hero-bg-secondary
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[10] overflow-hidden will-change-[clip-path]"
            style={{ clipPath: 'inset(100% 0% 0% 0%)' }}
          >
            <img
              data-hero-bg-secondary-img
              src={secondaryUrl}
              alt=""
              loading="eager"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover object-center will-change-transform"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(10, 10, 11, 0.62) 0%, rgba(10, 10, 11, 0.38) 50%, rgba(10, 10, 11, 0.88) 100%)',
              }}
            />
          </div>

          {/* ACT B MULTI-DEPTH PARALLAX PHOTO SATELLITES */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {satellites.map((sat, idx) => (
              <div
                key={sat.spot.id}
                data-hero-satellite={idx}
                className={`absolute ${sat.posClass} ${sat.zClass} opacity-0 will-change-transform`}
              >
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#111113] p-1.5 shadow-[0_28px_64px_-20px_rgba(0,0,0,0.88)]">
                  <div className={`${sat.aspectClass} w-full overflow-hidden rounded-xl`}>
                    <img
                      src={sat.cardUrl}
                      alt=""
                      loading="eager"
                      decoding="async"
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2 pt-2 pb-1 font-mono text-[10px] tracking-[0.14em] text-stone-300 uppercase">
                    <span className="truncate text-white">{sat.spot.name}</span>
                    <span className="shrink-0 text-stone-400">{sat.label}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* TOP TELEMETRY METADATA PLANE */}
          <div
            ref={metaParallaxRef}
            data-hero-arrival-fade
            className="pointer-events-none absolute inset-x-8 top-[86px] z-30 flex items-center justify-between gap-4 font-mono text-[10px] font-medium tracking-[0.18em] text-white/75 uppercase tabular-nums will-change-transform sm:inset-x-14 sm:text-[11px]"
          >
            <div className="flex items-center gap-2.5">
              <span className="text-white/95">Visual Archive · 2026</span>
              <span className="text-white/30" aria-hidden="true">
                ·
              </span>
              <span className="text-stone-300">{formatCoordinates(heroSpot.coordinates)}</span>
            </div>

            <div className="flex items-center gap-3">
              {weatherLoading && !weather ? (
                <span className="inline-block h-3 w-16 rounded-md bg-white/10" aria-hidden="true" />
              ) : (
                <span className="inline-flex items-center gap-1.5 text-white/90">
                  <WeatherConditionIcon icon={weather?.icon} className="h-3.5 w-3.5 text-stone-200" />
                  <span>{weather?.temperature ?? '--'}°C</span>
                  <span className="hidden text-stone-400 lg:inline">· {bstTime}</span>
                </span>
              )}
              {solar && (
                <span
                  data-hero-solar-badge
                  data-golden-active={solar.isGoldenHour ? 'true' : 'false'}
                  className="hidden items-center rounded-lg border border-white/15 bg-black/45 px-2.5 py-0.5 text-[10px] text-stone-200 backdrop-blur-xs lg:inline-flex"
                >
                  {solar.statusBadge}
                </span>
              )}
            </div>
          </div>

          {/* ACT A HERO TYPOGRAPHY & SPLIT-CHARACTER ARRIVAL */}
          <div
            ref={typeParallaxRef}
            className="relative z-20 mx-auto flex h-full max-w-[1600px] flex-col justify-center px-8 pt-10 will-change-transform sm:px-14"
          >
            <div data-hero-sub-group className="max-w-3xl will-change-transform">
              <p
                data-hero-arrival-fade
                className="font-mono text-[11px] font-semibold tracking-[0.22em] text-stone-300 uppercase will-change-transform"
              >
                01 — Visual Archive
              </p>

              <div
                aria-hidden="true"
                className="mt-4 font-display leading-[1.12] font-bold tracking-[-0.04em] [perspective:900px]"
                style={{ fontSize: 'clamp(3.1rem, 8.2vw, 7.4rem)' }}
              >
                <div
                  data-hero-line-top
                  className="overflow-hidden pt-[0.04em] pb-[0.16em] -mb-[0.16em] text-white will-change-transform"
                >
                  <span className="inline-block">{splitChars('Discover', 'dsk-top')}</span>
                </div>
                <div
                  data-hero-line-bottom
                  className="overflow-hidden pt-[0.04em] pb-[0.18em] -mb-[0.18em] text-stone-300 will-change-transform"
                >
                  <span className="inline-block">{splitChars('Bangladesh', 'dsk-bot')}</span>
                </div>
              </div>

              <p
                data-hero-arrival-fade
                className="mt-5 max-w-lg text-sm leading-relaxed text-white/80 will-change-transform sm:text-base"
              >
                Rivers, ridges, mangroves &amp; a thousand years of living heritage.
              </p>

              <div data-hero-arrival-fade className="mt-7 flex flex-wrap items-center gap-3 will-change-transform">
                <button
                  ref={enterAtlasBtnRef}
                  type="button"
                  data-reel-cta="atlas"
                  data-cursor="magnetic"
                  onClick={() => scrollToTarget(`#${SECTION_IDS.showcase}`, { offset: -88 })}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FAF9F6] px-6 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-stone-200 active:scale-95"
                >
                  <span>Enter Atlas</span>
                  <ArrowDown className="h-4 w-4" strokeWidth={2} />
                </button>

                <button
                  ref={tripFinderBtnRef}
                  type="button"
                  data-reel-cta="finder"
                  data-cursor="magnetic"
                  onClick={openTripFinder}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 bg-black/45 px-5 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:border-white/45 hover:bg-black/65 active:scale-95"
                >
                  <span>Find My Trip</span>
                  <ArrowUpRight className="h-4 w-4 text-stone-300" strokeWidth={1.85} />
                </button>

                <span className="ml-1 hidden font-mono text-[10px] font-medium tracking-[0.2em] text-white/55 uppercase lg:inline">
                  Scroll to explore ↓
                </span>
              </div>
            </div>
          </div>

          {/* ACT B CENTRAL EDITORIAL STATEMENT OVER COX'S BAZAR WIPE */}
          <div
            data-hero-statement-wrap
            className="pointer-events-none absolute inset-0 z-[26] flex items-center justify-center px-8 text-center sm:px-14"
          >
            <div className="max-w-3xl">
              <p
                data-hero-statement-sub
                className="font-mono text-[10px] font-medium tracking-[0.22em] text-stone-300 uppercase opacity-0 sm:text-[11px]"
              >
                {secondarySpot?.name ?? "Cox's Bazar"} · Hills · Sea · Forest · Heritage
              </p>

              <h2
                className="mt-4 font-display leading-[1.12] font-bold tracking-[-0.035em] text-white"
                style={{ fontSize: 'clamp(2.4rem, 5.4vw, 4.6rem)' }}
              >
                {STATEMENT_WORDS.map((word, idx) => (
                  <span
                    key={word}
                    className="mr-[0.26em] inline-block overflow-hidden pt-[0.04em] pb-[0.16em] -mb-[0.16em] last:mr-0"
                  >
                    <span
                      data-hero-statement-word={idx}
                      className={`inline-block opacity-0 will-change-transform ${
                        idx >= 2 ? 'text-stone-300' : 'text-white'
                      }`}
                    >
                      {word}
                    </span>
                  </span>
                ))}
              </h2>
            </div>
          </div>

          {/* BOTTOM HAIRLINE PROGRESS BAR */}
          <div
            data-reel-scrubber
            className={`pointer-events-none absolute inset-x-0 z-30 ${hasJourneyDock ? 'bottom-16 sm:bottom-20' : 'bottom-0'}`}
          >
            <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-8 pb-2.5 font-mono text-[10px] font-medium tracking-[0.18em] text-white/75 uppercase tabular-nums sm:px-14">
              <span ref={actLabelRef}>01 ARRIVAL</span>
              <span ref={pctRef}>00%</span>
            </div>
            <div className="h-[2px] w-full bg-white/15">
              <div
                ref={progressFillRef}
                className="h-full w-full origin-left scale-x-0 bg-white will-change-transform"
              />
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          MOBILE (< 768px) & REDUCED MOTION: Streamlined Vertical Choreography
          ===================================================================== */}
      <div ref={mobileWrapRef} data-reel-mobile className="bg-[#0A0A0B] md:hidden motion-reduce:block">
        {/* Mobile Hero Opening Stage matching SeamlessIntro mobile Beat 3 shutter */}
        <div className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-[#0A0A0B] px-4 pt-24 pb-8">
          <div aria-hidden="true" className="absolute inset-0 z-0">
            <img
              src={heroMobileUrl}
              alt=""
              loading="eager"
              fetchPriority="high"
              className="h-full w-full scale-105 object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(10, 10, 11, 0.58) 0%, rgba(10, 10, 11, 0.18) 38%, rgba(10, 10, 11, 0.34) 70%, rgba(10, 10, 11, 0.88) 100%)',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(10, 10, 11, 0) 35%, rgba(10, 10, 11, 0.62) 100%)',
              }}
            />
          </div>

          <div
            data-hero-arrival-fade
            className="pointer-events-none relative z-10 flex items-center justify-between border-t border-white/15 pt-3 font-mono text-[10px] font-medium tracking-[0.15em] text-white/75 uppercase tabular-nums"
          >
            <span>Visual Archive · 2026</span>
            <span>
              {weather?.temperature ?? '--'}°C · {bstTime}
            </span>
          </div>

          <div className="relative z-10 my-auto py-8">
            <p
              data-hero-arrival-fade
              className="font-mono text-[10px] font-semibold tracking-[0.2em] text-stone-300 uppercase will-change-transform"
            >
              01 — Visual Archive
            </p>

            <div
              aria-hidden="true"
              className="mt-3 font-display leading-[1.12] font-bold tracking-[-0.04em] [perspective:800px]"
              style={{ fontSize: 'clamp(2.8rem, 13vw, 4.4rem)' }}
            >
              <div className="overflow-hidden pt-[0.04em] pb-[0.12em] -mb-[0.12em] text-white">
                <span className="inline-block">{splitChars('Discover', 'mob-top')}</span>
              </div>
              <div className="overflow-hidden pt-[0.04em] pb-[0.16em] -mb-[0.16em] text-stone-300">
                <span className="inline-block">{splitChars('Bangladesh', 'mob-bot')}</span>
              </div>
            </div>

            <p
              data-hero-arrival-fade
              className="mt-4 max-w-md text-sm leading-relaxed text-white/80 will-change-transform"
            >
              Rivers, ridges, mangroves &amp; a thousand years of living heritage.
            </p>

            <div data-hero-arrival-fade className="mt-6 flex flex-wrap items-center gap-2.5 will-change-transform">
              <button
                type="button"
                onClick={() => scrollToTarget(`#${SECTION_IDS.showcase}`, { offset: -80 })}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FAF9F6] px-5 text-xs font-semibold text-[#0A0A0B] active:scale-95"
              >
                <span>Enter Atlas</span>
                <ArrowDown className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={openTripFinder}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 bg-black/45 px-4 text-xs font-medium text-white active:scale-95"
              >
                <span>Find My Trip</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-stone-300" strokeWidth={1.85} />
              </button>
            </div>
          </div>

          <div className="relative z-10 h-[2px] w-full bg-white/15">
            <div className="h-full w-1/3 bg-white" />
          </div>
        </div>

        {/* Streamlined Vertical Act B Deck on Mobile & Reduced Motion */}
        <div className="mx-auto max-w-[1600px] px-3 py-8">
          <div
            data-hero-mobile-card
            className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#111113]"
          >
            <div className="relative h-56 w-full overflow-hidden">
              <img
                src={secondaryUrl}
                alt={secondarySpot?.name ?? "Cox's Bazar"}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#111113] via-[#111113]/45 to-transparent"
              />
              <div className="absolute inset-x-4 bottom-4">
                <p className="font-mono text-[10px] tracking-[0.18em] text-stone-300 uppercase">
                  Hills · Sea · Forest · Heritage
                </p>
                <h2 className="mt-1.5 font-display text-2xl leading-[1.12] font-bold tracking-[-0.03em] text-white">
                  Eight divisions. <span className="text-stone-300">Forty-eight living worlds.</span>
                </h2>
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 motion-reduce:md:grid-cols-4">
            {satellites.map((sat) => (
              <button
                key={`mob-sat-${sat.spot.id}`}
                type="button"
                data-hero-mobile-card
                onClick={() => openSpot(sat.spot.id)}
                className="group overflow-hidden rounded-2xl border border-white/10 bg-[#111113] p-1.5 text-left transition-colors hover:border-white/25"
              >
                <div className="aspect-[4/3] w-full overflow-hidden rounded-xl">
                  <img
                    src={sat.cardUrl}
                    alt={sat.spot.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-2 truncate px-1.5 text-xs font-semibold text-white">{sat.spot.name}</p>
                <p className="px-1.5 pb-1 font-mono text-[10px] tracking-[0.12em] text-zinc-400 uppercase">
                  {sat.label}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
