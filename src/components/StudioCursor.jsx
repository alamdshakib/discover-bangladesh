import { useEffect, useRef, useState } from 'react';
import { gsap, MEDIA } from '@animations';

const MODE_CONFIG = {
  default: { label: '', width: 34, height: 34, dotScale: 1, pill: false, ringOpacity: 0.88 },
  magnetic: { label: '', width: 48, height: 48, dotScale: 0.45, pill: false, ringOpacity: 0.55 },
  view: { label: 'VIEW ↗', width: 88, height: 34, dotScale: 0, pill: true, ringOpacity: 1 },
  explore: { label: 'EXPLORE', width: 96, height: 34, dotScale: 0, pill: true, ringOpacity: 1 },
  fly: { label: 'FLY TO SPOT', width: 118, height: 34, dotScale: 0, pill: true, ringOpacity: 1 },
  hidden: { label: '', width: 34, height: 34, dotScale: 0, pill: false, ringOpacity: 0 },
};

const INTERACTIVE_SELECTOR =
  'a[href], button:not([disabled]), [role="switch"], [role="radio"], [data-cursor="magnetic"]';

function resolveCursorContext(target) {
  if (!(target instanceof Element)) return { mode: 'default', magnetEl: null };

  // Over Dual Nature liquid canvas (outside overlay buttons): fade out cleanly so metaball lens is unobstructed
  if (target.closest('[data-dual-nature-canvas]') && !target.closest('button')) {
    return { mode: 'hidden', magnetEl: null };
  }

  const explicit = target.closest('[data-cursor]');
  if (explicit) {
    const attr = explicit.getAttribute('data-cursor') || 'default';
    if (attr === 'view' || attr === 'explore' || attr === 'fly') {
      return { mode: attr, magnetEl: null };
    }
    if (attr === 'magnetic') {
      return { mode: 'magnetic', magnetEl: explicit };
    }
  }

  const interactive = target.closest(INTERACTIVE_SELECTOR);
  if (interactive) {
    return { mode: 'magnetic', magnetEl: interactive };
  }

  // Destination card container or gallery media surfaces outside smaller buttons
  if (target.closest('[data-spot-card], [data-expo-card]')) {
    return { mode: 'view', magnetEl: null };
  }

  return { mode: 'default', magnetEl: null };
}

/**
 * Contextual 60fps desktop-only morphing Studio Cursor (`pointer: fine` & motion-enabled):
 * - Default: crisp center dot + translucent trailing ring
 * - Cards / gallery frames: sleek frosted-glass pill (`VIEW ↗` / `EXPLORE` / `FLY TO SPOT`)
 * - Interactive controls: subtle expanded soft ring with gentle magnetic pull
 * - Dual Nature liquid reveal canvas: fades out cleanly so fluid lens stays unobstructed
 */
export function StudioCursor() {
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState('default');

  const rootRef = useRef(null);
  const ringRef = useRef(null);
  const dotRef = useRef(null);
  const visibleRef = useRef(false);
  const modeRef = useRef('default');

  // Enable strictly on fine-pointer desktop viewports when reduced motion is off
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

  // High-frequency gsap.quickTo pointer tracking wrapped in gsap.context()
  useEffect(() => {
    if (!enabled || !ringRef.current || !dotRef.current) return undefined;

    const ring = ringRef.current;
    const dot = dotRef.current;

    const ctx = gsap.context(() => {
      gsap.set([dot, ring], { xPercent: -50, yPercent: -50, opacity: 0 });

      const dotX = gsap.quickTo(dot, 'x', { duration: 0.09, ease: 'power3.out' });
      const dotY = gsap.quickTo(dot, 'y', { duration: 0.09, ease: 'power3.out' });
      const ringX = gsap.quickTo(ring, 'x', { duration: 0.26, ease: 'power3.out' });
      const ringY = gsap.quickTo(ring, 'y', { duration: 0.26, ease: 'power3.out' });

      const setCursorMode = (next) => {
        const normalized = MODE_CONFIG[next] ? next : 'default';
        if (modeRef.current === normalized) return;
        modeRef.current = normalized;
        setMode(normalized);
      };

      const onMove = (e) => {
        if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

        const { mode: nextMode, magnetEl } = resolveCursorContext(e.target);

        if (!visibleRef.current) {
          visibleRef.current = true;
          gsap.set([dot, ring], { x: e.clientX, y: e.clientY });
          if (nextMode !== 'hidden') {
            gsap.to(dot, { opacity: 1, duration: 0.2, ease: 'power2.out', overwrite: 'auto' });
            gsap.to(ring, {
              opacity: (MODE_CONFIG[nextMode] ?? MODE_CONFIG.default).ringOpacity,
              duration: 0.2,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          }
        }

        dotX(e.clientX);
        dotY(e.clientY);
        setCursorMode(nextMode);

        if (nextMode === 'magnetic' && magnetEl) {
          const rect = magnetEl.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          ringX(e.clientX + (cx - e.clientX) * 0.28);
          ringY(e.clientY + (cy - e.clientY) * 0.28);
        } else {
          ringX(e.clientX);
          ringY(e.clientY);
        }
      };

      const onDown = () => {
        if (modeRef.current === 'hidden') return;
        const cfg = MODE_CONFIG[modeRef.current] ?? MODE_CONFIG.default;
        gsap.to(ring, { scale: 0.88, duration: 0.14, ease: 'power2.out', overwrite: 'auto' });
        if (!cfg.pill) {
          gsap.to(dot, { scale: Math.max(0, cfg.dotScale * 0.72), duration: 0.14, ease: 'power2.out', overwrite: 'auto' });
        }
      };

      const onUp = () => {
        if (modeRef.current === 'hidden') return;
        const cfg = MODE_CONFIG[modeRef.current] ?? MODE_CONFIG.default;
        gsap.to(ring, { scale: 1, duration: 0.32, ease: 'back.out(1.7)', overwrite: 'auto' });
        gsap.to(dot, { scale: cfg.dotScale, duration: 0.22, ease: 'power2.out', overwrite: 'auto' });
      };

      const onLeaveDoc = () => {
        visibleRef.current = false;
        gsap.to([dot, ring], { opacity: 0, duration: 0.18, overwrite: 'auto' });
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerdown', onDown, { passive: true });
      window.addEventListener('pointerup', onUp, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeaveDoc);

      return () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointerup', onUp);
        document.documentElement.removeEventListener('pointerleave', onLeaveDoc);
      };
    }, rootRef);

    return () => ctx.revert();
  }, [enabled]);

  // Smooth morph transitions whenever context mode changes
  useEffect(() => {
    if (!enabled || !ringRef.current || !dotRef.current) return undefined;
    const cfg = MODE_CONFIG[mode] ?? MODE_CONFIG.default;
    const ring = ringRef.current;
    const dot = dotRef.current;

    if (mode === 'hidden') {
      gsap.to([dot, ring], { opacity: 0, duration: 0.18, ease: 'power2.out', overwrite: 'auto' });
      return undefined;
    }

    if (visibleRef.current) {
      gsap.to(dot, {
        opacity: cfg.dotScale > 0 ? 1 : 0,
        scale: cfg.dotScale,
        duration: 0.2,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      gsap.to(ring, {
        width: cfg.width,
        height: cfg.height,
        opacity: cfg.ringOpacity,
        duration: 0.3,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    } else {
      gsap.set(ring, { width: cfg.width, height: cfg.height });
      gsap.set(dot, { scale: cfg.dotScale });
    }

    if (cfg.pill) {
      gsap.fromTo(ring, { scale: 0.88 }, { scale: 1, duration: 0.36, ease: 'back.out(1.8)', overwrite: 'auto' });
    }
    return undefined;
  }, [enabled, mode]);

  if (!enabled) return null;

  const cfg = MODE_CONFIG[mode] ?? MODE_CONFIG.default;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-studio-cursor
      data-cursor-mode={mode}
      className="pointer-events-none fixed inset-0 z-[999] overflow-hidden"
    >
      <div
        ref={ringRef}
        className={`fixed top-0 left-0 flex items-center justify-center rounded-full transition-[background-color,border-color,color,box-shadow] duration-200 will-change-transform ${
          cfg.pill
            ? 'border border-white/25 bg-[#06090f]/84 text-white shadow-[0_14px_34px_-10px_rgba(0,0,0,0.6)] backdrop-blur-md dark:border-white/30 dark:bg-white/94 dark:text-[#050507]'
            : mode === 'magnetic'
              ? 'border border-ink/45 bg-ink/[0.06] backdrop-blur-[2px] dark:border-white/55 dark:bg-white/[0.08]'
              : 'border border-ink/35 bg-transparent dark:border-white/40'
        }`}
        style={{ width: 34, height: 34 }}
      >
        {cfg.label && (
          <span className="px-2.5 font-display text-[10px] font-bold tracking-[0.16em] whitespace-nowrap uppercase">
            {cfg.label}
          </span>
        )}
      </div>

      <div
        ref={dotRef}
        className="fixed top-0 left-0 h-1.5 w-1.5 rounded-full bg-ink transition-colors duration-200 will-change-transform dark:bg-white"
      />
    </div>
  );
}
