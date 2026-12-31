import { useEffect, useRef } from 'react';
import { gsap, MEDIA } from '@animations';

// Single shared scroll/resize epoch listener for ALL MagneticWrap controls on the page
let wrapEpoch = 0;
let wrapListenersBound = false;
const bumpWrapEpoch = () => {
  wrapEpoch += 1;
};

function ensureWrapEpochListeners() {
  if (wrapListenersBound || typeof window === 'undefined') return;
  wrapListenersBound = true;
  window.addEventListener('scroll', bumpWrapEpoch, { passive: true });
  window.addEventListener('resize', bumpWrapEpoch, { passive: true });
}

/**
 * Subtle weighted `gsap.quickTo` magnetic cursor gravity wrapper (`±6px` max displacement).
 * Uses one shared scroll/resize epoch instead of per-instance window listeners.
 */
export function MagneticWrap({
  children,
  maxOffset = 6,
  duration = 0.35,
  className = 'inline-flex',
  disabled = false,
}) {
  const wrapRef = useRef(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || disabled) return undefined;

    const finePointer = window.matchMedia('(pointer: fine)');
    const reduceMotion = window.matchMedia(MEDIA.reduceMotion);
    if (!finePointer.matches || reduceMotion.matches) return undefined;

    ensureWrapEpochListeners();

    const xTo = gsap.quickTo(el, 'x', { duration, ease: 'power3.out', force3D: true });
    const yTo = gsap.quickTo(el, 'y', { duration, ease: 'power3.out', force3D: true });
    const clamp = (val) => Math.max(-maxOffset, Math.min(maxOffset, val));

    let cachedRect = null;
    let cachedEpoch = -1;

    const onEnter = () => {
      cachedRect = el.getBoundingClientRect();
      cachedEpoch = wrapEpoch;
    };

    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (!cachedRect || cachedEpoch !== wrapEpoch) {
        cachedRect = el.getBoundingClientRect();
        cachedEpoch = wrapEpoch;
      }
      if (cachedRect.width === 0 || cachedRect.height === 0) return;
      const relX = (e.clientX - cachedRect.left) / cachedRect.width - 0.5;
      const relY = (e.clientY - cachedRect.top) / cachedRect.height - 0.5;
      xTo(clamp(relX * maxOffset * 2));
      yTo(clamp(relY * maxOffset * 2));
    };

    const onLeave = () => {
      cachedRect = null;
      gsap.to(el, {
        x: 0,
        y: 0,
        duration: 0.45,
        ease: 'power3.out',
        force3D: true,
        overwrite: 'auto',
      });
    };

    el.addEventListener('pointerenter', onEnter, { passive: true });
    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave);

    return () => {
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      gsap.killTweensOf(el, 'x,y');
      gsap.set(el, { clearProps: 'x,y' });
    };
  }, [maxOffset, duration, disabled]);

  return (
    <span ref={wrapRef} className={className}>
      {children}
    </span>
  );
}
