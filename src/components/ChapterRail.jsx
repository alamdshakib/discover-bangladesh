import { memo, useEffect, useRef, useState } from 'react';
import { CHAPTERS } from '@data';
import { useShowcase } from '@hooks';
import { ScrollTrigger, scrollToTarget } from '@animations';

/**
 * Whisper-quiet right-edge architectural Chapter Rail (`xl:` desktop only).
 * Shows 4 hairline ticks (`01`–`04`), tracks the active chapter via IntersectionObserver
 * (zero per-scroll setState), hides during Intro or open overlays, and Lenis-scrolls on click.
 */
export const ChapterRail = memo(function ChapterRail() {
  const {
    viewMode,
    setViewMode,
    activeSpot,
    lightbox,
    tripFinderOpen,
    commandPaletteOpen,
    posterStudioOpen,
    journeyDrawerOpen,
  } = useShowcase();

  const [activeId, setActiveId] = useState(null);
  const [introActive, setIntroActive] = useState(
    () => typeof window !== 'undefined' && window.__dbIntroState === 'playing'
  );
  const pendingListenerRef = useRef(null);
  const pendingRafRef = useRef(0);

  const hasOverlay = Boolean(
    activeSpot ||
      lightbox ||
      tripFinderOpen ||
      commandPaletteOpen ||
      posterStudioOpen ||
      journeyDrawerOpen
  );

  useEffect(() => {
    const onReplay = () => setIntroActive(true);
    const onReveal = () => setIntroActive(false);
    const onDone = () => setIntroActive(false);

    window.addEventListener('db:intro-replay', onReplay);
    window.addEventListener('db:intro-reveal', onReveal);
    window.addEventListener('db:intro-done', onDone);
    return () => {
      window.removeEventListener('db:intro-replay', onReplay);
      window.removeEventListener('db:intro-reveal', onReveal);
      window.removeEventListener('db:intro-done', onDone);
    };
  }, []);

  useEffect(() => {
    let observer = null;

    const bind = () => {
      observer?.disconnect();
      const visible = new Map();
      const els = CHAPTERS.map(
        (c) => document.getElementById(c.id) ?? document.querySelector(`[data-expo-chapter="${c.id}"]`)
      ).filter(Boolean);
      if (els.length === 0) return;

      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const id = entry.target.id || entry.target.getAttribute('data-expo-chapter');
            if (!id) return;
            if (entry.isIntersecting) visible.set(id, entry.boundingClientRect.top);
            else visible.delete(id);
          });
          if (visible.size > 0) {
            const [topId] = [...visible.entries()].sort((a, b) => a[1] - b[1]);
            setActiveId((prev) => (prev === topId[0] ? prev : topId[0]));
          } else {
            setActiveId(null);
          }
        },
        { rootMargin: '-30% 0px -45% 0px', threshold: 0 }
      );

      els.forEach((el) => observer.observe(el));
    };

    const rafId = window.requestAnimationFrame(bind);
    window.addEventListener('db:view-rendered', bind);
    ScrollTrigger.addEventListener('refresh', bind);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('db:view-rendered', bind);
      ScrollTrigger.removeEventListener('refresh', bind);
      observer?.disconnect();
    };
  }, [viewMode]);

  useEffect(() => {
    return () => {
      if (pendingListenerRef.current) {
        window.removeEventListener('db:view-rendered', pendingListenerRef.current);
        pendingListenerRef.current = null;
      }
      if (pendingRafRef.current) {
        window.cancelAnimationFrame(pendingRafRef.current);
        pendingRafRef.current = 0;
      }
    };
  }, []);

  const jumpToChapter = (chapterId) => {
    if (viewMode !== 'editorial') {
      if (pendingListenerRef.current) {
        window.removeEventListener('db:view-rendered', pendingListenerRef.current);
        pendingListenerRef.current = null;
      }
      const onRendered = (ev) => {
        if (ev?.detail?.mode !== 'editorial') return;
        window.removeEventListener('db:view-rendered', onRendered);
        pendingListenerRef.current = null;
        pendingRafRef.current = window.requestAnimationFrame(() => {
          pendingRafRef.current = 0;
          ScrollTrigger.refresh();
          scrollToTarget(`#${chapterId}`, { offset: -148 });
        });
      };
      pendingListenerRef.current = onRendered;
      window.addEventListener('db:view-rendered', onRendered);
      setViewMode('editorial');
      return;
    }
    scrollToTarget(`#${chapterId}`, { offset: -148 });
  };

  if (introActive || hasOverlay) return null;

  return (
    <nav
      aria-label="Chapter quick navigation"
      data-chapter-rail
      className="pointer-events-none fixed top-1/2 right-4 z-40 hidden -translate-y-1/2 flex-col items-end gap-3 xl:flex 2xl:right-5"
    >
      {CHAPTERS.map((chapter) => {
        const isActive = activeId === chapter.id;
        return (
          <button
            key={chapter.id}
            type="button"
            data-chapter-rail-item={chapter.id}
            data-cursor="magnetic"
            aria-label={`Jump to chapter ${chapter.number} ${chapter.title}`}
            aria-current={isActive ? 'location' : undefined}
            onClick={() => jumpToChapter(chapter.id)}
            className="group pointer-events-auto flex items-center gap-2 py-0.5 text-right outline-none"
          >
            <span
              className={`hidden font-mono text-[10px] font-medium tracking-[0.16em] uppercase tabular-nums transition-opacity duration-200 2xl:inline ${
                isActive
                  ? 'text-ink opacity-100 dark:text-[#F2EFE9]'
                  : 'text-ink-soft opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 dark:text-[#9C978E]'
              }`}
            >
              {chapter.title}
            </span>
            <span
              className={`font-mono text-[10px] tabular-nums transition-colors duration-200 ${
                isActive
                  ? 'font-semibold text-ink dark:text-[#F2EFE9]'
                  : 'text-ink-soft/65 group-hover:text-ink dark:text-[#9C978E]/65 dark:group-hover:text-[#F2EFE9]'
              }`}
            >
              {chapter.number}
            </span>
            <span
              aria-hidden="true"
              className="block h-px transition-[width,background-color] duration-300 ease-out"
              style={{
                width: isActive ? '26px' : '12px',
                backgroundColor: isActive ? chapter.accent : 'currentColor',
                opacity: isActive ? 1 : 0.35,
              }}
            />
          </button>
        );
      })}
    </nav>
  );
});
