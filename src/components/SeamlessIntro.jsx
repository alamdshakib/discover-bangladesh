import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getImageSrc } from '@utils';
import { IntroTunnel3D } from './IntroTunnel3D.jsx';

const HERO_SPOT_ID = 'sajek-valley';

const CORRIDOR_SPOT_SPECS = [
  { id: 'nafakhum-waterfall', label: '01 · Hills' },
  { id: 'coxs-bazar', label: '02 · Sea' },
  { id: 'sundarbans', label: '03 · Forest' },
  { id: 'paharpur-buddhist-vihara', label: '04 · Heritage' },
  { id: 'sreemangal-tea-gardens', label: '05 · Tea Gardens' },
];

const ZONE_CUES = [
  { label: 'HILLS', at: 0.48 },
  { label: 'SEA', at: 0.94 },
  { label: 'FOREST', at: 1.4 },
  { label: 'HERITAGE', at: 1.82 },
];

function resolveHeroUrl(spot) {
  if (!spot) return '';
  return spot.images?.gallery?.[1] ?? spot.images?.cover ?? '';
}

function withCorsQuery(url) {
  if (!url) return '';
  return `${url}${url.includes('?') ? '&' : '?'}webgl_cors=1`;
}

function decodeImage(src, { cors = false, highPriority = false } = {}) {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    if (highPriority) img.fetchPriority = 'high';

    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      img.onload = null;
      img.onerror = null;
      resolve(ok && img.naturalWidth > 0 ? img : null);
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode()
          .then(() => done(true))
          .catch(() => done(img.naturalWidth > 0));
      } else {
        done(true);
      }
    };
    img.onerror = () => done(false);
    img.src = src;

    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img.decode()
          .then(() => done(true))
          .catch(() => done(true));
      } else {
        done(true);
      }
    }
  });
}

/**
 * 3D Three.js Z-Axis Photographic Camera Flight Intro (`z-[95]`, ~3.0s):
 * - Preload Guard: Awaits `document.fonts.ready` + CORS Hero texture + 5 corridor photos (max 1000ms).
 * - Beat 1 (0.00s -> 0.55s): Depth reveal from #060709 + minimal `বাংলাদেশ · VISUAL ATLAS` telemetry HUD.
 * - Beat 2 (0.25s -> 2.35s): Heavy S-curve camera flight (`cameraZ: 3.0 -> -28.0`) past 5 suspended
 *   velocity-bent planes with zone cues (`HILLS` -> `SEA` -> `FOREST` -> `HERITAGE`), exhaling cleanly before dock.
 * - Beat 3 (2.20s -> 3.00s): Flush dock into exact Page 1 Hero crop/vignette, firing `db:intro-reveal`
 *   (`Navbar` + Hero split chars), dissolving cleanly and immediately disposing WebGL resources.
 */
export function SeamlessIntro() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    const shouldPlay = !window.matchMedia(MEDIA.reduceMotion).matches;
    window.__dbIntroState = shouldPlay ? 'playing' : 'done';
    // Hold ReelCinemaStage resting scale (1.04) directly so the 3D Hero plane docks flush
    window.__dbIntroParting = true;
    window.__dbIntroRevealed = !shouldPlay;
    window.__dbIntroDone = !shouldPlay;
    return shouldPlay;
  });
  const [scrollLocked, setScrollLocked] = useState(true);
  const [stageMode, setStageMode] = useState('loading'); // 'loading' | 'webgl' | 'fallback'
  const [heroImage, setHeroImage] = useState(null);
  const [corridorItems, setCorridorItems] = useState([]);

  const rootRef = useRef(null);
  const tlRef = useRef(null);
  const countRef = useRef(null);
  const zoneRef = useRef(null);
  const rigRef = useRef({
    cameraZ: 3.0,
    velocity: 0,
    masterOpacity: 0,
    heroVignette: 0.25,
    dockLock: 0,
    driftWeight: 1,
  });
  const cancelledRef = useRef(false);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);
  const clearWillChangeRef = useRef(() => {});

  useScrollLock(visible && scrollLocked);

  const { heroUrl, heroFallbackUrl, corridorUrls } = useMemo(() => {
    const byId = Object.fromEntries(spotsData.map((s) => [s.id, s]));
    const heroSpot = byId[HERO_SPOT_ID] ?? spotsData[0];
    const variant =
      typeof window !== 'undefined' && (window.innerWidth || 1440) < 768 ? 'card' : 'full';
    const rawHero = getImageSrc(resolveHeroUrl(heroSpot), variant);

    const corridor = CORRIDOR_SPOT_SPECS.map((spec) => {
      const sp = byId[spec.id];
      if (!sp) return null;
      return {
        ...spec,
        url: withCorsQuery(getImageSrc(sp.images?.cover ?? '', 'card')),
      };
    }).filter(Boolean);

    return {
      heroUrl: withCorsQuery(rawHero),
      heroFallbackUrl: rawHero,
      corridorUrls: corridor,
    };
  }, []);

  const fireReveal = useCallback(() => {
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    window.__dbIntroParting = true;
    window.__dbIntroRevealed = true;
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('db:intro-part'));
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
    cancelledRef.current = true;
    clearWillChangeRef.current();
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

  // Hard 5.4s failsafe guarantees scroll unlock & WebGL disposal on stalled networks
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 5400);
    return () => {
      window.clearTimeout(failsafeId);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, [visible, finishIntro]);

  const handleSkip = useCallback(() => {
    if (exitedRef.current) return;
    cancelledRef.current = true;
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
      force3D: true,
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

  // Step 1: Preload & CORS Decode Guard (Hero + 5 corridor photos + fonts, max 1000ms)
  useEffect(() => {
    if (!visible) return undefined;
    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return undefined;
    }

    let cancelled = false;
    let timeoutId = 0;
    let decodedHero = null;
    const decodedCorridor = new Array(corridorUrls.length).fill(null);

    const fontsReady = document.fonts?.ready
      ? document.fonts.ready.catch(() => {})
      : Promise.resolve();

    const heroPromise = decodeImage(heroUrl, { cors: true, highPriority: true }).then((img) => {
      if (img && img.naturalWidth > 0) decodedHero = img;
      return img;
    });

    const corridorPromises = corridorUrls.map((item, idx) =>
      decodeImage(item.url, { cors: true }).then((img) => {
        if (img && img.naturalWidth > 0) decodedCorridor[idx] = { ...item, img };
        return img;
      })
    );

    const capPromise = new Promise((resolve) => {
      timeoutId = window.setTimeout(resolve, 1000);
    });

    Promise.race([Promise.all([fontsReady, heroPromise, ...corridorPromises]), capPromise]).then(() => {
      window.clearTimeout(timeoutId);
      if (cancelled || exitedRef.current) return;

      if (decodedHero && decodedHero.naturalWidth > 0) {
        setHeroImage(decodedHero);
        setCorridorItems(decodedCorridor.filter(Boolean));
        setStageMode('webgl');
      } else {
        setHeroImage(null);
        setCorridorItems([]);
        setStageMode('fallback');
      }
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [visible, heroUrl, corridorUrls, finishIntro]);

  // Step 2: Synchronized 3-Beat Master Timeline (~3.0s)
  useLayoutEffect(() => {
    if (!visible || !rootRef.current || stageMode === 'loading') return undefined;

    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return undefined;
    }

    cancelledRef.current = false;
    exitedRef.current = false;
    revealFiredRef.current = false;
    handoffFiredRef.current = false;
    window.__dbIntroState = 'playing';
    window.__dbIntroParting = true;
    window.__dbIntroRevealed = false;
    window.__dbIntroDone = false;

    rigRef.current = {
      cameraZ: 3.0,
      velocity: 0,
      masterOpacity: 0,
      heroVignette: 0.25,
      dockLock: 0,
      driftWeight: 1,
    };

    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const hud = root.querySelector('[data-intro-hud]');
      const progressRule = root.querySelector('[data-intro-progress]');
      const skipBtn = root.querySelector('[data-intro-skip]');
      const zoneEl = zoneRef.current;
      const counterEl = countRef.current;
      const fallbackFrame = root.querySelector('[data-intro-fallback-frame]');
      const fallbackImg = root.querySelector('[data-intro-fallback-img]');

      const promoted = [root, hud, progressRule, zoneEl, fallbackFrame, fallbackImg].filter(Boolean);
      promoted.forEach((el) => {
        el.style.willChange = 'transform, opacity';
      });
      clearWillChangeRef.current = () => {
        promoted.forEach((el) => {
          if (el) el.style.willChange = 'auto';
        });
      };

      gsap.set(root, { opacity: 1 });
      gsap.set(hud, { y: 12, opacity: 0, force3D: true });
      gsap.set(progressRule, { scaleX: 0, transformOrigin: 'left center', force3D: true });
      if (zoneEl) gsap.set(zoneEl, { y: 6, opacity: 0, force3D: true });
      if (counterEl) counterEl.textContent = '00';
      if (fallbackFrame) gsap.set(fallbackFrame, { scale: 0.68, opacity: 0, force3D: true });
      if (fallbackImg) gsap.set(fallbackImg, { scale: 1.12, force3D: true });

      const rig = rigRef.current;
      const counterState = { val: 0 };
      const tl = gsap.timeline({ onComplete: finishIntro });
      tlRef.current = tl;

      /* BEAT 1 — Ignition & Depth Reveal (0.00s -> 0.55s) */
      tl.to(rig, { masterOpacity: 1, duration: 0.55, ease: 'power2.out' }, 0);
      tl.to(hud, { y: 0, opacity: 1, duration: 0.44, ease: 'power3.out', force3D: true }, 0.06);

      if (fallbackFrame) {
        tl.to(fallbackFrame, { opacity: 1, duration: 0.5, ease: 'power2.out', force3D: true }, 0);
      }

      /* BEAT 2 — 3D Z-Axis Camera Flight (0.25s -> 2.35s) */
      tl.to(
        rig,
        {
          cameraZ: -28.0,
          duration: 2.1,
          ease: 'power3.inOut',
        },
        0.25
      );

      tl.to(rig, { velocity: 1, duration: 0.9, ease: 'power2.inOut' }, 0.35);
      tl.to(rig, { velocity: 0, duration: 1.0, ease: 'power3.out' }, 1.25);

      tl.to(rig, { driftWeight: 0, duration: 0.55, ease: 'power3.out' }, 1.75);
      tl.to(rig, { heroVignette: 1.0, duration: 0.67, ease: 'power2.out' }, 1.65);
      tl.to(rig, { dockLock: 1.0, duration: 0.42, ease: 'power2.out' }, 1.9);

      if (fallbackFrame) {
        tl.to(fallbackFrame, { scale: 1.0, duration: 2.1, ease: 'power3.inOut', force3D: true }, 0.25);
      }
      if (fallbackImg) {
        tl.to(fallbackImg, { scale: 1.04, duration: 2.1, ease: 'power3.inOut', force3D: true }, 0.25);
      }

      tl.to(progressRule, { scaleX: 1, duration: 2.22, ease: 'power2.inOut', force3D: true }, 0.08);
      tl.to(
        counterState,
        {
          val: 100,
          duration: 2.22,
          ease: 'power2.inOut',
          onUpdate: () => {
            if (counterEl) {
              counterEl.textContent = String(Math.round(counterState.val)).padStart(2, '0');
            }
          },
        },
        0.08
      );

      // Quiet chapter zone flashes as camera passes each depth plane
      if (zoneEl) {
        ZONE_CUES.forEach((cue, idx) => {
          const isLast = idx === ZONE_CUES.length - 1;
          tl.call(
            () => {
              if (zoneEl) zoneEl.textContent = cue.label;
            },
            null,
            cue.at
          );
          tl.fromTo(
            zoneEl,
            { y: 6, opacity: 0 },
            { y: 0, opacity: 0.82, duration: 0.16, ease: 'power2.out', force3D: true },
            cue.at
          );
          if (!isLast) {
            tl.to(
              zoneEl,
              { y: -5, opacity: 0, duration: 0.14, ease: 'power2.in', force3D: true },
              cue.at + 0.28
            );
          }
        });
      }

      // Softly exhale HUD right before flush Hero dock
      tl.to(
        [hud, zoneEl].filter(Boolean),
        { y: 10, opacity: 0, duration: 0.3, ease: 'power2.in', force3D: true },
        2.05
      );
      tl.to(skipBtn, { opacity: 0, duration: 0.24, ease: 'power2.out' }, 2.08);

      /* BEAT 3 — Seamless Hero Lock & Momentum Handoff (2.20s -> 3.00s) */
      tl.call(fireReveal, null, 2.3);
      tl.to(root, { opacity: 0, duration: 0.24, ease: 'power1.out', force3D: true }, 2.74);
    }, rootRef);

    return () => {
      cancelledRef.current = true;
      tlRef.current?.kill();
      tlRef.current = null;
      clearWillChangeRef.current();
      ctx.revert();
    };
  }, [visible, stageMode, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-intro-mode={stageMode}
      role="presentation"
      className="fixed inset-0 z-[95] overflow-hidden bg-[#060709] select-none"
    >
      {/* 3D WebGL Camera Flight Stage OR clean CSS Z-depth fallback */}
      {stageMode === 'webgl' && heroImage && (
        <IntroTunnel3D
          heroImage={heroImage}
          corridorItems={corridorItems}
          rigRef={rigRef}
          onFallback={() => setStageMode('fallback')}
        />
      )}

      {stageMode === 'fallback' && (
        <div
          data-intro-fallback-frame
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 overflow-hidden bg-[#060709]"
        >
          <div className="pointer-events-none absolute inset-0 md:-inset-4">
            <img
              data-intro-fallback-img
              src={heroFallbackUrl}
              alt=""
              loading="eager"
              fetchPriority="high"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover object-center"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(10, 10, 11, 0.56) 0%, rgba(10, 10, 11, 0.16) 38%, rgba(10, 10, 11, 0.34) 70%, rgba(10, 10, 11, 0.88) 100%)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(10, 10, 11, 0) 34%, rgba(10, 10, 11, 0.64) 100%)',
              }}
            />
          </div>
        </div>
      )}

      {/* Quiet Bottom-Center Zone Label */}
      <div className="pointer-events-none fixed inset-x-0 bottom-16 z-30 flex justify-center sm:bottom-20">
        <span
          ref={zoneRef}
          data-intro-zone
          className="font-mono text-[10px] font-medium tracking-[0.28em] text-[#FAF9F6]/80 uppercase opacity-0 sm:text-[11px]"
        >
          HILLS
        </span>
      </div>

      {/* Quiet Editorial HUD Telemetry Bar */}
      <div
        data-intro-hud
        className="pointer-events-none fixed right-20 bottom-5 left-5 z-30 flex items-center gap-4 border-t border-white/[0.09] pt-3.5 sm:right-28 sm:bottom-7 sm:left-10 sm:gap-7 sm:pt-4"
      >
        <div className="flex shrink-0 items-center gap-2.5 text-stone-300">
          <span
            data-intro-bengali
            className="pb-0.5 text-xs leading-[1.35] font-medium text-[#FAF9F6]/90 sm:text-sm"
            style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
          >
            বাংলাদেশ
          </span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span className="font-mono text-[10px] font-medium tracking-[0.22em] text-stone-300 uppercase sm:text-[11px]">
            VISUAL ATLAS
          </span>
        </div>

        <div className="relative h-px flex-1 overflow-hidden bg-white/15">
          <div data-intro-progress className="h-full w-full origin-left bg-[#FAF9F6]/90" />
        </div>

        <span
          ref={countRef}
          data-intro-counter
          className="min-w-[2.6ch] shrink-0 text-right font-mono text-[11px] font-medium tracking-[0.18em] text-stone-200 tabular-nums sm:text-xs"
        >
          00
        </span>
      </div>

      {/* Quiet Bottom-Right Skip Action */}
      <button
        type="button"
        data-intro-skip
        onClick={handleSkip}
        className="fixed right-5 bottom-5 z-40 rounded-md px-2.5 py-1.5 font-mono text-[10px] font-medium tracking-[0.18em] text-white uppercase opacity-45 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:right-10 sm:bottom-7 sm:text-[11px]"
      >
        Skip
      </button>
    </div>
  );
}
