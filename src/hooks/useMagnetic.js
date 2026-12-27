import { useEffect, useRef } from 'react';
import { gsap, MEDIA } from '@animations';

/**
 * Reusable tactile magnetic hover hook for buttons, pills, and switches.
 * Caches bounding rect on `pointerenter` so `pointermove` never triggers layout reads.
 */
export function useMagnetic({ strengthX = 12, strengthY = 10, externalRef } = {}) {
  const localRef = useRef(null);
  const targetRef = externalRef ?? localRef;

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return undefined;

    const finePointer = window.matchMedia('(pointer: fine)');
    const reduceMotion = window.matchMedia(MEDIA.reduceMotion);
    if (!finePointer.matches || reduceMotion.matches) return undefined;

    const xTo = gsap.quickTo(el, 'x', { duration: 0.28, ease: 'power3.out', force3D: true });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.28, ease: 'power3.out', force3D: true });

    let cachedRect = null;
    const clearRect = () => {
      cachedRect = null;
    };

    const onEnter = () => {
      cachedRect = el.getBoundingClientRect();
    };

    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (el.hasAttribute('disabled')) return;
      if (!cachedRect) cachedRect = el.getBoundingClientRect();
      if (cachedRect.width === 0 || cachedRect.height === 0) return;
      const relX = (e.clientX - cachedRect.left) / cachedRect.width - 0.5;
      const relY = (e.clientY - cachedRect.top) / cachedRect.height - 0.5;
      xTo(relX * strengthX * 2);
      yTo(relY * strengthY * 2);
    };

    const onLeave = () => {
      cachedRect = null;
      gsap.to(el, {
        x: 0,
        y: 0,
        duration: 0.7,
        ease: 'elastic.out(1, 0.4)',
        force3D: true,
        overwrite: 'auto',
      });
    };

    el.addEventListener('pointerenter', onEnter, { passive: true });
    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', clearRect, { passive: true });
    window.addEventListener('resize', clearRect, { passive: true });

    return () => {
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', clearRect);
      window.removeEventListener('resize', clearRect);
      gsap.killTweensOf(el, 'x,y');
      gsap.set(el, { clearProps: 'x,y' });
    };
  }, [strengthX, strengthY, targetRef]);

  return targetRef;
}
