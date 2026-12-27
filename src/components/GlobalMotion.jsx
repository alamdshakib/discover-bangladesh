import { useEffect, useRef } from 'react';
import { getScrollState, gsap } from '@animations';

/**
 * Top 2px luminous gradient reading progress beam (`z-[60]`).
 * Custom cursor interaction is handled by `StudioCursor`.
 */
export function GlobalMotion() {
  const beamRef = useRef(null);

  useEffect(() => {
    let smoothedProgress = 0;
    let lastApplied = -1;

    const onTick = () => {
      const state = getScrollState();
      smoothedProgress += (state.progress - smoothedProgress) * 0.22;
      const clampedProgress = Math.max(0, Math.min(1, smoothedProgress));
      if (Math.abs(clampedProgress - lastApplied) < 0.0002) return;
      lastApplied = clampedProgress;
      if (beamRef.current) {
        beamRef.current.style.transform = `scaleX(${clampedProgress.toFixed(4)})`;
      }
    };

    gsap.ticker.add(onTick);
    return () => {
      gsap.ticker.remove(onTick);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-reading-progress
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] overflow-hidden bg-transparent"
    >
      <div
        ref={beamRef}
        className="h-full w-full origin-left scale-x-0 will-change-transform"
        style={{
          background: 'linear-gradient(90deg, #10b981 0%, var(--chapter-accent, #10b981) 100%)',
          boxShadow: '0 0 12px var(--chapter-glow, rgba(16, 185, 129, 0.75))',
        }}
      />
    </div>
  );
}
