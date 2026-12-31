import { useLayoutEffect, useMemo, useRef } from 'react';
import { ArrowUpRight, Map } from 'lucide-react';
import { SECTION_IDS } from '@data';
import { useMagnetic, useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, scrollToTarget } from '@animations';
import { getImageSrc } from '@utils';
import { SmartImage } from './ui/SmartImage.jsx';
import { ChapterEndMark } from './ui/ChapterEndMark.jsx';

/**
 * Scroll-Scrubbed Expanding "Portal to Bengal" Pre-Footer Finale:
 * - Opens as a centered rounded widescreen aperture (`inset(10% 14% round 32px)`)
 *   framing a twilight golden-hour panorama and smoothly expands edge-to-edge (`scrub: 0.9`).
 * - Reveals the centered poetic lockup (`Forty-eight worlds. One homeland.`) with magnetic
 *   Trip Finder and Interactive Map pills before handing off cleanly into the dark Footer.
 */
export function BengalPortal() {
  const { spots, openTripFinder } = useShowcase();
  const sectionRef = useRef(null);
  const frameRef = useRef(null);
  const imgWrapRef = useRef(null);

  const escapeBtnRef = useMagnetic({ strengthX: 12, strengthY: 8 });
  const mapBtnRef = useMagnetic({ strengthX: 10, strengthY: 7 });

  const portalMedia = useMemo(() => {
    const coxs = spots.find((s) => s.id === 'coxs-bazar');
    const sajek = spots.find((s) => s.id === 'sajek-valley');
    const rawUrl = coxs?.images?.gallery?.[0] ?? coxs?.images?.cover ?? sajek?.images?.cover ?? spots[0]?.images?.cover;
    return {
      url: rawUrl,
      alt: 'Golden-hour horizon across Bengal before twilight',
    };
  }, [spots]);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const frame = frameRef.current;
    const imgWrap = imgWrapRef.current;
    if (!section || !frame) return undefined;

    let refreshRaf = 0;
    const mm = gsap.matchMedia(sectionRef);

    mm.add(
      {
        smUp: '(min-width: 640px)',
        motion: MEDIA.motion,
      },
      (ctx) => {
        const { smUp, motion } = ctx.conditions;
        if (!motion) return undefined;

        const startClip = smUp ? 'inset(10% 12% round 28px)' : 'inset(6% 5% round 20px)';

        const portalTl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: section,
            start: 'top 88%',
            end: 'top 14%',
            scrub: 0.75,
          },
        });

        portalTl.fromTo(
          frame,
          { clipPath: startClip },
          { clipPath: 'inset(0% 0% round 0px)', immediateRender: false },
          0
        );

        if (imgWrap) {
          portalTl.fromTo(
            imgWrap,
            { scale: 1.14, yPercent: -6 },
            { scale: 1.02, yPercent: 6, immediateRender: false },
            0
          );
        }

        const copyNodes = section.querySelectorAll('[data-portal-copy]');
        if (copyNodes.length > 0) {
          gsap.fromTo(
            copyNodes,
            { y: 24, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.78,
              stagger: 0.07,
              ease: 'expo.out',
              immediateRender: false,
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: section,
                start: 'top 60%',
                once: true,
                fastScrollEnd: true,
              },
            }
          );
        }

        refreshRaf = window.requestAnimationFrame(() => ScrollTrigger.refresh());
        return undefined;
      }
    );

    return () => {
      window.cancelAnimationFrame(refreshRaf);
      mm.revert();
    };
  }, []);

  if (!portalMedia.url) return null;

  return (
    <section
      ref={sectionRef}
      data-bengal-portal
      aria-label="Portal to Bengal twilight finale"
      className="relative overflow-x-clip bg-[#090A0C]"
    >
      <div
        ref={frameRef}
        data-portal-frame
        className="relative flex min-h-[72vh] w-full items-center justify-center overflow-hidden bg-[#040507] text-white will-change-[clip-path] sm:min-h-[82vh]"
      >
        {/* Golden-Hour Panorama Photo with Smooth Scroll Counter-Zoom */}
        <div
          ref={imgWrapRef}
          data-portal-img
          aria-hidden="true"
          className="absolute inset-0 h-full w-full will-change-transform"
        >
          <SmartImage
            src={getImageSrc(portalMedia.url, 'full')}
            fallbackSrc={portalMedia.url}
            alt={portalMedia.alt}
            className="h-full w-full bg-[#040507]"
            imgClassName="h-full w-full object-cover object-center brightness-[0.84] contrast-[1.06]"
          />
        </div>

        {/* Atmospheric Radial Horizon Vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 50% 50%, rgba(10, 10, 11, 0.34) 0%, rgba(10, 10, 11, 0.72) 100%), linear-gradient(to bottom, rgba(10, 10, 11, 0.35) 0%, rgba(10, 10, 11, 0) 28%, rgba(10, 10, 11, 0) 70%, rgba(10, 10, 11, 0.92) 100%)',
          }}
        />

        {/* Centered Poetic Lockup + Magnetic Action Pills */}
        <div className="relative z-20 mx-auto max-w-4xl px-5 py-16 text-center">
          <p
            data-portal-copy
            className="text-xs font-medium tracking-[0.04em] text-stone-300 will-change-transform sm:text-sm"
          >
            48 places across eight divisions · 23.6850° N
          </p>

          <h2
            data-portal-copy
            className="mt-4 pb-[0.15em] -mb-[0.15em] font-display leading-[1.14] font-bold tracking-[-0.025em] text-white will-change-transform"
            style={{
              fontSize: 'clamp(2.2rem, 5.5vw, 4.9rem)',
              textShadow: '0 12px 36px rgba(10, 10, 11, 0.72)',
            }}
          >
            <span className="block">Forty-eight worlds.</span>
            <span className="block pb-[0.14em] -mb-[0.14em] text-stone-300">
              One homeland.
            </span>
          </h2>

          <div
            data-portal-copy
            className="mt-8 flex flex-wrap items-center justify-center gap-3 will-change-transform"
          >
            <button
              ref={escapeBtnRef}
              type="button"
              data-portal-cta="escape"
              data-cursor="magnetic"
              onClick={openTripFinder}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FAF9F6] px-6 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-stone-200 active:scale-95"
            >
              <span>Plan Your Escape</span>
              <ArrowUpRight className="h-4 w-4 text-neutral-700" strokeWidth={1.25} />
            </button>

            <button
              ref={mapBtnRef}
              type="button"
              data-portal-cta="map"
              data-cursor="magnetic"
              onClick={() => scrollToTarget(`#${SECTION_IDS.atlas}`, { offset: -88 })}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 bg-black/50 px-5 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:border-white/45 hover:bg-black/70 active:scale-95"
            >
              <Map className="h-4 w-4 text-stone-300" strokeWidth={1.25} />
              <span>Open Map ↑</span>
            </button>
          </div>
        </div>
      </div>
      {/* [Graphic #4] Colophon Delta/DB End-Mark directly above Obsidian Footer */}
      <ChapterEndMark tone="obsidian" className="py-12" />
    </section>
  );
}
