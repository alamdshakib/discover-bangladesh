import { useLayoutEffect, useRef } from 'react';
import { gsap, MEDIA } from '@animations';

/**
 * [Micro-Craft #13] Architectural Hairline Drawing (`scaleX: 0 -> 1`).
 * Animates a 1px horizontal divider smoothly from left to right on scroll entry.
 */
export function ArchitecturalRule({ className = 'bg-hairline-editorial', ...rest }) {
  const ruleRef = useRef(null);

  useLayoutEffect(() => {
    const mm = gsap.matchMedia(ruleRef);

    mm.add(MEDIA.motion, () => {
      const el = ruleRef.current;
      if (!el) return;

      gsap.fromTo(
        el,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.9,
          ease: 'power3.out',
          transformOrigin: 'left center',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: el,
            start: 'top 92%',
            once: true,
            fastScrollEnd: true,
          },
        }
      );
    });

    return () => mm.revert();
  }, []);

  return (
    <div
      ref={ruleRef}
      data-architectural-rule
      aria-hidden="true"
      className={`h-px w-full origin-left will-change-transform ${className}`}
      {...rest}
    />
  );
}
