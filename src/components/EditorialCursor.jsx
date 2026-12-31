import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { gsap, MEDIA } from '@animations';

const MODE_MAP = {
  default: { mode: 'default', label: '' },
  recede: { mode: 'recede', label: '' },
  magnetic: { mode: 'magnetic', label: '' },
  viewPill: { mode: 'pill', label: 'VIEW' },
  orbitPill: { mode: 'pill', label: 'ORBIT 3D' },
  circleView: { mode: 'circle', label: 'See place' },
  circleExplore: { mode: 'circle', label: 'Explore' },
  drag: { mode: 'pill', label: 'DRAG' },
};

const RECEDE_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [role="combobox"], [role="searchbox"], button[aria-label*="Close" i], [data-modal-close], header a, header button, header input, [data-navbar-pill] a, [data-navbar-pill] button, [data-navbar-pill] input';

const INTERACTIVE_SELECTOR =
  'a[href], button:not([disabled]), [role="switch"], [role="radio"], [data-cursor="magnetic"]';

function resolveCursorContext(target) {
  if (!(target instanceof Element)) return MODE_MAP.default;

  // 0. Recede cleanly on inputs, modal close buttons, and Navbar controls so text is never obscured
  if (target.closest(RECEDE_SELECTOR)) {
    return MODE_MAP.recede;
  }

  // 1. Explicit circular floating badge (`↗ Explore Hills`, etc.)
  const circleTarget = target.closest('[data-cursor-circle]');
  if (circleTarget) {
    const label = (circleTarget.getAttribute('data-cursor-circle') || '').trim();
    if (label) return { mode: 'circle', label };
  }

  // 2. Explicit pill / magnetic attributes (`ORBIT 3D`, `VIEW`, `DRAG`, magnetic controls)
  const explicit = target.closest('[data-cursor]');
  if (explicit) {
    const raw = (explicit.getAttribute('data-cursor') || '').trim();
    const upper = raw.toUpperCase();
    if (upper === 'ORBIT 3D' || upper === 'DRAG 360°') return MODE_MAP.orbitPill;
    if (upper === 'DRAG') return MODE_MAP.drag;
    if (upper === 'FLY TO SPOT' || upper === 'FLY') return { mode: 'pill', label: 'FLY TO SPOT' };
    if (upper === 'VIEW ↗' || upper === 'VIEW') return MODE_MAP.viewPill;
    if (upper === 'EXPLORE') return MODE_MAP.circleExplore;
    if (raw === 'magnetic') return MODE_MAP.magnetic;
  }

  // 3. 3D Relief Map canvas fallback
  if (target.closest('[data-relief-map-canvas]')) {
    return MODE_MAP.orbitPill;
  }

  // 4. Destination photo plates
  if (target.closest('[data-card-shutter], [data-expo-card]')) {
    return MODE_MAP.viewPill;
  }

  // 5. Standard interactive buttons / links
  if (target.closest(INTERACTIVE_SELECTOR)) {
    return MODE_MAP.magnetic;
  }

  // 6. Four Realms panels fallback cleanly to floating circular badge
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

    return () => {
      visibleRef.current = false;
      stateKeyRef.current = 'default:';
      ctx.revert();
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const pill = pillRef.current;
    const circle = circleRef.current;
    if (!dot || !ring || !pill || !circle) return undefined;

    const isPill = cursorState.mode === 'pill';
    const isCircle = cursorState.mode === 'circle';
    const isMagnetic = cursorState.mode === 'magnetic';
    const isRecede = cursorState.mode === 'recede';
    const hideDot = isPill || isCircle;

    gsap.to(dot, {
      scale: hideDot ? 0 : isRecede ? 0.3 : isMagnetic ? 0.55 : 1,
      opacity: hideDot ? 0 : isRecede ? 0.14 : isMagnetic ? 0.72 : 0.6,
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

    return () => {
      gsap.killTweensOf([dot, ring, pill, circle]);
    };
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
      {/* Default whisper-subtle 8px monochrome dot with difference blend */}
      <span
        ref={dotRef}
        className="block h-2 w-2 rounded-full bg-white opacity-60 mix-blend-difference will-change-transform"
      />

      {/* Interactive magnetic ring */}
      <span
        ref={ringRef}
        className="absolute h-5 w-5 rounded-full border border-ink/35 bg-ink/[0.08] opacity-0 will-change-transform dark:border-white/45 dark:bg-white/[0.12]"
      />

      {/* Compact contextual action pill (`VIEW`, `ORBIT 3D`, `DRAG`) */}
      <span
        ref={pillRef}
        className="absolute flex h-6 items-center justify-center rounded-full border border-white/15 bg-ink px-2.5 font-mono text-[10px] font-semibold tracking-[0.16em] whitespace-nowrap text-[#FAF9F6] uppercase opacity-0 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.45)] will-change-transform dark:border-black/15 dark:bg-stone-100 dark:text-[#0A0A0B]"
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
