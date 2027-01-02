import { Fragment, memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight, Crosshair, Moon, Sun } from 'lucide-react';
import { CHAPTERS, SITE_META } from '@data';
import { useDhakaTelemetry, useMagnetic, useShowcase } from '@hooks';
import { gsap, MEDIA, scrollToTarget } from '@animations';
import { BrandWordmark } from '../BrandLogoMark.jsx';
import { AtmosphereControlPill } from '../SeasonalAtmosphere.jsx';

const WORDMARK_LETTERS = 'BANGLADESH'.split('');

const FooterDhakaTelemetry = memo(function FooterDhakaTelemetry({ spotCount }) {
  const dhakaTelemetry = useDhakaTelemetry();
  const DaylightIcon = dhakaTelemetry.daylightIcon === 'sun' ? Sun : Moon;

  return (
    <dl
      data-footer-dhaka-telemetry
      className="space-y-3 font-mono text-[11px] tabular-nums"
    >
      <div>
        <dt className="text-[10px] tracking-[0.18em] text-[#9C978E] uppercase">Dhaka Local Time</dt>
        <dd className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#F2EFE9]">
            {dhakaTelemetry.clock}
          </span>
          <span
            data-dhaka-daylight
            className="inline-flex items-center gap-1.5 font-sans text-[11px] font-medium whitespace-nowrap text-[#C8C3B9]"
          >
            <DaylightIcon
              className="h-3 w-3 shrink-0 text-[#9C978E]"
              strokeWidth={1.25}
              aria-hidden="true"
            />
            <span>{dhakaTelemetry.daylightPhase}</span>
          </span>
        </dd>
        <dd className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <span className="text-[10px] tracking-[0.14em] text-[#9C978E] uppercase">
            {dhakaTelemetry.utcLabel}
          </span>
          <AtmosphereControlPill />
        </dd>
      </div>
      <div className="border-t border-white/[0.07] pt-3">
        <dt className="flex items-center gap-1.5 text-[10px] tracking-[0.18em] text-[#9C978E] uppercase">
          <Crosshair className="h-3 w-3 shrink-0 text-[#9C978E]" strokeWidth={1.25} aria-hidden="true" />
          Coordinates
        </dt>
        <dd className="mt-1 text-[#C8C3B9]">{spotCount} Curated Destinations</dd>
      </div>
    </dl>
  );
});

/**
 * Architectural Closing Footer (`#0A0A0B`):
 * - Staggered hairline border draw (`scaleX: 0 -> 1`) + staggered editorial link/info columns.
 * - Monumental bottom `BANGLADESH` wordmark with scroll-scrubbed kinetic letter-rise & parallax settle,
 *   clean solid stone/white letter tones (zero gradient text or neon blurs), and interactive wave lift.
 */
export function Footer() {
  const { spots, viewMode, setViewMode, journeySpots, openPosterStudio } = useShowcase();
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const footerRef = useRef(null);
  const cardRef = useRef(null);
  const arrowPrimaryRef = useRef(null);
  const arrowSecondaryRef = useRef(null);
  const letterNodesRef = useRef([]);
  const pendingJumpCleanupRef = useRef(null);
  const backBtnRef = useMagnetic({ strengthX: 16, strengthY: 10 });

  useEffect(() => {
    return () => {
      pendingJumpCleanupRef.current?.();
      pendingJumpCleanupRef.current = null;
    };
  }, []);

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

      // Skip scroll-triggered opacity hiding on desktop (md+) where the footer uses
      // pure CSS sticky curtain reveal behind <main>, so it is always crisp at opacity: 1.
      const isStickyDesktop = window.matchMedia('(min-width: 768px)').matches;
      if (isStickyDesktop) return;

      if (card) {
        gsap.fromTo(
          card,
          { scale: 0.98, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.78,
            ease: 'expo.out',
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
            duration: 0.56,
            stagger: 0.035,
            ease: 'expo.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: scope, start: 'top 98%', once: true, fastScrollEnd: true },
          }
        );
      }

      // Gentle one-shot arrival on monumental BANGLADESH wordmark
      const wordmarkMask = scope.querySelector('[data-footer-mask]');
      if (wordmarkMask) {
        gsap.fromTo(
          wordmarkMask,
          { y: 36, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.95,
            ease: 'power3.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: wordmarkMask,
              start: 'top 94%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
      }

      // Scrubbed ridge silhouette parallax settle
      const riseTl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: scope,
          start: 'top 96%',
          end: 'bottom-=16 bottom',
          scrub: 0.75,
        },
      });

      if (letters.length > 0) {
        riseTl.fromTo(
          letters,
          { yPercent: 18 },
          { yPercent: 0, stagger: 0.02, immediateRender: false },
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
    pendingJumpCleanupRef.current?.();
    pendingJumpCleanupRef.current = null;

    if (viewMode !== 'editorial') {
      let rafId = 0;
      const onRendered = (ev) => {
        if (ev?.detail?.mode !== 'editorial') return;
        window.removeEventListener('db:view-rendered', onRendered);
        rafId = window.requestAnimationFrame(() => {
          pendingJumpCleanupRef.current = null;
          scrollToTarget(`#${chapter.id}`, { offset: -148 });
        });
      };
      pendingJumpCleanupRef.current = () => {
        window.removeEventListener('db:view-rendered', onRendered);
        if (rafId) window.cancelAnimationFrame(rafId);
      };
      window.addEventListener('db:view-rendered', onRendered);
      setViewMode('editorial');
      return;
    }
    scrollToTarget(`#${chapter.id}`, { offset: -148 });
  };

  const hasJourneyDock = journeySpots.length > 0;

  return (
    <footer
      ref={footerRef}
      data-obsidian-gallery="footer"
      className={`relative z-0 w-full overflow-x-clip border-t border-white/10 bg-[#090A0C] text-[#F2EFE9] md:sticky md:bottom-0 ${
        hasJourneyDock ? 'pb-20 sm:pb-24 lg:pb-6' : 'pb-5 sm:pb-6'
      }`}
    >
      <div
        ref={cardRef}
        data-footer-card
        className="relative isolate mx-auto max-w-[1600px] overflow-hidden px-4 pt-12 sm:px-8 sm:pt-14 lg:px-12"
      >
        {/* 3-Column Museum Exhibition Colophon Grid */}
        <div
          data-footer-colophon
          className="relative z-20 grid grid-cols-1 divide-y divide-white/10 border-y border-white/10 lg:grid-cols-12 lg:divide-x lg:divide-y-0"
        >
          {/* Col 1: Archive Note + Actions */}
          <div data-footer-reveal className="flex flex-col justify-between gap-5 py-5 lg:col-span-5 lg:py-6 lg:pr-10">
            <div>
              <BrandWordmark markSize={24} className="mb-5 text-[#F2EFE9]" />
              <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-[#9C978E] uppercase">
                {SITE_META.edition} · COLOPHON
              </p>
              <p className="mt-3 font-display text-2xl leading-[1.2] pb-[0.08em] font-semibold tracking-[-0.02em] text-[#F2EFE9] sm:text-[1.75rem]">
                Discover Bangladesh —{' '}
                <span className="font-serif text-[1.08em] font-normal italic text-[#C8C3B9]">
                  A curated visual archive.
                </span>
              </p>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#9C978E]">
                48 landscapes across 8 divisions and 6 seasons of Bengal. Photography courtesy of Wikimedia Commons
                contributors; open any frame for full source attribution.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-footer-poster-studio
                data-cursor="magnetic"
                onClick={() => openPosterStudio()}
                className="inline-flex h-10 w-fit items-center gap-2 rounded-lg border border-white/15 bg-[#111317] px-4 text-xs font-medium text-[#F2EFE9] transition-colors hover:border-white/35 hover:bg-white/[0.08] active:scale-95"
              >
                <span>Bengal Poster Studio</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#9C978E]" strokeWidth={1.25} aria-hidden="true" />
              </button>
              <button
                ref={backBtnRef}
                type="button"
                data-footer-back-top
                data-cursor="magnetic"
                onPointerEnter={handleBackBtnEnter}
                onClick={() => scrollToTarget(0, { offset: 0 })}
                className="group inline-flex h-10 w-fit items-center gap-2 rounded-lg bg-[#F2EFE9] px-4 text-xs font-semibold text-[#090A0C] transition-colors hover:bg-white active:scale-95"
              >
                <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center overflow-hidden">
                  <ArrowUp
                    ref={arrowPrimaryRef}
                    data-back-arrow
                    className="h-3.5 w-3.5 will-change-transform"
                    strokeWidth={1.25}
                  />
                  <ArrowUp
                    ref={arrowSecondaryRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-3.5 w-3.5 translate-y-[140%] opacity-0 will-change-transform"
                    strokeWidth={1.25}
                  />
                </span>
                Back to top
              </button>
            </div>
          </div>

          {/* Col 2: Direct Archive Index */}
          <nav
            aria-label="Archive index"
            data-footer-reveal
            className="flex flex-col py-5 lg:col-span-4 lg:px-10 lg:py-6"
          >
            <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-[#9C978E] uppercase">
              DIRECT INDEX
            </p>
            <ul className="mt-3 divide-y divide-white/[0.07]">
              {CHAPTERS.map((chapter) => (
                <li key={chapter.id}>
                  <button
                    type="button"
                    data-footer-chapter-link={chapter.id}
                    data-cursor="magnetic"
                    onClick={() => handleChapterJump(chapter)}
                    className="group flex w-full items-center justify-between py-2 text-left text-sm text-[#C8C3B9] transition-colors hover:text-[#F2EFE9]"
                  >
                    <span className="flex items-baseline gap-3">
                      <span
                        className="font-mono text-[11px] tabular-nums"
                        style={{ color: chapter.accentLight }}
                      >
                        {chapter.number}
                      </span>
                      <span className="swiss-underline-group">{chapter.title}</span>
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-[#9C978E] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F2EFE9]"
                      strokeWidth={1.25}
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  data-cursor="magnetic"
                  onClick={() => scrollToTarget('#seasons', { offset: -88 })}
                  className="group flex w-full items-center justify-between py-2 text-left text-sm text-[#C8C3B9] transition-colors hover:text-[#F2EFE9]"
                >
                  <span className="flex items-baseline gap-3">
                    <span className="font-mono text-[11px] text-[#9C978E] tabular-nums">05</span>
                    <span className="swiss-underline-group">
                      Six Seasons{' '}
                      <span
                        className="tracking-normal text-[#9C978E]"
                        style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
                      >
                        (ষড়ঋতু)
                      </span>
                    </span>
                  </span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 text-[#9C978E] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F2EFE9]"
                    strokeWidth={1.25}
                    aria-hidden="true"
                  />
                </button>
              </li>
              <li>
                <button
                  type="button"
                  data-cursor="magnetic"
                  onClick={() => scrollToTarget('#atlas', { offset: -88 })}
                  className="group flex w-full items-center justify-between py-2 text-left text-sm text-[#C8C3B9] transition-colors hover:text-[#F2EFE9]"
                >
                  <span className="flex items-baseline gap-3">
                    <span className="font-mono text-[11px] text-[#9C978E] tabular-nums">06</span>
                    <span className="swiss-underline-group">3D Relief Atlas</span>
                  </span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 text-[#9C978E] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F2EFE9]"
                    strokeWidth={1.25}
                    aria-hidden="true"
                  />
                </button>
              </li>
            </ul>
          </nav>

          {/* Col 3: Live Dhaka Telemetry */}
          <div
            data-footer-reveal
            className="flex flex-col justify-between gap-5 py-5 lg:col-span-3 lg:py-6 lg:pl-10"
          >
            <div>
              <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-[#9C978E] uppercase">
                LIVE TELEMETRY
              </p>
              <div className="mt-4">
                <FooterDhakaTelemetry spotCount={spots.length} />
              </div>
            </div>
            <p className="font-mono text-[10px] tracking-[0.12em] whitespace-nowrap text-[#9C978E] uppercase tabular-nums">
              GEO CENTER · 23.6850° N · 90.3563° E
            </p>
          </div>
        </div>

        {/* Architectural Horizon Silhouette & Monumental BANGLADESH Wordmark */}
        <div
          data-footer-horizon-stage
          aria-hidden="true"
          className="relative z-10 mt-6 w-full [container-type:inline-size] sm:mt-8"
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
            className="relative z-[10] overflow-visible px-2 pt-3"
          >
            <div
              className="flex w-full items-end justify-between pb-4 font-display leading-[1.15] font-bold tracking-tight select-none [perspective:800px]"
              style={{ fontSize: 'clamp(1.5rem, 12.2cqw, 12.2rem)' }}
            >
              {WORDMARK_LETTERS.map((char, index) => {
                const dist = hoveredIdx === null ? null : Math.abs(hoveredIdx - index);
                // [Graphic #19] Whisper-subtle vertical metallic-ivory tonal sheen gradient
                const activeTone =
                  dist === 0
                    ? 'text-[#F2EFE9]'
                    : dist === 1
                      ? 'text-[#F2EFE9]/90'
                      : 'bg-gradient-to-b from-[#F2EFE9] via-[#F2EFE9]/90 to-[#F2EFE9]/45 bg-clip-text text-transparent';

                return (
                  <span key={index} data-footer-letter className="inline-block will-change-transform">
                    <span
                      ref={(el) => {
                        letterNodesRef.current[index] = el;
                      }}
                      data-footer-hover-letter={index}
                      onPointerEnter={() => setHoveredIdx(index)}
                      className={`inline-block cursor-default origin-bottom py-1 pb-2 transition-colors duration-300 will-change-transform ${activeTone}`}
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
              fill="#090A0C"
              stroke="rgba(242, 239, 233, 0.1)"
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
          className="relative z-20 flex flex-col gap-2 pt-4 text-xs text-zinc-400 will-change-transform sm:flex-row sm:items-center sm:justify-between lg:pr-20"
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
                  className="swiss-underline py-0.5 text-stone-300 transition-colors hover:text-white active:scale-95"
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
