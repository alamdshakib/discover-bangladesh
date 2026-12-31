import { useEffect } from 'react';
import { ScrollTrigger } from '@animations';
import { useShowcase } from '@hooks';

const DEFAULT_ACCENT = '#2D5A3D';
const DEFAULT_GLOW = 'rgba(45, 90, 61, 0.1)';

const CHAPTER_MOODS = [
  {
    id: 'chapter-hills',
    key: 'hills',
    accent: '#2D5A3D', // Deep Tea-Leaf Moss
    glow: 'rgba(45, 90, 61, 0.12)',
  },
  {
    id: 'chapter-sea',
    key: 'sea',
    accent: '#1D5B6E', // Bay of Bengal Slate-Teal
    glow: 'rgba(29, 91, 110, 0.12)',
  },
  {
    id: 'chapter-forest',
    key: 'forest',
    accent: '#1E4D3B', // Sundarbans Mangrove
    glow: 'rgba(30, 77, 59, 0.12)',
  },
  {
    id: 'chapter-heritage',
    key: 'heritage',
    accent: '#A84B31', // Paharpur Terracotta Clay
    glow: 'rgba(168, 75, 49, 0.12)',
  },
];

/**
 * Pure-CSS Scroll-Driven Ambient Canvas Mood Tinting Controller.
 * Uses a lightweight IntersectionObserver with ZERO React `useState` updates on scroll:
 * writes `data-chapter="hills|sea|forest|heritage"` + `--chapter-accent` / `--chapter-glow`
 * directly onto `[data-page-wrapper]` and `document.documentElement`.
 */
export function ChapterAtmosphere() {
  const { viewMode } = useShowcase();

  useEffect(() => {
    const wrapper = document.querySelector('[data-page-wrapper]') ?? document.documentElement;
    const html = document.documentElement;
    const moodById = Object.fromEntries(CHAPTER_MOODS.map((m) => [m.id, m]));

    let activeKey = null;
    let observer = null;

    const applyMood = (mood) => {
      const nextKey = mood?.key ?? null;
      if (nextKey === activeKey) return;
      activeKey = nextKey;

      if (mood) {
        wrapper.setAttribute('data-chapter', mood.key);
        html.setAttribute('data-chapter', mood.key);
        wrapper.style.setProperty('--chapter-accent', mood.accent);
        wrapper.style.setProperty('--chapter-glow', mood.glow);
        html.style.setProperty('--chapter-accent', mood.accent);
        html.style.setProperty('--chapter-glow', mood.glow);
      } else {
        wrapper.removeAttribute('data-chapter');
        html.removeAttribute('data-chapter');
        wrapper.style.setProperty('--chapter-accent', DEFAULT_ACCENT);
        wrapper.style.setProperty('--chapter-glow', DEFAULT_GLOW);
        html.style.setProperty('--chapter-accent', DEFAULT_ACCENT);
        html.style.setProperty('--chapter-glow', DEFAULT_GLOW);
      }
    };

    const bind = () => {
      observer?.disconnect();
      const visible = new Map();
      const targets = CHAPTER_MOODS.map(
        (m) => document.getElementById(m.id) ?? document.querySelector(`[data-expo-chapter="${m.id}"]`)
      ).filter(Boolean);

      if (targets.length === 0) {
        applyMood(null);
        return;
      }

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
            applyMood(moodById[topId[0]] ?? null);
          } else {
            applyMood(null);
          }
        },
        { rootMargin: '-32% 0px -42% 0px', threshold: 0 }
      );

      targets.forEach((el) => observer.observe(el));
    };

    const rafId = window.requestAnimationFrame(bind);
    window.addEventListener('db:view-rendered', bind);
    ScrollTrigger.addEventListener('refresh', bind);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('db:view-rendered', bind);
      ScrollTrigger.removeEventListener('refresh', bind);
      observer?.disconnect();
      wrapper.removeAttribute('data-chapter');
      html.removeAttribute('data-chapter');
    };
  }, [viewMode]);

  return null;
}
