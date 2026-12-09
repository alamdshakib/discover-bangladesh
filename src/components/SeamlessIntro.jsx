import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { spotsData } from '@data';
import { useScrollLock } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, getLenis } from '@animations';
import { getImageSrc } from '@utils';
import bangladeshDivisions from '../data/bangladeshDivisions.json';
import { BrandLogoMark } from './BrandLogoMark.jsx';

const HERO_SPOT_ID = 'sajek-valley';
const DHAKA_GEO_ANCHOR = [90.25, 24.1];

function resolveHeroUrl(spot) {
  if (!spot) return '';
  return spot.images?.gallery?.[1] ?? spot.images?.cover ?? '';
}

function decodeImage(src, { highPriority = false } = {}) {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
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
 * Extracts only the outer national boundary & coastline of Bangladesh from the
 * 8-division GeoJSON FeatureCollection by canceling shared interior borders.
 */
function buildExteriorMultiLine(featureCollection) {
  const quantize = (pt) => `${pt[0].toFixed(4)},${pt[1].toFixed(4)}`;
  const coordLookup = new Map();
  const edgeCounts = new Map();

  const ingestRing = (ring) => {
    for (let i = 0; i < ring.length - 1; i += 1) {
      const pA = ring[i];
      const pB = ring[i + 1];
      const kA = quantize(pA);
      const kB = quantize(pB);
      if (kA === kB) continue;

      if (!coordLookup.has(kA)) coordLookup.set(kA, pA);
      if (!coordLookup.has(kB)) coordLookup.set(kB, pB);

      const undirectedKey = kA < kB ? `${kA}|${kB}` : `${kB}|${kA}`;
      const prev = edgeCounts.get(undirectedKey);
      if (prev) {
        prev.count += 1;
      } else {
        edgeCounts.set(undirectedKey, { a: kA, b: kB, count: 1 });
      }
    }
  };

  for (const feature of featureCollection.features || []) {
    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      geom.coordinates.forEach(ingestRing);
    } else if (geom.type === 'MultiPolygon') {
      geom.coordinates.forEach((poly) => poly.forEach(ingestRing));
    }
  }

  const adj = new Map();
  const exteriorEdges = [];
  let edgeId = 0;

  for (const entry of edgeCounts.values()) {
    if (entry.count !== 1) continue;
    const id = edgeId++;
    exteriorEdges.push({ id, a: entry.a, b: entry.b });
    if (!adj.has(entry.a)) adj.set(entry.a, []);
    if (!adj.has(entry.b)) adj.set(entry.b, []);
    adj.get(entry.a).push({ to: entry.b, id });
    adj.get(entry.b).push({ to: entry.a, id });
  }

  const used = new Uint8Array(exteriorEdges.length);
  const chains = [];

  const traceFrom = (startKey) => {
    const firstHop = (adj.get(startKey) || []).find((n) => !used[n.id]);
    if (!firstHop) return null;
    used[firstHop.id] = 1;

    const keys = [startKey, firstHop.to];
    let curr = firstHop.to;
    while (curr !== startKey) {
      const next = (adj.get(curr) || []).find((n) => !used[n.id]);
      if (!next) break;
      used[next.id] = 1;
      keys.push(next.to);
      curr = next.to;
    }
    return keys.map((k) => coordLookup.get(k));
  };

  // Prefer open endpoints first (if any), then closed rings
  for (const [node, neighbors] of adj.entries()) {
    if (neighbors.length % 2 === 1) {
      const chain = traceFrom(node);
      if (chain && chain.length > 1) chains.push(chain);
    }
  }

  for (const edge of exteriorEdges) {
    if (used[edge.id]) continue;
    const chain = traceFrom(edge.a);
    if (chain && chain.length > 1) chains.push(chain);
  }

  // Draw the primary mainland border first, followed by coastal islands
  chains.sort((a, b) => b.length - a.length);

  return {
    type: 'MultiLineString',
    coordinates: chains,
  };
}

const EXTERIOR_BORDER = buildExteriorMultiLine(bangladeshDivisions);

/**
 * 3.0-second Real Bangladesh Map + Custom Logo -> Living Portal Intro (`z-[95]`):
 * - Beat 1 (0.00s -> 1.10s): Architectural crosshairs draw outward + real GeoJSON Bangladesh outer
 *   contour traces cleanly (`strokeDashoffset`), paired with quiet `00` -> `100` telemetry.
 * - Beat 2 (1.00s -> 2.05s): Exact Hero photograph illuminates inside Bangladesh's real border while
 *   `BrandLogoMark` + `DISCOVER BANGLADESH` / `বাংলাদেশ` lockup rises from masked baselines.
 * - Beat 3 (2.05s -> 3.05s): Lockup exhales cleanly; SVG portal window scales `1 -> ~28` around
 *   Bangladesh's solid central delta interior while keeping the Hero image crisp at exact `1.04` scale,
 *   triggering Navbar + Hero arrival cleanly (`"-=0.45"`) before dissolving seamlessly into Page 1.
 */
export function SeamlessIntro() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    const shouldPlay = !window.matchMedia(MEDIA.reduceMotion).matches;
    window.__dbIntroState = shouldPlay ? 'playing' : 'done';
    // Keep Page 1 Hero resting cleanly at exact `1.04` scale so the unscaled portal photo aligns 1:1
    window.__dbIntroParting = true;
    window.__dbIntroRevealed = !shouldPlay;
    window.__dbIntroDone = !shouldPlay;
    return shouldPlay;
  });
  const [scrollLocked, setScrollLocked] = useState(true);
  const [readyToPlay, setReadyToPlay] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth || 1440 : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight || 900 : 900,
  }));

  const rootRef = useRef(null);
  const tlRef = useRef(null);
  const cancelledRef = useRef(false);
  const revealFiredRef = useRef(false);
  const handoffFiredRef = useRef(false);
  const exitedRef = useRef(false);
  const clearWillChangeRef = useRef(() => {});

  useScrollLock(visible && scrollLocked);

  useEffect(() => {
    if (!visible) return undefined;
    let rafId = 0;
    const updateSize = () => {
      rafId = 0;
      setViewport((prev) => {
        const nextW = window.innerWidth || prev.w;
        const nextH = window.innerHeight || prev.h;
        if (prev.w === nextW && prev.h === nextH) return prev;
        return { w: nextW, h: nextH };
      });
    };
    const onResize = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(updateSize);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [visible]);

  const heroUrl = useMemo(() => {
    const heroSpot = spotsData.find((s) => s.id === HERO_SPOT_ID) ?? spotsData[0];
    const variant = viewport.w < 768 ? 'card' : 'full';
    return getImageSrc(resolveHeroUrl(heroSpot), variant);
  }, [viewport.w]);

  const mapGeometry = useMemo(() => {
    const vw = Math.max(viewport.w, 320);
    const vh = Math.max(viewport.h, 480);
    const isDesktop = vw >= 768;

    const mapH = isDesktop
      ? Math.min(Math.max(270, Math.round(vh * 0.43)), 470)
      : Math.min(Math.max(220, Math.round(vh * 0.36)), 320);
    const mapW = Math.round(mapH * 0.8);
    const x0 = Math.round((vw - mapW) / 2);
    const y0 = Math.round(vh * (isDesktop ? 0.12 : 0.125));

    const projection = geoMercator().fitExtent(
      [
        [x0, y0],
        [x0 + mapW, y0 + mapH],
      ],
      bangladeshDivisions
    );
    const pathGen = geoPath(projection);

    const fillPathD = pathGen(bangladeshDivisions) || '';
    const outlinePathD = pathGen(EXTERIOR_BORDER) || '';
    const projectedAnchor = projection(DHAKA_GEO_ANCHOR) || [vw / 2, y0 + mapH * 0.5];
    const anchorX = Number(projectedAnchor[0].toFixed(1));
    const anchorY = Number(projectedAnchor[1].toFixed(1));

    // Scale >= 22x so central Bangladesh landmass clears all four corners of 1440x900 & 1920x1080
    const cornerRadius = Math.hypot(vw, vh);
    const portalScaleTarget = Math.max(26, Math.ceil(cornerRadius / Math.max(mapW * 0.11, 36)));

    return {
      vw,
      vh,
      x0,
      y0,
      mapW,
      mapH,
      centerY: Math.round(y0 + mapH / 2),
      lockupTop: Math.round(y0 + mapH + (isDesktop ? 28 : 20)),
      fillPathD,
      outlinePathD,
      anchorX,
      anchorY,
      portalScaleTarget,
    };
  }, [viewport.w, viewport.h]);

  const fireReveal = useCallback(() => {
    window.__dbIntroParting = true;
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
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
    const onReplay = () => {
      if (window.matchMedia(MEDIA.reduceMotion).matches) return;
      tlRef.current?.kill();
      tlRef.current = null;
      cancelledRef.current = false;
      exitedRef.current = false;
      revealFiredRef.current = false;
      handoffFiredRef.current = false;

      window.__dbIntroState = 'playing';
      window.__dbIntroParting = true;
      window.__dbIntroRevealed = false;
      window.__dbIntroDone = false;

      setScrollLocked(true);
      setReadyToPlay(true);
      setVisible(true);
      setReplayNonce((n) => n + 1);
    };

    window.addEventListener('db:intro-replay', onReplay);
    return () => window.removeEventListener('db:intro-replay', onReplay);
  }, []);

  useEffect(() => {
    if (!visible) {
      fireHandoff();
    }
  }, [visible, fireHandoff]);

  // Hard 5.6s failsafe guarantees Lenis unlock on stalled networks
  useEffect(() => {
    if (!visible) return undefined;
    const failsafeId = window.setTimeout(finishIntro, 5600);
    return () => {
      window.clearTimeout(failsafeId);
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, [visible, replayNonce, finishIntro]);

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
      duration: 0.32,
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

  // Preload Guard: fonts + exact Page 1 Hero photo (capped cleanly at 900ms)
  useEffect(() => {
    if (!visible) return undefined;
    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      finishIntro();
      return undefined;
    }

    let cancelled = false;
    let timeoutId = 0;

    const fontsReady = document.fonts?.ready
      ? document.fonts.ready.catch(() => {})
      : Promise.resolve();
    const heroReady = decodeImage(heroUrl, { highPriority: true });
    const capPromise = new Promise((resolve) => {
      timeoutId = window.setTimeout(resolve, 900);
    });

    Promise.race([Promise.all([fontsReady, heroReady]), capPromise]).then(() => {
      window.clearTimeout(timeoutId);
      if (cancelled || exitedRef.current) return;
      setReadyToPlay(true);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [visible, heroUrl, finishIntro]);

  // Initial resting geometry before timeline ticks
  useLayoutEffect(() => {
    if (!visible || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const crossX = root.querySelector('[data-intro-crosshair-x]');
      const crossY = root.querySelector('[data-intro-crosshair-y]');
      const heroPhoto = root.querySelector('[data-intro-hero-photo]');
      const portalCutout = root.querySelector('[data-intro-portal-cutout]');
      const outlineGroup = root.querySelector('[data-intro-outline-group]');
      const outlinePath = root.querySelector('[data-intro-outline-path]');
      const lockupItems = root.querySelectorAll('[data-intro-lockup-item]');
      const telemetryItems = root.querySelectorAll('[data-intro-telemetry]');
      const counterEl = root.querySelector('[data-intro-counter]');
      const originStr = `${mapGeometry.anchorX} ${mapGeometry.anchorY}`;

      gsap.set(root, { opacity: replayNonce > 0 ? 0 : 1, force3D: true });
      gsap.set(crossX, { scaleX: 0, opacity: 1, transformOrigin: '50% 50%', force3D: true });
      gsap.set(crossY, { scaleY: 0, opacity: 1, transformOrigin: '50% 50%', force3D: true });
      gsap.set(heroPhoto, { opacity: 0, scale: 1.1, force3D: true });
      gsap.set(portalCutout, { scale: 1, svgOrigin: originStr, force3D: true });
      gsap.set(outlineGroup, { scale: 1, svgOrigin: originStr, force3D: true });
      gsap.set(lockupItems, { yPercent: 105, opacity: 0, force3D: true });
      gsap.set(telemetryItems, { opacity: 0.9, y: 0, force3D: true });

      if (outlinePath) {
        const totalLen = Math.max(outlinePath.getTotalLength?.() || 1800, 1);
        gsap.set(outlinePath, {
          strokeDasharray: totalLen,
          strokeDashoffset: totalLen,
          opacity: 0.9,
        });
      }
      if (counterEl) {
        counterEl.textContent = '00';
      }
    }, rootRef);
    return () => ctx.revert();
  }, [visible, replayNonce, mapGeometry]);

  // 3.0s Coordinated Master Choreography
  useLayoutEffect(() => {
    if (!visible || !readyToPlay || !rootRef.current) return undefined;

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

    const ctx = gsap.context(() => {
      const root = rootRef.current;
      const crossX = root.querySelector('[data-intro-crosshair-x]');
      const crossY = root.querySelector('[data-intro-crosshair-y]');
      const heroPhoto = root.querySelector('[data-intro-hero-photo]');
      const portalCutout = root.querySelector('[data-intro-portal-cutout]');
      const outlineGroup = root.querySelector('[data-intro-outline-group]');
      const outlinePath = root.querySelector('[data-intro-outline-path]');
      const lockupItems = root.querySelectorAll('[data-intro-lockup-item]');
      const telemetryItems = root.querySelectorAll('[data-intro-telemetry]');
      const skipBtn = root.querySelector('[data-intro-skip]');
      const counterEl = root.querySelector('[data-intro-counter]');

      const originStr = `${mapGeometry.anchorX} ${mapGeometry.anchorY}`;
      const promoted = [
        root,
        crossX,
        crossY,
        heroPhoto,
        portalCutout,
        outlineGroup,
        ...lockupItems,
        ...telemetryItems,
      ].filter(Boolean);

      promoted.forEach((el) => {
        el.style.willChange = 'transform, opacity';
      });
      clearWillChangeRef.current = () => {
        promoted.forEach((el) => {
          if (el) el.style.willChange = 'auto';
        });
      };

      const progressProxy = { value: 0 };
      const tl = gsap.timeline({ onComplete: finishIntro });
      tlRef.current = tl;

      const t0 = replayNonce > 0 ? 0.18 : 0;

      if (replayNonce > 0) {
        tl.to(root, { opacity: 1, duration: 0.16, ease: 'power2.out', force3D: true }, 0);
        // Reset scroll quietly to top behind the solid obsidian curtain before replay begins
        tl.call(
          () => {
            const lenis = getLenis();
            if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
            window.scrollTo(0, 0);
            ScrollTrigger.refresh();
          },
          null,
          0.17
        );
      }

      /* BEAT 1 — Cartographic Map Draw (0.00s -> 1.10s) */
      tl.to(
        crossX,
        {
          scaleX: 1,
          duration: 0.6,
          ease: 'power3.out',
          force3D: true,
        },
        t0
      );
      tl.to(
        crossY,
        {
          scaleY: 1,
          duration: 0.6,
          ease: 'power3.out',
          force3D: true,
        },
        t0
      );

      if (outlinePath) {
        tl.to(
          outlinePath,
          {
            strokeDashoffset: 0,
            duration: 1.05,
            ease: 'power3.inOut',
          },
          t0 + 0.04
        );
      }

      if (counterEl) {
        tl.to(
          progressProxy,
          {
            value: 100,
            duration: 1.98,
            ease: 'power2.inOut',
            onUpdate: () => {
              counterEl.textContent = String(Math.round(progressProxy.value)).padStart(2, '0');
            },
          },
          t0 + 0.04
        );
      }

      /* BEAT 2 — Living Hero Fill & Custom Brand Lockup Reveal (1.00s -> 2.05s) */
      tl.to(
        heroPhoto,
        {
          opacity: 1,
          scale: 1.04,
          duration: 0.85,
          ease: 'power3.out',
          force3D: true,
        },
        t0 + 1.0
      );

      if (outlinePath) {
        tl.to(
          outlinePath,
          {
            opacity: 0.35,
            duration: 0.72,
            ease: 'power2.out',
          },
          t0 + 1.04
        );
      }

      tl.to(
        lockupItems,
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.75,
          stagger: 0.08,
          ease: 'power4.out',
          force3D: true,
        },
        t0 + 1.05
      );

      /* BEAT 3 — Map-Portal Expansion Into Live Hero (2.05s -> 3.05s) */
      tl.to(
        [...lockupItems, ...telemetryItems, skipBtn],
        {
          y: -12,
          opacity: 0,
          duration: 0.3,
          ease: 'power3.in',
          force3D: true,
        },
        t0 + 2.02
      );

      tl.to(
        [crossX, crossY],
        {
          opacity: 0,
          duration: 0.28,
          ease: 'power2.in',
        },
        t0 + 2.02
      );

      const expandAt = t0 + 2.08;
      const expandDuration = 0.95;

      tl.to(
        portalCutout,
        {
          scale: mapGeometry.portalScaleTarget,
          svgOrigin: originStr,
          duration: expandDuration,
          ease: 'power4.inOut',
          force3D: true,
        },
        expandAt
      );

      tl.to(
        outlineGroup,
        {
          scale: mapGeometry.portalScaleTarget,
          svgOrigin: originStr,
          duration: expandDuration,
          ease: 'power4.inOut',
          force3D: true,
        },
        expandAt
      );

      if (outlinePath) {
        tl.to(
          outlinePath,
          {
            opacity: 0,
            duration: 0.42,
            ease: 'power2.in',
          },
          expandAt + 0.08
        );
      }

      // Momentum Handoff ("-=0.45" relative to expand end): glide Navbar + Hero manifesto into expansion tail
      tl.call(fireReveal, null, expandAt + expandDuration - 0.45);

      // Clean pixel-identical cross-dissolve once map portal clears viewport edges
      tl.to(
        root,
        {
          opacity: 0,
          duration: 0.18,
          ease: 'power2.out',
          force3D: true,
        },
        expandAt + expandDuration - 0.04
      );
    }, rootRef);

    return () => {
      cancelledRef.current = true;
      tlRef.current?.kill();
      tlRef.current = null;
      clearWillChangeRef.current();
      ctx.revert();
    };
  }, [visible, readyToPlay, replayNonce, mapGeometry, fireReveal, finishIntro]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      data-seamless-intro
      data-intro-mode="bangladesh-map-portal"
      role="presentation"
      className="fixed inset-0 z-[95] overflow-hidden bg-[#07080A] select-none"
    >
      {/* Layer 1: Exact Page 1 Hero Photography + Vignette Stack (revealed cleanly through map mask) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] md:-inset-4"
      >
        <div
          data-intro-hero-photo
          className="relative h-full w-full will-change-transform"
        >
          <img
            src={heroUrl}
            alt=""
            loading="eager"
            fetchPriority="high"
            decoding="sync"
            draggable={false}
            className="h-full w-full object-cover object-center"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(10, 10, 11, 0.62) 0%, rgba(10, 10, 11, 0.34) 42%, rgba(10, 10, 11, 0.48) 72%, rgba(10, 10, 11, 0.90) 100%)',
            }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(10, 10, 11, 0.14) 30%, rgba(10, 10, 11, 0.72) 100%)',
            }}
          />
        </div>
      </div>

      {/* Layer 2: Full-Viewport SVG Portal Mask & Cartographic Outer Contour */}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${mapGeometry.vw} ${mapGeometry.vh}`}
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-0 z-[2] h-full w-full"
      >
        <defs>
          <mask id="db-bangladesh-portal-mask">
            <rect x="0" y="0" width={mapGeometry.vw} height={mapGeometry.vh} fill="#FFFFFF" />
            <g data-intro-portal-cutout>
              <path
                d={mapGeometry.fillPathD}
                fill="#000000"
                stroke="#000000"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </g>
          </mask>
        </defs>

        <rect
          x="0"
          y="0"
          width={mapGeometry.vw}
          height={mapGeometry.vh}
          fill="#07080A"
          mask="url(#db-bangladesh-portal-mask)"
        />

        <g data-intro-outline-group>
          <path
            data-intro-outline-path
            d={mapGeometry.outlinePathD}
            fill="none"
            stroke="#F5F5F4"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>

      {/* Layer 3: Subtle Architectural Crosshair Hairlines */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[3]">
        <div
          data-intro-crosshair-x
          className="absolute inset-x-0 h-px bg-white/10"
          style={{ top: `${mapGeometry.centerY}px` }}
        />
        <div
          data-intro-crosshair-y
          className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/10"
        />
      </div>

      {/* Layer 4: Bespoke Custom Logo Emblem & Editorial Brand Lockup */}
      <div
        data-intro-lockup
        className="pointer-events-none fixed inset-x-0 z-[4] flex flex-col items-center px-6 text-center"
        style={{ top: `${mapGeometry.lockupTop}px` }}
      >
        <div className="overflow-hidden pb-1">
          <div data-intro-lockup-item className="flex justify-center">
            <BrandLogoMark size={44} className="text-[#F5F5F4]" />
          </div>
        </div>

        <div className="mt-3.5 overflow-hidden pb-[0.16em] -mb-[0.16em]">
          <p
            data-intro-lockup-item
            className="text-[13px] font-medium uppercase tracking-[0.34em] leading-[1.15] text-[#F5F5F4] md:text-[15px]"
          >
            DISCOVER BANGLADESH
          </p>
        </div>

        <div className="mt-2.5 overflow-hidden pb-[0.22em] -mb-[0.22em]">
          <div
            data-intro-lockup-item
            className="flex flex-wrap items-center justify-center gap-3 text-white/75"
          >
            <span
              className="text-[15px] font-medium leading-[1.35] tracking-[0.06em] text-[#F5F5F4]/85 md:text-[17px]"
              style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
            >
              বাংলাদেশ
            </span>
            <span className="h-3 w-px bg-white/25" aria-hidden="true" />
            <span className="font-mono text-[10px] tracking-[0.22em] text-white/50">
              23.6850° N · 90.3563° E
            </span>
          </div>
        </div>
      </div>

      {/* Layer 5: Quiet Bottom-Edge Telemetry Bar & Skip Control */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[5] flex items-center justify-between px-5 sm:bottom-7 sm:px-10">
        <span
          data-intro-telemetry
          className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40"
        >
          VISUAL ATLAS · 08 DIVISIONS
        </span>

        <span
          data-intro-telemetry
          data-intro-counter
          className="font-mono text-[11px] font-medium tracking-[0.22em] text-white/65"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          00
        </span>

        <button
          type="button"
          data-intro-skip
          onClick={handleSkip}
          aria-label="Skip intro"
          className="pointer-events-auto rounded-md px-2.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-white opacity-45 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 sm:text-[11px]"
        >
          Skip
        </button>
      </div>
    </div>
  );
}
