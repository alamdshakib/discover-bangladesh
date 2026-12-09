import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GalleryHorizontalEnd, Map, Menu, Presentation, Route } from 'lucide-react';
import { SITE_META, SECTION_IDS } from '@data';
import { useShowcase } from '@hooks';
import { gsap, MEDIA, scrollToTarget } from '@animations';
import { playTactileClick } from '@utils';
import { SearchBar } from '../search/SearchBar.jsx';
import { AmbientAudioToggle } from '../ui/AmbientAudioToggle.jsx';
import { ExpoSwitch } from '../ui/ExpoSwitch.jsx';
import { ThemeToggle } from '../ui/ThemeToggle.jsx';
import { MagneticWrap } from '../MagneticWrap.jsx';
import { MobileMenu } from './MobileMenu.jsx';

export function Navbar() {
  const {
    viewMode,
    setViewMode,
    openExhibition,
    presentationOpen,
    togglePresentation,
    journeySpots,
    setJourneyDrawerOpen,
  } = useShowcase();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const headerRef = useRef(null);

  // Glide Navbar smoothly into place overlapped with SeamlessIntro Beat 3
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header || window.matchMedia(MEDIA.reduceMotion).matches) return undefined;
    if (window.__dbIntroState !== 'playing' || window.__dbIntroRevealed) return undefined;

    let didReveal = false;
    let failsafeId = 0;

    const ctx = gsap.context(() => {
      gsap.set(header, { y: -14, opacity: 0, force3D: true });
    }, headerRef);

    const runGlide = () => {
      if (didReveal) return;
      didReveal = true;
      gsap.to(header, {
        y: 0,
        opacity: 1,
        duration: 0.7,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
      });
    };

    failsafeId = window.setTimeout(runGlide, 4200);
    window.addEventListener('db:intro-reveal', runGlide, { once: true });
    window.addEventListener('db:intro-done', runGlide, { once: true });

    return () => {
      window.clearTimeout(failsafeId);
      window.removeEventListener('db:intro-reveal', runGlide);
      window.removeEventListener('db:intro-done', runGlide);
      ctx.revert();
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      setScrolled(y > 24);

      const heroEl = document.getElementById(SECTION_IDS.top);
      if (heroEl) {
        const rect = heroEl.getBoundingClientRect();
        setPastHero(rect.bottom < 120);
      } else {
        setPastHero(y > 560);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header ref={headerRef} className="fixed inset-x-0 top-0 z-50 isolate px-3 pt-2.5 sm:px-5 sm:pt-3">
        <div
          data-navbar-pill
          data-past-hero={pastHero ? 'true' : 'false'}
          className={`glass mx-auto flex items-center gap-2 rounded-2xl border transition-[max-width,height,padding,background-color,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:gap-3 ${
            pastHero
              ? 'h-12 max-w-[1600px] border-neutral-200/85 bg-[#FAF9F6]/92 px-3 shadow-[0_12px_32px_-16px_rgba(17,17,17,0.14)] dark:border-white/[0.1] dark:bg-[#0A0A0B]/92 dark:shadow-[0_16px_38px_-16px_rgba(0,0,0,0.75)] sm:h-[52px] sm:px-4 md:max-w-[1240px] lg:max-w-[1360px]'
              : scrolled
                ? 'h-13 max-w-[1600px] border-neutral-200/80 bg-[#FAF9F6]/88 px-3 shadow-[0_10px_28px_-18px_rgba(17,17,17,0.12)] dark:border-white/[0.09] dark:bg-[#0A0A0B]/84 sm:px-4'
                : 'h-13 max-w-[1600px] border-neutral-200/75 bg-[#FAF9F6]/85 px-3 shadow-none dark:border-white/[0.09] dark:bg-[#0A0A0B]/78 sm:px-4'
          }`}
        >
          {/* Timeless editorial brand mark — zero pill badges, zero pulsing dots */}
          <MagneticWrap maxOffset={5}>
            <button
              type="button"
              data-cursor="magnetic"
              onClick={() => scrollToTarget(0, { offset: 0 })}
              className="group flex shrink-0 items-center gap-2 transition-opacity hover:opacity-80 active:scale-[0.98]"
              aria-label={`${SITE_META.name} — back to top`}
            >
              <img
                src={`${import.meta.env.BASE_URL}favicon.svg`}
                alt=""
                width="20"
                height="20"
                aria-hidden="true"
                className="h-5 w-5 shrink-0 rounded-[5px]"
              />
              <span className="flex items-center gap-2">
                <span className="font-display text-[0.82rem] font-bold tracking-[0.16em] text-ink uppercase dark:text-stone-100 sm:text-[0.88rem]">
                  DISCOVER
                </span>
                <span aria-hidden="true" className="h-3.5 w-px bg-neutral-300 dark:bg-white/15" />
                <span className="hidden font-sans text-[0.72rem] font-medium tracking-[0.18em] text-ink-soft uppercase dark:text-zinc-400 sm:inline">
                  BANGLADESH
                </span>
                <span className="font-mono text-[0.68rem] font-medium tracking-[0.14em] text-ink-soft uppercase dark:text-zinc-400 sm:hidden">
                  BD
                </span>
              </span>
            </button>
          </MagneticWrap>

          <SearchBar className="mx-auto hidden w-full max-w-[220px] md:block lg:max-w-[260px] xl:max-w-[340px]" />

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2 md:ml-0">
            <ExpoSwitch
              value={viewMode}
              onChange={(nextMode) => {
                if (nextMode === viewMode) {
                  scrollToTarget(`#${SECTION_IDS.showcase}`, { offset: -88 });
                } else {
                  setViewMode(nextMode);
                }
              }}
            />
            <MagneticWrap maxOffset={5} className="hidden md:inline-flex">
              <button
                type="button"
                data-nav-present
                data-cursor="magnetic"
                aria-pressed={presentationOpen}
                onClick={() => {
                  playTactileClick();
                  togglePresentation();
                }}
                aria-label="Toggle 10-Step Guided Presentation Mode (P)"
                title="Guided Presentation (P)"
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition-colors duration-200 active:scale-[0.98] ${
                  presentationOpen
                    ? 'border-ink bg-ink text-[#FAF9F6] dark:border-stone-100 dark:bg-stone-100 dark:text-[#0A0A0B]'
                    : 'border-neutral-200 bg-white text-ink hover:bg-neutral-100 dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-100 dark:hover:bg-white/[0.12]'
                }`}
              >
                <Presentation className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>Present</span>
              </button>
            </MagneticWrap>
            <MagneticWrap maxOffset={5} className="hidden md:inline-flex">
              <button
                type="button"
                data-nav-exhibition
                data-cursor="magnetic"
                onClick={() => {
                  playTactileClick();
                  openExhibition();
                }}
                aria-label="Open Fullscreen Exhibition Mode (E)"
                title="Exhibition Mode (E)"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-ink transition-colors duration-200 hover:bg-neutral-100 active:scale-[0.98] dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-100 dark:hover:bg-white/[0.12]"
              >
                <GalleryHorizontalEnd className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              </button>
            </MagneticWrap>
            <MagneticWrap maxOffset={5} className="hidden md:inline-flex">
              <button
                type="button"
                data-nav-journey
                data-cursor="magnetic"
                onClick={() => {
                  playTactileClick();
                  setJourneyDrawerOpen(true);
                }}
                aria-label="Open My Journey & Route Visualizer"
                title="Route & Elevation Visualizer"
                className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-ink transition-colors duration-200 hover:bg-neutral-100 active:scale-[0.98] dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-100 dark:hover:bg-white/[0.12]"
              >
                <Route className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                {journeySpots.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ink px-1 font-mono text-[9px] font-bold text-[#FAF9F6] tabular-nums dark:bg-stone-100 dark:text-[#0A0A0B]">
                    {journeySpots.length}
                  </span>
                )}
              </button>
            </MagneticWrap>
            <AmbientAudioToggle />
            <ThemeToggle />
            <MagneticWrap maxOffset={6} className="hidden md:inline-flex">
              <button
                type="button"
                data-cursor="magnetic"
                onClick={() => scrollToTarget(`#${SECTION_IDS.atlas}`, { offset: -88 })}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-3.5 text-xs font-medium whitespace-nowrap text-[#FAF9F6] transition-colors duration-200 hover:bg-neutral-800 active:scale-[0.98] dark:bg-stone-100 dark:text-[#0A0A0B] dark:hover:bg-stone-200"
              >
                <Map className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>Atlas</span>
              </button>
            </MagneticWrap>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white text-ink transition-colors hover:bg-neutral-100 active:scale-95 dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-100 md:hidden"
            >
              <Menu className="h-4 w-4" strokeWidth={1.9} />
            </button>
          </div>
        </div>
      </header>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
