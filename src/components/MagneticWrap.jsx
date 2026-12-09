import { useEffect, useRef } from 'react';
import { gsap, MEDIA } from '@animations';

/**
 * Subtle weighted `gsap.quickTo` magnetic cursor gravity wrapper (`±6px` max displacement)
 * for high-value interactive triggers on fine-pointer desktop screens.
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

    const xTo = gsap.quickTo(el, 'x', { duration, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration, ease: 'power3.out' });

    const clamp = (val) => Math.max(-maxOffset, Math.min(maxOffset, val));

    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const relX = (e.clientX - rect.left) / rect.width - 0.5;
      const relY = (e.clientY - rect.top) / rect.height - 0.5;
      xTo(clamp(relX * maxOffset * 2));
      yTo(clamp(relY * maxOffset * 2));
    };

    const onLeave = () => {
      gsap.to(el, {
        x: 0,
        y: 0,
        duration: 0.45,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    };

    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave);

    return () => {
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
