import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger } from '@animations';
import { getImageSrc, handleImageFallback } from '@utils';
import { ArchitecturalRule } from './ui/ArchitecturalRule.jsx';

const SEASONS_SPEC = [
  {
    id: 'grishmo',
    number: '01',
    bengali: 'গ্রীষ্ম',
    english: 'Grishmo',
    label: 'Summer',
    months: 'Mid-Apr – Mid-Jun',
    heroSpotId: 'nilgiri-hills',
    spotIds: ['nilgiri-hills', 'sreemangal-tea-gardens', 'kaptai-lake-hanging-bridge'],
    atmosphere: 'summer',
    backlight: '#D98A36',
    poeticLine:
      'Sun-drenched highlands, ripening orchards, and cool misty breezes drifting across eastern ridges and tea valleys.',
  },
  {
    id: 'barsha',
    number: '02',
    bengali: 'বর্ষা',
    english: 'Barsha',
    label: 'Monsoon',
    months: 'Mid-Jun – Mid-Aug',
    heroSpotId: 'nafakhum-waterfall',
    spotIds: ['nafakhum-waterfall', 'tanguar-haor', 'ratargul-swamp-forest'],
    atmosphere: 'rain',
    backlight: '#1D6B7E',
    poeticLine:
      'Emerald waterfalls surge down stone canyons while monsoon haors and submerged swamp forests expand into inland seas.',
  },
  {
    id: 'shorot',
    number: '03',
    bengali: 'শরৎ',
    english: 'Shorot',
    label: 'Autumn',
    months: 'Mid-Aug – Mid-Oct',
    heroSpotId: 'bichanakandi',
    spotIds: ['bichanakandi', 'bholaganj-sada-pathor', 'birishiri-ceramic-hills'],
    atmosphere: 'autumn',
    backlight: '#B8D0E4',
    poeticLine:
      'Crisp cobalt skies open above white kashful riverbanks, clear boulder beds, and calm braided estuaries.',
  },
  {
    id: 'hemonto',
    number: '04',
    bengali: 'হেমন্ত',
    english: 'Hemonto',
    label: 'Late Autumn',
    months: 'Mid-Oct – Mid-Dec',
    heroSpotId: 'paharpur-buddhist-vihara',
    spotIds: ['paharpur-buddhist-vihara', 'mahasthangarh', 'shilaidaha-kuthibari'],
    atmosphere: 'harvest',
    backlight: '#C89B42',
    poeticLine:
      'Golden harvest plains meet silver morning dew and centuries-old terracotta sanctuaries glowing in quiet amber light.',
  },
  {
    id: 'sheet',
    number: '05',
    bengali: 'শীত',
    english: 'Sheet',
    label: 'Winter',
    months: 'Mid-Dec – Mid-Feb',
    heroSpotId: 'sajek-valley',
    spotIds: ['sajek-valley', 'saint-martins-island', 'baikka-beel-wetland-sanctuary'],
    atmosphere: 'mist',
    backlight: '#8AA7BD',
    poeticLine:
      'Silent cloud-seas veil high hill crests while sunlit coral shores and wetlands welcome migratory winter flocks.',
  },
  {
    id: 'boshonto',
    number: '06',
    bengali: 'বসন্ত',
    english: 'Boshonto',
    label: 'Spring',
    months: 'Mid-Feb – Mid-Apr',
    heroSpotId: 'sundarbans',
    spotIds: ['sundarbans', 'lawachara-national-park', 'coxs-bazar'],
    atmosphere: 'spring',
    backlight: '#C7583C',
    poeticLine:
      'Warm southern winds rustle new canopy leaves along tranquil tidal mangroves and unbroken southern horizons.',
  },
];

function createParticles(atmosphere, width, height) {
  if (atmosphere === 'rain') {
    return Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 73.13) % 100) * 0.01 * width,
      y: ((i * 41.7) % 100) * 0.01 * height,
      len: 14 + (i % 5) * 4.5,
      speed: 3.4 + (i % 4) * 0.75,
      alpha: 0.16 + (i % 4) * 0.07,
    }));
  }

  if (atmosphere === 'mist') {
    return Array.from({ length: 4 }, (_, i) => ({
      x: width * (0.2 + i * 0.24),
      y: height * (0.38 + (i % 3) * 0.19),
      rx: width * (0.28 + (i % 2) * 0.12),
      ry: height * 0.14,
      speed: 0.22 + i * 0.06,
      phase: i * 1.4,
      alpha: 0.24 + (i % 2) * 0.08,
    }));
  }

  // Sun-dappled dust motes / subtle light shimmer for summer, spring, autumn, harvest
  return Array.from({ length: 22 }, (_, i) => ({
    x: ((i * 59.3) % 100) * 0.01 * width,
    y: ((i * 31.9) % 100) * 0.01 * height,
    r: 0.9 + (i % 3) * 0.45,
    vx: 0.12 + (i % 3) * 0.06,
    vy: -0.14 - (i % 4) * 0.05,
    phase: i * 0.8,
    alpha: 0.18 + (i % 4) * 0.06,
  }));
}

/**
 * Restrained photographic micro-atmosphere inside the Six Seasons print frame (`opacity: 0.35`):
 * pauses RAF immediately via IntersectionObserver when off-screen and disables on reduced motion.
 */
function SeasonAtmosphereCanvas({ atmosphere }) {
  const canvasRef = useRef(null);
  const inViewRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.matchMedia(MEDIA.reduceMotion).matches) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = 640;
    let height = 440;
    let particles = createParticles(atmosphere, width, height);
    let t = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(160, Math.round(rect.width));
      height = Math.max(120, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = createParticles(atmosphere, width, height);
    };

    const drawFrame = () => {
      if (!inViewRef.current) {
        rafId = 0;
        return;
      }

      t += 0.016;
      ctx.clearRect(0, 0, width, height);

      if (atmosphere === 'rain') {
        ctx.lineWidth = 0.85;
        particles.forEach((p) => {
          p.x -= p.speed * 0.22;
          p.y += p.speed;
          if (p.y > height + 24) {
            p.y = -p.len;
            p.x = Math.random() * (width + 40);
          }
          if (p.x < -20) p.x = width + 10;

          ctx.strokeStyle = `rgba(241, 245, 249, ${p.alpha})`;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.len * 0.22, p.y + p.len);
          ctx.stroke();
        });
      } else if (atmosphere === 'mist') {
        particles.forEach((m) => {
          const cx = ((m.x + t * 18 * m.speed) % (width + m.rx * 2)) - m.rx;
          const cy = m.y + Math.sin(t * 0.45 + m.phase) * 8;
          const grad = ctx.createRadialGradient(cx, cy, m.ry * 0.15, cx, cy, m.rx);
          grad.addColorStop(0, `rgba(248, 250, 252, ${m.alpha})`);
          grad.addColorStop(1, 'rgba(248, 250, 252, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(cx, cy, m.rx, m.ry, 0, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (atmosphere === 'autumn' || atmosphere === 'harvest') {
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.6);
        const cx = width * (0.5 + Math.sin(t * 0.25) * 0.14);
        const cy = height * 0.34;
        const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, width * 0.55);
        const rgb = atmosphere === 'harvest' ? '253, 230, 138' : '224, 242, 254';
        grad.addColorStop(0, `rgba(${rgb}, ${0.14 + pulse * 0.1})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      } else {
        // Summer / Spring optical warmth & floating motes
        const glow = ctx.createRadialGradient(width * 0.72, height * 0.22, 12, width * 0.72, height * 0.22, width * 0.65);
        glow.addColorStop(0, atmosphere === 'summer' ? 'rgba(254, 243, 199, 0.22)' : 'rgba(220, 252, 231, 0.18)');
        glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);

        particles.forEach((p) => {
          p.x += p.vx + Math.sin(t * 0.8 + p.phase) * 0.12;
          p.y += p.vy;
          if (p.y < -10) p.y = height + 10;
          if (p.x > width + 10) p.x = -10;
          const shimmer = 0.65 + 0.35 * Math.sin(t * 1.4 + p.phase);
          ctx.fillStyle = `rgba(255, 251, 235, ${(p.alpha * shimmer).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    const startLoop = () => {
      if (!rafId && inViewRef.current && !document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const observer = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = Boolean(entry?.isIntersecting);
        if (inViewRef.current && !document.hidden) {
          startLoop();
        } else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { rootMargin: '120px', threshold: 0.05 }
    );
    observer.observe(canvas);

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (inViewRef.current) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [atmosphere]);

  return (
    <canvas
      ref={canvasRef}
      data-season-atmosphere={atmosphere}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full opacity-35"
    />
  );
}

/**
 * "ষড়ঋতু — Six Seasons of Bengal" Living Editorial Gallery:
 * - Celebrates Bangladesh's 6 traditional seasons cleanly paired with real `spotsData.js` destinations.
 * - Left: tactile index rows with sliding GSAP architectural indicator (horizontal pill strip on mobile).
 * - Right: framed print with vertical `clip-path` curtain wipes, gentle inner zoom (`1.08 -> 1.0`),
 *   season-specific photographic micro-atmosphere, poetic caption, and direct Spot Detail chips.
 */
export function SixSeasonsShowcase() {
  const { spots, openSpot } = useShowcase();
  const [activeIndex, setActiveIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(0);

  const sectionRef = useRef(null);
  const desktopListRef = useRef(null);
  const rowRefs = useRef([]);
  const indicatorRef = useRef(null);
  const activeStageRef = useRef(null);
  const activeImgRef = useRef(null);
  const hoverTimerRef = useRef(null);
  const prevIndexRef = useRef(0);
  const clipTweenRef = useRef(null);

  const seasons = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
    return SEASONS_SPEC.map((spec) => {
      const heroSpot = byId[spec.heroSpotId] ?? spots[0];
      const recommendedSpots = spec.spotIds.map((id) => byId[id]).filter(Boolean);
      return {
        ...spec,
        heroSpot,
        recommendedSpots,
        photoDesktopUrl: getImageSrc(heroSpot?.images?.cover ?? '', 'full'),
        photoMobileUrl: getImageSrc(heroSpot?.images?.cover ?? '', 'card'),
      };
    });
  }, [spots]);

  const activeSeason = seasons[activeIndex] ?? seasons[0];
  const prevSeason = seasons[prevIndex] ?? activeSeason;

  const selectSeason = (nextIdx) => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (nextIdx === activeIndex) return;
    prevIndexRef.current = activeIndex;
    setPrevIndex(activeIndex);
    setActiveIndex(nextIdx);
  };

  const scheduleHoverSelect = (nextIdx) => {
    if (nextIdx === activeIndex) return;
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      hoverTimerRef.current = null;
      prevIndexRef.current = activeIndex;
      setPrevIndex(activeIndex);
      setActiveIndex(nextIdx);
    }, 85);
  };

  const cancelHoverSelect = () => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  useEffect(() => cancelHoverSelect, []);

  // Slide active architectural indicator bar smoothly along the desktop list
  useLayoutEffect(() => {
    const list = desktopListRef.current;
    const indicator = indicatorRef.current;
    const row = rowRefs.current[activeIndex];
    if (!list || !indicator || !row) return;

    const top = row.offsetTop;
    const height = row.offsetHeight;

    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      gsap.set(indicator, { y: top, height });
      return;
    }

    gsap.to(indicator, {
      y: top,
      height,
      duration: 0.45,
      ease: 'expo.out',
      overwrite: 'auto',
    });
    return () => gsap.killTweensOf(indicator);
  }, [activeIndex]);

  // Vertical clip-path curtain wipe + subtle inner lens zoom on season switch
  useLayoutEffect(() => {
    const stage = activeStageRef.current;
    const img = activeImgRef.current;
    if (!stage || !img) return;
    if (prevIndex === activeIndex && prevIndexRef.current === activeIndex) return;

    clipTweenRef.current?.kill();

    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      stage.style.clipPath = 'none';
      gsap.set(img, { scale: 1 });
      return;
    }

    // [Graphic #15] Crisp vertical curtain reveal (0.55s) + inner scale settle (1.04 -> 1.0)
    const proxy = { top: 100 };
    stage.style.clipPath = 'inset(100% 0% 0% 0%)';
    clipTweenRef.current = gsap.to(proxy, {
      top: 0,
      duration: 0.55,
      ease: 'power3.inOut',
      onUpdate: () => {
        if (!activeStageRef.current) return;
        activeStageRef.current.style.clipPath =
          proxy.top <= 0.05 ? 'none' : `inset(${proxy.top.toFixed(2)}% 0% 0% 0%)`;
      },
      onComplete: () => {
        if (activeStageRef.current) activeStageRef.current.style.clipPath = 'none';
      },
    });

    gsap.fromTo(
      img,
      { scale: 1.04 },
      { scale: 1, duration: 0.55, ease: 'expo.out', force3D: true, overwrite: 'auto' }
    );
    return () => {
      clipTweenRef.current?.kill();
      gsap.killTweensOf(img);
    };
  }, [activeIndex, prevIndex]);

  // Heavy-craft ScrollTrigger entrance + refresh sync
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;

    const rafId = window.requestAnimationFrame(() => ScrollTrigger.refresh());

    const ctx = gsap.context(() => {
      if (window.matchMedia(MEDIA.reduceMotion).matches) return;

      const reveals = section.querySelectorAll('[data-seasons-reveal]');
      const titleLine = section.querySelector('[data-seasons-title-line]');
      const titleMask = section.querySelector('[data-seasons-mask]');
      const stageFrame = section.querySelector('[data-seasons-stage-frame]');

      if (reveals.length > 0) {
        gsap.fromTo(
          reveals,
          { y: 24, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.75,
            stagger: 0.08,
            ease: 'power3.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: section,
              start: 'top 86%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
      }

      if (titleLine) {
        gsap.fromTo(
          titleLine,
          { yPercent: 105, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.95,
            ease: 'power4.out',
            immediateRender: false,
            clearProps: 'transform,opacity',
            onComplete: () => {
              if (titleMask) titleMask.style.overflow = 'visible';
            },
            scrollTrigger: {
              trigger: section,
              start: 'top 86%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
      }

      if (stageFrame) {
        gsap.fromTo(
          stageFrame,
          { clipPath: 'inset(12% 0% 0% 0%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 1.0,
            ease: 'power3.out',
            immediateRender: false,
            clearProps: 'clipPath',
            scrollTrigger: {
              trigger: stageFrame,
              start: 'top 88%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
        const stageImg = stageFrame.querySelector('img');
        if (stageImg) {
          gsap.fromTo(
            stageImg,
            { scale: 1.07 },
            {
              scale: 1,
              duration: 1.0,
              ease: 'power3.out',
              immediateRender: false,
              clearProps: 'transform',
              scrollTrigger: {
                trigger: stageFrame,
                start: 'top 88%',
                once: true,
                fastScrollEnd: true,
              },
            }
          );
        }
      }
    }, sectionRef);

    return () => {
      window.cancelAnimationFrame(rafId);
      clipTweenRef.current?.kill();
      ctx.revert();
      window.requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, []);

  return (
    <section
      id="seasons"
      ref={sectionRef}
      data-six-seasons
      aria-labelledby="six-seasons-heading"
      className="relative w-full overflow-x-clip border-y border-hairline-editorial bg-[#F4EDE2] py-24 text-ink transition-colors duration-300 dark:bg-[#111317] dark:text-[#F2EFE9] lg:py-32"
    >
      <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
        {/* Swiss Asymmetric Editorial Header */}
        <div className="mb-10 lg:mb-14">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end lg:gap-8">
            <div className="lg:col-span-7">
              <p
                data-seasons-reveal
                className="font-mono text-[10px] font-medium tracking-[0.22em] text-ink-soft/75 uppercase dark:text-[#9C978E] md:text-[11px]"
              >
                BENGALI CALENDAR · RITU
              </p>
              <div
                data-seasons-mask
                className="mt-3 overflow-hidden px-[0.1em] -mx-[0.1em] py-[0.15em] -my-[0.15em]"
              >
                <h2
                  id="six-seasons-heading"
                  data-seasons-title-line
                  className="font-display leading-[1.18] font-bold tracking-[-0.025em] text-ink will-change-transform dark:text-[#F2EFE9]"
                  style={{ fontSize: 'clamp(2.4rem, 5vw, 5rem)' }}
                >
                  <span
                    className="inline-block px-[0.06em] -mx-[0.06em] font-semibold tracking-normal"
                    style={{ fontFamily: "'Noto Serif Bengali', 'Hind Siliguri', serif" }}
                  >
                    ষড়ঋতু
                  </span>{' '}
                  <span className="font-serif text-[1.1em] font-normal italic text-ink-soft dark:text-[#9C978E]">
                    — Six Seasons of Bengal
                  </span>
                </h2>
              </div>
            </div>

            <div
              data-seasons-reveal
              className="flex flex-col gap-3 lg:col-span-5 lg:col-start-8 lg:pb-1"
            >
              <p className="editorial-hanging max-w-md text-sm leading-relaxed text-ink-soft dark:text-[#9C978E] sm:text-[15px]">
                Six distinct climates reshape rivers, canopy, cloud altitude, and golden-hour light across the Bengal year.
              </p>
              <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-ink-soft/60 uppercase tabular-nums dark:text-[#9C978E]/70 md:text-[11px]">
                06 SEASONS · 12 MONTHS
              </p>
            </div>
          </div>
          {/* [Micro-Craft #13] Architectural hairline drawing rule */}
          <ArchitecturalRule className="mt-8 bg-[var(--hairline-editorial)]" />
        </div>

        {/* MOBILE (< 1024px): Scrollable 6-Season Pill Bar */}
        <div
          data-seasons-reveal
          className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-2 lg:hidden"
          role="tablist"
          aria-label="Six Seasons of Bengal"
        >
          {seasons.map((season, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={season.id}
                type="button"
                role="tab"
                data-season-pill={season.id}
                aria-selected={isActive}
                onClick={() => selectSeason(idx)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-ink bg-ink text-[#FAF5EC] dark:border-stone-100 dark:bg-stone-100 dark:text-[#0A0A0B]'
                    : 'border-line bg-[#FAF5EC] text-ink-soft hover:border-haze hover:bg-[#EAE0D0] hover:text-ink dark:border-white/[0.1] dark:bg-[#111113] dark:text-zinc-300'
                }`}
              >
                <span className="font-mono text-[10px] opacity-70 tabular-nums">{season.number}</span>
                <span
                  className="py-[0.06em] leading-[1.4] font-semibold tracking-normal"
                  style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
                >
                  {season.bengali}
                </span>
                <span className="opacity-85">· {season.english}</span>
              </button>
            );
          })}
        </div>

        {/* Split Showcase Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Desktop Left Column: Tactile 6-Season Index */}
          <div data-seasons-reveal className="relative hidden lg:col-span-5 lg:block">
            <div
              ref={desktopListRef}
              onMouseLeave={cancelHoverSelect}
              className="editorial-focus-grid relative border-t border-line dark:border-white/[0.09]"
              role="tablist"
              aria-label="Six Seasons of Bengal"
            >
              {/* Sliding Architectural Accent Indicator */}
              <span
                ref={indicatorRef}
                data-season-indicator
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 z-10 w-[2px] bg-ink dark:bg-stone-100"
                style={{ height: '76px' }}
              />

              {seasons.map((season, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={season.id}
                    ref={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    data-season-row={season.id}
                    aria-selected={isActive}
                    onClick={() => selectSeason(idx)}
                    onMouseEnter={() => scheduleHoverSelect(idx)}
                    onFocus={() => selectSeason(idx)}
                    className={`editorial-focus-item group flex w-full items-center justify-between gap-4 rounded-lg border-b border-line py-4 pr-3 pl-5 text-left transition-colors duration-200 dark:border-white/[0.09] ${
                      isActive
                        ? 'bg-[#EAE0D0]/85 text-ink dark:bg-white/[0.04] dark:text-stone-50'
                        : 'text-ink-soft hover:bg-[#EAE0D0]/45 hover:text-ink dark:text-zinc-400 dark:hover:bg-white/[0.02] dark:hover:text-stone-200'
                    }`}
                  >
                    <span className="flex min-w-0 items-baseline gap-3.5">
                      <span className="font-mono text-[11px] font-medium tracking-[0.18em] text-mist tabular-nums dark:text-zinc-400">
                        {season.number}
                      </span>
                      <span
                        className="py-[0.08em] text-xl leading-[1.4] font-semibold tracking-normal"
                        style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
                      >
                        {season.bengali}
                      </span>
                      <span className="font-display text-lg leading-[1.15] font-semibold tracking-[-0.02em]">
                        {season.english}
                      </span>
                    </span>

                    <span className="shrink-0 font-mono text-[10px] font-medium tracking-[0.16em] text-mist uppercase tabular-nums dark:text-zinc-400">
                      {season.months}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Living Photographic Print Frame + Poetic Line + Spot Chips */}
          <div data-seasons-reveal className="lg:col-span-7">
            <div className="relative isolate">
              {/* Zero-lag photo-matched ambient backlight (Dark Mode primary, ultra-subtle in Light Mode) */}
              <div
                data-season-backlight={activeSeason.id}
                aria-hidden="true"
                className="pointer-events-none absolute -inset-6 -z-10 rounded-3xl opacity-[0.14] dark:opacity-[0.34] sm:-inset-10"
                style={{
                  '--season-backlight-color': activeSeason.backlight,
                  background:
                    'radial-gradient(ellipse 72% 68% at 50% 48%, var(--season-backlight-color) 0%, transparent 72%)',
                  transition: '--season-backlight-color 700ms ease, opacity 700ms ease',
                }}
              />

              <div
                data-seasons-stage-frame
                className="relative z-10 aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line bg-[#0A0A0B] dark:border-white/[0.1] lg:aspect-[16/11]"
              >
              {/* Previous photograph held underneath during vertical curtain wipe */}
              <img
                src={prevSeason.photoDesktopUrl}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                onError={(e) => handleImageFallback(e, prevSeason.heroSpot?.images?.cover)}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
              />

              {/* Incoming Season Frame Unveiled via Vertical Clip-Path Wipe */}
              <div
                key={activeSeason.id}
                ref={activeStageRef}
                data-season-photo-stage
                className="absolute inset-0 overflow-hidden will-change-[clip-path]"
              >
                <img
                  ref={activeImgRef}
                  src={activeSeason.photoDesktopUrl}
                  srcSet={`${activeSeason.photoMobileUrl} 960w, ${activeSeason.photoDesktopUrl} 1280w`}
                  sizes="(max-width: 1023px) 100vw, 58vw"
                  alt={`${activeSeason.english} (${activeSeason.label}) — ${activeSeason.heroSpot?.name ?? ''}`}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => handleImageFallback(e, activeSeason.heroSpot?.images?.cover)}
                  className="editorial-film-photo h-full w-full object-cover object-center will-change-transform"
                />
              </div>

              {/* Restrained Season Micro-Atmosphere Canvas (Rain / Mist / Light) */}
              <SeasonAtmosphereCanvas atmosphere={activeSeason.atmosphere} />

              {/* [Graphic #13] Calibrated multi-stop bottom scrim & caption */}
              <div
                aria-hidden="true"
                className="editorial-bottom-scrim pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 px-4 pt-12 pb-3.5 sm:px-6 sm:pr-44 sm:pb-5"
              >
                <div>
                  <p className="font-mono text-[10px] font-medium tracking-[0.2em] text-stone-300 uppercase tabular-nums">
                    {activeSeason.number} · {activeSeason.label} · {activeSeason.months}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-white sm:text-base">
                    {activeSeason.heroSpot?.name}
                  </p>
                </div>
                <span
                  className="hidden pb-0.5 text-base leading-[1.35] font-medium text-white/90 sm:inline"
                  style={{ fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }}
                >
                  {activeSeason.bengali}
                </span>
              </div>

              {/* [Graphic #11] Editorial Diptych Detail Inset with solid surface matte frame */}
              {(activeSeason.recommendedSpots[1]?.images?.cover || activeSeason.heroSpot?.images?.gallery?.[0]) && (
                <div
                  data-season-diptych
                  aria-hidden="true"
                  className="pointer-events-none absolute right-4 bottom-4 z-30 hidden aspect-[4/3] w-28 overflow-hidden rounded-xl border-4 border-[#F4EDE2] bg-[#090A0C] dark:border-[#111317] sm:block md:w-36"
                >
                  <img
                    src={getImageSrc(
                      activeSeason.recommendedSpots[1]?.images?.cover ??
                        activeSeason.heroSpot?.images?.gallery?.[0],
                      'thumb'
                    )}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={(e) =>
                      handleImageFallback(
                        e,
                        activeSeason.recommendedSpots[1]?.images?.cover ??
                          activeSeason.heroSpot?.images?.gallery?.[0]
                      )
                    }
                    className="h-full w-full object-cover object-center"
                  />
                </div>
              )}
              </div>
            </div>

            {/* Poetic Line + 3 Clickable Destination Chips */}
            <div className="mt-5 flex flex-col gap-4">
              <p
                data-season-poetic
                className="editorial-hanging max-w-2xl font-serif text-xl leading-[1.35] italic text-ink dark:text-[#F2EFE9]/90 sm:text-2xl"
              >
                {activeSeason.poeticLine}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 font-mono text-[10px] font-medium tracking-[0.18em] text-mist uppercase dark:text-zinc-400">
                  Ideal places:
                </span>
                {activeSeason.recommendedSpots.map((spot) => (
                  <button
                    key={spot.id}
                    type="button"
                    data-season-spot-chip={spot.id}
                    data-cursor="magnetic"
                    onClick={() => openSpot(spot.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-line bg-[#FAF5EC] px-3.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink hover:bg-[#EAE0D0] active:scale-[0.98] dark:border-white/[0.12] dark:bg-[#111113] dark:text-stone-100 dark:hover:border-white/35 dark:hover:bg-white/[0.06]"
                  >
                    <span>{spot.name}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-mist dark:text-zinc-400" strokeWidth={1.25} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
