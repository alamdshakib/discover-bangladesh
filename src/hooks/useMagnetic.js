import { useEffect, useRef } from 'react';
import { gsap, MEDIA } from '@animations';

// Single shared scroll/resize epoch listener for ALL magnetic controls on the page
let layoutEpoch = 0;
let epochListenersBound = false;
const bumpEpoch = () => {
  layoutEpoch += 1;
};

function ensureEpochListeners() {
  if (epochListenersBound || typeof window === 'undefined') return;
  epochListenersBound = true;
  window.addEventListener('scroll', bumpEpoch, { passive: true });
  window.addEventListener('resize', bumpEpoch, { passive: true });
}

/**
 * Reusable tactile magnetic hover hook for buttons, pills, and switches.
 * Uses one shared scroll/resize epoch instead of per-button window listeners.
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

    ensureEpochListeners();

    const xTo = gsap.quickTo(el, 'x', { duration: 0.28, ease: 'power3.out', force3D: true });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.28, ease: 'power3.out', force3D: true });

    let cachedRect = null;
    let cachedEpoch = -1;

    const onEnter = () => {
      cachedRect = el.getBoundingClientRect();
      cachedEpoch = layoutEpoch;
    };

    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (el.hasAttribute('disabled')) return;
      if (!cachedRect || cachedEpoch !== layoutEpoch) {
        cachedRect = el.getBoundingClientRect();
        cachedEpoch = layoutEpoch;
      }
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

    return () => {
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      gsap.killTweensOf(el, 'x,y');
      gsap.set(el, { clearProps: 'x,y' });
    };
  }, [strengthX, strengthY, targetRef]);

  return targetRef;
}
