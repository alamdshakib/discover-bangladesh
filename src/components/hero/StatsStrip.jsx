import { useLayoutEffect, useRef } from 'react';
import { HOME_STATS, SPOT_CATEGORIES } from '@data';
import { useShowcase } from '@hooks';
import { gsap, MEDIA } from '@animations';
import { handleCardPointerLeave, handleCardPointerMove } from '@utils';

const CARD_TONES = [
  'border-line bg-card text-ink dark:border-white/[0.09] dark:bg-[#111113] dark:text-stone-100',
  'border-line bg-[#f3f1ec] text-ink dark:border-white/[0.09] dark:bg-[#141416] dark:text-stone-100',
  'border-ink bg-ink text-[#FAF9F6] dark:border-white/[0.14] dark:bg-[#18181b] dark:text-stone-100',
  'border-line bg-card text-ink dark:border-white/[0.09] dark:bg-[#111113] dark:text-stone-100',
];

/**
 * Bidirectional 4-card overview strip with staggered level elevation,
 * live odometer roll-up on every enter / enterBack, and luminous hairline sweep on the featured spots card.
 */
export function StatsStrip() {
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
                duration: 0.72,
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
        { y: 36, opacity: 0, scale: 0.96 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.68,
          stagger: 0.08,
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
      className="px-3 pt-4 sm:px-5 sm:pt-5"
    >
      <div className="mx-auto grid max-w-[1600px] grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {stats.map((stat, index) => {
          const isFeatured = index === 2;
          return (
            <div
              key={stat.key}
              data-stat-card
              onPointerMove={handleCardPointerMove}
              onPointerLeave={handleCardPointerLeave}
              className={`relative flex min-h-[148px] flex-col justify-between overflow-hidden rounded-2xl border p-5 transition-colors duration-300 will-change-transform sm:min-h-[180px] sm:p-7 ${CARD_TONES[index]}`}
            >
              <span aria-hidden="true" data-card-luminous-border className="luminous-card-border" />
              <span aria-hidden="true" data-card-luminous-sheen className="luminous-card-sheen" />

              <span
                className={`relative z-10 font-mono text-xs font-medium ${
                  isFeatured ? 'text-stone-300' : 'text-ink-soft dark:text-zinc-400'
                }`}
              >
                {String(index + 1).padStart(2, '0')} · {stat.label}
              </span>
              <div className="relative z-10">
                <p
                  className="font-display leading-[1.08] font-semibold tracking-[-0.04em] tabular-nums"
                  style={{ fontSize: 'clamp(2.6rem, 5.6vw, 4.6rem)' }}
                >
                  <span data-count={stat.value}>{String(stat.value).padStart(2, '0')}</span>
                </p>
                <span
                  data-stat-rule
                  aria-hidden="true"
                  className={`mt-3 block h-px w-full origin-left will-change-transform ${
                    isFeatured ? 'bg-white/25' : 'bg-line dark:bg-white/10'
                  }`}
                />
                <p
                  className={`mt-2.5 text-xs sm:text-sm ${
                    isFeatured ? 'text-stone-300' : 'text-ink-soft dark:text-zinc-400'
                  }`}
                >
                  {stat.note}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
