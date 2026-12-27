import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CHAPTERS, SECTION_IDS } from '@data';
import { useShowcase } from '@hooks';
import { getScrollState, gsap, MEDIA, ScrollTrigger, scrollToTarget } from '@animations';

const FALLBACK_TICKS = [24, 44, 64, 84];

const TRACKED_SECTIONS = [
  { id: SECTION_IDS.top, label: 'TOP', chapterId: null },
  ...CHAPTERS.map((c) => ({
    id: c.id,
    label: `${c.number} ${c.title.toUpperCase()}`,
    chapterId: c.id,
  })),
  { id: SECTION_IDS.atlas, label: 'ATLAS', chapterId: null },
];

/**
 * Ultra-thin fixed bottom Cinema Timeline Scrubber:
 * - Razor-thin 2px full-width bottom rail synced smoothly to Lenis scroll progress (`0% → 100%`).
 * - Dynamic tick notches for Chapters 01–04 along the rail.
 * - Minimal bottom-left frosted-glass pill displaying live section + percentage readout and clickable chapter jumps.
 * - Automatically clears both the bottom-center My Journey dock on mobile and bottom-right ScrollCompassHUD on desktop.
 */
export function CinemaTimelineBar() {
  const { viewMode, setViewMode, journeySpots, journeyDrawerOpen } = useShowcase();
  const [activeSection, setActiveSection] = useState(() => ({
    label: 'TOP',
    chapterId: null,
  }));
  const [tickPositions, setTickPositions] = useState(FALLBACK_TICKS);

  const rootRef = useRef(null);
  const pillRef = useRef(null);
  const fillRef = useRef(null);
  const pctRef = useRef(null);
  const jumpTimerRef = useRef(null);

  const hasJourneyDock = journeySpots.length > 0 && !journeyDrawerOpen;
  const inOpeningCinema = activeSection.label === 'TOP';

  // Entrance micro-reveal respecting prefers-reduced-motion
  useLayoutEffect(() => {
    const pill = pillRef.current;
    if (!pill || window.matchMedia(MEDIA.reduceMotion).matches) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        pill,
        { y: 10 },
        { y: 0, duration: 0.55, delay: 0.2, ease: 'power3.out', clearProps: 'transform' }
      );
    }, rootRef);

    return () => ctx.revert();
  }, []);

  // Track active section label & active chapter dot
  useEffect(() => {
    let observer = null;
    const sectionById = Object.fromEntries(TRACKED_SECTIONS.map((s) => [s.id, s]));

    const bindObserver = () => {
      observer?.disconnect();
      const visible = new Map();
      const elements = TRACKED_SECTIONS.map((item) => document.getElementById(item.id)).filter(Boolean);
      if (elements.length === 0) return;

      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
            else visible.delete(entry.target.id);
          });
          if (visible.size > 0) {
            const [topId] = [...visible.entries()].sort((a, b) => a[1] - b[1]);
            const next = sectionById[topId[0]];
            if (next) {
              setActiveSection((prev) =>
                prev.label === next.label && prev.chapterId === next.chapterId
                  ? prev
                  : { label: next.label, chapterId: next.chapterId }
              );
            }
          }
        },
        { rootMargin: '-32% 0px -56% 0px', threshold: 0 }
      );

      elements.forEach((el) => observer.observe(el));
    };

    bindObserver();
    ScrollTrigger.addEventListener('refresh', bindObserver);

    return () => {
      ScrollTrigger.removeEventListener('refresh', bindObserver);
      observer?.disconnect();
    };
  }, [viewMode]);

  // Compute chapter tick positions along the 0..100% bottom rail
  useEffect(() => {
    const computeTicks = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const next = CHAPTERS.map((chapter, idx) => {
        const el = document.getElementById(chapter.id);
        if (!el) return FALLBACK_TICKS[idx];
        const absTop = el.getBoundingClientRect().top + window.scrollY;
        const pct = (Math.max(0, absTop - 120) / maxScroll) * 100;
        return Math.max(4, Math.min(96, Number(pct.toFixed(2))));
      });
      setTickPositions(next);
    };

    const rafId = window.requestAnimationFrame(computeTicks);
    window.addEventListener('resize', computeTicks, { passive: true });
    ScrollTrigger.addEventListener('refresh', computeTicks);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', computeTicks);
      ScrollTrigger.removeEventListener('refresh', computeTicks);
    };
  }, [viewMode]);

  // Imperative 60fps progress rail + monospace % updates synced to Lenis scroll progress
  useEffect(() => {
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;
    let smoothed = 0;
    let lastApplied = -1;
    let lastPctText = '';

    const onTick = () => {
      const { progress } = getScrollState();
      const target = Math.max(0, Math.min(1, progress));
      smoothed = reduce ? target : smoothed + (target - smoothed) * 0.18;
      const clamped = Math.max(0, Math.min(1, smoothed));
      if (Math.abs(clamped - lastApplied) < 0.0002) return;
      lastApplied = clamped;

      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${clamped.toFixed(4)})`;
      }
      if (pctRef.current) {
        const nextPct = `${String(Math.round(clamped * 100)).padStart(2, '0')}%`;
        if (nextPct !== lastPctText) {
          lastPctText = nextPct;
          pctRef.current.textContent = nextPct;
        }
      }
    };

    gsap.ticker.add(onTick);
    return () => {
      gsap.ticker.remove(onTick);
      if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
    };
  }, []);

  const handleJump = (chapterId) => {
    if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
    if (viewMode !== 'editorial') {
      setViewMode('editorial');
      jumpTimerRef.current = window.setTimeout(() => {
        ScrollTrigger.refresh();
        scrollToTarget(`#${chapterId}`, { offset: -120 });
      }, 90);
      return;
    }
    scrollToTarget(`#${chapterId}`, { offset: -120 });
  };

  return (
    <div ref={rootRef} data-cinema-timeline-bar data-hidden={inOpeningCinema ? 'true' : 'false'}>
      {/* Razor-thin full-width bottom timeline progress rail */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 h-[2px] w-full bg-ink/10 transition-opacity duration-300 dark:bg-white/[0.08] ${
          inOpeningCinema ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div
          ref={fillRef}
          data-cinema-timeline-fill
          className="h-full w-full origin-left transition-[background-color,box-shadow] duration-500 will-change-transform"
          style={{
            transform: 'scaleX(0)',
            backgroundColor: 'var(--chapter-accent, #10b981)',
            boxShadow: '0 0 10px var(--chapter-accent, #10b981)',
          }}
        />
        {CHAPTERS.map((chapter, idx) => (
          <span
            key={chapter.id}
            data-cinema-timeline-tick={chapter.number}
            className="absolute -top-[3px] h-[5px] w-px bg-ink/30 transition-colors duration-300 dark:bg-white/25"
            style={{ left: `${tickPositions[idx] ?? FALLBACK_TICKS[idx]}%` }}
          />
        ))}
      </div>

      {/* Minimal floating bottom-left HUD readout + clickable chapter jump dots */}
      <nav
        ref={pillRef}
        aria-label="Chapter timeline scrubber"
        aria-hidden={inOpeningCinema}
        data-cinema-timeline-pill
        className={`glass fixed left-3 z-40 items-center gap-2 rounded-full border border-slate-900/12 px-2.5 py-1.5 text-[10px] font-medium text-ink shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)] transition-[bottom,border-color,background-color,opacity] duration-300 dark:border-white/[0.1] dark:bg-[#090c12]/88 dark:text-slate-100 dark:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.9)] sm:left-6 ${
          inOpeningCinema ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'
        } ${hasJourneyDock ? 'hidden sm:inline-flex sm:bottom-4' : 'inline-flex bottom-3 sm:bottom-4'}`}
      >
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-500"
          style={{
            backgroundColor: 'var(--chapter-accent, #10b981)',
            boxShadow: '0 0 8px var(--chapter-accent, #10b981)',
          }}
          aria-hidden="true"
        />
        <span
          data-timeline-readout
          className="font-mono text-[10px] font-semibold tracking-[0.14em] uppercase whitespace-nowrap tabular-nums"
        >
          {activeSection.label} · <span ref={pctRef} data-timeline-pct>00%</span>
        </span>
        <span aria-hidden="true" className="h-3 w-px shrink-0 bg-ink/15 dark:bg-white/15" />
        <div className="flex items-center gap-0.5">
          {CHAPTERS.map((chapter) => {
            const isActive = activeSection.chapterId === chapter.id;
            return (
              <button
                key={chapter.id}
                type="button"
                data-timeline-jump={chapter.id}
                onClick={() => handleJump(chapter.id)}
                aria-label={`Jump to Chapter ${chapter.number}: ${chapter.title}`}
                aria-current={isActive ? 'true' : undefined}
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-ink text-white dark:bg-white dark:text-[#050507]'
                    : 'text-mist hover:text-ink dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {chapter.number}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
