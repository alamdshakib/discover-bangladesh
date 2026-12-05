import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { ArrowUpRight, Compass, Sparkles } from 'lucide-react';
import { useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getImageSrc } from '@utils';

const ACTS_SPEC = [
  {
    spotId: 'sajek-valley',
    num: '01',
    chapter: 'Hills · Act 01',
    align: 'left',
    headlineLead: 'Above the',
    headlineAccent: 'Clouds.',
    accentGradient: 'linear-gradient(120deg, #fde68a 0%, #f59e0b 52%, #fb923c 100%)',
    glowColor: 'rgba(245, 158, 11, 0.28)',
    dotColor: '#f59e0b',
    quote: 'Morning breaks at 1,800 feet above an ocean of drifting Kasalong mist.',
    stat: 'Elev. 548m · Rangamati',
    coordShort: '23.38° N',
  },
  {
    spotId: 'coxs-bazar',
    num: '02',
    chapter: 'Sea · Act 02',
    align: 'right',
    headlineLead: 'Where the Sea',
    headlineAccent: 'Never Ends.',
    accentGradient: 'linear-gradient(120deg, #a5f3fc 0%, #38bdf8 50%, #0ea5e9 100%)',
    glowColor: 'rgba(14, 165, 233, 0.28)',
    dotColor: '#38bdf8',
    quote: 'One hundred twenty kilometers of unbroken golden surf under a burning bay horizon.',
    stat: "120 km Shore · Cox's Bazar",
    coordShort: '21.43° N',
  },
  {
    spotId: 'sundarbans',
    num: '03',
    chapter: 'Forest · Act 03',
    align: 'left',
    headlineLead: 'Wild Heart',
    headlineAccent: 'of Bengal.',
    accentGradient: 'linear-gradient(120deg, #a7f3d0 0%, #34d399 50%, #10b981 100%)',
    glowColor: 'rgba(16, 185, 129, 0.28)',
    dotColor: '#34d399',
    quote: 'Silent tidal creeks winding beneath ancient sundari canopies at the edge of the delta.',
    stat: 'UNESCO Sanctuary · Khulna',
    coordShort: '21.95° N',
  },
  {
    spotId: 'paharpur-buddhist-vihara',
    num: '04',
    chapter: 'Heritage · Act 04',
    align: 'right',
    headlineLead: 'A Thousand Years',
    headlineAccent: 'Alive.',
    accentGradient: 'linear-gradient(120deg, #fed7aa 0%, #fb923c 50%, #ea580c 100%)',
    glowColor: 'rgba(234, 88, 12, 0.3)',
    dotColor: '#fb923c',
    quote: 'Eighth-century sculpted terracotta rising serenely from the sunlit plains of Varendra.',
    stat: '8th Century CE · Naogaon',
    coordShort: '25.03° N',
  },
];

// Ultra-fine SVG fractalNoise texture for subtle film grain
const FILM_GRAIN_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/** Format 1-based frame URL for sequential WebP/JPEG drops under `public/videos/`. */
function formatFrameUrl(pattern, frameIndex) {
  const match = pattern.match(/%0?(\d+)d/);
  if (!match) return `${pattern}${frameIndex}`;
  const pad = Number(match[1]) || 1;
  return pattern.replace(match[0], String(frameIndex).padStart(pad, '0'));
}

/** Draw an image or video onto `<canvas>` with CSS `object-fit: cover` geometry. */
function drawCoverFrame(ctx, source, canvasWidth, canvasHeight) {
  const sw = source.videoWidth || source.naturalWidth || 0;
  const sh = source.videoHeight || source.naturalHeight || 0;
  if (!sw || !sh || !canvasWidth || !canvasHeight) return;

  const scale = Math.max(canvasWidth / sw, canvasHeight / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const dx = (canvasWidth - dw) * 0.5;
  const dy = (canvasHeight - dh) * 0.5;

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.drawImage(source, dx, dy, dw, dh);
}

/**
 * Obsidian-black (`#050507`) 2026 Awwwards / Apple-grade Pinned Cinema Scrollytelling Stage:
 * - Desktop (`>= 768px`, motion enabled): Pinned 100vh stage (`pin: true`, `scrub: 1`, `anticipatePin: 1`)
 *   choreographing 4 seamless acts (`Hills → Sea → Forest → Heritage`) with slow push-in (`1.0 → 1.18`),
 *   luminous radial iris flash cuts, per-act ambient glow crossfades, baseline-masked headlines paired
 *   opposite frosted HUD quote cards, and a razor-thin bottom timeline scrubber.
 * - Optional drop-in `.mp4` or WebP frame-sequence `<canvas>` scrubbing when `mediaSequence` (or
 *   `window.__DB_CINEMA_MEDIA__`) is provided — zero speculative fetches when absent.
 * - Mobile (`< 768px`) & `prefers-reduced-motion`: Clean non-trapping obsidian vertical editorial cards.
 * - Strictly zero `skewY`, zero `skewX`, and zero 3D tilt wobble.
 */
export function CinemaScrollStage({ mediaSequence = null }) {
  const { spots, openSpot, journeySpots } = useShowcase();
  const hasJourneyDock = journeySpots.length > 0;

  const rootRef = useRef(null);
  const pinStageRef = useRef(null);
  const canvasRef = useRef(null);
  const scrubberFillRef = useRef(null);
  const readoutRef = useRef(null);
  const scrubberDotRef = useRef(null);
  const mobileWrapRef = useRef(null);

  const acts = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
    return ACTS_SPEC.map((spec, idx) => {
      const spot = byId[spec.spotId] ?? spots[idx] ?? spots[0];
      return { ...spec, spot };
    }).filter((item) => Boolean(item.spot));
  }, [spots]);

  const resolvedMedia = useMemo(() => {
    if (mediaSequence) return mediaSequence;
    if (typeof window !== 'undefined' && window.__DB_CINEMA_MEDIA__) {
      return window.__DB_CINEMA_MEDIA__;
    }
    return null;
  }, [mediaSequence]);

  // Preload 4 act cover images cleanly
  useEffect(() => {
    acts.forEach(({ spot }) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = getImageSrc(spot.images.cover, 'full');
    });
  }, [acts]);

  // Desktop Pinned 4-Act ScrollTrigger Choreography + Optional Canvas Frame/Video Scrubbing
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || acts.length === 0) return undefined;

    let refreshRaf = 0;
    const mm = gsap.matchMedia(rootRef);

    // Desktop (`>= 768px`) + motion allowed -> Pinned 4-Act Master Timeline
    mm.add(
      {
        isTabletUp: '(min-width: 768px)',
        motion: MEDIA.motion,
      },
      (ctx) => {
        const { isTabletUp, motion } = ctx.conditions;
        if (!isTabletUp || !motion) return undefined;

        const stage = pinStageRef.current;
        if (!stage) return undefined;

        const photoLayers = acts.map((_, i) => stage.querySelector(`[data-cinema-photo="${i}"]`));
        const imgNodes = acts.map((_, i) => stage.querySelector(`[data-cinema-img="${i}"]`));
        const glowNodes = acts.map((_, i) => stage.querySelector(`[data-cinema-glow="${i}"]`));
        const textBlocks = acts.map((_, i) => stage.querySelector(`[data-cinema-text="${i}"]`));
        const lineNodes = acts.map((_, i) => stage.querySelectorAll(`[data-cinema-line="${i}"]`));
        const quoteBoxes = acts.map((_, i) => stage.querySelector(`[data-cinema-quote="${i}"]`));
        const flashLayer = stage.querySelector('[data-cinema-flash]');
        const markerNodes = acts.map((_, i) => stage.querySelector(`[data-cinema-marker="${i}"]`));

        // Optional canvas scrubbing setup when a video/frame sequence drop-in is explicitly configured
        const canvas = canvasRef.current;
        let canvasCleanup = null;
        let renderCanvasAtProgress = null;

        if (canvas && resolvedMedia?.framePattern && resolvedMedia?.frameCount > 1) {
          const ctx2d = canvas.getContext('2d');
          const totalFrames = resolvedMedia.frameCount;
          const frames = Array.from({ length: totalFrames }, (_, idx) => {
            const image = new Image();
            image.decoding = 'async';
            image.src = formatFrameUrl(resolvedMedia.framePattern, idx + 1);
            return image;
          });

          const resizeCanvas = () => {
            const rect = stage.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.max(1, Math.round(rect.width * dpr));
            canvas.height = Math.max(1, Math.round(rect.height * dpr));
          };
          resizeCanvas();
          window.addEventListener('resize', resizeCanvas, { passive: true });

          renderCanvasAtProgress = (progress) => {
            if (!ctx2d) return;
            const frameIdx = Math.min(totalFrames - 1, Math.max(0, Math.round(progress * (totalFrames - 1))));
            const frameImg = frames[frameIdx];
            if (frameImg?.complete && frameImg.naturalWidth > 0) {
              drawCoverFrame(ctx2d, frameImg, canvas.width, canvas.height);
            }
          };

          canvasCleanup = () => window.removeEventListener('resize', resizeCanvas);
        } else if (canvas && resolvedMedia?.videoSrc) {
          const ctx2d = canvas.getContext('2d');
          const video = document.createElement('video');
          video.src = resolvedMedia.videoSrc;
          video.muted = true;
          video.playsInline = true;
          video.preload = 'auto';

          const resizeCanvas = () => {
            const rect = stage.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.max(1, Math.round(rect.width * dpr));
            canvas.height = Math.max(1, Math.round(rect.height * dpr));
          };
          resizeCanvas();
          window.addEventListener('resize', resizeCanvas, { passive: true });

          const onSeeked = () => {
            if (ctx2d) drawCoverFrame(ctx2d, video, canvas.width, canvas.height);
          };
          video.addEventListener('seeked', onSeeked);

          renderCanvasAtProgress = (progress) => {
            if (Number.isFinite(video.duration) && video.duration > 0) {
              video.currentTime = Math.max(0, Math.min(video.duration - 0.05, progress * video.duration));
            }
          };

          canvasCleanup = () => {
            window.removeEventListener('resize', resizeCanvas);
            video.removeEventListener('seeked', onSeeked);
            video.src = '';
          };
        }

        // Initial deterministic Act 01 visible state so entering the stage is never empty
        photoLayers.forEach((layer, i) => {
          if (!layer) return;
          gsap.set(layer, {
            opacity: 1,
            clipPath: i === 0 ? 'circle(150% at 50% 50%)' : 'circle(0% at 50% 50%)',
          });
        });

        imgNodes.forEach((img, i) => {
          if (img) gsap.set(img, { scale: 1.0, filter: 'brightness(0.86) contrast(1.06)' });
          if (glowNodes[i]) gsap.set(glowNodes[i], { opacity: i === 0 ? 1 : 0 });
        });

        textBlocks.forEach((block, i) => {
          if (block) gsap.set(block, { pointerEvents: i === 0 ? 'auto' : 'none' });
        });

        lineNodes.forEach((lines, i) => {
          if (lines.length > 0) gsap.set(lines, { y: 0, yPercent: i === 0 ? 0 : 105, opacity: i === 0 ? 1 : 0 });
        });

        quoteBoxes.forEach((box, i) => {
          if (box) gsap.set(box, { x: 0, y: i === 0 ? 0 : 20, opacity: i === 0 ? 1 : 0 });
        });

        if (flashLayer) gsap.set(flashLayer, { opacity: 0, scale: 0.72 });

        let lastActiveAct = 0;

        const updateChrome = (progress) => {
          const clamped = Math.max(0, Math.min(1, progress));
          const activeIdx = Math.min(acts.length - 1, Math.floor(clamped * acts.length));
          const activeAct = acts[activeIdx] ?? acts[0];

          if (scrubberFillRef.current) {
            scrubberFillRef.current.style.transform = `scaleX(${clamped.toFixed(4)})`;
            scrubberFillRef.current.style.backgroundColor = activeAct.dotColor;
            scrubberFillRef.current.style.boxShadow = `0 0 14px ${activeAct.glowColor}`;
          }

          if (scrubberDotRef.current) {
            scrubberDotRef.current.style.backgroundColor = activeAct.dotColor;
          }

          if (readoutRef.current) {
            const pct = String(Math.round(clamped * 100)).padStart(3, '0');
            readoutRef.current.textContent = `${activeAct.num} / 0${acts.length} · ${activeAct.coordShort} · ${pct}%`;
          }

          if (lastActiveAct !== activeIdx) {
            lastActiveAct = activeIdx;
            markerNodes.forEach((marker, idx) => {
              if (!marker) return;
              marker.setAttribute('data-active', idx === activeIdx ? 'true' : 'false');
            });
          }

          renderCanvasAtProgress?.(clamped);
        };

        updateChrome(0);

        // Master 4-unit timeline (1.0 unit per act) scrubbed smoothly over +=340% scroll
        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: stage,
            start: 'top top',
            end: '+=340%',
            pin: true,
            scrub: 1,
            anticipatePin: 1,
            onUpdate: (self) => updateChrome(self.progress),
          },
        });

        acts.forEach((act, i) => {
          const t0 = i;
          const isFirst = i === 0;
          const isLast = i === acts.length - 1;
          const img = imgNodes[i];
          const layer = photoLayers[i];
          const glow = glowNodes[i];
          const textBlock = textBlocks[i];
          const lines = lineNodes[i];
          const quote = quoteBoxes[i];
          const isLeft = act.align === 'left';

          // Slow cinematic push-in across each act (`1.0 → 1.18`) + subtle exposure lift
          if (img) {
            tl.fromTo(
              img,
              { scale: 1.0, filter: 'brightness(0.84) contrast(1.06)' },
              { scale: 1.18, filter: 'brightness(0.95) contrast(1.08)', duration: 1.0, ease: 'none' },
              Math.max(0, t0 - 0.1)
            );
          }

          if (!isFirst) {
            // Luminous radial iris flash cut + incoming act circle unveil
            if (flashLayer) {
              tl.fromTo(
                flashLayer,
                { opacity: 0, scale: 0.72 },
                { opacity: 0.56, scale: 1.18, duration: 0.14, ease: 'power2.out' },
                t0 - 0.14
              );
              tl.to(
                flashLayer,
                { opacity: 0, scale: 1.45, duration: 0.18, ease: 'power2.in' },
                t0
              );
            }

            if (layer) {
              tl.fromTo(
                layer,
                { clipPath: 'circle(0% at 50% 50%)' },
                { clipPath: 'circle(150% at 50% 50%)', duration: 0.32, ease: 'power2.inOut' },
                t0 - 0.08
              );
            }

            if (glow) {
              tl.fromTo(glow, { opacity: 0 }, { opacity: 1, duration: 0.28, ease: 'power2.out' }, t0 - 0.06);
            }

            // Headline baseline unmask + opposite floating HUD quote slide-in
            if (textBlock) {
              tl.set(textBlock, { pointerEvents: 'auto' }, t0);
            }

            if (lines.length > 0) {
              tl.fromTo(
                lines,
                { y: 0, yPercent: 105, opacity: 0 },
                { y: 0, yPercent: 0, opacity: 1, duration: 0.22, stagger: 0.035, ease: 'power3.out' },
                t0 + 0.04
              );
            }

            if (quote) {
              tl.fromTo(
                quote,
                { x: isLeft ? 28 : -28, y: 12, opacity: 0 },
                { x: 0, y: 0, opacity: 1, duration: 0.24, ease: 'power3.out' },
                t0 + 0.08
              );
            }
          }

          // Smooth exit fade out right before next act iris cut (keep Act 04 visible to end)
          if (!isLast) {
            const tOut = t0 + 0.74;
            if (lines.length > 0) {
              tl.to(
                lines,
                { y: 0, yPercent: -24, opacity: 0, duration: 0.16, ease: 'power2.in' },
                tOut
              );
            }
            if (quote) {
              tl.to(
                quote,
                { y: -12, opacity: 0, duration: 0.18, ease: 'power2.in' },
                tOut
              );
            }
            if (textBlock) {
              tl.set(textBlock, { pointerEvents: 'none' }, tOut + 0.18);
            }
            if (glow) {
              tl.to(glow, { opacity: 0, duration: 0.22, ease: 'power2.in' }, tOut + 0.04);
            }
          }
        });

        // Anchor dummy progress at 4.0 so the timeline spans strictly 0..4 units
        tl.to({}, { duration: 0.001 }, acts.length);

        refreshRaf = window.requestAnimationFrame(() => ScrollTrigger.refresh());

        return () => {
          canvasCleanup?.();
        };
      }
    );

    // Clean non-trapping vertical scroll entrance on Mobile (`< 768px`)
    mm.add(
      {
        isMobile: '(max-width: 767.98px)',
        motion: MEDIA.motion,
      },
      (ctx) => {
        const { isMobile, motion } = ctx.conditions;
        if (!isMobile || !motion || !mobileWrapRef.current) return undefined;

        const cards = mobileWrapRef.current.querySelectorAll('[data-cinema-mobile-card]');
        cards.forEach((card) => {
          gsap.fromTo(
            card,
            { y: 26, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.65,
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
      window.cancelAnimationFrame(refreshRaf);
      mm.revert();
    };
  }, [acts, resolvedMedia]);

  if (acts.length === 0) return null;

  return (
    <section
      ref={rootRef}
      data-cinema-scroll-stage
      aria-label="Cinematic Bengal scrollytelling showcase"
      className="relative bg-[#050507] text-white"
    >
      {/* =====================================================================
          DESKTOP PINNED FULL-BLEED CINEMA STAGE (`>= 768px`, hidden in reduced-motion)
          ===================================================================== */}
      <div
        ref={pinStageRef}
        data-cinema-pin-stage
        className="relative hidden h-screen w-full overflow-hidden bg-[#050507] md:block motion-reduce:hidden"
      >
        {/* Layered Act Photographs (`scale: 1.0 → 1.18` push-in + circular iris cut) */}
        <div aria-hidden="true" className="absolute inset-0 z-0">
          {acts.map((act, i) => (
            <div
              key={act.spot.id}
              data-cinema-photo={i}
              className="absolute inset-0 h-full w-full overflow-hidden will-change-[clip-path,opacity]"
              style={{
                zIndex: i + 1,
                clipPath: i === 0 ? 'circle(150% at 50% 50%)' : 'circle(0% at 50% 50%)',
              }}
            >
              <img
                data-cinema-img={i}
                src={getImageSrc(act.spot.images.cover, 'full')}
                alt=""
                loading="eager"
                decoding="async"
                draggable={false}
                className="h-full w-full object-cover object-center will-change-transform"
              />
            </div>
          ))}

          {/* Optional scrubbable canvas overlay when `.mp4` / WebP frame sequence is provided */}
          {resolvedMedia && (
            <canvas
              ref={canvasRef}
              data-cinema-canvas
              className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            />
          )}
        </div>

        {/* Obsidian Studio Lighting Vignettes (preserve headline contrast + luminous sky center) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[12]"
          style={{
            background:
              'linear-gradient(to bottom, rgba(5, 5, 7, 0.72) 0%, rgba(5, 5, 7, 0.22) 38%, rgba(5, 5, 7, 0.36) 68%, rgba(5, 5, 7, 0.92) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[12]"
          style={{
            background:
              'radial-gradient(ellipse 80% 70% at 50% 50%, rgba(5, 5, 7, 0) 35%, rgba(5, 5, 7, 0.62) 100%)',
          }}
        />

        {/* Per-Act Atmospheric Ambient Glows */}
        {acts.map((act, i) => (
          <div
            key={`glow-${act.num}`}
            data-cinema-glow={i}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[13] will-change-[opacity]"
            style={{
              opacity: i === 0 ? 1 : 0,
              background:
                act.align === 'left'
                  ? `radial-gradient(54% 48% at 22% 52%, ${act.glowColor}, transparent 74%)`
                  : `radial-gradient(54% 48% at 78% 52%, ${act.glowColor}, transparent 74%)`,
            }}
          />
        ))}

        {/* Luminous Iris / Trailer Cut Flare Pulse */}
        <div
          data-cinema-flash
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[14] opacity-0 mix-blend-screen will-change-[transform,opacity]"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.75) 0%, rgba(255, 243, 214, 0.28) 30%, rgba(5, 5, 7, 0) 68%)',
          }}
        />

        {/* Subtle 3.5% Photographic Film Grain */}
        <div
          aria-hidden="true"
          className="cinema-grain pointer-events-none absolute -inset-8 z-[15] opacity-[0.035] mix-blend-overlay"
          style={{ backgroundImage: FILM_GRAIN_URI, backgroundSize: '180px 180px' }}
        />

        {/* Top Studio Reel Header (generous pt-24 clearance below fixed z-50 Navbar) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto flex max-w-[1600px] items-center justify-between px-6 pt-24 sm:px-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/45 px-3.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.24em] text-white/80 uppercase backdrop-blur-md">
            <Sparkles className="h-3 w-3 text-amber-300" strokeWidth={2.2} aria-hidden="true" />
            <span>Cinematic Reel · Scroll to Direct</span>
          </span>
          <span className="font-mono text-[10px] font-semibold tracking-[0.24em] text-white/50 uppercase">
            Hills → Sea → Forest → Heritage
          </span>
        </div>

        {/* 4 Beat-Synced Editorial Headlines + Opposite Floating HUD Quote Boxes */}
        <div className="relative z-20 mx-auto h-full max-w-[1600px] px-6 sm:px-10">
          {acts.map((act, i) => {
            const isLeft = act.align === 'left';
            return (
                <div
                  key={`beat-${act.num}`}
                  data-cinema-text={i}
                  className={`absolute inset-x-6 top-28 flex items-center sm:inset-x-10 ${
                    hasJourneyDock ? 'bottom-36' : 'bottom-24'
                  } ${isLeft ? 'justify-between' : 'flex-row-reverse justify-between'} gap-8 lg:gap-12`}
                  style={{ pointerEvents: i === 0 ? 'auto' : 'none' }}
                >
                {/* Alternating Display Headline */}
                <div className={`max-w-2xl ${isLeft ? 'text-left' : 'text-right'}`}>
                  <div className="overflow-hidden py-0.5">
                    <p
                      data-cinema-line={i}
                      className={`inline-flex items-center gap-2 font-mono text-xs font-bold tracking-[0.26em] text-white/75 uppercase will-change-transform ${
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
                    className="mt-3 font-display leading-[1.08] font-black tracking-[-0.045em] text-white"
                    style={{ fontSize: 'clamp(2.65rem, 5.8vw, 5.4rem)' }}
                  >
                    <span className="block overflow-hidden pt-[0.04em] pb-[0.15em] -mb-[0.15em]">
                      <span data-cinema-line={i} className="block will-change-transform">
                        {act.headlineLead}
                      </span>
                    </span>
                    <span className="block overflow-hidden pt-[0.04em] pb-[0.16em] -mb-[0.16em]">
                      <span
                        data-cinema-line={i}
                        className="block bg-clip-text pb-[0.12em] -mb-[0.12em] text-transparent will-change-transform"
                        style={{
                          backgroundImage: act.accentGradient,
                          WebkitBackgroundClip: 'text',
                        }}
                      >
                        {act.headlineAccent}
                      </span>
                    </span>
                  </h2>
                </div>

                {/* Opposite Frosted-Glass Floating HUD Quote & Telemetry Pill */}
                <div
                  data-cinema-quote={i}
                  className="w-[310px] shrink-0 rounded-3xl border border-white/15 bg-black/55 p-5 shadow-[0_28px_70px_-24px_rgba(0,0,0,0.88)] backdrop-blur-xl will-change-transform lg:w-[360px] lg:p-6"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-semibold tracking-[0.2em] text-white/60 uppercase">
                    <span className="inline-flex items-center gap-1.5">
                      <Compass className="h-3.5 w-3.5" style={{ color: act.dotColor }} strokeWidth={2} />
                      <span>{act.spot.name}</span>
                    </span>
                    <span className="tabular-nums">{act.stat}</span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-white/90 lg:text-[15px]">
                    “{act.quote}”
                  </p>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                    <span className="font-mono text-[11px] font-medium text-white/65 tabular-nums">
                      {act.spot.coordinates.lat.toFixed(4)}° N, {act.spot.coordinates.lng.toFixed(4)}° E
                    </span>
                    <button
                      type="button"
                      data-cursor="magnetic"
                      onClick={() => openSpot(act.spot.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white transition hover:border-white/50 hover:bg-white hover:text-[#050507] active:scale-95"
                    >
                      <span>Open Guide</span>
                      <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Ultra-Minimal 2026 Bottom Timeline Scrubber & Live Frame Telemetry */}
        <div
          className={`pointer-events-none absolute right-6 left-6 z-30 mx-auto max-w-[1600px] sm:right-10 sm:left-10 lg:right-28 ${
            hasJourneyDock ? 'bottom-20 sm:bottom-[76px]' : 'bottom-6'
          }`}
        >
          <div
            data-cinema-scrubber
            className="rounded-2xl border border-white/12 bg-black/50 px-4 py-3 backdrop-blur-xl sm:px-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 sm:gap-3">
                {acts.map((act, idx) => (
                  <div
                    key={`marker-${act.num}`}
                    data-cinema-marker={idx}
                    data-active={idx === 0 ? 'true' : 'false'}
                    className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.2em] text-white/45 uppercase transition-colors duration-200 data-[active=true]:text-white sm:text-[11px]"
                  >
                    <span>{act.num}</span>
                    <span className="hidden lg:inline">{act.spot.category}</span>
                    {idx < acts.length - 1 && (
                      <span className="ml-1 text-white/20 sm:ml-2" aria-hidden="true">
                        ·
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.18em] text-white/85 uppercase tabular-nums sm:text-[11px]">
                <span
                  ref={scrubberDotRef}
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: acts[0].dotColor }}
                />
                <span ref={readoutRef} data-cinema-readout>
                  01 / 04 · 23.38° N · 000%
                </span>
              </div>
            </div>

            <div className="mt-2.5 h-[2px] w-full overflow-hidden rounded-full bg-white/15">
              <div
                ref={scrubberFillRef}
                data-cinema-scrubber-fill
                className="h-full w-full origin-left scale-x-0 rounded-full will-change-transform"
                style={{ backgroundColor: acts[0].dotColor }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          MOBILE (< 768px) & REDUCED MOTION: Effortless Non-Trapping Vertical Sequence
          ===================================================================== */}
      <div
        ref={mobileWrapRef}
        data-cinema-mobile
        className="mx-auto max-w-[1600px] px-3 py-14 sm:px-5 md:hidden motion-reduce:block"
      >
        <div className="mb-8 px-1">
          <p className="inline-flex items-center gap-2 font-mono text-[10px] font-bold tracking-[0.24em] text-amber-300/90 uppercase">
            <Sparkles className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
            <span>Cinematic Scrollytelling · 04 Acts</span>
          </p>
          <h2 className="mt-2 font-display text-3xl leading-tight font-black tracking-[-0.04em] text-white">
            Four landscapes in motion.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 motion-reduce:md:grid-cols-2">
          {acts.map((act) => (
            <article
              key={`mob-${act.num}`}
              data-cinema-mobile-card
              className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#0b0d12]"
            >
              <div className="relative h-64 w-full overflow-hidden">
                <img
                  src={getImageSrc(act.spot.images.cover, 'card')}
                  alt={act.spot.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/35 to-transparent"
                />
                <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.18em] text-white uppercase backdrop-blur-md">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: act.dotColor }}
                    aria-hidden="true"
                  />
                  <span>{act.chapter}</span>
                </div>
              </div>

              <div className="p-5">
                <h3 className="font-display text-2xl leading-[1.02] font-black tracking-[-0.03em] text-white">
                  {act.headlineLead}{' '}
                  <span
                    className="bg-clip-text text-transparent"
                    style={{ backgroundImage: act.accentGradient, WebkitBackgroundClip: 'text' }}
                  >
                    {act.headlineAccent}
                  </span>
                </h3>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">“{act.quote}”</p>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <span className="font-mono text-[10px] font-medium text-slate-400 tabular-nums">
                    {act.stat}
                  </span>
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
