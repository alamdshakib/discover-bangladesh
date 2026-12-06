import { useEffect, useRef, useState } from 'react';
import { gsap, MEDIA } from '@animations';

const MODE_MAP = {
  default: { mode: 'default', label: '' },
  magnetic: { mode: 'magnetic', label: '' },
  view: { mode: 'pill', label: 'VIEW ↗' },
  explore: { mode: 'pill', label: 'EXPLORE' },
  fly: { mode: 'pill', label: 'FLY TO SPOT' },
  drag360: { mode: 'pill', label: 'DRAG 360°' },
  drag: { mode: 'pill', label: 'DRAG' },
};

const INTERACTIVE_SELECTOR =
  'a[href], button:not([disabled]), [role="switch"], [role="radio"], [data-cursor="magnetic"]';

function resolveCursorContext(target) {
  if (!(target instanceof Element)) return MODE_MAP.default;

  const explicit = target.closest('[data-cursor]');
  if (explicit) {
    const raw = (explicit.getAttribute('data-cursor') || '').trim();
    const upper = raw.toUpperCase();
    if (upper === 'VIEW ↗' || upper === 'VIEW') return { mode: 'pill', label: 'VIEW ↗' };
    if (upper === 'DRAG 360°') return { mode: 'pill', label: 'DRAG 360°' };
    if (upper === 'DRAG') return { mode: 'pill', label: 'DRAG' };
    if (upper === 'EXPLORE') return { mode: 'pill', label: 'EXPLORE' };
    if (upper === 'FLY TO SPOT' || upper === 'FLY') return { mode: 'pill', label: 'FLY TO SPOT' };
    if (raw === 'magnetic') return MODE_MAP.magnetic;
  }

  if (target.closest(INTERACTIVE_SELECTOR)) {
    return MODE_MAP.magnetic;
  }

  if (target.closest('[data-spot-card], [data-expo-card], [data-realm-col]')) {
    return MODE_MAP.view;
  }

  return MODE_MAP.default;
}

/**
 * Lightweight Fine-Pointer Editorial Cursor (`pointer: fine` & desktop `>= 768px`, motion enabled):
 * - Default: Crisp 8px monochrome dot (`mix-blend-difference`) via GPU-accelerated `gsap.quickTo`.
 * - Contextual Pill Morphing (`data-cursor`): `VIEW ↗`, `DRAG 360°`, `DRAG`.
 * - Interactive Buttons/Links: Subtle translucent ring expansion (`scale: 1.8`).
 */
export function EditorialCursor() {
  const [enabled, setEnabled] = useState(false);
  const [cursorState, setCursorState] = useState(MODE_MAP.default);

  const followerRef = useRef(null);
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const pillRef = useRef(null);
  const visibleRef = useRef(false);
  const stateKeyRef = useRef('default:');

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)');
    const desktop = window.matchMedia('(min-width: 768px)');
    const reduce = window.matchMedia(MEDIA.reduceMotion);
    const evaluate = () => setEnabled(fine.matches && desktop.matches && !reduce.matches);
    evaluate();
    fine.addEventListener('change', evaluate);
    desktop.addEventListener('change', evaluate);
    reduce.addEventListener('change', evaluate);
    return () => {
      fine.removeEventListener('change', evaluate);
      desktop.removeEventListener('change', evaluate);
      reduce.removeEventListener('change', evaluate);
    };
  }, []);

  useEffect(() => {
    if (!enabled || !followerRef.current) return undefined;

    const follower = followerRef.current;

    const ctx = gsap.context(() => {
      gsap.set(follower, { xPercent: -50, yPercent: -50, opacity: 0, force3D: true });

      const moveX = gsap.quickTo(follower, 'x', { duration: 0.25, ease: 'power3.out' });
      const moveY = gsap.quickTo(follower, 'y', { duration: 0.25, ease: 'power3.out' });

      const syncState = (next) => {
        const key = `${next.mode}:${next.label}`;
        if (stateKeyRef.current === key) return;
        stateKeyRef.current = key;
        setCursorState(next);
      };

      const onPointerMove = (e) => {
        if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

        const next = resolveCursorContext(e.target);

        if (!visibleRef.current) {
          visibleRef.current = true;
          gsap.set(follower, { x: e.clientX, y: e.clientY });
          gsap.to(follower, { opacity: 1, duration: 0.2, ease: 'power2.out', overwrite: 'auto' });
        }

        moveX(e.clientX);
        moveY(e.clientY);
        syncState(next);
      };

      const onLeave = () => {
        visibleRef.current = false;
        gsap.to(follower, { opacity: 0, duration: 0.16, ease: 'power2.out', overwrite: 'auto' });
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      document.documentElement.addEventListener('mouseleave', onLeave);
      document.documentElement.addEventListener('pointerleave', onLeave);

      return () => {
        window.removeEventListener('pointermove', onPointerMove);
        document.documentElement.removeEventListener('mouseleave', onLeave);
        document.documentElement.removeEventListener('pointerleave', onLeave);
      };
    }, followerRef);

    return () => ctx.revert();
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const pill = pillRef.current;
    if (!dot || !ring || !pill) return undefined;

    const ctx = gsap.context(() => {
      const isPill = cursorState.mode === 'pill';
      const isMagnetic = cursorState.mode === 'magnetic';

      gsap.to(dot, {
        scale: isPill ? 0 : isMagnetic ? 0.55 : 1,
        opacity: isPill ? 0 : 1,
        duration: 0.2,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(ring, {
        scale: isMagnetic ? 1.8 : 1,
        opacity: isMagnetic ? 1 : 0,
        duration: 0.22,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(pill, {
        scale: isPill ? 1 : 0.84,
        opacity: isPill ? 1 : 0,
        duration: 0.22,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    }, followerRef);

    return () => ctx.revert();
  }, [enabled, cursorState]);

  if (!enabled) return null;

  return (
    <div
      ref={followerRef}
      data-editorial-cursor
      data-cursor-mode={cursorState.mode}
      data-cursor-label={cursorState.label || 'DEFAULT'}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[999] flex items-center justify-center will-change-transform"
    >
      {/* Default crisp 8px monochrome dot with difference blend for universal contrast */}
      <span
        ref={dotRef}
        className="block h-2 w-2 rounded-full bg-white mix-blend-difference will-change-transform"
      />

      {/* Interactive magnetic ring (scales cleanly to 1.8x on buttons/links) */}
      <span
        ref={ringRef}
        className="absolute h-5 w-5 rounded-full border border-ink/35 bg-ink/[0.08] opacity-0 backdrop-blur-[1px] will-change-transform dark:border-white/45 dark:bg-white/[0.12]"
      />

      {/* Contextual editorial pill (VIEW ↗, DRAG 360°, DRAG) */}
      <span
        ref={pillRef}
        className="absolute flex h-7 items-center justify-center rounded-full border border-white/15 bg-ink px-3 font-mono text-[10px] font-semibold tracking-[0.16em] whitespace-nowrap text-[#FAF9F6] uppercase opacity-0 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.45)] will-change-transform dark:border-black/15 dark:bg-stone-100 dark:text-[#0A0A0B]"
      >
        {cursorState.label}
      </span>
    </div>
  );
}
