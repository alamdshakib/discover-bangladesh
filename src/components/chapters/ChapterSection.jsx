import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getBentoSpans } from '@utils';
import { ChapterHeader } from './ChapterHeader.jsx';
import { SpotCard } from '../spots/SpotCard.jsx';
import { MagneticWrap } from '../MagneticWrap.jsx';
import { ChapterEndMark } from '../ui/ChapterEndMark.jsx';
import { HeritageTimeline } from '../HeritageTimeline.jsx';

const DEFAULT_VISIBLE = 6;

export function ChapterSection({ chapter, spots, isFiltered = false, spotNumberById, onOpen }) {
  const scopeRef = useRef(null);
  const expandBtnRef = useRef(null);
  const hasToggledRef = useRef(false);
  const extraCtxRef = useRef(null);
  const [expanded, setExpanded] = useState(false);

  const hasOverflow = !isFiltered && spots.length > DEFAULT_VISIBLE;
  const isExpanded = expanded && hasOverflow;
  const visibleSpots = hasOverflow && !isExpanded ? spots.slice(0, DEFAULT_VISIBLE) : spots;
  const hiddenCount = Math.max(0, spots.length - DEFAULT_VISIBLE);
  const spans = getBentoSpans(visibleSpots.length, chapter.category);
  const coverUrl = spots[1]?.images.cover ?? spots[0]?.images.cover;
  const baseKey = `${isFiltered ? 'filtered' : 'default'}:${spots
    .slice(0, isFiltered ? spots.length : DEFAULT_VISIBLE)
    .map((s) => s.id)
    .join(',')}`;

  // 1. Chapter Banner ScrollTrigger choreography (independent of Show More state)
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(scopeRef);

    mm.add(MEDIA.motion, () => {
      const scope = scopeRef.current;
      const banner = scope.querySelector('[data-chapter-banner]');
      const glow = scope.querySelector('[data-chapter-glow]');
      const numberScrub = scope.querySelector('[data-chapter-number-scrub]');
      const titleScrub = scope.querySelector('[data-chapter-title-scrub]');
      const bgScrub = scope.querySelector('[data-chapter-bg]');
      const bannerDesc = scope.querySelector('[data-chapter-desc]');
      const contours = scope.querySelectorAll('[data-chapter-contour]');
      const rule = scope.querySelector('[data-chapter-rule]');
      const headlineMasks = scope.querySelectorAll('[data-chapter-number], [data-chapter-title], [data-chapter-word]');
      const hudPill = scope.querySelector('[data-chapter-hud-pill]');
      const watermark = scope.querySelector('[data-chapter-watermark]');
      const gridEl = scope.querySelector('[data-chapter-grid]');

      if (!banner) return;

      const expandTl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: banner,
          start: 'top 95%',
          end: 'top 25%',
          scrub: 0.7,
        },
      });

      if (glow) {
        expandTl.fromTo(
          glow,
          { opacity: 0.25, xPercent: -12 },
          { opacity: 0.9, xPercent: 8, immediateRender: false },
          0
        );
      }

      const innerScrubTl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: banner,
          start: 'top 95%',
          end: 'bottom 20%',
          scrub: 0.75,
        },
      });

      if (numberScrub) {
        innerScrubTl.fromTo(numberScrub, { x: -24 }, { x: 0, immediateRender: false }, 0);
      }
      if (titleScrub) {
        innerScrubTl.fromTo(titleScrub, { x: 20 }, { x: 0, immediateRender: false }, 0);
      }
      if (bgScrub) {
        innerScrubTl.fromTo(
          bgScrub,
          { yPercent: -8, scale: 1.12 },
          { yPercent: 8, scale: 1.04, immediateRender: false },
          0
        );
      }

      const detailsTl = gsap.timeline({
        scrollTrigger: {
          trigger: banner,
          start: 'top 88%',
          once: true,
          fastScrollEnd: true,
        },
      });

      if (contours.length > 0) {
        contours.forEach((path) => {
          const len = typeof path.getTotalLength === 'function' ? path.getTotalLength() : 1400;
          detailsTl.fromTo(
            path,
            { strokeDasharray: len, strokeDashoffset: len },
            { strokeDashoffset: 0, duration: 1.25, ease: 'power2.out', immediateRender: false },
            0
          );
        });
      }

      if (rule) {
        detailsTl.fromTo(
          rule,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 0.85,
            ease: 'expo.out',
            transformOrigin: 'left center',
            immediateRender: false,
            clearProps: 'transform',
          },
          0.04
        );
      }

      if (headlineMasks.length > 0) {
        const maskWrappers = banner.querySelectorAll('[data-chapter-mask]');
        detailsTl.fromTo(
          headlineMasks,
          { yPercent: 110, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.82,
            stagger: 0.045,
            ease: 'expo.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            onComplete: () => {
              maskWrappers.forEach((el) => {
                el.style.overflow = 'visible';
              });
            },
          },
          0.06
        );
      }

      if (bannerDesc) {
        detailsTl.fromTo(
          bannerDesc,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            ease: 'power3.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
          },
          0.14
        );
      }

      if (hudPill) {
        detailsTl.fromTo(
          hudPill,
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            ease: 'power3.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
          },
          0.2
        );
      }

      const epigraphMask = scope.querySelector('[data-chapter-epigraph-mask]');
      const epigraphInner = scope.querySelector('[data-chapter-epigraph-inner]');
      if (epigraphInner) {
        gsap.fromTo(
          epigraphInner,
          { yPercent: 105, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.85,
            ease: 'power4.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            onComplete: () => {
              if (epigraphMask) epigraphMask.style.overflow = 'visible';
            },
            scrollTrigger: {
              trigger: epigraphMask ?? epigraphInner,
              start: 'top 88%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
      }

      if (watermark && gridEl) {
        const isEven = Number(chapter.number) % 2 === 0;
        gsap.fromTo(
          watermark,
          { xPercent: isEven ? 8 : -8 },
          {
            xPercent: isEven ? -8 : 8,
            ease: 'none',
            immediateRender: false,
            scrollTrigger: {
              trigger: gridEl,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1.2,
            },
          }
        );
      }
    });

    return () => mm.revert();
  }, [chapter.number]);

  // 2. Destination Cards — Row-Aware ScrollTrigger.batch Aperture + Scrubbed Photo Parallax (first 6 / filtered)
  useLayoutEffect(() => {
    let refreshRaf = 0;
    const mm = gsap.matchMedia(scopeRef);

    mm.add(MEDIA.motion, () => {
      const scope = scopeRef.current;
      const allWraps = [...scope.querySelectorAll('[data-spot-card-wrap]')];
      const baseWraps = isFiltered ? allWraps : allWraps.slice(0, DEFAULT_VISIBLE);
      if (baseWraps.length === 0) return;

      baseWraps.forEach((wrap) => {
        const shutterImg = wrap.querySelector('[data-card-shutter-img]');
        const caption = wrap.querySelector('[data-card-caption]');
        const leadShutter = wrap.querySelector('[data-card-shutter-lead="true"]');

        gsap.set(wrap, { y: 26, opacity: 0, scale: 0.985 });
        if (leadShutter) gsap.set(leadShutter, { clipPath: 'inset(12% 0% 0% 0%)' });
        if (shutterImg) gsap.set(shutterImg, { scale: 1.07 });
        if (caption) gsap.set(caption, { y: 10, opacity: 0 });
      });

      const revealed = new WeakSet();
      const revealBatch = (batch) => {
        const pending = batch.filter((w) => !revealed.has(w));
        if (pending.length === 0) return;
        pending.forEach((w) => revealed.add(w));

        const leadShutters = pending
          .map((w) => w.querySelector('[data-card-shutter-lead="true"]'))
          .filter(Boolean);
        const shutterImgs = pending.map((w) => w.querySelector('[data-card-shutter-img]')).filter(Boolean);
        const captions = pending.map((w) => w.querySelector('[data-card-caption]')).filter(Boolean);

        gsap.to(pending, {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.75,
          stagger: 0.055,
          ease: 'power3.out',
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        });

        if (leadShutters.length > 0) {
          gsap.to(leadShutters, {
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 1.0,
            ease: 'power3.out',
            overwrite: 'auto',
            clearProps: 'clipPath',
          });
        }

        if (shutterImgs.length > 0) {
          gsap.to(shutterImgs, {
            scale: 1,
            duration: 1.0,
            stagger: 0.055,
            ease: 'power3.out',
            overwrite: 'auto',
            clearProps: 'transform',
          });
        }

        if (captions.length > 0) {
          gsap.to(captions, {
            y: 0,
            opacity: 1,
            duration: 0.58,
            delay: 0.06,
            stagger: 0.055,
            ease: 'expo.out',
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          });
        }
      };

      ScrollTrigger.batch(baseWraps, {
        start: 'top 94%',
        once: true,
        interval: 0.08,
        batchMax: 4,
        onEnter: revealBatch,
        onEnterBack: revealBatch,
      });

      const alreadyVisible = baseWraps.filter((w) => w.getBoundingClientRect().top < window.innerHeight * 0.96);
      if (alreadyVisible.length > 0) {
        revealBatch(alreadyVisible);
      }

      baseWraps.forEach((wrap) => {
        const media = wrap.querySelector('[data-card-media]');
        if (media) {
          // [Graphic #12] Ultra-subtle GPU window parallax on lead plates (`yPercent: -4 -> 4`)
          const isLeadMedia = media.getAttribute('data-card-media-lead') === 'true';
          const range = isLeadMedia ? 4 : 6;
          gsap.fromTo(
            media,
            { yPercent: -range },
            {
              yPercent: range,
              ease: 'none',
              immediateRender: false,
              scrollTrigger: {
                trigger: wrap,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
              },
            }
          );
        }
      });

      refreshRaf = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    });

    return () => {
      window.cancelAnimationFrame(refreshRaf);
      mm.revert();
    };
  }, [baseKey, isFiltered]);

  // 3. Staggered Aperture Entrance for expanded overflow cards (+6) + immediate ScrollTrigger.refresh()
  useLayoutEffect(() => {
    extraCtxRef.current?.revert();
    extraCtxRef.current = null;

    if (!hasToggledRef.current) return undefined;
    const scope = scopeRef.current;
    if (!scope) return undefined;

    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;

    if (isExpanded && !reduce) {
      const extraWraps = [...scope.querySelectorAll('[data-spot-card-wrap]')].slice(DEFAULT_VISIBLE);
      if (extraWraps.length > 0) {
        extraCtxRef.current = gsap.context(() => {
          const shutterImgs = extraWraps.map((w) => w.querySelector('[data-card-shutter-img]')).filter(Boolean);
          const captions = extraWraps.map((w) => w.querySelector('[data-card-caption]')).filter(Boolean);

          gsap.fromTo(
            extraWraps,
            { y: 26, opacity: 0, scale: 0.985 },
            {
              y: 0,
              opacity: 1,
              scale: 1,
              duration: 0.75,
              stagger: 0.055,
              ease: 'power3.out',
              overwrite: 'auto',
              clearProps: 'transform,opacity',
            }
          );

          if (shutterImgs.length > 0) {
            gsap.fromTo(
              shutterImgs,
              { scale: 1.08 },
              {
                scale: 1,
                duration: 0.78,
                stagger: 0.055,
                ease: 'power3.out',
                clearProps: 'transform',
              }
            );
          }

          if (captions.length > 0) {
            gsap.fromTo(
              captions,
              { y: 10, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                duration: 0.58,
                delay: 0.06,
                stagger: 0.055,
                ease: 'expo.out',
                clearProps: 'transform,opacity',
              }
            );
          }

          extraWraps.forEach((wrap) => {
            const media = wrap.querySelector('[data-card-media]');
            if (media) {
              gsap.fromTo(
                media,
                { yPercent: -6 },
                {
                  yPercent: 6,
                  ease: 'none',
                  immediateRender: false,
                  scrollTrigger: {
                    trigger: wrap,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: true,
                  },
                }
              );
            }
          });
        }, scopeRef);
      }
    }

    const refreshRaf = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      window.cancelAnimationFrame(refreshRaf);
      extraCtxRef.current?.revert();
      extraCtxRef.current = null;
    };
  }, [isExpanded]);

  const handleToggleExpand = () => {
    hasToggledRef.current = true;
    setExpanded((prev) => !prev);
  };

  return (
    <section id={chapter.id} ref={scopeRef} aria-labelledby={`${chapter.id}-title`} className="scroll-mt-40">
      <span id={`${chapter.id}-title`} className="sr-only">
        Chapter {chapter.number}: {chapter.title}
      </span>
      <ChapterHeader chapter={chapter} count={spots.length} coverUrl={coverUrl} />

      <div className="relative mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 flex -translate-y-1/2 justify-center overflow-hidden select-none"
        >
          <span
            data-chapter-watermark={chapter.category.toLowerCase()}
            className="px-[0.1em] font-display leading-[1.12] font-black tracking-[-0.02em] whitespace-nowrap text-transparent uppercase opacity-[0.04] will-change-transform [-webkit-text-stroke:1.75px_#0f172a] dark:opacity-[0.05] dark:[-webkit-text-stroke:1.75px_#ffffff]"
            style={{ fontSize: 'clamp(6.5rem, 22vw, 22rem)' }}
          >
            {chapter.title}
          </span>
        </div>

        {/* On-page "2,300 Years of Bengal" timeline strictly inside 04 Heritage */}
        {chapter.id === 'chapter-heritage' && <HeritageTimeline onOpen={onOpen} />}

        <div
          data-chapter-grid
          className="editorial-focus-grid mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:gap-5 md:grid-cols-2 lg:grid-cols-12 lg:items-stretch lg:gap-6"
        >
          {visibleSpots.map((spot, i) => (
            <SpotCard
              key={spot.id}
              spot={spot}
              span={spans[i]}
              chapterCategory={chapter.category}
              figNumber={spotNumberById?.[spot.id] ?? String(i + 1).padStart(2, '0')}
              isLead={i === 0}
              label={`${chapter.number}.${String(i + 1).padStart(2, '0')} · ${chapter.title}`}
              accentColor={chapter.accentLight ?? chapter.accent}
              onOpen={onOpen}
            />
          ))}
        </div>
      </div>

      {hasOverflow && (
        <div className="mx-auto mt-8 flex max-w-[1600px] justify-center px-4 sm:mt-10 sm:px-6 lg:px-8">
          <MagneticWrap maxOffset={5}>
            <button
              ref={expandBtnRef}
              type="button"
              data-chapter-expand={chapter.id}
              data-cursor="magnetic"
              aria-expanded={isExpanded}
              onClick={handleToggleExpand}
              className="inline-flex items-center gap-2 rounded-full border border-hairline-editorial bg-card px-5 py-3 text-xs font-medium tracking-wide text-ink transition-colors duration-200 hover:bg-[var(--color-surface-step)] active:scale-95 dark:bg-[#111317] dark:text-[#F2EFE9] dark:hover:bg-[#171A20] sm:px-6 sm:py-3.5 sm:text-sm"
            >
              {isExpanded ? (
                <>
                  <span>Show less</span>
                  <ChevronUp className="h-4 w-4 text-bd-green dark:text-emerald-400" strokeWidth={1.25} />
                </>
              ) : (
                <>
                  <span>
                    Show all {spots.length} in {chapter.title} (+{hiddenCount})
                  </span>
                  <ChevronDown className="h-4 w-4 text-bd-green dark:text-emerald-400" strokeWidth={1.25} />
                </>
              )}
            </button>
          </MagneticWrap>
        </div>
      )}

      {/* [Graphic #4] Branded Delta/DB Chapter End-Mark Ornament */}
      <ChapterEndMark className="mt-14 sm:mt-16" />
    </section>
  );
}
