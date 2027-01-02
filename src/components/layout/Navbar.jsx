import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Map, Menu, Route } from 'lucide-react';
import { SITE_META, SECTION_IDS } from '@data';
import { useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, scrollToTarget } from '@animations';
import { SearchBar } from '../search/SearchBar.jsx';
import { ExpoSwitch } from '../ui/ExpoSwitch.jsx';
import { ThemeToggle } from '../ui/ThemeToggle.jsx';
import { BrandWordmark } from '../BrandLogoMark.jsx';
import { MagneticWrap } from '../MagneticWrap.jsx';
import { MobileMenu } from './MobileMenu.jsx';

const NAV_CHAPTERS = [
  {
    id: 'chapter-hills',
    labelEn: '01 HILLS',
    labelBn: 'মেঘের উপত্যকা',
    dotColor: '#2D5A3D',
  },
  {
    id: 'chapter-sea',
    labelEn: '02 SEA',
    labelBn: 'বঙ্গোপসাগর',
    dotColor: '#1D5B6E',
  },
  {
    id: 'chapter-forest',
    labelEn: '03 FOREST',
    labelBn: 'সুন্দরবন',
    dotColor: '#1E4D3B',
  },
  {
    id: 'chapter-heritage',
    labelEn: '04 HERITAGE',
    labelBn: 'প্রাচীন বাংলা',
    dotColor: '#A84B31',
  },
];

const NAV_CHAPTER_IDX = Object.fromEntries(NAV_CHAPTERS.map((ch, idx) => [ch.id, idx]));

/**
 * Lightweight IntersectionObserver-driven active-chapter indicator for Navbar.
 * Zero per-scroll setState spam; transitions via pure CSS vertical slot-roll mask.
 */
const NavbarChapterRoll = memo(function NavbarChapterRoll({ pastHero, viewMode }) {
  const [activeIdx, setActiveIdx] = useState(-1);

  useEffect(() => {
    let observer = null;
    const intersecting = new Set();

    const bind = () => {
      if (observer) observer.disconnect();
      intersecting.clear();

      const targets = NAV_CHAPTERS.map((ch) => document.getElementById(ch.id)).filter(Boolean);
      if (targets.length === 0) {
        setActiveIdx((prev) => (prev === -1 ? prev : -1));
        return;
      }

      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              intersecting.add(entry.target.id);
            } else {
              intersecting.delete(entry.target.id);
            }
          }

          if (intersecting.size > 0) {
            let bestIdx = -1;
            for (const id of intersecting) {
              const idx = NAV_CHAPTER_IDX[id];
              if (idx !== undefined && idx > bestIdx) bestIdx = idx;
            }
            if (bestIdx !== -1) {
              setActiveIdx((prev) => (prev === bestIdx ? prev : bestIdx));
            }
            return;
          }

          // When scrolled back above chapter-hills, clear the indicator cleanly
          const firstEl = document.getElementById(NAV_CHAPTERS[0].id);
          if (firstEl && firstEl.getBoundingClientRect().top > window.innerHeight * 0.45) {
            setActiveIdx((prev) => (prev === -1 ? prev : -1));
          }
        },
        { rootMargin: '-30% 0px -45% 0px', threshold: 0 }
      );

      for (const el of targets) observer.observe(el);
    };

    let disposed = false;
    let rafId = 0;

    const safeBind = () => {
      if (disposed) return;
      bind();
    };

    safeBind();
    const onViewRendered = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        safeBind();
      });
    };
    window.addEventListener('db:view-rendered', onViewRendered);
    ScrollTrigger.addEventListener('refresh', safeBind);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      window.removeEventListener('db:view-rendered', onViewRendered);
      ScrollTrigger.removeEventListener('refresh', safeBind);
    };
  }, [viewMode]);

  if (!pastHero || activeIdx < 0) return null;

  const current = NAV_CHAPTERS[activeIdx];

  return (
    <button
      type="button"
      data-nav-chapter-roll
      data-active-chapter={current.id}
      data-cursor="magnetic"
      onClick={() => scrollToTarget(`#${current.id}`, { offset: -148 })}
      aria-label={`Active chapter: ${current.labelEn} ${current.labelBn}`}
      className="hidden shrink-0 items-center gap-2.5 border-l border-hairline-editorial pl-3 text-left transition-opacity duration-300 hover:opacity-80 xl:flex"
    >
      <span
        data-nav-chapter-dot
        aria-hidden="true"
        className="h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300"
        style={{ backgroundColor: current.dotColor }}
      />
      <div className="relative h-6 overflow-hidden">
        <div
          className="flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
          style={{ transform: `translateY(-${activeIdx * 24}px)` }}
        >
          {NAV_CHAPTERS.map((ch) => (
            <span
              key={ch.id}
              className="flex h-6 items-center gap-1.5 leading-[24px] whitespace-nowrap"
            >
              <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-ink uppercase tabular-nums dark:text-[#F2EFE9]">
                {ch.labelEn}
              </span>
              <span aria-hidden="true" className="text-[10px] text-ink-soft/60 dark:text-[#9C978E]/60">
                ·
              </span>
              <span
                className="text-[11px] font-medium tracking-normal text-ink-soft dark:text-[#C8C3B9]"
                style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
              >
                {ch.labelBn}
              </span>
            </span>
          ))}
        </div>
      </div>
    </button>
  );
});

export function Navbar() {
  const {
    viewMode,
    setViewMode,
    journeySpots,
    openJourneyDrawer,
  } = useShowcase();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const headerRef = useRef(null);

  // Glide Navbar smoothly into place overlapped with SeamlessIntro Phase 3 (+ Shift+I replay)
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header || window.matchMedia(MEDIA.reduceMotion).matches) return undefined;

    let didReveal = false;
    let failsafeId = 0;

    const runGlide = () => {
      if (didReveal) return;
      didReveal = true;
      window.clearTimeout(failsafeId);
      gsap.to(header, {
        y: 0,
        opacity: 1,
        duration: 0.65,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
      });
    };

    const armIntro = () => {
      didReveal = false;
      window.clearTimeout(failsafeId);
      gsap.set(header, { y: -10, opacity: 0, force3D: true });
      failsafeId = window.setTimeout(runGlide, 5400);
      window.removeEventListener('db:intro-reveal', runGlide);
      window.removeEventListener('db:intro-done', runGlide);
      window.addEventListener('db:intro-reveal', runGlide, { once: true });
      window.addEventListener('db:intro-done', runGlide, { once: true });
    };

    if (window.__dbIntroState === 'playing' && !window.__dbIntroRevealed) {
      armIntro();
    }

    const onReplay = () => armIntro();
    window.addEventListener('db:intro-replay', onReplay);

    return () => {
      window.clearTimeout(failsafeId);
      window.removeEventListener('db:intro-reveal', runGlide);
      window.removeEventListener('db:intro-done', runGlide);
      window.removeEventListener('db:intro-replay', onReplay);
      gsap.killTweensOf(header);
    };
  }, []);

  useEffect(() => {
    const scrolledTrigger = ScrollTrigger.create({
      start: 24,
      end: 'max',
      onToggle: (self) => setScrolled(self.isActive),
      onRefresh: (self) => setScrolled(self.isActive),
    });

    const heroEl = document.getElementById(SECTION_IDS.top);
    const pastHeroTrigger = heroEl
      ? ScrollTrigger.create({
          trigger: heroEl,
          start: 'bottom 120px',
          end: 'max',
          onToggle: (self) => setPastHero(self.isActive),
          onRefresh: (self) => setPastHero(self.isActive),
        })
      : ScrollTrigger.create({
          start: 560,
          end: 'max',
          onToggle: (self) => setPastHero(self.isActive),
          onRefresh: (self) => setPastHero(self.isActive),
        });

    const rafSync = window.requestAnimationFrame(() => {
      setScrolled(scrolledTrigger.isActive);
      setPastHero(pastHeroTrigger.isActive);
    });

    return () => {
      window.cancelAnimationFrame(rafSync);
      scrolledTrigger.kill();
      pastHeroTrigger.kill();
    };
  }, []);

  return (
    <>
      <header ref={headerRef} className="fixed inset-x-0 top-0 z-50 isolate px-3 pt-2.5 sm:px-5 sm:pt-3">
        <div
          data-navbar-pill
          data-past-hero={pastHero ? 'true' : 'false'}
          className={`glass mx-auto flex items-center gap-2 rounded-2xl border transition-[max-width,height,padding,background-color,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:gap-3 ${
            pastHero
              ? 'h-12 max-w-[1600px] border-hairline-editorial bg-[#FAF5EC]/92 px-3 shadow-[0_12px_32px_-16px_rgba(46,36,26,0.12)] dark:bg-[#090A0C]/92 dark:shadow-[0_16px_38px_-16px_rgba(0,0,0,0.78)] sm:h-[52px] sm:px-4 md:max-w-[1240px] lg:max-w-[1360px]'
              : scrolled
                ? 'h-13 max-w-[1600px] border-hairline-editorial bg-[#FAF5EC]/88 px-3 shadow-[0_10px_28px_-18px_rgba(46,36,26,0.12)] dark:bg-[#090A0C]/86 sm:px-4'
                : 'h-13 max-w-[1600px] border-hairline-editorial bg-[#FAF5EC]/85 px-3 shadow-none dark:bg-[#090A0C]/80 sm:px-4'
          }`}
        >
          {/* Timeless editorial brand mark — zero pill badges, zero pulsing dots */}
          <MagneticWrap maxOffset={5}>
            <button
              type="button"
              data-cursor="magnetic"
              onClick={() => scrollToTarget(0, { offset: 0 })}
              className="group flex shrink-0 items-center text-ink transition-opacity duration-200 hover:opacity-75 dark:text-[#F2EFE9]"
              aria-label={`${SITE_META.name} — back to top`}
            >
              <BrandWordmark markSize={28} compactMobile />
            </button>
          </MagneticWrap>

          <NavbarChapterRoll pastHero={pastHero} viewMode={viewMode} />

          <SearchBar className="mx-auto hidden w-full min-w-0 max-w-[200px] md:block lg:max-w-[220px] xl:max-w-[260px] 2xl:max-w-sm" />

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
                data-nav-journey
                data-cursor="magnetic"
                onClick={openJourneyDrawer}
                aria-label="Open My Journey & Route Visualizer"
                title="Route & Elevation Visualizer"
                className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-[#EAE0D0] text-ink transition-colors duration-200 hover:bg-[#E2D6C3] active:scale-[0.98] dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-100 dark:hover:bg-white/[0.12]"
              >
                <Route className="h-4 w-4" strokeWidth={1.25} aria-hidden="true" />
                {journeySpots.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-ink px-1 font-mono text-[9px] font-bold text-[#FAF5EC] tabular-nums dark:bg-stone-100 dark:text-[#0A0A0B]">
                    {journeySpots.length}
                  </span>
                )}
              </button>
            </MagneticWrap>
            <ThemeToggle />
            <MagneticWrap maxOffset={6} className="hidden md:inline-flex">
              <button
                type="button"
                data-cursor="magnetic"
                onClick={() => scrollToTarget(`#${SECTION_IDS.atlas}`, { offset: -88 })}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-3.5 text-xs font-medium whitespace-nowrap text-[#FAF5EC] transition-colors duration-200 hover:bg-[#312922] active:scale-[0.98] dark:bg-stone-100 dark:text-[#0A0A0B] dark:hover:bg-stone-200"
              >
                <Map className="h-3.5 w-3.5" strokeWidth={1.25} />
                <span className="swiss-underline-group">Atlas</span>
              </button>
            </MagneticWrap>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-[#EAE0D0] text-ink transition-colors hover:bg-[#E2D6C3] active:scale-95 dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-100 md:hidden"
            >
              <Menu className="h-4 w-4" strokeWidth={1.25} />
            </button>
          </div>
        </div>
      </header>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
