import { useLayoutEffect, useMemo, useRef } from 'react';
import { ArrowUpRight, Map } from 'lucide-react';
import { SECTION_IDS } from '@data';
import { useMagnetic, useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, scrollToTarget } from '@animations';
import { getImageSrc } from '@utils';
import { SmartImage } from './ui/SmartImage.jsx';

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

        const startClip = smUp ? 'inset(10% 14% round 32px)' : 'inset(6% 5% round 24px)';

        const portalTl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: section,
            start: 'top 88%',
            end: 'top 14%',
            scrub: 0.9,
          },
        });

        portalTl.fromTo(
          frame,
          { clipPath: startClip },
          { clipPath: 'inset(0% 0% round 0px)', immediateRender: false },
          0
        );

        if (imgWrap) {
          portalTl.fromTo(imgWrap, { scale: 1.14 }, { scale: 1.02, immediateRender: false }, 0);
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
              stagger: 0.08,
              ease: 'power3.out',
              immediateRender: false,
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: section,
                start: 'top 52%',
                toggleActions: 'play none none reverse',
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
      className="relative mt-20 overflow-x-clip sm:mt-28"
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

        {/* Atmospheric Radial Horizon Vignette & Subtle Border Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 50% 50%, rgba(4, 5, 7, 0.34) 0%, rgba(4, 5, 7, 0.72) 100%), linear-gradient(to bottom, rgba(4, 5, 7, 0.35) 0%, rgba(4, 5, 7, 0) 28%, rgba(4, 5, 7, 0) 70%, rgba(5, 5, 7, 0.92) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 mix-blend-screen"
          style={{
            background:
              'radial-gradient(50% 42% at 50% 48%, rgba(245, 158, 11, 0.16) 0%, rgba(16, 185, 129, 0.08) 46%, transparent 76%)',
          }}
        />

        {/* Centered Poetic Lockup + Magnetic Action Pills */}
        <div className="relative z-20 mx-auto max-w-4xl px-5 py-16 text-center">
          <p
            data-portal-copy
            className="font-mono text-[10px] font-medium tracking-[0.24em] text-stone-300 uppercase will-change-transform sm:text-[11px]"
          >
            48 Places Across Eight Divisions · 23.6850° N
          </p>

          <h2
            data-portal-copy
            className="mt-5 font-display leading-[1.1] font-black tracking-[-0.045em] text-white will-change-transform"
            style={{
              fontSize: 'clamp(2.2rem, 5.5vw, 4.9rem)',
              textShadow: '0 12px 36px rgba(4, 5, 7, 0.72)',
            }}
          >
            <span className="block">Forty-eight worlds.</span>
            <span
              className="block bg-clip-text pb-[0.12em] -mb-[0.12em] text-transparent"
              style={{
                backgroundImage: 'linear-gradient(180deg, #faf9f6 0%, #d6d3d1 100%)',
                WebkitBackgroundClip: 'text',
              }}
            >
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
              <ArrowUpRight className="h-4 w-4 text-neutral-700" strokeWidth={1.9} />
            </button>

            <button
              ref={mapBtnRef}
              type="button"
              data-portal-cta="map"
              data-cursor="magnetic"
              onClick={() => scrollToTarget(`#${SECTION_IDS.atlas}`, { offset: -88 })}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 bg-black/50 px-5 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:border-white/45 hover:bg-black/70 active:scale-95"
            >
              <Map className="h-4 w-4 text-stone-300" strokeWidth={1.85} />
              <span>Open Map ↑</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
