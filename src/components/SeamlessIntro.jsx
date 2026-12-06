import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getImageSrc } from '@utils';

// 4 archival stack cards (Hills -> Sea -> Forest -> Heritage) dealt beneath Card 5 (Hero Lock)
const DECK_SPOT_IDS = [
  'nafakhum-waterfall',
  'coxs-bazar',
  'sundarbans',
  'paharpur-buddhist-vihara',
];

const HERO_SPOT_ID = 'sajek-valley';

const GRID_COLUMNS = [16.666, 33.333, 50, 66.666, 83.333];

const DECK_CHOREOGRAPHY = [
  { fromX: -42, fromY: 140, fromRot: -6, toRot: -2.4, at: 0.2 },
  { fromX: 38, fromY: 132, fromRot: 5.5, toRot: 1.8, at: 0.46 },
  { fromX: -34, fromY: 128, fromRot: -5, toRot: -1.4, at: 0.72 },
  { fromX: 32, fromY: 124, fromRot: 4.5, toRot: 1.0, at: 0.98 },
];

function resolveHeroUrl(spot) {
  if (!spot) return '';
  return spot.images?.gallery?.[1] ?? spot.images?.cover ?? '';
}

function getShutterClipInset(vw, vh) {
  const isMobile = vw < 768;
  const deckW = isMobile ? Math.min(vw * 0.74, 300) : Math.min(vw * 0.42, 520);
  const deckH = isMobile ? deckW * (5 / 4) : deckW * (10 / 16);

  const hPct = Math.max(4, Math.min(44, ((vw - deckW) * 0.5 / Math.max(1, vw)) * 100));
  const vPct = Math.max(4, Math.min(44, ((vh - deckH) * 0.5 / Math.max(1, vh)) * 100));

  return `inset(${vPct.toFixed(2)}% ${hPct.toFixed(2)}% ${vPct.toFixed(2)}% ${hPct.toFixed(2)}% round 12px)`;
}

/**
 * Heavy Kinetic Card Stack & GPU Clip-Path Shutter Morph Intro (`z-[95]`, ~2.8s):
 * - Grid & Counter (0.0s -> 1.6s): Architectural hairlines (`scaleY: 0 -> 1`) + accelerating tabular `00 -> 100`.
 * - Card Stack Deal (0.2s -> 1.6s): 5 high-res photos fly in from alternating diagonal offsets (`y`, `rotate`, `scale`),
 *   locking Page 1's exact Sajek Valley sunrise photograph on top of the deck.
 * - Clip-Path Aperture Morph (1.65s -> 2.60s): Strictly GPU `clip-path` expansion + inner lens counter-zoom
 *   (`scale: 1.22 -> 1.05`) directly into Page 1's Hero canvas while overlapping Hero character & Navbar arrival.
 */
export function SeamlessIntro() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    const shouldPlay = !window.matchMedia(MEDIA.reduceMotion).matches;
    window.__dbIntroState = shouldPlay ? 'playing' : 'done';
    window.__dbIntroRevealed = !shouldPlay;
    window.__dbIntroDone = !shouldPlay;
    return shouldPlay;
  });
  const [scrollLocked, setScrollLocked] = useState(true);

  const rootRef = useRef(null);
  const tlRef = useRef(null);
  const countRef = useRef(null);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);

  useScrollLock(visible && scrollLocked);

  const { deckSpots, heroUrl, imageVariant } = useMemo(() => {
    const byId = Object.fromEntries(spotsData.map((s) => [s.id, s]));
    const isSmall = typeof window !== 'undefined' && window.innerWidth < 768;
    const variant = isSmall ? 'card' : 'full';

    const deck = DECK_SPOT_IDS.map((id) => {
      const spot = byId[id];
      if (!spot) return null;
      return {
        id: spot.id,
        name: spot.name,
        src: getImageSrc(spot.images?.cover ?? '', isSmall ? 'card' : 'full'),
      };
    }).filter(Boolean);

    const heroSpot = byId[HERO_SPOT_ID] ?? spotsData[0];
    const resolvedHero = getImageSrc(resolveHeroUrl(heroSpot), variant);

    return { deckSpots: deck, heroUrl: resolvedHero, imageVariant: variant };
  }, []);

  // Preload Guard: prioritize decoding Card 5 (Hero photo) immediately on mount
  useEffect(() => {
    if (!heroUrl) return undefined;
    const heroImg = new Image();
    heroImg.decoding = 'async';
    heroImg.fetchPriority = 'high';
    heroImg.src = heroUrl;
    heroImg.decode?.().catch(() => {});

    deckSpots.forEach((item) => {
      if (!item.src) return;
      const preload = new Image();
      preload.decoding = 'async';
      preload.src = item.src;
    });
    return undefined;
  }, [heroUrl, deckSpots]);

  const fireReveal = useCallback(() => {
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    window.__dbIntroRevealed = true;
    // Dispatch on microtask outside GSAP _context so Hero & Navbar tweens are never captured
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('db:intro-reveal'));
    });
  }, []);

  const fireHandoff = useCallback(() => {
    fireReveal();
    if (handoffFiredRef.current) return;
    handoffFiredRef.current = true;
    window.__dbIntroState = 'done';
    window.__dbIntroDone = true;
    setScrollLocked(false);
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('db:intro-done'));
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    });
  }, [fireReveal]);

  const finishIntro = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    fireHandoff();
    queueMicrotask(() => {
      setVisible(false);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    });
  }, [fireHandoff]);

  useEffect(() => {
    if (!visible) {
      fireHandoff();
    }
  }, [visible, fireHandoff]);

  // Hard 3.9s safety fuse guarantees scroll unlock even on backgrounded tabs
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 3900);
    return () => {
      window.clearTimeout(failsafeId);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, [visible, finishIntro]);

  const handleSkip = useCallback(() => {
    if (exitedRef.current) return;
    tlRef.current?.kill();

    const root = rootRef.current;
    if (!root || window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return;
    }

    fireReveal();
    gsap.to(root, {
      opacity: 0,
      duration: 0.24,
      ease: 'power2.out',
      onComplete: finishIntro,
    });
  }, [fireReveal, finishIntro]);

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, handleSkip]);

  // GPU-Only Kinetic Card Stack + Clip-Path Aperture Morph (~2.8s)
  useLayoutEffect(() => {
    if (!visible || !rootRef.current) return undefined;

    exitedRef.current = false;
    revealFiredRef.current = false;
    handoffFiredRef.current = false;
    window.__dbIntroState = 'playing';
    window.__dbIntroRevealed = false;
    window.__dbIntroDone = false;

    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return undefined;
    }

    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const backdrop = root.querySelector('[data-intro-backdrop]');
      const gridLines = root.querySelectorAll('[data-intro-grid-line]');
      const counterWrap = root.querySelector('[data-intro-counter-inner]');
      const deckWrap = root.querySelector('[data-intro-deck-wrap]');
      const deckCards = root.querySelectorAll('[data-intro-deck-card]');
      const heroShutter = root.querySelector('[data-intro-hero-shutter]');
      const heroImg = root.querySelector('[data-intro-hero-img]');
      const heroVignette = root.querySelector('[data-intro-hero-vignette]');
      const skipBtn = root.querySelector('[data-intro-skip]');

      const vw = window.innerWidth || 1440;
      const vh = window.innerHeight || 900;
      const startClip = getShutterClipInset(vw, vh);

      gsap.set(root, { opacity: 1 });
      gsap.set(backdrop, { opacity: 1 });
      gsap.set(gridLines, { scaleY: 0, opacity: 1, transformOrigin: 'top center' });
      gsap.set(counterWrap, { yPercent: 18, opacity: 0 });
      gsap.set(deckWrap, { opacity: 1 });
      gsap.set(deckCards, { opacity: 0, scale: 0.82 });
      gsap.set(heroShutter, {
        clipPath: startClip,
        y: 120,
        rotate: -3.5,
        scale: 0.86,
        opacity: 0,
      });
      gsap.set(heroImg, { scale: 1.22 });
      gsap.set(heroVignette, { opacity: 0.25 });
      if (countRef.current) countRef.current.textContent = '00';

      const counterState = { val: 0 };
      const tl = gsap.timeline({ onComplete: finishIntro });
      tlRef.current = tl;

      /* =====================================================================
         1. KINETIC GRID & ACCELERATING TABULAR COUNTER (0.0s -> 1.6s)
         ===================================================================== */
      tl.to(
        gridLines,
        {
          scaleY: 1,
          duration: 0.58,
          stagger: 0.05,
          ease: 'expo.out',
        },
        0
      );

      tl.to(
        counterWrap,
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.4,
          ease: 'expo.out',
        },
        0.04
      );

      tl.to(
        counterState,
        {
          val: 100,
          duration: 1.48,
          ease: 'power3.in',
          onUpdate: () => {
            if (countRef.current) {
              countRef.current.textContent = String(Math.round(counterState.val)).padStart(2, '0');
            }
          },
        },
        0.06
      );

      /* =====================================================================
         2. STAGGERED 3D PHOTO CARD STACK DEAL (0.2s -> 1.6s)
         ===================================================================== */
      deckCards.forEach((card, idx) => {
        const spec = DECK_CHOREOGRAPHY[idx] ?? DECK_CHOREOGRAPHY[0];
        tl.fromTo(
          card,
          {
            x: spec.fromX,
            y: spec.fromY,
            rotate: spec.fromRot,
            scale: 0.82,
            opacity: 0,
          },
          {
            x: 0,
            y: 0,
            rotate: spec.toRot,
            scale: 1,
            opacity: 1,
            duration: 0.52,
            ease: 'expo.out',
          },
          spec.at
        );
      });

      // Card 5 (Exact Hero Photo) locks atop the stacked deck
      tl.to(
        heroShutter,
        {
          y: 0,
          rotate: 0,
          scale: 1,
          opacity: 1,
          duration: 0.44,
          ease: 'expo.out',
        },
        1.26
      );

      /* =====================================================================
         3. CLIP-PATH APERTURE MORPH INTO PAGE 1 HERO (1.6s -> 2.75s)
         ===================================================================== */
      tl.to(
        counterWrap,
        {
          yPercent: -100,
          opacity: 0,
          duration: 0.34,
          ease: 'power3.in',
        },
        1.56
      );

      tl.to(
        gridLines,
        {
          scaleY: 0,
          opacity: 0,
          transformOrigin: 'bottom center',
          stagger: 0.03,
          duration: 0.3,
          ease: 'power2.in',
        },
        1.58
      );

      tl.set(deckWrap, { opacity: 0 }, 1.68);

      const morphStart = 1.65;
      const morphDuration = 0.95;
      const morphEnd = morphStart + morphDuration; // 2.60s

      tl.to(
        heroShutter,
        {
          clipPath: 'inset(0% 0% 0% 0% round 0px)',
          duration: morphDuration,
          ease: 'power4.inOut',
        },
        morphStart
      );

      // Counter-zoom inner Hero photograph to exact Page 1 initial `scale: 1.05`
      tl.to(
        heroImg,
        {
          scale: 1.05,
          duration: morphDuration,
          ease: 'power4.inOut',
        },
        morphStart
      );

      tl.to(
        heroVignette,
        {
          opacity: 1,
          duration: 0.72,
          ease: 'power2.out',
        },
        morphStart + 0.1
      );

      // Overlap Hero split-character headline & Navbar glide ("-=0.45")
      const overlapAt = morphEnd - 0.45; // 2.15s
      tl.call(fireReveal, null, overlapAt);
      tl.to(skipBtn, { opacity: 0, duration: 0.18, ease: 'power2.out' }, overlapAt);
      tl.to(backdrop, { opacity: 0, duration: 0.3, ease: 'power2.out' }, overlapAt);

      // Dissolve seamlessly onto matching live Hero surface underneath
      tl.to(root, { opacity: 0, duration: 0.24, ease: 'power1.out' }, morphEnd - 0.12);
    }, rootRef);

    return () => {
      tlRef.current?.kill();
      tlRef.current = null;
      ctx.revert();
    };
  }, [visible, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-variant={imageVariant}
      role="presentation"
      className="fixed inset-0 z-[95] overflow-hidden select-none"
    >
      {/* Solid #0A0A0B Stage Backdrop */}
      <div
        data-intro-backdrop
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[#0A0A0B]"
      />

      {/* Subtle Vertical Architectural Grid Lines */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10">
        {GRID_COLUMNS.map((pct) => (
          <span
            key={pct}
            data-intro-grid-line
            className="absolute top-0 bottom-0 w-px bg-white/[0.08] will-change-transform"
            style={{ left: `${pct}%` }}
          />
        ))}
      </div>

      {/* Centered Kinetic Photo Card Stack (Cards 1-4) */}
      <div
        data-intro-deck-wrap
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center"
      >
        {deckSpots.map((item, idx) => (
          <div
            key={item.id}
            data-intro-deck-card={idx}
            className="absolute aspect-[4/5] w-[min(74vw,300px)] overflow-hidden rounded-xl border border-white/15 bg-[#0A0A0B] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)] will-change-transform md:aspect-[16/10] md:w-[min(42vw,520px)]"
          >
            <img
              src={item.src}
              alt=""
              loading="eager"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover object-center"
            />
          </div>
        ))}
      </div>

      {/* Card 5 / Shared-Element Clip-Path Morph Shutter (Hero Sajek Sunrise) */}
      <div
        data-intro-hero-shutter
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden bg-[#0A0A0B] will-change-[clip-path,transform,opacity]"
      >
        <img
          data-intro-hero-img
          src={heroUrl}
          alt=""
          loading="eager"
          fetchPriority="high"
          decoding="sync"
          draggable={false}
          className="h-full w-full object-cover object-center will-change-transform"
        />

        {/* Obsidian Vignettes matched 1:1 with Page 1 Hero canvas */}
        <div data-intro-hero-vignette className="pointer-events-none absolute inset-0">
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
      </div>

      {/* Oversized Accelerating Tabular Counter + Archival Label */}
      <div
        data-intro-meta
        aria-hidden="true"
        className="pointer-events-none fixed bottom-6 left-6 z-40 overflow-hidden sm:bottom-9 sm:left-10"
      >
        <div data-intro-counter-inner className="flex items-baseline gap-4 text-white will-change-transform sm:gap-6">
          <span
            ref={countRef}
            data-intro-counter
            className="font-display leading-none font-bold tracking-[-0.04em] text-white tabular-nums"
            style={{ fontSize: 'clamp(3.2rem, 8vw, 6.2rem)' }}
          >
            00
          </span>
          <span className="font-mono text-[10px] font-medium tracking-[0.22em] text-stone-300 uppercase sm:text-[11px]">
            BANGLADESH · 48 PLACES
          </span>
        </div>
      </div>

      {/* Quiet Bottom-Right Skip Action */}
      <button
        type="button"
        data-intro-skip
        onClick={handleSkip}
        className="fixed right-6 bottom-6 z-50 rounded-lg px-3 py-1.5 font-mono text-[11px] font-medium tracking-[0.16em] text-white uppercase opacity-40 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:right-10 sm:bottom-9"
      >
        Skip
      </button>
    </div>
  );
}
