import { useLayoutEffect, useState } from 'react';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { useShowcase } from '@hooks';

const DEFAULT_PALETTE = {
  id: 'default',
  accent: '#2D5A3D',
  glow: 'rgba(45, 90, 61, 0.1)',
};

const CHAPTER_PALETTES = [
  {
    id: 'chapter-hills',
    label: 'Hills',
    accent: '#2D5A3D', // Deep Tea-Leaf Moss
    glow: 'rgba(45, 90, 61, 0.12)',
  },
  {
    id: 'chapter-sea',
    label: 'Sea',
    accent: '#1D5B6E', // Bay of Bengal Slate-Teal
    glow: 'rgba(29, 91, 110, 0.12)',
  },
  {
    id: 'chapter-forest',
    label: 'Forest',
    accent: '#1E4D3B', // Sundarbans Mangrove
    glow: 'rgba(30, 77, 59, 0.12)',
  },
  {
    id: 'chapter-heritage',
    label: 'Heritage',
    accent: '#A84B31', // Paharpur Terracotta Clay
    glow: 'rgba(168, 75, 49, 0.12)',
  },
];

/**
 * Full-page chapter color morphing controller & ambient atmospheric radial aura.
 * Uses `gsap.context()` and `ScrollTrigger` across the 4 chapter sections (`Hills`, `Sea`, `Forest`, `Heritage`)
 * to smoothly transition `--chapter-accent` and `--chapter-glow` on `[data-page-wrapper]` (and `document.documentElement`)
 * bidirectionally in both Light Mode and Dark Mode.
 */
export function ChapterAtmosphere() {
  const { viewMode } = useShowcase();
  const [activeId, setActiveId] = useState(null);

  useLayoutEffect(() => {
    const wrapper = document.querySelector('[data-page-wrapper]') ?? document.documentElement;
    const rootTargets = wrapper === document.documentElement ? [wrapper] : [wrapper, document.documentElement];
    const reduce = window.matchMedia(MEDIA.reduceMotion).matches;

    const applyTheme = (palette, immediate = false) => {
      gsap.to(rootTargets, {
        '--chapter-accent': palette.accent,
        '--chapter-glow': palette.glow,
        duration: immediate || reduce ? 0.01 : 0.72,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    };

    let ctx = null;

    const buildContext = () => {
      ctx?.revert();
      ctx = gsap.context(() => {
        const resolvedNodes = CHAPTER_PALETTES.map((palette) => ({
          palette,
          el:
            document.getElementById(palette.id) ??
            document.querySelector(`[data-expo-chapter="${palette.id}"]`),
        })).filter((entry) => Boolean(entry.el));

        if (resolvedNodes.length === 0) {
          setActiveId(null);
          applyTheme(DEFAULT_PALETTE, true);
          return;
        }

        resolvedNodes.forEach(({ palette, el }, idx) => {
          ScrollTrigger.create({
            trigger: el,
            start: 'top 58%',
            end: 'bottom 42%',
            onEnter: () => {
              setActiveId(palette.id);
              applyTheme(palette);
            },
            onEnterBack: () => {
              setActiveId(palette.id);
              applyTheme(palette);
            },
            onLeave: () => {
              if (idx === resolvedNodes.length - 1) {
                setActiveId((prev) => (prev === palette.id ? null : prev));
              }
            },
            onLeaveBack: () => {
              if (idx === 0) {
                setActiveId(null);
                applyTheme(DEFAULT_PALETTE);
              }
            },
          });
        });
      }, wrapper);
    };

    // Rebuild triggers after initial mount and whenever Showcase commits a new view DOM (`Editorial` / `Expo` / `Index`)
    const rafId = window.requestAnimationFrame(() => {
      buildContext();
    });

    const handleViewRendered = () => {
      buildContext();
    };
    window.addEventListener('db:view-rendered', handleViewRendered);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('db:view-rendered', handleViewRendered);
      ctx?.revert();
    };
  }, [viewMode]);

  return (
    <div
      aria-hidden="true"
      data-chapter-atmosphere={activeId ?? 'none'}
      className="hidden"
    />
  );
}
