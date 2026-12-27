import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight, Crosshair } from 'lucide-react';
import { CHAPTERS, SITE_META } from '@data';
import { useDhakaTelemetry, useMagnetic, useShowcase } from '@hooks';
import { gsap, MEDIA, scrollToTarget } from '@animations';

const WORDMARK_LETTERS = 'BANGLADESH'.split('');

/**
 * Architectural Closing Footer (`#0A0A0B`):
 * - Staggered hairline border draw (`scaleX: 0 -> 1`) + staggered editorial link/info columns.
 * - Monumental bottom `BANGLADESH` wordmark with scroll-scrubbed kinetic letter-rise & parallax settle,
 *   clean solid stone/white letter tones (zero gradient text or neon blurs), and interactive wave lift.
 */
export function Footer() {
  const { spots, viewMode, setViewMode, journeySpots, openPosterStudio } = useShowcase();
  const dhakaTelemetry = useDhakaTelemetry();
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const footerRef = useRef(null);
  const cardRef = useRef(null);
  const arrowPrimaryRef = useRef(null);
  const arrowSecondaryRef = useRef(null);
  const letterNodesRef = useRef([]);
  const backBtnRef = useMagnetic({ strengthX: 16, strengthY: 10 });

  useLayoutEffect(() => {
    const mm = gsap.matchMedia(footerRef);

    mm.add(MEDIA.motion, () => {
      const scope = footerRef.current;
      if (!scope) return;

      const card = scope.querySelector('[data-footer-card]');
      const rules = scope.querySelectorAll('[data-footer-rule]');
      const reveals = scope.querySelectorAll('[data-footer-reveal]');
      const letters = scope.querySelectorAll('[data-footer-letter]');
      const ridgeBack = scope.querySelector('[data-footer-ridge-back]');
      const ridgeFront = scope.querySelector('[data-footer-ridge-front]');

      if (card) {
        gsap.fromTo(
          card,
          { scale: 0.98, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.78,
            ease: 'power3.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: scope, start: 'top 98%', once: true, fastScrollEnd: true },
          }
        );
      }

      if (rules.length > 0) {
        gsap.fromTo(
          rules,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 0.85,
            stagger: 0.1,
            ease: 'expo.out',
            transformOrigin: 'left center',
            immediateRender: false,
            clearProps: 'transform',
            scrollTrigger: { trigger: scope, start: 'top 90%', once: true, fastScrollEnd: true },
          }
        );
      }

      if (reveals.length > 0) {
        gsap.fromTo(
          reveals,
          { y: 16, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.48,
            stagger: 0.035,
            ease: 'power3.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: scope, start: 'top 98%', once: true, fastScrollEnd: true },
          }
        );
      }

      // Scrubbed kinetic letter-rise & silhouette parallax settle
      const riseTl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: scope,
          start: 'top 96%',
          end: 'bottom-=16 bottom',
          scrub: 1,
        },
      });

      if (letters.length > 0) {
        riseTl.fromTo(
          letters,
          { yPercent: 35, opacity: 0.25 },
          { yPercent: 0, opacity: 1, stagger: 0.025, immediateRender: false },
          0
        );
      }

      if (ridgeBack) {
        riseTl.fromTo(ridgeBack, { yPercent: 14 }, { yPercent: 0, immediateRender: false }, 0);
      }

      if (ridgeFront) {
        riseTl.fromTo(ridgeFront, { yPercent: 8 }, { yPercent: 0, immediateRender: false }, 0);
      }
    });

    return () => mm.revert();
  }, []);

  // Refined 3D elastic letter wave on hover
  useEffect(() => {
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    if (reduce) return;

    letterNodesRef.current.forEach((node, idx) => {
      if (!node) return;
      if (hoveredIdx === null) {
        gsap.to(node, {
          y: 0,
          scale: 1,
          rotationX: 0,
          duration: 0.72,
          ease: 'elastic.out(1, 0.42)',
          overwrite: 'auto',
        });
        return;
      }

      const dist = Math.abs(hoveredIdx - idx);
      const liftY = dist === 0 ? -16 : dist === 1 ? -9.5 : dist === 2 ? -4 : dist === 3 ? -1.2 : 0;
      const scaleVal = dist === 0 ? 1.06 : dist === 1 ? 1.034 : dist === 2 ? 1.014 : dist === 3 ? 1.004 : 1;
      const rotX = dist === 0 ? 8 : dist === 1 ? 4 : dist === 2 ? 1.5 : 0;

      gsap.to(node, {
        y: liftY,
        scale: scaleVal,
        rotationX: rotX,
        transformPerspective: 800,
        duration: 0.58,
        ease: 'elastic.out(1, 0.44)',
        overwrite: 'auto',
      });
    });
  }, [hoveredIdx]);

  const handleBackBtnEnter = () => {
    const primary = arrowPrimaryRef.current;
    const secondary = arrowSecondaryRef.current;
    if (!primary || !secondary || window.matchMedia(MEDIA.reduceMotion).matches) return;

    const tl = gsap.timeline({ defaults: { overwrite: 'auto' } });
    tl.set(primary, { yPercent: 0, opacity: 1 });
    tl.set(secondary, { yPercent: 140, opacity: 1 });
    tl.to(primary, { yPercent: -140, opacity: 0, duration: 0.24, ease: 'power3.in' }, 0);
    tl.to(secondary, { yPercent: 0, opacity: 1, duration: 0.42, ease: 'back.out(2)' }, 0.08);
    tl.add(() => {
      gsap.set(primary, { clearProps: 'transform,opacity' });
      gsap.set(secondary, { yPercent: 140, opacity: 0 });
    });
  };

  const handleChapterJump = (chapter) => {
    if (viewMode !== 'editorial') {
      setViewMode('editorial');
      window.setTimeout(() => scrollToTarget(`#${chapter.id}`, { offset: -148 }), 420);
      return;
    }
    scrollToTarget(`#${chapter.id}`, { offset: -148 });
  };

  const hasJourneyDock = journeySpots.length > 0;

  return (
    <footer
      ref={footerRef}
      className={`relative z-0 mt-10 overflow-x-clip px-3 sm:mt-14 sm:px-5 ${
        hasJourneyDock ? 'pb-20 sm:pb-24 lg:pb-5' : 'pb-3 sm:pb-5'
      }`}
    >
      <div
        ref={cardRef}
        data-footer-card
        className="relative isolate mx-auto max-w-[1600px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0A0A0B] px-5 pt-10 pb-6 text-white transition-colors duration-300 will-change-transform sm:px-10 sm:pt-14 lg:px-14"
      >
        <div
          data-footer-rule
          aria-hidden="true"
          className="mb-8 h-px w-full origin-left bg-white/10 will-change-transform"
        />

        {/* Upper Editorial Row + Poster Studio & Back to Top */}
        <div className="relative z-20 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p data-footer-reveal className="font-mono text-[11px] font-semibold tracking-[0.22em] text-stone-400 uppercase">
              {SITE_META.edition}
            </p>
            <p
              data-footer-reveal
              className="mt-3 font-display text-2xl leading-[1.18] pb-[0.08em] font-bold tracking-[-0.02em] text-stone-100 sm:text-3xl"
            >
              {SITE_META.tagline}.
            </p>
            <p data-footer-reveal className="mt-3 text-sm leading-relaxed text-zinc-400">
              A purely visual showcase and travel guide — no bookings, no pricing. Photography courtesy of Wikimedia
              Commons contributors; tap the credit on any photo for its source and license.
            </p>
            <div data-footer-reveal className="mt-5">
              <span
                data-footer-dhaka-telemetry
                className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-white/20 bg-[#16171B] px-3.5 py-1.5 font-mono text-[11px] font-medium tracking-wide text-stone-200 tabular-nums"
              >
                <Crosshair className="h-3.5 w-3.5 shrink-0 text-stone-300" strokeWidth={1.85} aria-hidden="true" />
                <span>23.6850° N, 90.3563° E</span>
                <span className="text-white/35" aria-hidden="true">
                  ·
                </span>
                <span>{spots.length} Curated Destinations</span>
                <span className="text-white/35" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#FAF9F6]">
                  {dhakaTelemetry.clock} {dhakaTelemetry.utcLabel}
                </span>
                <span className="text-white/35" aria-hidden="true">
                  ·
                </span>
                <span className="text-stone-200">{dhakaTelemetry.daylightPhase}</span>
              </span>
            </div>
          </div>

          <div data-footer-reveal className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-footer-poster-studio
              data-cursor="magnetic"
              onClick={() => openPosterStudio()}
              className="inline-flex h-11 w-fit items-center gap-2 rounded-xl border border-white/15 bg-[#111113] px-5 text-sm font-medium text-stone-100 transition-colors hover:border-white/35 hover:bg-white/[0.08] active:scale-95"
            >
              <span>Bengal Poster Studio</span>
              <ArrowUpRight className="h-4 w-4 text-stone-300" strokeWidth={1.85} aria-hidden="true" />
            </button>
            <button
              ref={backBtnRef}
              type="button"
              data-footer-back-top
              data-cursor="magnetic"
              onPointerEnter={handleBackBtnEnter}
              onClick={() => scrollToTarget(0, { offset: 0 })}
              className="group inline-flex h-11 w-fit items-center gap-2.5 rounded-xl bg-[#FAF9F6] px-5 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-stone-200 active:scale-95"
            >
              <span className="relative inline-flex h-4 w-4 items-center justify-center overflow-hidden">
                <ArrowUp
                  ref={arrowPrimaryRef}
                  data-back-arrow
                  className="h-4 w-4 will-change-transform"
                  strokeWidth={2.2}
                />
                <ArrowUp
                  ref={arrowSecondaryRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-4 w-4 translate-y-[140%] opacity-0 will-change-transform"
                  strokeWidth={2.2}
                />
              </span>
              Back to top
            </button>
          </div>
        </div>

        {/* Architectural Horizon Silhouette & Monumental BANGLADESH Wordmark */}
        <div
          data-footer-horizon-stage
          aria-hidden="true"
          className="relative z-10 mt-10 w-full [container-type:inline-size] sm:mt-12"
        >
          <svg
            data-footer-ridge-back
            viewBox="0 0 1440 240"
            preserveAspectRatio="none"
            className="pointer-events-none absolute -inset-x-6 bottom-0 z-[2] h-[88%] w-[calc(100%+3rem)] will-change-transform"
          >
            <path
              fill="rgba(255, 255, 255, 0.025)"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="1"
              d="M0,128 C96,104 176,68 272,74 C368,80 442,132 542,116 C644,98 726,42 828,48 C924,54 1002,112 1098,104 C1194,96 1284,54 1372,68 C1402,73 1424,84 1440,92 L1440,240 L0,240 Z"
            />
          </svg>

          <div
            data-footer-mask
            onPointerLeave={() => setHoveredIdx(null)}
            className="relative z-[10] overflow-visible px-1 pt-7"
          >
            <div
              className="flex w-full items-end justify-between pb-8 font-display leading-[1.15] font-bold tracking-tight select-none [perspective:800px]"
              style={{ fontSize: 'clamp(1.5rem, 12.2cqw, 12.2rem)' }}
            >
              {WORDMARK_LETTERS.map((char, index) => {
                const dist = hoveredIdx === null ? null : Math.abs(hoveredIdx - index);
                const activeTone =
                  dist === 0
                    ? 'text-white'
                    : dist === 1
                      ? 'text-stone-200'
                      : dist === 2
                        ? 'text-stone-300'
                        : 'text-white/30';

                return (
                  <span key={index} data-footer-letter className="inline-block will-change-transform">
                    <span
                      ref={(el) => {
                        letterNodesRef.current[index] = el;
                      }}
                      data-footer-hover-letter={index}
                      onPointerEnter={() => setHoveredIdx(index)}
                      className={`inline-block cursor-default origin-bottom pb-2 transition-colors duration-300 will-change-transform ${activeTone}`}
                    >
                      {char}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>

          <svg
            data-footer-ridge-front
            viewBox="0 0 1440 80"
            preserveAspectRatio="none"
            className="pointer-events-none absolute -inset-x-6 -bottom-2 z-[12] h-7 w-[calc(100%+3rem)] will-change-transform sm:h-9"
          >
            <path
              fill="#0A0A0B"
              stroke="rgba(255, 255, 255, 0.1)"
              strokeWidth="1"
              d="M0,46 C128,28 242,58 384,48 C518,38 636,16 768,22 C902,28 1024,56 1164,46 C1272,38 1368,20 1440,30 L1440,80 L0,80 Z"
            />
          </svg>
        </div>

        {/* Draw-in bottom divider + Interactive Chapter Jump Links */}
        <div
          data-footer-rule
          aria-hidden="true"
          className="relative z-20 mt-2 h-px w-full origin-left bg-white/10 will-change-transform"
        />
        <div
          data-footer-reveal
          className="relative z-20 flex flex-col gap-2 pt-5 text-xs text-zinc-400 will-change-transform sm:flex-row sm:items-center sm:justify-between lg:pr-20"
        >
          <span>© 2026 {SITE_META.name}</span>
          <nav aria-label="Footer chapters" className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {CHAPTERS.map((chapter, index) => (
              <Fragment key={chapter.id}>
                <button
                  type="button"
                  data-footer-chapter-link={chapter.id}
                  data-cursor="magnetic"
                  onClick={() => handleChapterJump(chapter)}
                  className="relative py-0.5 text-stone-300 transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-white after:transition-transform after:duration-300 hover:text-white hover:after:scale-x-100 active:scale-95"
                >
                  {chapter.title}
                </button>
                {index < CHAPTERS.length - 1 && (
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                )}
              </Fragment>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
