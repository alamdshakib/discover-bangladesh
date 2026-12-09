import { useEffect, useState } from 'react';
import {
  disposeAmbientAudio,
  isAmbientAudioEnabled,
  playTactileClick,
  setAmbientChapter,
  subscribeAmbientAudio,
  toggleAmbientAudio,
} from '@utils';

const SECTION_TO_AUDIO_CHAPTER = [
  { id: 'top', chapter: 'hills' },
  { id: 'chapter-hills', chapter: 'hills' },
  { id: 'chapter-sea', chapter: 'sea' },
  { id: 'chapter-forest', chapter: 'forest' },
  { id: 'seasons', chapter: 'forest' },
  { id: 'chapter-heritage', chapter: 'heritage' },
];

const BAR_SPECS = [
  { heightClass: 'h-2.5', delay: '0ms' },
  { heightClass: 'h-3.5', delay: '220ms' },
  { heightClass: 'h-2', delay: '440ms' },
];

/**
 * Quiet desktop 3-bar hairline equalizer toggle in the Navbar (muted by default).
 * Enables procedural chapter-aware Web Audio nature soundscapes and subtle 12ms UI tactile clicks.
 */
export function AmbientAudioToggle({ className = '' }) {
  const [active, setActive] = useState(() => isAmbientAudioEnabled());

  useEffect(() => subscribeAmbientAudio(setActive), []);

  useEffect(() => {
    if (!active || typeof document === 'undefined') return undefined;

    const visibleMap = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            visibleMap.set(entry.target.id, entry.boundingClientRect.top);
          } else {
            visibleMap.delete(entry.target.id);
          }
        });
        if (visibleMap.size > 0) {
          const [topId] = [...visibleMap.entries()].sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0];
          const match = SECTION_TO_AUDIO_CHAPTER.find((s) => s.id === topId);
          if (match) setAmbientChapter(match.chapter);
        }
      },
      { rootMargin: '-25% 0px -45% 0px', threshold: 0 }
    );

    SECTION_TO_AUDIO_CHAPTER.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    const onUiClick = (e) => {
      if (!(e.target instanceof Element)) return;
      if (e.target.closest('[data-audio-toggle]')) return;
      if (
        e.target.closest(
          '[role="tab"], [data-theme-toggle], [data-reel-cta], [data-spot-card], [data-expo-card], [data-realm-col]'
        )
      ) {
        playTactileClick();
      }
    };

    document.addEventListener('click', onUiClick, { passive: true });
    return () => {
      observer.disconnect();
      document.removeEventListener('click', onUiClick);
    };
  }, [active]);

  useEffect(() => () => disposeAmbientAudio(), []);

  return (
    <button
      type="button"
      data-audio-toggle
      data-cursor="magnetic"
      onClick={() => {
        toggleAmbientAudio();
      }}
      aria-pressed={active}
      aria-label={active ? 'Mute ambient soundscape' : 'Enable ambient soundscape'}
      title={active ? 'Mute ambient soundscape' : 'Ambient nature soundscape'}
      className={`group hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200/85 bg-white/85 text-ink transition-colors duration-300 hover:bg-white active:scale-95 dark:border-white/[0.11] dark:bg-white/[0.05] dark:text-stone-200 dark:hover:bg-white/[0.1] md:inline-flex ${className}`}
    >
      <span aria-hidden="true" className="flex h-3.5 items-end gap-[3px]">
        {BAR_SPECS.map((bar, idx) => (
          <span
            key={idx}
            className={`block w-[1.5px] rounded-full bg-current transition-[transform,opacity] duration-300 ${
              bar.heightClass
            } ${active ? 'ambient-eq-bar opacity-95' : 'origin-bottom scale-y-[0.38] opacity-55 group-hover:opacity-85'}`}
            style={active ? { animationDelay: bar.delay } : undefined}
          />
        ))}
      </span>
    </button>
  );
}
