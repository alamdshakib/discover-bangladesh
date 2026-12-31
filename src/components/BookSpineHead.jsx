import { memo, useEffect, useState } from 'react';
import { useShowcase } from '@hooks';

/**
 * [Micro-Craft #11] Book-Spine Vertical Running Head.
 * Fixed whisper-quiet archival label pinned to the far left desktop margin (`xl+`).
 * Automatically hidden during the Cinema Intro and whenever any modal/overlay is open.
 */
export const BookSpineHead = memo(function BookSpineHead() {
  const {
    activeSpot,
    lightbox,
    tripFinderOpen,
    commandPaletteOpen,
    posterStudioOpen,
    journeyDrawerOpen,
  } = useShowcase();

  const [introActive, setIntroActive] = useState(
    () => typeof window !== 'undefined' && window.__dbIntroState === 'playing'
  );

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

  if (introActive || hasOverlay) return null;

  return (
    <aside
      aria-hidden="true"
      data-book-spine-head
      className="pointer-events-none fixed top-1/2 left-3 z-30 hidden -translate-y-1/2 rotate-180 font-mono text-[10px] font-medium tracking-[0.26em] whitespace-nowrap text-ink uppercase opacity-25 select-none [writing-mode:vertical-rl] dark:text-[#F2EFE9] xl:block 2xl:left-4"
    >
      ARCHIVE VOL. I — DISCOVER BANGLADESH
    </aside>
  );
});
