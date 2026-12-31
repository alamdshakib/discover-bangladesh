import { memo, useLayoutEffect, useRef } from 'react';
import { HOME_STATS, SPOT_CATEGORIES } from '@data';
import { useShowcase } from '@hooks';
import { gsap, MEDIA } from '@animations';

/**
 * Architectural 4-column index matrix anchored with 1px structural hairlines
 * (inspired by evensix.com's matte, shadowless grid discipline), paired with GSAP
 * odometer counters (`08 · 64 · 48 · 04`) and animated `scaleX` divider rules.
 */
export const StatsStrip = memo(function StatsStrip() {
  const { spots } = useShowcase();
  const scopeRef = useRef(null);

  const stats = HOME_STATS.map((stat) => {
    if (stat.key === 'spots') return { ...stat, value: spots.length };
    if (stat.key === 'landscapes') return { ...stat, value: SPOT_CATEGORIES.length };
    return stat;
  });

  useLayoutEffect(() => {
    const mm = gsap.matchMedia(scopeRef);

    mm.add(MEDIA.motion, (ctx) => {
      const scope = scopeRef.current;
      const cards = scope.querySelectorAll('[data-stat-card]');
      const counters = scope.querySelectorAll('[data-count]');
      const rules = scope.querySelectorAll('[data-stat-rule]');
      let activeTweens = [];

      const killCounters = () => {
        activeTweens.forEach((tw) => tw.kill());
        activeTweens = [];
      };

      const playCountersAndRules = () => {
        killCounters();
        ctx.add(() => {
          counters.forEach((el) => {
            const target = Number(el.dataset.count) || 0;
            const proxy = { value: 0 };
            el.textContent = '00';
            const tw = gsap.to(proxy, {
              value: target,
              duration: 0.9,
              ease: 'power2.out',
              snap: { value: 1 },
              onUpdate: () => {
                el.textContent = String(Math.round(proxy.value)).padStart(2, '0');
              },
            });
            activeTweens.push(tw);
          });

          if (rules.length > 0) {
            const ruleTw = gsap.fromTo(
              rules,
              { scaleX: 0 },
              {
                scaleX: 1,
                duration: 0.75,
                stagger: 0.08,
                delay: 0.06,
                ease: 'expo.out',
                clearProps: 'transform',
              }
            );
            activeTweens.push(ruleTw);
          }
        });
      };

      gsap.fromTo(
        cards,
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          stagger: 0.07,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: scope,
            start: 'top 90%',
            once: true,
            fastScrollEnd: true,
            onEnter: playCountersAndRules,
          },
        }
      );

      return killCounters;
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={scopeRef}
      data-stats-strip
      aria-label="Bangladesh at a glance"
      className="px-3 pt-4 sm:px-5 sm:pt-6"
    >
      <div className="mx-auto grid max-w-[1600px] grid-cols-2 divide-x divide-y divide-line border-y border-line bg-canvas dark:divide-white/[0.09] dark:border-white/[0.09] dark:bg-[#0A0A0B] lg:grid-cols-4 lg:divide-y-0">
        {stats.map((stat, index) => (
          <div
            key={stat.key}
            data-stat-card
            className="flex min-h-[156px] flex-col justify-between p-5 transition-colors duration-300 hover:bg-neutral-100/70 will-change-transform dark:hover:bg-white/[0.025] sm:min-h-[192px] sm:p-7"
          >
            <span className="font-mono text-[11px] font-medium tracking-[0.18em] text-ink-soft uppercase dark:text-zinc-400">
              {String(index + 1).padStart(2, '0')} · {stat.label}
            </span>

            <div>
              <p
                className="font-display leading-[1.14] font-semibold tracking-[-0.025em] text-ink tabular-nums dark:text-[#FAF9F6]"
                style={{ fontSize: 'clamp(2.6rem, 5.4vw, 4.5rem)' }}
              >
                <span data-count={stat.value}>{String(stat.value).padStart(2, '0')}</span>
              </p>
              <span
                data-stat-rule
                aria-hidden="true"
                className="mt-3 block h-px w-full origin-left bg-line will-change-transform dark:bg-white/[0.12]"
              />
              <p className="mt-2.5 text-xs text-ink-soft dark:text-zinc-400 sm:text-sm">
                {stat.note}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
});
