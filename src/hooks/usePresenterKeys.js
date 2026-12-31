import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollTrigger, scrollToTarget } from '@animations';
import { useShowcase } from './useShowcase.js';
import { useTheme } from './useTheme.js';

const CHAPTER_SHORTCUTS = {
  1: '#chapter-hills',
  2: '#chapter-sea',
  3: '#chapter-forest',
  4: '#chapter-heritage',
};

function isEditableTarget(el) {
  if (!(el instanceof Element)) return false;
  if (el.getAttribute('contenteditable') === 'true' || el.closest('[contenteditable="true"]')) {
    return true;
  }
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/**
 * Unobtrusive live presenter keyboard controls for Desktop/Projector walkthroughs.
 * Automatically yields whenever text inputs, SearchBar, Command Palette, or Spot modals are active.
 */
export function usePresenterKeys() {
  const [legendOpen, setLegendOpen] = useState(false);
  const pendingViewListenerRef = useRef(null);
  const pendingRafRef = useRef(0);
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
  const { toggleTheme } = useTheme();

  const closeLegend = useCallback(() => setLegendOpen(false), []);

  useEffect(() => {
    return () => {
      if (pendingViewListenerRef.current) {
        window.removeEventListener('db:view-rendered', pendingViewListenerRef.current);
        pendingViewListenerRef.current = null;
      }
      if (pendingRafRef.current) {
        window.cancelAnimationFrame(pendingRafRef.current);
        pendingRafRef.current = 0;
      }
    };
  }, []);

  useEffect(() => {
    const hasBlockingModal = Boolean(
      activeSpot ||
        lightbox ||
        tripFinderOpen ||
        commandPaletteOpen ||
        posterStudioOpen ||
        journeyDrawerOpen
    );

    const onKeyDown = (e) => {
      // Opening Command Palette dismisses the ? shortcuts legend cleanly
      if (legendOpen && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        setLegendOpen(false);
        return;
      }

      if (e.key === 'Escape' && legendOpen) {
        e.preventDefault();
        e.stopPropagation();
        setLegendOpen(false);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;

      const isQuestionKey = e.key === '?' || (e.shiftKey && e.key === '/');
      if (isQuestionKey) {
        if (hasBlockingModal) return;
        e.preventDefault();
        setLegendOpen((prev) => !prev);
        return;
      }

      if (hasBlockingModal || legendOpen) return;
      if (window.__dbIntroState === 'playing') return;

      const chapterTarget = CHAPTER_SHORTCUTS[e.key];
      if (chapterTarget && !e.shiftKey) {
        e.preventDefault();
        if (viewMode !== 'editorial') {
          if (pendingViewListenerRef.current) {
            window.removeEventListener('db:view-rendered', pendingViewListenerRef.current);
            pendingViewListenerRef.current = null;
          }
          const onRendered = (ev) => {
            if (ev?.detail?.mode !== 'editorial') return;
            window.removeEventListener('db:view-rendered', onRendered);
            pendingViewListenerRef.current = null;
            pendingRafRef.current = window.requestAnimationFrame(() => {
              pendingRafRef.current = 0;
              ScrollTrigger.refresh();
              scrollToTarget(chapterTarget, { offset: -88 });
            });
          };
          pendingViewListenerRef.current = onRendered;
          window.addEventListener('db:view-rendered', onRendered);
          setViewMode('editorial');
          return;
        }
        scrollToTarget(chapterTarget, { offset: -88 });
        return;
      }

      const lower = e.key.toLowerCase();

      if (lower === 's' && !e.shiftKey) {
        e.preventDefault();
        scrollToTarget('#seasons', { offset: -88 });
        return;
      }

      if (lower === 'm' && !e.shiftKey) {
        e.preventDefault();
        scrollToTarget('#atlas', { offset: -88 });
        return;
      }

      if (lower === 't' && !e.shiftKey) {
        e.preventDefault();
        toggleTheme({ fromToggle: true });
        return;
      }

      if (lower === 'i' && e.shiftKey) {
        e.preventDefault();
        setLegendOpen(false);
        window.dispatchEvent(new CustomEvent('db:intro-replay'));
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    viewMode,
    setViewMode,
    legendOpen,
    activeSpot,
    lightbox,
    tripFinderOpen,
    commandPaletteOpen,
    posterStudioOpen,
    journeyDrawerOpen,
    toggleTheme,
  ]);

  return { legendOpen, closeLegend };
}
