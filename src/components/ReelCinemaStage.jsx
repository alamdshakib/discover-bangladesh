import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, Compass } from 'lucide-react';
import { SECTION_IDS } from '@data';
import { useBangladeshTime, useLiveWeather, useMagnetic, useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, scrollToTarget } from '@animations';
import { formatCoordinates, getImageSrc, getSolarTimes } from '@utils';
import { WeatherConditionIcon } from './ui/WeatherBadge.jsx';

const TOTAL_FRAMES = 240;

const ACTS_SPEC = [
  {
    key: 'impact',
    num: '01',
    shortNav: 'INTRO',
    chapter: '01 — VISUAL ARCHIVE',
    spotId: 'sajek-valley',
    imagePick: 'gallery1',
    align: 'left',
    headlineLead: 'Discover',
    headlineAccent: 'Bangladesh',
    accentGradient: 'linear-gradient(180deg, #faf9f6 0%, #d6d3d1 100%)',
    dotColor: '#d6d3d1',
    quote: 'Rivers, ridges, mangroves & a thousand years of living heritage.',
    meta: 'Visual Archive · 2026',
  },
  {
    key: 'hills',
    num: '02',
    shortNav: 'HILLS',
    chapter: '02 — THE HIGHLANDS',
    spotId: 'sajek-valley',
    imagePick: 'gallery0',
    align: 'right',
    headlineLead: 'Above the',
    headlineAccent: 'Clouds.',
    accentGradient: 'linear-gradient(180deg, #faf9f6 0%, #d6d3d1 100%)',
    dotColor: '#d6d3d1',
    quote: 'Where the morning mist swallows the valleys before the sun wakes.',
    meta: 'Sajek · 1,800 ft',
  },
  {
    key: 'sea',
    num: '03',
    shortNav: 'SEA',
    chapter: '03 — BAY OF BENGAL',
    spotId: 'coxs-bazar',
    imagePick: 'cover',
    align: 'left',
    headlineLead: 'Endless',
    headlineAccent: 'Horizon.',
    accentGradient: 'linear-gradient(180deg, #faf9f6 0%, #cbd5e1 100%)',
    dotColor: '#cbd5e1',
    quote: '120 kilometers of unbroken tide meeting the Bay of Bengal.',
    meta: "Cox's Bazar",
  },
  {
    key: 'bengal',
    num: '04',
    shortNav: 'HERITAGE',
    chapter: '04 — DELTA & HERITAGE',
    spotId: 'sundarbans',
    imagePick: 'cover',
    align: 'center',
    headlineLead: 'Wild Heart.',
    headlineAccent: 'Timeless Bengal.',
    accentGradient: 'linear-gradient(180deg, #faf9f6 0%, #d6d3d1 100%)',
    dotColor: '#d6d3d1',
    quote: 'Where tidal emerald canopies guard a thousand years of living Bengal.',
    meta: 'Sundarbans · UNESCO',
  },
];

// Ultra-fine SVG fractalNoise texture for 4% photographic cinema grain
const FILM_GRAIN_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

function pickActPhoto(spot, imagePick) {
  if (!spot) return '';
  if (imagePick === 'gallery1') return spot.images?.gallery?.[1] ?? spot.images?.cover ?? '';
  if (imagePick === 'gallery0') return spot.images?.gallery?.[0] ?? spot.images?.cover ?? '';
  return spot.images?.cover ?? '';
}

function drawCoverVideo(ctx, video, canvasWidth, canvasHeight) {
  const sw = video.videoWidth || 0;
  const sh = video.videoHeight || 0;
  if (!sw || !sh || !canvasWidth || !canvasHeight) return;

  const scale = Math.max(canvasWidth / sw, canvasHeight / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const dx = (canvasWidth - dw) * 0.5;
  const dy = (canvasHeight - dh) * 0.5;

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.drawImage(video, dx, dy, dw, dh);
}

/** Draw jagged branching procedural cyan storm arc onto canvas during Act 02 -> 03 transition. */
function drawLightningBolt(ctx, w, h, intensity, time) {
  if (intensity <= 0.02) return;
  const seed = Math.floor(time * 0.025);
  const startX = w * (0.28 + ((seed * 37) % 44) * 0.01);
  let x = startX;
  let y = 0;
  const segments = 10;
  const stepY = (h * 0.78) / segments;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 1; i <= segments; i += 1) {
    const jitter = Math.sin(seed * 12.9898 + i * 78.233) * (w * 0.045);
    x += jitter;
    y += stepY;
    ctx.lineTo(x, y);
  }
  ctx.strokeStyle = `rgba(186, 230, 253, ${(intensity * 0.85).toFixed(3)})`;
  ctx.lineWidth = 2.2;
  ctx.shadowColor = 'rgba(56, 189, 248, 0.95)';
  ctx.shadowBlur = 22;
  ctx.stroke();

  // Secondary subtle branch
  ctx.beginPath();
  const branchIdx = 4;
  let bx = startX + Math.sin(seed * 4.1) * (w * 0.05);
  let by = stepY * branchIdx;
  ctx.moveTo(bx, by);
  for (let j = 1; j <= 4; j += 1) {
    bx += (j % 2 === 0 ? 1 : -1) * w * 0.028;
    by += stepY * 0.8;
    ctx.lineTo(bx, by);
  }
  ctx.strokeStyle = `rgba(125, 211, 252, ${(intensity * 0.45).toFixed(3)})`;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

/**
 * Obsidian Cinema Studio Opening Showcase (`#040507`):
 * - 4-corner camera viewfinder HUD brackets (`⌜ ⌝ ⌞ ⌟`), live GPS + frame counter + Open-Meteo telemetry.
 * - Pinned 100vh 4-act movie sequence (`pin: true`, `scrub: 1`, `anticipatePin: 1`) spanning 450vh on desktop:
 *   1. "Discover Bangladesh" emerging from darkness + amber atmospheric embers & mouse gimbal parallax
 *   2. Blinding white-gold light flash -> "Above the Clouds." (right headline + left glass quote box)
 *   3. Electric cyan storm/lightning canvas flash -> "Endless Horizon." (left headline + right glass quote box)
 *   4. Deep emerald/gold rays -> "WILD HEART. TIMELESS BENGAL." finale
 * - Optional drop-in `.mp4` scrub support via `mediaSequence?.videoSrc` or `window.__DB_CINEMA_MEDIA__?.videoSrc`.
 * - Razor-thin 2px glowing white bottom cinema timeline progress bar.
 * - Strictly zero `skewY`, zero `skewX`, and zero 3D card-tilt wobble.
 */
export function ReelCinemaStage({ mediaSequence = null }) {
  const { spots, openSpot, openTripFinder, journeySpots } = useShowcase();
  const [activeActIdx, setActiveActIdx] = useState(0);
  const bstTime = useBangladeshTime();

  const rootRef = useRef(null);
  const pinStageRef = useRef(null);
  const gimbalPhotoRef = useRef(null);
  const gimbalTypeRef = useRef(null);
  const atmoCanvasRef = useRef(null);
  const videoCanvasRef = useRef(null);
  const scrubberFillRef = useRef(null);
  const readoutRef = useRef(null);
  const frameCounterRef = useRef(null);
  const coordRef = useRef(null);
  const progressRef = useRef(0);
  const markerRefs = useRef([]);
  const mobileWrapRef = useRef(null);

  const enterAtlasBtnRef = useMagnetic({ strengthX: 12, strengthY: 8 });
  const tripFinderBtnRef = useMagnetic({ strengthX: 10, strengthY: 7 });

  const acts = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
    return ACTS_SPEC.map((spec, idx) => {
      const spot = byId[spec.spotId] ?? spots[idx] ?? spots[0];
      return {
        ...spec,
        spot,
        photoUrl: pickActPhoto(spot, spec.imagePick),
      };
    }).filter((entry) => Boolean(entry.spot));
  }, [spots]);

  const activeSpot = acts[activeActIdx]?.spot ?? acts[0]?.spot ?? null;
  const { weather, loading: weatherLoading } = useLiveWeather(activeSpot);
  const solar = useMemo(() => {
    void bstTime;
    const coords = activeSpot?.coordinates;
    if (!coords) return null;
    return getSolarTimes(coords.lat, coords.lng, new Date());
  }, [activeSpot, bstTime]);
  const hasJourneyDock = journeySpots.length > 0;

  const resolvedVideoSrc = useMemo(() => {
    if (mediaSequence?.videoSrc) return mediaSequence.videoSrc;
    if (typeof window !== 'undefined' && window.__DB_CINEMA_MEDIA__?.videoSrc) {
      return window.__DB_CINEMA_MEDIA__.videoSrc;
    }
    return null;
  }, [mediaSequence]);

  // Preload all 4 high-res cover photographs
  useEffect(() => {
    acts.forEach((act) => {
      if (!act.photoUrl) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = getImageSrc(act.photoUrl, 'full');
    });
  }, [acts]);

  // Real-time Atmospheric Canvas (amber embers, highland mist, cyan storm lightning/spray, emerald spores)
  useEffect(() => {
    const canvas = atmoCanvasRef.current;
    const stage = pinStageRef.current;
    if (!canvas || !stage) return undefined;

    if (window.matchMedia(MEDIA.reduceMotion).matches || window.innerWidth < 768) {
      return undefined;
    }

    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return undefined;

    let width = stage.clientWidth || 1440;
    let height = stage.clientHeight || 900;

    const resize = () => {
      width = stage.clientWidth || 1440;
      height = stage.clientHeight || 900;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    const particles = Array.from({ length: 46 }, (_, i) => ({
      x: (i * 0.6180339887) % 1,
      y: ((i * 0.3819660112) % 1),
      size: 1.1 + (i % 4) * 0.75,
      speedY: 0.0005 + (i % 5) * 0.00028,
      speedX: ((i % 7) - 3) * 0.00018,
      phase: i * 0.9,
      alpha: 0.25 + (i % 5) * 0.14,
    }));

    let rafId = 0;
    let inView = true;

    const renderFrame = (time) => {
      if (!inView) {
        rafId = 0;
        return;
      }

      const p = progressRef.current;
      ctx2d.clearRect(0, 0, width, height);

      // Soft ambient mist sweep (peaks during Act 02 Highlands & Act 03 Sea transitions)
      const mistWeight = p < 0.28 ? 0.18 : p < 0.56 ? 0.34 : p < 0.8 ? 0.28 : 0.22;
      for (let m = 0; m < 3; m += 1) {
        const cx = ((time * 0.00004 * (m + 1) + m * 0.35) % 1.4 - 0.2) * width;
        const cy = height * (0.28 + m * 0.24);
        const rad = Math.max(width, height) * 0.32;
        const grad = ctx2d.createRadialGradient(cx, cy, 0, cx, cy, rad);
        const tint =
          p >= 0.44 && p < 0.78
            ? `rgba(56, 189, 248, ${(mistWeight * 0.24).toFixed(3)})`
            : p >= 0.72
              ? `rgba(52, 211, 153, ${(mistWeight * 0.2).toFixed(3)})`
              : `rgba(251, 191, 36, ${(mistWeight * 0.16).toFixed(3)})`;
        grad.addColorStop(0, tint);
        grad.addColorStop(1, 'rgba(4, 5, 7, 0)');
        ctx2d.fillStyle = grad;
        ctx2d.beginPath();
        ctx2d.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx2d.fill();
      }

      // Procedural storm lightning & cyan sea-spray streaks near Act 02 -> Act 03 transition
      const stormDelta = Math.abs(p - 0.505);
      if (stormDelta < 0.065) {
        const pulse = Math.max(0, 1 - stormDelta / 0.065);
        const flicker = Math.sin(time * 0.032) > 0.2 ? pulse : pulse * 0.35;
        drawLightningBolt(ctx2d, width, height, flicker, time);
      }

      // Drifting embers / mist motes / cyan spray / emerald canopy spores
      const isSea = p >= 0.46 && p < 0.76;
      const isForest = p >= 0.74;

      particles.forEach((pt) => {
        pt.y -= pt.speedY * (isSea ? 1.55 : 1);
        pt.x += pt.speedX + (isSea ? 0.00095 : Math.sin(time * 0.001 + pt.phase) * 0.00018);

        if (pt.y < -0.04) pt.y = 1.04;
        if (pt.x > 1.04) pt.x = -0.04;
        if (pt.x < -0.04) pt.x = 1.04;

        const px = pt.x * width;
        const py = pt.y * height;

        if (isSea) {
          ctx2d.strokeStyle = `rgba(186, 230, 253, ${(pt.alpha * 0.72).toFixed(3)})`;
          ctx2d.lineWidth = 1.1;
          ctx2d.beginPath();
          ctx2d.moveTo(px, py);
          ctx2d.lineTo(px - 10, py + 4);
          ctx2d.stroke();
        } else {
          const fill = isForest
            ? `rgba(52, 211, 153, ${(pt.alpha * 0.8).toFixed(3)})`
            : `rgba(251, 191, 36, ${(pt.alpha * 0.85).toFixed(3)})`;
          ctx2d.fillStyle = fill;
          ctx2d.beginPath();
          ctx2d.arc(px, py, pt.size, 0, Math.PI * 2);
          ctx2d.fill();
        }
      });

      rafId = window.requestAnimationFrame(renderFrame);
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = Boolean(entries[0]?.isIntersecting);
        if (inView && !rafId) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      },
      { threshold: 0.02 }
    );
    io.observe(stage);

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      io.disconnect();
      ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Desktop Pinned 4-Act ScrollTrigger Choreography + Mouse Gimbal + Optional Video Scrub
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || acts.length === 0) return undefined;

    let refreshRaf = 0;
    const onIntroDone = () => ScrollTrigger.refresh();
    window.addEventListener('db:intro-done', onIntroDone, { once: true });

    // Coordinated Page 1 Hero reveal overlapped with SeamlessIntro Beat 3 morph
    let introCleanup = null;
    const introRevealCtx = gsap.context(() => {
      if (window.matchMedia(MEDIA.reduceMotion).matches) return;
      const shouldWaitIntro = window.__dbIntroState === 'playing' && !window.__dbIntroRevealed;
      if (!shouldWaitIntro) return;

      const revealEls = root.querySelectorAll('[data-hero-intro-reveal]');
      const ctaEls = root.querySelectorAll('[data-hero-intro-cta]');
      if (revealEls.length === 0 && ctaEls.length === 0) return;

      gsap.set(revealEls, { yPercent: 105, opacity: 0 });
      gsap.set(ctaEls, { y: 14, opacity: 0 });

      let didReveal = false;
      const runEntrance = () => {
        if (didReveal) return;
        didReveal = true;
        if (revealEls.length > 0) {
          gsap.to(revealEls, {
            yPercent: 0,
            opacity: 1,
            duration: 0.65,
            stagger: 0.06,
            ease: 'power4.out',
            clearProps: 'transform,opacity',
          });
        }
        if (ctaEls.length > 0) {
          gsap.to(ctaEls, {
            y: 0,
            opacity: 1,
            duration: 0.55,
            delay: 0.14,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          });
        }
      };

      const failsafeId = window.setTimeout(runEntrance, 2800);
      window.addEventListener('db:intro-reveal', runEntrance, { once: true });
      window.addEventListener('db:intro-done', runEntrance, { once: true });

      introCleanup = () => {
        window.clearTimeout(failsafeId);
        window.removeEventListener('db:intro-reveal', runEntrance);
        window.removeEventListener('db:intro-done', runEntrance);
      };
    }, rootRef);

    const mm = gsap.matchMedia(rootRef);

    mm.add(
      {
        isTabletUp: '(min-width: 768px)',
        finePointer: '(pointer: fine)',
        motion: MEDIA.motion,
      },
      (ctx) => {
        const { isTabletUp, finePointer, motion } = ctx.conditions;
        if (!isTabletUp || !motion) return undefined;

        const stage = pinStageRef.current;
        if (!stage) return undefined;

        const photoWraps = acts.map((_, i) => stage.querySelector(`[data-reel-photo="${i}"]`));
        const imgNodes = acts.map((_, i) => stage.querySelector(`[data-reel-img="${i}"]`));
        const glowNodes = acts.map((_, i) => stage.querySelector(`[data-reel-glow="${i}"]`));
        const actBlocks = acts.map((_, i) => stage.querySelector(`[data-reel-act="${i}"]`));
        const lineNodes = acts.map((_, i) => stage.querySelectorAll(`[data-reel-line="${i}"]`));
        const quoteBoxes = acts.map((_, i) => stage.querySelector(`[data-reel-quote="${i}"]`));
        const flashGold = stage.querySelector('[data-reel-flash-gold]');
        const flashCyan = stage.querySelector('[data-reel-flash-cyan]');
        const raysEl = stage.querySelector('[data-reel-rays]');

        // Optional `.mp4` scrub controller when explicitly dropped in
        let videoCleanup = null;
        let scrubVideoAt = null;
        const vCanvas = videoCanvasRef.current;
        if (vCanvas && resolvedVideoSrc) {
          const vCtx = vCanvas.getContext('2d');
          const video = document.createElement('video');
          video.src = resolvedVideoSrc;
          video.muted = true;
          video.playsInline = true;
          video.preload = 'auto';

          const resizeVideo = () => {
            const rect = stage.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            vCanvas.width = Math.max(1, Math.round(rect.width * dpr));
            vCanvas.height = Math.max(1, Math.round(rect.height * dpr));
          };
          resizeVideo();
          window.addEventListener('resize', resizeVideo, { passive: true });

          const onSeeked = () => {
            if (vCtx) drawCoverVideo(vCtx, video, vCanvas.width, vCanvas.height);
          };
          video.addEventListener('seeked', onSeeked);

          scrubVideoAt = (progress) => {
            if (Number.isFinite(video.duration) && video.duration > 0) {
              video.currentTime = Math.max(0, Math.min(video.duration - 0.04, progress * video.duration));
            }
          };

          videoCleanup = () => {
            window.removeEventListener('resize', resizeVideo);
            video.removeEventListener('seeked', onSeeked);
            video.src = '';
          };
        }

        // Deterministic initial state: Act 01 100% visible immediately on reveal
        photoWraps.forEach((wrap, i) => {
          if (wrap) gsap.set(wrap, { opacity: i === 0 ? 1 : 0 });
        });
        imgNodes.forEach((img) => {
          if (img) gsap.set(img, { scale: 1.0 });
        });
        glowNodes.forEach((glow, i) => {
          if (glow) gsap.set(glow, { opacity: i === 0 ? 1 : 0 });
        });
        actBlocks.forEach((block, i) => {
          if (block) gsap.set(block, { pointerEvents: i === 0 ? 'auto' : 'none', opacity: i === 0 ? 1 : 0 });
        });
        lineNodes.forEach((lines, i) => {
          if (lines.length > 0) gsap.set(lines, { y: 0, yPercent: i === 0 ? 0 : 100, opacity: i === 0 ? 1 : 0 });
        });
        quoteBoxes.forEach((box, i) => {
          if (box) gsap.set(box, { x: 0, y: i === 0 ? 0 : 18, opacity: i === 0 ? 1 : 0 });
        });
        if (flashGold) gsap.set(flashGold, { opacity: 0, scale: 0.75 });
        if (flashCyan) gsap.set(flashCyan, { opacity: 0, scale: 0.75 });
        if (raysEl) gsap.set(raysEl, { opacity: 0 });

        let lastAct = 0;

        const updateTelemetry = (progress) => {
          const clamped = Math.max(0, Math.min(1, progress));
          progressRef.current = clamped;

          const activeIdx = Math.min(acts.length - 1, Math.floor(clamped * acts.length));
          const activeAct = acts[activeIdx] ?? acts[0];

          if (scrubberFillRef.current) {
            scrubberFillRef.current.style.transform = `scaleX(${clamped.toFixed(4)})`;
          }
          if (frameCounterRef.current) {
            const frm = Math.max(1, Math.min(TOTAL_FRAMES, Math.round(clamped * (TOTAL_FRAMES - 1)) + 1));
            frameCounterRef.current.textContent = `${String(frm).padStart(3, '0')} / ${TOTAL_FRAMES}`;
          }
          if (readoutRef.current) {
            const pct = String(Math.round(clamped * 100)).padStart(2, '0');
            readoutRef.current.textContent = `${activeAct.num} ${activeAct.shortNav} · ${pct}%`;
          }

          if (lastAct !== activeIdx) {
            lastAct = activeIdx;
            setActiveActIdx(activeIdx);
            if (coordRef.current && activeAct?.spot?.coordinates) {
              coordRef.current.textContent =
                activeIdx === 0 ? '23.6850° N · 90.3563° E' : formatCoordinates(activeAct.spot.coordinates);
            }
            markerRefs.current.forEach((marker, idx) => {
              if (marker) marker.setAttribute('data-active', idx === activeIdx ? 'true' : 'false');
            });
          }

          scrubVideoAt?.(clamped);
        };

        updateTelemetry(0);

        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: stage,
            start: 'top top',
            end: '+=350%',
            pin: true,
            scrub: 1,
            anticipatePin: 1,
            onUpdate: (self) => updateTelemetry(self.progress),
          },
        });

        acts.forEach((act, i) => {
          const t0 = i;
          const isFirst = i === 0;
          const isLast = i === acts.length - 1;
          const photo = photoWraps[i];
          const img = imgNodes[i];
          const glow = glowNodes[i];
          const block = actBlocks[i];
          const lines = lineNodes[i];
          const quote = quoteBoxes[i];
          const isLeft = act.align === 'left';

          // Slow camera push-in (`1.0 → 1.18`) across each act
          if (img) {
            tl.fromTo(img, { scale: 1.0 }, { scale: 1.18, duration: 1.0, ease: 'none' }, t0);
          }

          // Cross-cut flash & reveal for Acts 02, 03, 04
          if (!isFirst) {
            const flashTarget = i === 1 ? flashGold : i === 2 ? flashCyan : null;
            if (flashTarget) {
              tl.fromTo(
                flashTarget,
                { opacity: 0, scale: 0.75 },
                { opacity: 0.92, scale: 1.24, duration: 0.14, ease: 'power2.out' },
                t0 - 0.14
              );
              tl.to(flashTarget, { opacity: 0, scale: 1.5, duration: 0.2, ease: 'power2.in' }, t0);
            }

            if (photoWraps[i - 1]) {
              tl.to(photoWraps[i - 1], { opacity: 0, duration: 0.22, ease: 'power2.inOut' }, t0 - 0.06);
            }
            if (photo) {
              tl.fromTo(photo, { opacity: 0 }, { opacity: 1, duration: 0.24, ease: 'power2.out' }, t0 - 0.04);
            }
            if (glow) {
              tl.fromTo(glow, { opacity: 0 }, { opacity: 1, duration: 0.32, ease: 'power2.out' }, t0);
            }
            if (block) {
              tl.set(block, { pointerEvents: 'auto', opacity: 1 }, t0);
            }
            if (lines.length > 0) {
              tl.fromTo(
                lines,
                { y: 0, yPercent: 100, opacity: 0 },
                { y: 0, yPercent: 0, opacity: 1, duration: 0.22, stagger: 0.04, ease: 'power3.out' },
                t0 + 0.03
              );
            }
            if (quote) {
              tl.fromTo(
                quote,
                { x: isLeft ? 28 : -28, y: 14, opacity: 0 },
                { x: 0, y: 0, opacity: 1, duration: 0.24, ease: 'power3.out' },
                t0 + 0.06
              );
            }
            if (i === 3 && raysEl) {
              tl.fromTo(raysEl, { opacity: 0 }, { opacity: 0.78, duration: 0.45, ease: 'power2.out' }, t0 + 0.05);
            }
          }

          // Clean exit fade before next transition flash
          if (!isLast) {
            const tOut = t0 + 0.72;
            if (lines.length > 0) {
              tl.to(lines, { y: 0, yPercent: -24, opacity: 0, duration: 0.16, ease: 'power2.in' }, tOut);
            }
            if (quote) {
              tl.to(quote, { y: -12, opacity: 0, duration: 0.16, ease: 'power2.in' }, tOut);
            }
            if (block) {
              tl.set(block, { pointerEvents: 'none', opacity: 0 }, tOut + 0.18);
            }
            if (glow) {
              tl.to(glow, { opacity: 0, duration: 0.2, ease: 'power2.in' }, tOut + 0.02);
            }
          }
        });

        tl.to({}, { duration: 0.001 }, acts.length);

        // Calm desktop cursor gimbal parallax (±12px photo / ±5px type, zero tilt/skew)
        let cleanupMouse = null;
        if (finePointer) {
          const gPhoto = gimbalPhotoRef.current;
          const gType = gimbalTypeRef.current;
          const pX = gPhoto ? gsap.quickTo(gPhoto, 'x', { duration: 0.9, ease: 'power3.out' }) : null;
          const pY = gPhoto ? gsap.quickTo(gPhoto, 'y', { duration: 0.9, ease: 'power3.out' }) : null;
          const tX = gType ? gsap.quickTo(gType, 'x', { duration: 0.75, ease: 'power3.out' }) : null;
          const tY = gType ? gsap.quickTo(gType, 'y', { duration: 0.75, ease: 'power3.out' }) : null;

          const onMove = (e) => {
            const rect = stage.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
            const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
            pX?.(-nx * 12);
            pY?.(-ny * 12);
            tX?.(nx * 5);
            tY?.(ny * 5);
          };

          const onLeave = () => {
            pX?.(0);
            pY?.(0);
            tX?.(0);
            tY?.(0);
          };

          stage.addEventListener('pointermove', onMove, { passive: true });
          stage.addEventListener('pointerleave', onLeave, { passive: true });
          cleanupMouse = () => {
            stage.removeEventListener('pointermove', onMove);
            stage.removeEventListener('pointerleave', onLeave);
          };
        }

        // Prevent pinned backdrop from ever rendering behind downstream sections during fast jumps or ViewTransitions
        const visibilityIo = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry || !stage) return;
            const wellBelow = !entry.isIntersecting && entry.boundingClientRect.bottom < -80;
            stage.style.visibility = wellBelow ? 'hidden' : 'visible';
          },
          { rootMargin: '120px 0px 120px 0px', threshold: 0 }
        );
        visibilityIo.observe(root);

        refreshRaf = window.requestAnimationFrame(() => ScrollTrigger.refresh());

        return () => {
          visibilityIo.disconnect();
          stage.style.visibility = '';
          cleanupMouse?.();
          videoCleanup?.();
        };
      }
    );

    // Non-trapping mobile / reduced-motion entrance animations
    mm.add(
      {
        isMobile: '(max-width: 767.98px)',
        motion: MEDIA.motion,
      },
      (ctx) => {
        const { isMobile, motion } = ctx.conditions;
        if (!isMobile || !motion || !mobileWrapRef.current) return undefined;

        const cards = mobileWrapRef.current.querySelectorAll('[data-reel-mobile-card]');
        cards.forEach((card) => {
          gsap.fromTo(
            card,
            { y: 24, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.6,
              ease: 'power3.out',
              immediateRender: false,
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: card,
                start: 'top 90%',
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
      window.cancelAnimationFrame(refreshRaf);
      introCleanup?.();
      introRevealCtx.revert();
      mm.revert();
    };
  }, [acts, resolvedVideoSrc]);

  if (acts.length === 0) return null;

  return (
    <section
      id={SECTION_IDS.top}
      ref={rootRef}
      data-reel-cinema-stage
      aria-label="Discover Bangladesh — Obsidian Cinema Showcase"
      className="relative bg-[#040507] text-white"
    >
      {/* Semantic accessible title */}
      <h1 className="sr-only">Discover Bangladesh — Explore the Beauty of Bengal</h1>

      {/* =====================================================================
          DESKTOP PINNED 100VH 4-ACT STAGE (>= 768px, motion enabled)
          ===================================================================== */}
      <div
        ref={pinStageRef}
        data-reel-pin-stage
        className="relative hidden h-screen w-full overflow-hidden bg-[#040507] md:block motion-reduce:hidden"
      >
        {/* LAYER 1: Act Photography (Act 01 side-lit ridge right, Acts 02-04 full bleed + push-in) */}
        <div aria-hidden="true" className="absolute inset-0 z-0">
          {acts.map((act, i) => {
            const isAct1 = i === 0;
            return (
              <div
                key={`reel-photo-${act.key}`}
                data-reel-photo={i}
                className="absolute inset-0 h-full w-full overflow-hidden will-change-[opacity]"
                style={{ opacity: isAct1 ? 1 : 0, zIndex: i + 1 }}
              >
                <div
                  ref={isAct1 ? gimbalPhotoRef : undefined}
                  data-reel-desktop-hero-media={isAct1 ? 'true' : undefined}
                  className={`h-full w-full will-change-transform ${
                    isAct1 ? 'ml-auto w-[72%] lg:w-[66%]' : 'w-full'
                  }`}
                  style={
                    isAct1
                      ? {
                          maskImage:
                            'linear-gradient(to left, rgba(0,0,0,1) 36%, rgba(0,0,0,0.58) 66%, rgba(0,0,0,0) 94%)',
                          WebkitMaskImage:
                            'linear-gradient(to left, rgba(0,0,0,1) 36%, rgba(0,0,0,0.58) 66%, rgba(0,0,0,0) 94%)',
                        }
                      : undefined
                  }
                >
                  <img
                    data-reel-img={i}
                    src={getImageSrc(act.photoUrl, 'full')}
                    alt=""
                    loading={isAct1 ? 'eager' : 'lazy'}
                    fetchPriority={isAct1 ? 'high' : 'auto'}
                    decoding="async"
                    draggable={false}
                    className="h-full w-full object-cover object-center will-change-transform"
                  />
                </div>
              </div>
            );
          })}

          {resolvedVideoSrc && (
            <canvas
              ref={videoCanvasRef}
              data-reel-video-canvas
              className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            />
          )}
        </div>

        {/* LAYER 2: Real-Time Atmospheric Mist, Embers, Storm Lightning & Canopy Spores */}
        <canvas
          ref={atmoCanvasRef}
          data-reel-atmo-canvas
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[8] h-full w-full"
        />

        {/* LAYER 3: Obsidian Vignettes, Act Glows, Flash Blooms, Volumetric Rays & 4% Film Grain */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[11]"
          style={{
            background:
              'linear-gradient(to bottom, rgba(4, 5, 7, 0.72) 0%, rgba(4, 5, 7, 0.16) 36%, rgba(4, 5, 7, 0.28) 68%, rgba(4, 5, 7, 0.92) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[11]"
          style={{
            background:
              'radial-gradient(ellipse 84% 72% at 50% 50%, rgba(4, 5, 7, 0) 32%, rgba(4, 5, 7, 0.68) 100%)',
          }}
        />

        {/* Per-Act Ambient Studio Glows */}
        <div
          data-reel-glow="0"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[12]"
          style={{
            background:
              'radial-gradient(50% 48% at 24% 52%, rgba(245, 158, 11, 0.16), transparent 72%)',
          }}
        />
        <div
          data-reel-glow="1"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[12] opacity-0"
          style={{
            background:
              'radial-gradient(54% 48% at 76% 50%, rgba(245, 158, 11, 0.28), transparent 74%)',
          }}
        />
        <div
          data-reel-glow="2"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[12] opacity-0"
          style={{
            background:
              'radial-gradient(54% 48% at 24% 50%, rgba(56, 189, 248, 0.28), transparent 74%)',
          }}
        />
        <div
          data-reel-glow="3"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[12] opacity-0"
          style={{
            background:
              'radial-gradient(56% 50% at 50% 50%, rgba(16, 185, 129, 0.26), rgba(245, 158, 11, 0.08) 52%, transparent 76%)',
          }}
        />

        {/* Act 01 -> 02 Blinding Warm Light-Bloom Flash */}
        <div
          data-reel-flash-gold
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[14] opacity-0 mix-blend-screen will-change-[transform,opacity]"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.95) 0%, rgba(254, 240, 138, 0.45) 34%, rgba(4, 5, 7, 0) 70%)',
          }}
        />

        {/* Act 02 -> 03 Electric Cyan Storm Flash */}
        <div
          data-reel-flash-cyan
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[14] opacity-0 mix-blend-screen will-change-[transform,opacity]"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(224, 242, 254, 0.92) 0%, rgba(56, 189, 248, 0.48) 36%, rgba(4, 5, 7, 0) 72%)',
          }}
        />

        {/* Act 04 Directional Volumetric Light Rays */}
        <div
          data-reel-rays
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[18%] z-[13] opacity-0 mix-blend-screen"
          style={{
            transform: 'rotate(-22deg)',
            background:
              'radial-gradient(ellipse 42% 18% at 28% 30%, rgba(167, 243, 208, 0.26) 0%, transparent 72%), radial-gradient(ellipse 38% 15% at 62% 42%, rgba(253, 230, 138, 0.22) 0%, transparent 74%)',
          }}
        />

        {/* Subtle 4% Photographic Cinema Film Grain */}
        <div
          aria-hidden="true"
          className="cinema-grain pointer-events-none absolute -inset-8 z-[15] opacity-[0.04] mix-blend-overlay"
          style={{ backgroundImage: FILM_GRAIN_URI, backgroundSize: '180px 180px' }}
        />

        {/* LAYER 4: 4-Corner Camera Viewfinder HUD Frame (`⌜ ⌝ ⌞ ⌟`) & Telemetry */}
        <div className="pointer-events-none absolute inset-x-4 top-[78px] bottom-[42px] z-[18] sm:inset-x-8 sm:top-[84px] sm:bottom-[48px]">
          <span
            data-viewfinder-bracket="tl"
            aria-hidden="true"
            className="absolute top-0 left-0 h-5 w-5 border-t border-l border-white/25"
          />
          <span
            data-viewfinder-bracket="tr"
            aria-hidden="true"
            className="absolute top-0 right-0 h-5 w-5 border-t border-r border-white/25"
          />
          <span
            data-viewfinder-bracket="bl"
            aria-hidden="true"
            className="absolute bottom-0 left-0 h-5 w-5 border-b border-l border-white/25"
          />
          <span
            data-viewfinder-bracket="br"
            aria-hidden="true"
            className="absolute right-0 bottom-0 h-5 w-5 border-r border-b border-white/25"
          />

          {/* Top-Left & Top-Right Quiet Archival Coordinate Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 pt-2.5 sm:px-4 sm:pt-3">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] font-medium tracking-[0.18em] text-white/75 uppercase tabular-nums sm:text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-stone-300" aria-hidden="true" />
              <span className="text-white/90">Visual Archive · 2026</span>
              <span className="text-white/30" aria-hidden="true">
                ·
              </span>
              <span ref={coordRef} data-reel-coords className="text-white/70">
                23.6850° N · 90.3563° E
              </span>
            </div>

            <div className="inline-flex items-center gap-3 font-mono text-[10px] font-medium tracking-[0.16em] text-white/75 uppercase tabular-nums sm:text-[11px]">
              <span ref={frameCounterRef} data-reel-frame-counter className="text-white/70">
                001 / {TOTAL_FRAMES}
              </span>
              <span className="text-white/25" aria-hidden="true">
                |
              </span>
              {weatherLoading && !weather ? (
                <span className="inline-block h-3 w-16 rounded-md bg-white/10" aria-hidden="true" />
              ) : (
                <span className="inline-flex items-center gap-1.5 text-white/85">
                  <WeatherConditionIcon icon={weather?.icon} className="h-3.5 w-3.5 text-stone-200" />
                  <span>{weather?.temperature ?? '--'}°C</span>
                  <span className="hidden text-white/60 lg:inline">· {bstTime}</span>
                </span>
              )}
              {solar && (
                <span
                  data-hero-solar-badge
                  data-golden-active={solar.isGoldenHour ? 'true' : 'false'}
                  className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-[0.14em] uppercase lg:inline-flex ${
                    solar.isGoldenHour
                      ? 'border-amber-300/45 bg-black/50 text-amber-200'
                      : 'border-white/15 bg-black/40 text-stone-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      solar.isGoldenHour ? 'bg-amber-300' : 'bg-stone-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{solar.statusBadge}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* LAYER 5: 4 Alternating Movie Act Typography & Floating Frosted-Glass Quote Boxes */}
        <div className="relative z-20 mx-auto h-full max-w-[1600px] px-8 sm:px-14">
          {/* ACT 01 — Opening Impact ("Discover / Bangladesh" Left-Aligned) */}
          <div
            data-reel-act="0"
            className="absolute inset-x-8 top-[128px] bottom-[84px] flex flex-col justify-center sm:inset-x-14"
            style={{ pointerEvents: 'auto' }}
          >
            <div ref={gimbalTypeRef} className="max-w-3xl will-change-transform">
              <div className="overflow-hidden py-0.5">
                <p
                  data-reel-line="0"
                  className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.22em] text-stone-300 uppercase will-change-transform"
                >
                  <span data-hero-intro-reveal className="inline-block will-change-transform">
                    {acts[0].chapter}
                  </span>
                </p>
              </div>

              <div
                aria-hidden="true"
                className="mt-4 font-display leading-[1.12] font-bold tracking-[-0.04em]"
                style={{ fontSize: 'clamp(3rem, 7.8vw, 7.1rem)' }}
              >
                <span className="block overflow-hidden pt-[0.04em] pb-[0.15em] -mb-[0.15em]">
                  <span data-reel-line="0" className="block text-white will-change-transform">
                    <span data-hero-intro-reveal className="block will-change-transform">
                      {acts[0].headlineLead}
                    </span>
                  </span>
                </span>
                <span className="block overflow-hidden pt-[0.04em] pb-[0.18em] -mb-[0.18em]">
                  <span
                    data-reel-line="0"
                    className="block pb-[0.14em] -mb-[0.14em] text-stone-300 will-change-transform"
                  >
                    <span data-hero-intro-reveal className="block pb-[0.06em] -mb-[0.06em] will-change-transform">
                      {acts[0].headlineAccent}
                    </span>
                  </span>
                </span>
              </div>

              <div className="mt-5 overflow-hidden py-0.5">
                <p
                  data-reel-line="0"
                  className="max-w-lg text-sm leading-relaxed text-white/75 will-change-transform sm:text-base"
                >
                  <span data-hero-intro-reveal className="block will-change-transform">
                    {acts[0].quote}
                  </span>
                </p>
              </div>

              <div data-reel-quote="0" className="mt-7 will-change-transform">
                <div data-hero-intro-cta className="flex flex-wrap items-center gap-3 will-change-transform">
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

                <span className="ml-1 hidden font-mono text-[10px] font-medium tracking-[0.2em] text-white/50 uppercase lg:inline">
                  Scroll to explore ↓
                </span>
                </div>
              </div>
            </div>
          </div>

          {/* ACT 02 (Right Headline / Left Quote) & ACT 03 (Left Headline / Right Quote) */}
          {[acts[1], acts[2]].map((act, offset) => {
            const idx = offset + 1;
            const isLeft = act.align === 'left';
            return (
              <div
                key={act.key}
                data-reel-act={idx}
                className={`pointer-events-none absolute inset-x-8 top-[128px] bottom-[84px] flex items-center justify-between gap-8 opacity-0 sm:inset-x-14 lg:gap-12 ${
                  isLeft ? '' : 'flex-row-reverse'
                }`}
              >
                <div className={`max-w-2xl ${isLeft ? 'text-left' : 'text-right'}`}>
                  <div className="overflow-hidden py-0.5">
                    <p
                      data-reel-line={idx}
                      className={`inline-flex items-center gap-2 font-mono text-xs font-bold tracking-[0.24em] text-white/75 uppercase will-change-transform ${
                        isLeft ? '' : 'justify-end'
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: act.dotColor }}
                        aria-hidden="true"
                      />
                      <span>{act.chapter}</span>
                    </p>
                  </div>

                  <h2
                    className="mt-3 font-display leading-[1.08] font-bold tracking-[-0.04em] text-white"
                    style={{ fontSize: 'clamp(2.8rem, 6.4vw, 6rem)' }}
                  >
                    <span className="block overflow-hidden pt-[0.04em] pb-[0.15em] -mb-[0.15em]">
                      <span data-reel-line={idx} className="block will-change-transform">
                        {act.headlineLead}
                      </span>
                    </span>
                    <span className="block overflow-hidden pt-[0.04em] pb-[0.16em] -mb-[0.16em]">
                      <span
                        data-reel-line={idx}
                        className="block pb-[0.12em] -mb-[0.12em] text-stone-300 will-change-transform"
                      >
                        {act.headlineAccent}
                      </span>
                    </span>
                  </h2>
                </div>

                {/* Opposite Floating Frosted-Glass Quote Box */}
                <div
                  data-reel-quote={idx}
                  className="w-[310px] shrink-0 rounded-3xl border border-white/15 bg-black/55 p-6 shadow-[0_28px_72px_-24px_rgba(0,0,0,0.92)] backdrop-blur-xl will-change-transform lg:w-[370px]"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-semibold tracking-[0.2em] text-white/60 uppercase">
                    <span className="inline-flex items-center gap-1.5">
                      <Compass className="h-3.5 w-3.5" style={{ color: act.dotColor }} strokeWidth={2} />
                      <span>{act.spot.name}</span>
                    </span>
                    <span className="text-white/80">{act.meta}</span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-white/90 lg:text-[15px]">“{act.quote}”</p>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                    <span className="font-mono text-[11px] font-medium text-white/60 tabular-nums">
                      {formatCoordinates(act.spot.coordinates)}
                    </span>
                    <button
                      type="button"
                      data-cursor="magnetic"
                      onClick={() => openSpot(act.spot.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white transition hover:border-white/50 hover:bg-white hover:text-[#040507] active:scale-95"
                    >
                      <span>Open Guide</span>
                      <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* ACT 04 — Finale ("WILD HEART. TIMELESS BENGAL.") */}
          <div
            data-reel-act="3"
            className="pointer-events-none absolute inset-x-8 top-[128px] bottom-[84px] flex flex-col items-start justify-center opacity-0 sm:inset-x-14 lg:flex-row lg:items-center lg:justify-between lg:gap-12"
          >
            <div className="max-w-3xl">
              <div className="overflow-hidden py-0.5">
                <p
                  data-reel-line="3"
                  className="inline-flex items-center gap-2 font-mono text-xs font-bold tracking-[0.24em] text-emerald-300/90 uppercase will-change-transform"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span>{acts[3].chapter}</span>
                </p>
              </div>

              <h2
                className="mt-3 font-display leading-[1.08] font-bold tracking-[-0.04em] text-white"
                style={{ fontSize: 'clamp(2.6rem, 6vw, 5.6rem)' }}
              >
                <span className="block overflow-hidden pt-[0.04em] pb-[0.15em] -mb-[0.15em]">
                  <span data-reel-line="3" className="block will-change-transform">
                    {acts[3].headlineLead}
                  </span>
                </span>
                <span className="block overflow-hidden pt-[0.04em] pb-[0.16em] -mb-[0.16em]">
                  <span
                    data-reel-line="3"
                    className="block pb-[0.12em] -mb-[0.12em] text-stone-300 will-change-transform"
                  >
                    {acts[3].headlineAccent}
                  </span>
                </span>
              </h2>
            </div>

            <div
              data-reel-quote="3"
              className="mt-6 w-full max-w-sm shrink-0 rounded-3xl border border-white/15 bg-black/55 p-6 shadow-[0_28px_72px_-24px_rgba(0,0,0,0.92)] backdrop-blur-xl will-change-transform lg:mt-0"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-semibold tracking-[0.2em] text-white/60 uppercase">
                <span className="inline-flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2} />
                  <span>{acts[3].spot.name}</span>
                </span>
                <span className="text-white/80">{acts[3].meta}</span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-white/90 lg:text-[15px]">“{acts[3].quote}”</p>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                <span className="font-mono text-[11px] font-medium text-white/60 tabular-nums">
                  {formatCoordinates(acts[3].spot.coordinates)}
                </span>
                <button
                  type="button"
                  data-cursor="magnetic"
                  onClick={() => openSpot(acts[3].spot.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white transition hover:border-white/50 hover:bg-white hover:text-[#040507] active:scale-95"
                >
                  <span>Open Guide</span>
                  <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* LAYER 6: Razor-Thin (2px) Bottom Cinema Scrubber & Telemetry */}
        <div
          data-reel-scrubber
          className={`pointer-events-none absolute inset-x-0 z-30 ${hasJourneyDock ? 'bottom-16 sm:bottom-20' : 'bottom-0'}`}
        >
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-8 pb-2.5 sm:px-14">
            <div className="flex items-center gap-3 font-mono text-[10px] font-semibold tracking-[0.2em] text-white/40 uppercase">
              {acts.map((act, idx) => (
                <span
                  key={`scrubber-mark-${act.key}`}
                  ref={(el) => {
                    markerRefs.current[idx] = el;
                  }}
                  data-active={idx === 0 ? 'true' : 'false'}
                  className="transition-colors duration-200 data-[active=true]:text-white"
                >
                  {act.num} <span className="hidden lg:inline">{act.shortNav}</span>
                </span>
              ))}
            </div>

            <span
              ref={readoutRef}
              data-reel-readout
              className="font-mono text-[10px] font-semibold tracking-[0.2em] text-white/85 uppercase tabular-nums"
            >
              01 IMPACT · 00%
            </span>
          </div>

          <div className="h-[2px] w-full bg-white/15">
            <div
              ref={scrubberFillRef}
              data-reel-scrubber-fill
              className="h-full w-full origin-left scale-x-0 bg-white shadow-[0_0_12px_rgba(255,255,255,0.85)] will-change-transform"
            />
          </div>
        </div>
      </div>

      {/* =====================================================================
          MOBILE (< 768px) & REDUCED MOTION: Graceful Non-Trapping Vertical Cadence
          ===================================================================== */}
      <div ref={mobileWrapRef} data-reel-mobile className="md:hidden motion-reduce:block">
        {/* Mobile Act 01 Opening Stage */}
        <div className="relative flex min-h-[88svh] flex-col justify-between overflow-hidden bg-[#040507] px-4 pt-24 pb-8">
          <div data-reel-mobile-hero-media="true" aria-hidden="true" className="absolute inset-0 z-0">
            <img
              src={getImageSrc(acts[0].photoUrl, 'card')}
              alt=""
              loading="eager"
              fetchPriority="high"
              className="h-full w-full object-cover opacity-55"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(4, 5, 7, 0.8) 0%, rgba(4, 5, 7, 0.45) 45%, rgba(4, 5, 7, 0.96) 100%)',
              }}
            />
          </div>

          {/* Quiet Editorial Location Stamp */}
          <div className="pointer-events-none relative z-10 flex items-center justify-between border-t border-white/15 pt-3 font-mono text-[10px] font-medium tracking-[0.15em] text-white/75 uppercase tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-stone-300" aria-hidden="true" />
              <span>Visual Archive · 2026</span>
            </span>
            <span>
              {weather?.temperature ?? '--'}°C · {bstTime}
            </span>
          </div>

          {solar && (
            <div className="pointer-events-none relative z-10 mt-2.5 flex justify-end">
              <span
                data-hero-solar-badge
                data-golden-active={solar.isGoldenHour ? 'true' : 'false'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-[0.12em] uppercase ${
                  solar.isGoldenHour
                    ? 'border-amber-300/45 bg-black/50 text-amber-200'
                    : 'border-white/15 bg-black/40 text-stone-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    solar.isGoldenHour ? 'bg-amber-300' : 'bg-stone-400'
                  }`}
                  aria-hidden="true"
                />
                <span>{solar.statusBadge}</span>
              </span>
            </div>
          )}

          <div className="relative z-10 my-auto py-8">
            <div className="overflow-hidden">
              <p
                data-hero-intro-reveal
                className="font-mono text-[10px] font-semibold tracking-[0.2em] text-stone-300 uppercase will-change-transform"
              >
                {acts[0].chapter}
              </p>
            </div>
            <div
              aria-hidden="true"
              className="mt-3 font-display leading-[1.12] font-bold tracking-[-0.04em]"
              style={{ fontSize: 'clamp(2.85rem, 13vw, 4.4rem)' }}
            >
              <span className="block overflow-hidden pb-[0.06em] -mb-[0.06em]">
                <span data-hero-intro-reveal className="block text-white will-change-transform">
                  Discover
                </span>
              </span>
              <span className="block overflow-hidden pb-[0.16em] -mb-[0.16em]">
                <span
                  data-hero-intro-reveal
                  className="block pb-[0.12em] -mb-[0.12em] text-stone-300 will-change-transform"
                >
                  Bangladesh
                </span>
              </span>
            </div>
            <div className="mt-4 overflow-hidden">
              <p
                data-hero-intro-reveal
                className="max-w-md text-sm leading-relaxed text-white/80 will-change-transform"
              >
                {acts[0].quote}
              </p>
            </div>

            <div data-hero-intro-cta className="mt-6 flex flex-wrap items-center gap-2.5 will-change-transform">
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
            <div className="h-full w-1/4 bg-white" />
          </div>
        </div>

        {/* Mobile Acts 02-04 Vertical Story Deck */}
        <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 px-3 py-8 motion-reduce:md:grid-cols-3">
          {acts.slice(1).map((act) => (
            <article
              key={`mob-reel-${act.key}`}
              data-reel-mobile-card
              className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#090b10]"
            >
              <div className="relative h-60 w-full overflow-hidden">
                <img
                  src={getImageSrc(act.photoUrl, 'card')}
                  alt={act.spot.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#040507] via-[#040507]/40 to-transparent"
                />
                <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.16em] text-white uppercase backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: act.dotColor }} />
                  {act.chapter}
                </span>
              </div>

              <div className="p-5">
                <h2 className="font-display text-2xl leading-[1.12] font-bold tracking-[-0.03em] text-white">
                  {act.headlineLead}{' '}
                  <span className="inline-block pb-[0.08em] -mb-[0.08em] text-stone-300">
                    {act.headlineAccent}
                  </span>
                </h2>
                <p className="mt-2.5 text-xs leading-relaxed text-white/80">“{act.quote}”</p>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <span className="font-mono text-[10px] text-white/55">{act.meta}</span>
                  <button
                    type="button"
                    onClick={() => openSpot(act.spot.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white active:scale-95"
                  >
                    <span>Open Guide</span>
                    <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
