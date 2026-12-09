import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { gsap, MEDIA } from '@animations';

const MODE_MAP = {
  default: { mode: 'default', label: '' },
  magnetic: { mode: 'magnetic', label: '' },
  circleView: { mode: 'circle', label: 'See place' },
  circleExplore: { mode: 'circle', label: 'Explore' },
  drag360: { mode: 'pill', label: 'DRAG 360°' },
  drag: { mode: 'pill', label: 'DRAG' },
};

const INTERACTIVE_SELECTOR =
  'a[href], button:not([disabled]), [role="switch"], [role="radio"], [data-cursor="magnetic"]';

function resolveCursorContext(target) {
  if (!(target instanceof Element)) return MODE_MAP.default;

  // 1. Explicit evensix-inspired circular floating badge (`↗ Explore Hills`, `↗ See place`, etc.)
  const circleTarget = target.closest('[data-cursor-circle]');
  if (circleTarget) {
    const label = (circleTarget.getAttribute('data-cursor-circle') || '').trim();
    if (label) return { mode: 'circle', label };
  }

  // 2. Explicit pill / magnetic attributes (3D Relief Map `DRAG 360°`, Photo Deck `DRAG`, etc.)
  const explicit = target.closest('[data-cursor]');
  if (explicit) {
    const raw = (explicit.getAttribute('data-cursor') || '').trim();
    const upper = raw.toUpperCase();
    if (upper === 'DRAG 360°') return MODE_MAP.drag360;
    if (upper === 'DRAG') return MODE_MAP.drag;
    if (upper === 'FLY TO SPOT' || upper === 'FLY') return { mode: 'pill', label: 'FLY TO SPOT' };
    if (upper === 'VIEW ↗' || upper === 'VIEW') return MODE_MAP.circleView;
    if (upper === 'EXPLORE') return MODE_MAP.circleExplore;
    if (raw === 'magnetic') return MODE_MAP.magnetic;
  }

  // 3. Standard interactive buttons / links
  if (target.closest(INTERACTIVE_SELECTOR)) {
    return MODE_MAP.magnetic;
  }

  // 4. Cards & Four Realms panels fallback cleanly to floating circular badge
  if (target.closest('[data-spot-card], [data-expo-card]')) {
    return MODE_MAP.circleView;
  }
  if (target.closest('[data-realm-col]')) {
    return MODE_MAP.circleExplore;
  }

  return MODE_MAP.default;
}

/**
 * Lightweight Fine-Pointer Editorial Cursor (`pointer: fine` & desktop `>= 768px`, motion enabled):
 * - Default: Crisp 8px monochrome dot (`mix-blend-difference`) via GPU-accelerated `gsap.quickTo`.
 * - Circular Contextual Badge (`[data-cursor-circle]`): Floating crisp `#FAF9F6` circle with `↗` +
 *   label (inspired by evensix.com) on Hero realm nouns, 48 destination cards, and Four Realms panels.
 * - Tactical Drag Pills (`DRAG 360°`, `DRAG`) & magnetic translucent ring on standard controls.
 */
export function EditorialCursor() {
  const [enabled, setEnabled] = useState(false);
  const [cursorState, setCursorState] = useState(MODE_MAP.default);

  const followerRef = useRef(null);
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const pillRef = useRef(null);
  const circleRef = useRef(null);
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

      const moveX = gsap.quickTo(follower, 'x', { duration: 0.24, ease: 'power3.out' });
      const moveY = gsap.quickTo(follower, 'y', { duration: 0.24, ease: 'power3.out' });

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
    const circle = circleRef.current;
    if (!dot || !ring || !pill || !circle) return undefined;

    const ctx = gsap.context(() => {
      const isPill = cursorState.mode === 'pill';
      const isCircle = cursorState.mode === 'circle';
      const isMagnetic = cursorState.mode === 'magnetic';
      const hideDot = isPill || isCircle;

      gsap.to(dot, {
        scale: hideDot ? 0 : isMagnetic ? 0.55 : 1,
        opacity: hideDot ? 0 : 1,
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

      gsap.to(circle, {
        scale: isCircle ? 1 : 0.72,
        opacity: isCircle ? 1 : 0,
        duration: 0.24,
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
      {/* Default crisp 8px monochrome dot with difference blend */}
      <span
        ref={dotRef}
        className="block h-2 w-2 rounded-full bg-white mix-blend-difference will-change-transform"
      />

      {/* Interactive magnetic ring */}
      <span
        ref={ringRef}
        className="absolute h-5 w-5 rounded-full border border-ink/35 bg-ink/[0.08] opacity-0 backdrop-blur-[1px] will-change-transform dark:border-white/45 dark:bg-white/[0.12]"
      />

      {/* Tactical drag / action pill (`DRAG 360°`, `DRAG`) */}
      <span
        ref={pillRef}
        className="absolute flex h-7 items-center justify-center rounded-full border border-white/15 bg-ink px-3 font-mono text-[10px] font-semibold tracking-[0.16em] whitespace-nowrap text-[#FAF9F6] uppercase opacity-0 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.45)] will-change-transform dark:border-black/15 dark:bg-stone-100 dark:text-[#0A0A0B]"
      >
        {cursorState.mode === 'pill' ? cursorState.label : ''}
      </span>

      {/* Circular Contextual Studio Badge (`↗ Explore Hills`, `↗ See place`, `↗ Explore`) */}
      <span
        ref={circleRef}
        className="absolute flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full border border-neutral-200/80 bg-[#FAF9F6] px-2 text-center text-[#0A0A0B] opacity-0 shadow-[0_16px_38px_-12px_rgba(0,0,0,0.42)] will-change-transform"
      >
        <ArrowUpRight className="mb-0.5 h-3.5 w-3.5 text-[#0A0A0B]" strokeWidth={2.1} />
        <span className="font-sans text-[10px] leading-[1.15] font-medium tracking-[-0.01em] text-[#0A0A0B]">
          {cursorState.mode === 'circle' ? cursorState.label : ''}
        </span>
      </span>
    </div>
  );
}
