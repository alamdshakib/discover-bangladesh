import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getImageSrc } from '@utils';
import { IntroWebGLStage } from './IntroWebGLStage.jsx';

// 4 flanking destinations (Hills, Sea, Forest, Heritage) around the centered Sajek Valley Hero frame
const DESKTOP_FLANK_SPECS = [
  { id: 'nafakhum-waterfall', label: '01 · Hills', side: -1, ring: 2 },
  { id: 'coxs-bazar', label: '02 · Sea', side: -1, ring: 1 },
  { id: 'sundarbans', label: '03 · Forest', side: 1, ring: 1 },
  { id: 'paharpur-buddhist-vihara', label: '04 · Heritage', side: 1, ring: 2 },
];

const MOBILE_FLANK_SPECS = [
  { id: 'nafakhum-waterfall', label: '01 · Hills', side: -1, ring: 1 },
  { id: 'coxs-bazar', label: '02 · Sea', side: 1, ring: 1 },
];

const HERO_SPOT_ID = 'sajek-valley';

function resolveHeroUrl(spot) {
  if (!spot) return '';
  return spot.images?.gallery?.[1] ?? spot.images?.cover ?? '';
}

function getConstellationLayout(vw, vh) {
  const isMobile = vw < 768;

  if (isMobile) {
    const gap = 10;
    const centerW = Math.round(Math.min(vw * 0.34, 144));
    const centerH = Math.round(Math.min(centerW * 1.38, vh * 0.34));
    const flankW = Math.round(Math.min(vw * 0.24, 102));
    const flankH = Math.round(centerH * 0.88);
    const radius = 10;

    return {
      isMobile: true,
      center: { width: centerW, height: centerH, radius },
      flankPositions: [
        { x: -(centerW * 0.5 + gap + flankW * 0.5), width: flankW, height: flankH, radius },
        { x: centerW * 0.5 + gap + flankW * 0.5, width: flankW, height: flankH, radius },
      ],
    };
  }

  const gap = Math.round(Math.min(vw * 0.018, 22));
  const centerW = Math.round(Math.min(vw * 0.19, 248));
  const centerH = Math.round(Math.min(centerW * 1.32, vh * 0.44));
  const radius = 12;

  return {
    isMobile: false,
    center: { width: centerW, height: centerH, radius },
    flankPositions: [
      { x: -(centerW + gap) * 2, width: centerW, height: Math.round(centerH * 0.84), radius },
      { x: -(centerW + gap), width: centerW, height: Math.round(centerH * 0.92), radius },
      { x: centerW + gap, width: centerW, height: Math.round(centerH * 0.92), radius },
      { x: (centerW + gap) * 2, width: centerW, height: Math.round(centerH * 0.84), radius },
    ],
  };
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
 * Archival Constellation -> Three.js GLSL River-Silk Optical Expansion Intro (`z-[95]`, ~2.88s):
 * - Pre-Decode Gate: Awaits `document.fonts.ready` + CORS Hero texture + flanking photos (max 1000ms).
 * - Beat 1 (0.00s -> 1.25s): 5 archival frames (3 on `< 768px`) rise outward from center via vertical
 *   mask (`clip-path: inset(100% 0% 0% 0%) -> inset(0%)`) with subtle inner settle (`1.12 -> 1.0`),
 *   paired with quiet `বাংলাদেশ · VISUAL ARCHIVE`, center hairline rule, and `00 -> 100` counter.
 * - Beat 2 (1.22s -> 1.65s): Footer exhales while flanking frames glide outward and dissolve, leaving the
 *   center Sajek Hero frame poised in stillness.
 * - Beat 3 (1.55s -> 2.88s): Drives `IntroWebGLStage` uniforms (`uProgress: 0 -> 1`, `uWave: 0 -> 1 -> 0`)
 *   for a restrained liquid-glass optical swell & micro chromatic edge refraction settling at exact Hero scale
 *   `1.05` (with numeric-proxy CSS `clip-path` fallback if WebGL is unavailable), overlapping `Navbar` + Hero reveal.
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
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth || 1440 : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight || 900 : 900,
  }));
  const [stageMode, setStageMode] = useState('loading'); // 'loading' | 'webgl' | 'fallback'
  const [heroTextureImage, setHeroTextureImage] = useState(null);

  const rootRef = useRef(null);
  const tlRef = useRef(null);
  const countRef = useRef(null);
  const webglUniformsRef = useRef(null);
  const cancelledRef = useRef(false);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);
  const clearWillChangeRef = useRef(() => {});

  useScrollLock(visible && scrollLocked);

  useEffect(() => {
    const onResize = () => {
      setViewport({
        width: window.innerWidth || 1440,
        height: window.innerHeight || 900,
      });
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const layout = useMemo(
    () => getConstellationLayout(viewport.width, viewport.height),
    [viewport.width, viewport.height]
  );

  const { flankSpots, heroUrl, imageVariant } = useMemo(() => {
    const byId = Object.fromEntries(spotsData.map((s) => [s.id, s]));
    const variant = layout.isMobile ? 'card' : 'full';
    const specs = layout.isMobile ? MOBILE_FLANK_SPECS : DESKTOP_FLANK_SPECS;

    const flanks = specs
      .map((spec, idx) => {
        const spot = byId[spec.id];
        const pos = layout.flankPositions[idx];
        if (!spot || !pos) return null;
        return {
          ...spec,
          ...pos,
          src: getImageSrc(spot.images?.cover ?? '', 'card'),
        };
      })
      .filter(Boolean);

    const heroSpot = byId[HERO_SPOT_ID] ?? spotsData[0];
    const resolvedHero = getImageSrc(resolveHeroUrl(heroSpot), variant);

    return { flankSpots: flanks, heroUrl: resolvedHero, imageVariant: variant };
  }, [layout]);

  const fireReveal = useCallback(() => {
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    window.__dbIntroRevealed = true;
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

  // Hard 5.2s failsafe fuse guarantees scroll unlock & WebGL cleanup on stalled networks
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 5200);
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
      duration: 0.22,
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

  // Step 1: Pre-decode Guard (fonts + CORS Hero texture + 4 flanking photos, capped at 1000ms)
  useEffect(() => {
    if (!visible) return undefined;
    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return undefined;
    }

    let cancelled = false;
    let timeoutId = 0;
    let decodedHero = null;

    // Dedicated query key isolates CORS WebGL cache slot from non-CORS <img> in ReelCinemaStage
    const webglHeroUrl = heroUrl
      ? `${heroUrl}${heroUrl.includes('?') ? '&' : '?'}webgl_cors=1`
      : '';

    const fontsReady = document.fonts?.ready ? document.fonts.ready.catch(() => {}) : Promise.resolve();
    const heroPromise = decodeImage(webglHeroUrl, { cors: true, highPriority: true }).then((img) => {
      if (img && img.naturalWidth > 0) decodedHero = img;
      return img;
    });
    const flankPromises = flankSpots.map((item) => decodeImage(item.src, { cors: false }));

    const decodeAll = Promise.all([fontsReady, heroPromise, ...flankPromises]);
    const capPromise = new Promise((resolve) => {
      timeoutId = window.setTimeout(() => resolve('timeout'), 1000);
    });

    Promise.race([decodeAll, capPromise]).then(() => {
      window.clearTimeout(timeoutId);
      if (cancelled || exitedRef.current) return;

      if (decodedHero && decodedHero.naturalWidth > 0) {
        setHeroTextureImage(decodedHero);
        setStageMode('webgl');
      } else {
        setHeroTextureImage(null);
        setStageMode('fallback');
      }
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [visible, heroUrl, flankSpots, finishIntro]);

  // Step 2: Run 3-Beat Choreography once pre-decode resolves & stageMode mounts ('webgl' | 'fallback')
  useLayoutEffect(() => {
    if (!visible || !rootRef.current || stageMode === 'loading') return undefined;

    cancelledRef.current = false;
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

    let rafId = 0;

    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const backdrop = root.querySelector('[data-intro-backdrop]');
      const flanks = Array.from(root.querySelectorAll('[data-constellation-flank]'));
      const flankImgs = Array.from(root.querySelectorAll('[data-constellation-flank-img]'));
      const footer = root.querySelector('[data-constellation-footer]');
      const progressRule = root.querySelector('[data-constellation-progress]');
      const skipBtn = root.querySelector('[data-intro-skip]');
      const cssFallbackWrap = root.querySelector('[data-intro-css-fallback]');
      const cssFallbackImg = root.querySelector('[data-intro-css-fallback-img]');
      const cssFallbackVignette = root.querySelector('[data-intro-css-fallback-vignette]');

      const promotedLayers = [];
      const promote = (el, props) => {
        if (!el) return;
        el.style.willChange = props;
        promotedLayers.push(el);
      };

      const clearWillChange = () => {
        promotedLayers.forEach((el) => {
          if (el) el.style.willChange = 'auto';
        });
      };
      clearWillChangeRef.current = clearWillChange;

      promote(root, 'opacity');
      promote(footer, 'transform, opacity');
      promote(progressRule, 'transform');
      flanks.forEach((el) => promote(el, 'transform, clip-path, opacity'));
      flankImgs.forEach((el) => promote(el, 'transform'));
      if (cssFallbackWrap) promote(cssFallbackWrap, 'clip-path, opacity');
      if (cssFallbackImg) promote(cssFallbackImg, 'transform');

      const flankProxies = flanks.map((el, idx) => {
        const spec = flankSpots[idx] ?? { x: 0, side: 1, ring: 1 };
        const proxy = { top: 100 };
        const apply = () => {
          el.style.clipPath = proxy.top <= 0.05 ? 'none' : `inset(${proxy.top.toFixed(2)}% 0% 0% 0%)`;
        };
        apply();
        gsap.set(el, {
          xPercent: -50,
          yPercent: -50,
          x: spec.x,
          y: 0,
          scale: 1,
          opacity: 1,
          force3D: true,
        });
        return { el, spec, proxy, apply };
      });

      gsap.set(root, { opacity: 1 });
      gsap.set(backdrop, { opacity: 1 });
      gsap.set(flankImgs, { scale: 1.12, force3D: true });
      gsap.set(footer, { y: 8, opacity: 0, force3D: true });
      gsap.set(progressRule, { scaleX: 0, transformOrigin: 'left center', force3D: true });
      if (countRef.current) countRef.current.textContent = '00';

      // CSS clip-path fallback initial geometry (only mounted if stageMode === 'fallback')
      const vw = Math.max(1, viewport.width);
      const vh = Math.max(1, viewport.height);
      const baseTop = Math.max(4, ((vh - layout.center.height) * 0.5 / vh) * 100);
      const baseLeft = Math.max(4, ((vw - layout.center.width) * 0.5 / vw) * 100);
      const fallbackClip = {
        top: 100 - baseTop,
        right: baseLeft,
        bottom: baseTop,
        left: baseLeft,
        radius: layout.center.radius,
      };
      const applyFallbackClip = () => {
        if (!cssFallbackWrap) return;
        cssFallbackWrap.style.clipPath = `inset(${fallbackClip.top.toFixed(3)}% ${fallbackClip.right.toFixed(3)}% ${fallbackClip.bottom.toFixed(3)}% ${fallbackClip.left.toFixed(3)}% round ${fallbackClip.radius.toFixed(2)}px)`;
      };
      if (cssFallbackWrap) {
        applyFallbackClip();
        gsap.set(cssFallbackWrap, { opacity: 1 });
        if (cssFallbackImg) gsap.set(cssFallbackImg, { scale: 1.12, force3D: true });
        if (cssFallbackVignette) gsap.set(cssFallbackVignette, { opacity: 0.28 });
      }

      const startChoreography = () => {
        if (cancelledRef.current || exitedRef.current || !rootRef.current) return;

        // If WebGL renderer failed to mount, trigger clean CSS fallback swap
        if (stageMode === 'webgl' && !webglUniformsRef.current) {
          setStageMode('fallback');
          return;
        }

        ctx.add(() => {
          const uniforms = stageMode === 'webgl' ? webglUniformsRef.current : null;
          const counterState = { val: 0 };
          const tl = gsap.timeline({ onComplete: finishIntro });
          tlRef.current = tl;

          /* =================================================================
             BEAT 1 — EDITORIAL 5-FRAME CONSTELLATION (0.00s -> 1.25s)
             ================================================================= */
          if (uniforms) {
            tl.to(uniforms.uReveal, { value: 1, duration: 0.75, ease: 'power4.out' }, 0);
            tl.to(uniforms.uScale, { value: 1.0, duration: 0.9, ease: 'power2.out' }, 0);
          } else if (cssFallbackWrap) {
            tl.to(
              fallbackClip,
              {
                top: baseTop,
                duration: 0.75,
                ease: 'power4.out',
                onUpdate: applyFallbackClip,
              },
              0
            );
            if (cssFallbackImg) {
              tl.to(cssFallbackImg, { scale: 1.0, duration: 0.9, ease: 'power2.out', force3D: true }, 0);
            }
          }

          flankProxies.forEach(({ proxy, apply, spec }, idx) => {
            const delay = spec.ring * 0.06;
            tl.to(
              proxy,
              {
                top: 0,
                duration: 0.75,
                ease: 'power4.out',
                onUpdate: apply,
              },
              delay
            );
            if (flankImgs[idx]) {
              tl.to(
                flankImgs[idx],
                {
                  scale: 1.0,
                  duration: 0.9,
                  ease: 'power2.out',
                  force3D: true,
                },
                delay
              );
            }
          });

          tl.to(footer, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', force3D: true }, 0.04);
          tl.to(progressRule, { scaleX: 1, duration: 1.2, ease: 'power2.inOut', force3D: true }, 0.05);
          tl.to(
            counterState,
            {
              val: 100,
              duration: 1.2,
              ease: 'power2.inOut',
              onUpdate: () => {
                if (countRef.current) {
                  countRef.current.textContent = String(Math.round(counterState.val)).padStart(2, '0');
                }
              },
            },
            0.05
          );

          /* =================================================================
             BEAT 2 — CONSTELLATION SCATTER (1.22s -> 1.65s)
             ================================================================= */
          tl.to(footer, { y: 12, opacity: 0, duration: 0.3, ease: 'power2.in', force3D: true }, 1.22);
          tl.to(skipBtn, { opacity: 0, duration: 0.22, ease: 'power2.out' }, 1.26);

          flankProxies.forEach(({ el, spec }) => {
            tl.to(
              el,
              {
                x: spec.x + spec.side * 60,
                scale: 0.92,
                opacity: 0,
                duration: 0.45,
                ease: 'power3.inOut',
                force3D: true,
              },
              1.22 + (spec.ring - 1) * 0.04
            );
          });

          /* =================================================================
             BEAT 3 — WEBGL RIVER-SILK OPTICAL EXPANSION INTO HERO (1.55s -> 2.88s)
             ================================================================= */
          const expandStart = 1.55;
          const expandDuration = 1.15;
          const expandEnd = expandStart + expandDuration; // 2.70s

          if (uniforms) {
            tl.to(
              uniforms.uProgress,
              {
                value: 1,
                duration: expandDuration,
                ease: 'power4.inOut',
              },
              expandStart
            );
            tl.to(
              uniforms.uWave,
              {
                value: 1,
                duration: 0.5,
                ease: 'power2.out',
              },
              expandStart
            );
            tl.to(
              uniforms.uWave,
              {
                value: 0,
                duration: 0.65,
                ease: 'power3.out',
              },
              expandStart + 0.5
            );
            tl.to(
              uniforms.uScale,
              {
                value: 1.05,
                duration: expandDuration,
                ease: 'power4.inOut',
              },
              expandStart
            );
            tl.to(
              uniforms.uVignette,
              {
                value: 1,
                duration: 0.85,
                ease: 'power2.out',
              },
              expandStart + 0.1
            );
          } else if (cssFallbackWrap) {
            tl.to(
              fallbackClip,
              {
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                radius: 0,
                duration: expandDuration,
                ease: 'power4.inOut',
                onUpdate: applyFallbackClip,
              },
              expandStart
            );
            if (cssFallbackImg) {
              tl.to(
                cssFallbackImg,
                { scale: 1.05, duration: expandDuration, ease: 'power4.inOut', force3D: true },
                expandStart
              );
            }
            if (cssFallbackVignette) {
              tl.to(cssFallbackVignette, { opacity: 1, duration: 0.85, ease: 'power2.out' }, expandStart + 0.1);
            }
          }

          // Momentum handoff ("-=0.45") as optical wave settles -> Navbar + Discover Bangladesh arrival
          const overlapAt = expandEnd - 0.45; // 2.25s
          tl.call(fireReveal, null, overlapAt);
          tl.to(backdrop, { opacity: 0, duration: 0.25, ease: 'power2.out' }, overlapAt);

          // Zero-blink final cross-dissolve once uProgress == 1.0 & uWave == 0.0
          tl.to(root, { opacity: 0, duration: 0.2, ease: 'power1.out' }, 2.68);
        });
      };

      rafId = window.requestAnimationFrame(startChoreography);
    }, rootRef);

    return () => {
      cancelledRef.current = true;
      window.cancelAnimationFrame(rafId);
      tlRef.current?.kill();
      tlRef.current = null;
      clearWillChangeRef.current();
      ctx.revert();
    };
  }, [visible, stageMode, layout, viewport.width, viewport.height, flankSpots, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-intro-mode={stageMode}
      data-variant={imageVariant}
      role="presentation"
      className="fixed inset-0 z-[95] overflow-hidden bg-[#07080A] select-none"
    >
      {/* Pure #07080A Obsidian Stage */}
      <div
        data-intro-backdrop
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 bg-[#07080A]"
      />

      {/* Archival Constellation Flanking Frames (4 desktop / 2 mobile) */}
      <div
        data-constellation-stage
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
      >
        {flankSpots.map((item, idx) => (
          <div
            key={item.id}
            data-constellation-flank={idx}
            className="absolute top-1/2 left-1/2 overflow-hidden border border-white/15 bg-[#0B0C0E] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]"
            style={{
              width: `${item.width}px`,
              height: `${item.height}px`,
              borderRadius: `${item.radius}px`,
            }}
          >
            <img
              data-constellation-flank-img={idx}
              src={item.src}
              alt=""
              loading="eager"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover object-center"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(7, 8, 10, 0.16) 0%, rgba(7, 8, 10, 0.34) 100%)',
              }}
            />
          </div>
        ))}
      </div>

      {/* Center Hero Stage: Three.js GLSL River-Silk Optical Expansion OR clean CSS clip-path fallback */}
      {stageMode === 'webgl' && heroTextureImage && (
        <IntroWebGLStage
          heroImage={heroTextureImage}
          cardSize={layout.center}
          uniformsRef={webglUniformsRef}
          onFallback={() => setStageMode('fallback')}
        />
      )}

      {stageMode === 'fallback' && (
        <div
          data-intro-css-fallback
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[25] overflow-hidden bg-[#0A0A0B]"
        >
          <div className="pointer-events-none absolute inset-0 md:-inset-4">
            <img
              data-intro-css-fallback-img
              src={heroUrl}
              alt=""
              loading="eager"
              fetchPriority="high"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover object-center"
            />
            <div data-intro-css-fallback-vignette className="pointer-events-none absolute inset-0">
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
        </div>
      )}

      {/* Quiet Editorial Footer Bar */}
      <div
        data-constellation-footer
        aria-hidden="true"
        className="pointer-events-none fixed right-20 bottom-5 left-5 z-40 flex items-center gap-4 border-t border-white/[0.08] pt-3.5 sm:right-28 sm:bottom-7 sm:left-10 sm:gap-7 sm:pt-4"
      >
        <div className="flex shrink-0 items-center gap-2.5 text-stone-300">
          <span
            className="pb-0.5 text-xs leading-[1.3] font-medium text-white/90 sm:text-sm"
            style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
          >
            বাংলাদেশ
          </span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span className="font-mono text-[10px] font-medium tracking-[0.22em] text-stone-300 uppercase sm:text-[11px]">
            VISUAL ARCHIVE
          </span>
        </div>

        <div className="relative h-px flex-1 overflow-hidden bg-white/15">
          <div data-constellation-progress className="h-full w-full origin-left bg-white/90" />
        </div>

        <span
          ref={countRef}
          data-constellation-counter
          className="min-w-[2.4ch] shrink-0 text-right font-mono text-[11px] font-medium tracking-[0.18em] text-stone-200 tabular-nums sm:text-xs"
        >
          00
        </span>
      </div>

      {/* Quiet Bottom-Right Skip Action */}
      <button
        type="button"
        data-intro-skip
        onClick={handleSkip}
        className="fixed right-5 bottom-5 z-50 rounded-md px-2.5 py-1.5 font-mono text-[10px] font-medium tracking-[0.18em] text-white uppercase opacity-45 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:right-10 sm:bottom-7 sm:text-[11px]"
      >
        Skip
      </button>
    </div>
  );
}
