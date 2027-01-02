import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, Film } from 'lucide-react';
import { SECTION_IDS } from '@data';
import { useBangladeshTime, useDhakaTelemetry, useLiveWeather, useMagnetic, useShowcase } from '@hooks';
import { gsap, MEDIA, ScrollTrigger, scrollToTarget } from '@animations';
import { formatCoordinates, getImageSrc, getSolarTimes } from '@utils';
import { WeatherConditionIcon } from './ui/WeatherBadge.jsx';

const HERO_SCENE_SPECS = [
  {
    spotId: 'sajek-valley',
    indexLabel: '01',
    realmLabel: 'Hills',
    chapterId: 'chapter-hills',
    cursorLabel: 'Explore Hills',
    locationCaption: 'Sajek Valley · Rangamati · 23.38° N',
    useSunriseGallery: true,
  },
  {
    spotId: 'coxs-bazar',
    indexLabel: '02',
    realmLabel: 'Sea',
    chapterId: 'chapter-sea',
    cursorLabel: 'Explore Sea',
    locationCaption: "Cox's Bazar · Chattogram · 21.43° N",
    useSunriseGallery: false,
  },
  {
    spotId: 'sundarbans',
    indexLabel: '03',
    realmLabel: 'Forest',
    chapterId: 'chapter-forest',
    cursorLabel: 'Explore Forest',
    locationCaption: 'Sundarbans · Bagerhat · 21.95° N',
    useSunriseGallery: false,
  },
  {
    spotId: 'paharpur-buddhist-vihara',
    indexLabel: '04',
    realmLabel: 'Heritage',
    chapterId: 'chapter-heritage',
    cursorLabel: 'Explore Heritage',
    locationCaption: 'Paharpur Buddhist Vihara · Naogaon · 25.03° N',
    useSunriseGallery: false,
  },
];

const TRIPTYCH_PANEL_SPECS = [
  {
    spotId: 'nafakhum-waterfall',
    indexLabel: '01 · Hills',
    heightClass: 'h-[48vh]',
    yStart: 108,
    yEnd: -8,
  },
  {
    spotId: 'saint-martins-island',
    indexLabel: '02 · Sea',
    heightClass: 'h-[58vh]',
    yStart: 120,
    yEnd: -12,
  },
  {
    spotId: 'ratargul-swamp-forest',
    indexLabel: '03 · Forest',
    heightClass: 'h-[50vh]',
    yStart: 112,
    yEnd: -6,
  },
];

const STATEMENT_WORDS = ['Eight', 'divisions.', 'Six', 'seasons.', 'Forty-eight', 'living', 'worlds.'];

function getActMeta(progress) {
  if (progress < 0.36) return '01 MANIFESTO';
  if (progress < 0.78) return '02 TRIPTYCH';
  return '03 RELEASE';
}

const HeroDesktopClockTelemetry = memo(function HeroDesktopClockTelemetry({ activeSpot }) {
  const bstTime = useBangladeshTime();
  const dhakaTelemetry = useDhakaTelemetry();
  const { weather, loading: weatherLoading } = useLiveWeather(activeSpot ?? null);

  const solar = useMemo(() => {
    void bstTime;
    const coords = activeSpot?.coordinates;
    if (!coords) return null;
    return getSolarTimes(coords.lat, coords.lng, new Date());
  }, [activeSpot, bstTime]);

  return (
    <div className="flex items-baseline gap-3">
      {weatherLoading && !weather ? (
        <span className="inline-block h-3 w-16 rounded-md bg-white/10" aria-hidden="true" />
      ) : (
        <span className="inline-flex items-baseline gap-1.5 text-white/90 tabular-nums">
          <WeatherConditionIcon icon={weather?.icon} className="h-3.5 w-3.5 self-center text-stone-200" />
          <span className="tabular-nums">{Number.isFinite(weather?.temperature) ? `${weather.temperature}°C` : '--°C'}</span>
          <span className="hidden text-stone-400 tabular-nums lg:inline">
            · {dhakaTelemetry.clock} · {dhakaTelemetry.utcLabel}
          </span>
        </span>
      )}
      <span
        data-hero-daylight-phase
        className="hidden items-center rounded-lg border border-white/15 bg-black/55 px-2.5 py-0.5 text-[10px] text-stone-200 xl:inline-flex"
      >
        {dhakaTelemetry.daylightPhase}
      </span>
      {solar && (
        <span
          data-hero-solar-badge
          data-golden-active={solar.isGoldenHour ? 'true' : 'false'}
          className="hidden items-center rounded-lg border border-white/15 bg-black/55 px-2.5 py-0.5 text-[10px] text-stone-200 lg:inline-flex"
        >
          {solar.statusBadge}
        </span>
      )}
    </div>
  );
});

const HeroMobileClockTelemetry = memo(function HeroMobileClockTelemetry({ activeSpot }) {
  const bstTime = useBangladeshTime();
  const { weather } = useLiveWeather(activeSpot ?? null);

  return (
    <span className="tabular-nums">
      {Number.isFinite(weather?.temperature) ? `${weather.temperature}°C` : '--°C'} · {bstTime}
    </span>
  );
});

/**
 * Editorial Manifesto Hero + Weighted 3-Act Panoramic Triptych Scroll (`+=220%` desktop pin):
 * - Embodying evensix.com restraint: quiet muted connective grammar contrasted against high-contrast
 *   underlined interactive realm nouns (`Hills`, `Sea`, `Forest`, `Heritage`) that trigger a live
 *   numeric-proxy horizontal `clip-path` wipe across iconic Bangladesh photography on hover/focus,
 *   pair with the floating circular cursor badge (`↗ Explore Hills`), and Lenis-scroll on click.
 */
export function ReelCinemaStage({ introComplete = true }) {
  const { spots, viewMode, setViewMode, openSpot, openTripFinder, journeySpots } = useShowcase();
  const fgHiddenClass = introComplete ? '' : 'opacity-0 invisible pointer-events-none';

  const rootRef = useRef(null);
  const pinStageRef = useRef(null);
  const apertureRef = useRef(null);
  const bgParallaxRef = useRef(null);
  const metaParallaxRef = useRef(null);
  const typeParallaxRef = useRef(null);
  const progressFillRef = useRef(null);
  const actLabelRef = useRef(null);
  const pctRef = useRef(null);
  const mobileWrapRef = useRef(null);

  const desktopVideoRef = useRef(null);
  const mobileVideoRef = useRef(null);
  const desktopKenBurnsRef = useRef(null);
  const mobileKenBurnsRef = useRef(null);
  const heroInViewRef = useRef(true);

  const wipeLayerRef = useRef(null);
  const wipeImgRef = useRef(null);
  const mobileWipeLayerRef = useRef(null);
  const mobileWipeImgRef = useRef(null);
  const wipeTweenRef = useRef(null);
  const wipeImgTweenRef = useRef(null);
  const pendingWipeTargetRef = useRef(null);
  const pendingRealmListenerRef = useRef(null);
  const pendingRealmRafRef = useRef(0);

  const enterAtlasBtnRef = useMagnetic({ strengthX: 10, strengthY: 7 });
  const tripFinderBtnRef = useMagnetic({ strengthX: 9, strengthY: 6 });

  const [reduceMotion] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(MEDIA.reduceMotion).matches : false
  );
  const [activeMode, setActiveMode] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia(MEDIA.reduceMotion).matches ? 'photo' : 'cinema'
  );
  const [videoFailed, setVideoFailed] = useState(false);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [baseSceneIdx, setBaseSceneIdx] = useState(0);
  const [wipeSceneIdx, setWipeSceneIdx] = useState(null);
  const [wipeNonce, setWipeNonce] = useState(0);
  const [introReplayTick, setIntroReplayTick] = useState(0);

  const isCinemaActive = activeMode === 'cinema' && !reduceMotion;
  const videoSrc = `${import.meta.env.BASE_URL}videos/bangladesh-intro.mp4`;

  const { scenes, triptychPanels } = useMemo(() => {
    const byId = Object.fromEntries(spots.map((s) => [s.id, s]));

    const builtScenes = HERO_SCENE_SPECS.map((spec) => {
      const sp = byId[spec.spotId] ?? spots[0];
      const rawUrl = spec.useSunriseGallery
        ? (sp?.images?.gallery?.[1] ?? sp?.images?.cover ?? '')
        : (sp?.images?.cover ?? '');
      return {
        ...spec,
        spot: sp,
        desktopUrl: getImageSrc(rawUrl, 'full'),
        mobileUrl: getImageSrc(rawUrl, 'card'),
        thumbUrl: getImageSrc(rawUrl, 'thumb'),
      };
    }).filter((item) => item.spot);

    const builtPanels = TRIPTYCH_PANEL_SPECS.map((spec) => {
      const sp = byId[spec.spotId] ?? spots[0];
      return {
        ...spec,
        spot: sp,
        cardUrl: getImageSrc(sp?.images?.cover ?? '', 'card'),
        desktopUrl: getImageSrc(sp?.images?.cover ?? '', 'full'),
      };
    }).filter((item) => item.spot);

    return { scenes: builtScenes, triptychPanels: builtPanels };
  }, [spots]);

  const safeActiveIdx = activeSceneIdx < scenes.length ? activeSceneIdx : 0;
  const safeBaseIdx = baseSceneIdx < scenes.length ? baseSceneIdx : 0;
  const activeScene = scenes[safeActiveIdx] ?? null;
  const baseScene = scenes[safeBaseIdx] ?? activeScene;
  const heroPosterScene = scenes[0] ?? activeScene;
  const wipeScene = wipeSceneIdx !== null ? (scenes[wipeSceneIdx] ?? null) : null;

  const hasJourneyDock = journeySpots.length > 0;

  // Off-screen auto-pause + visibilitychange + mode gating for the single shared Hero video
  const syncVideoPlayback = useCallback(() => {
    const isDesktopNow = typeof window !== 'undefined' && window.innerWidth >= 768;
    const activeVid = isDesktopNow ? desktopVideoRef.current : mobileVideoRef.current;
    const inactiveVid = isDesktopNow ? mobileVideoRef.current : desktopVideoRef.current;

    if (inactiveVid) {
      if (!inactiveVid.paused) inactiveVid.pause();
      inactiveVid.setAttribute('data-video-paused', 'true');
    }

    if (!activeVid) return;

    const shouldPlay =
      heroInViewRef.current &&
      isCinemaActive &&
      !videoFailed &&
      !reduceMotion &&
      (typeof document === 'undefined' || !document.hidden);

    if (shouldPlay) {
      const p = activeVid.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          // If autoplay is permanently blocked or decoder fails, switch gracefully to Ken Burns poster
          if (err && err.name && err.name !== 'AbortError') {
            setVideoFailed(true);
          }
        });
      }
      activeVid.setAttribute('data-video-paused', 'false');
    } else {
      if (!activeVid.paused) activeVid.pause();
      activeVid.setAttribute('data-video-paused', 'true');
    }
  }, [isCinemaActive, videoFailed, reduceMotion]);

  useEffect(() => {
    syncVideoPlayback();

    const root = rootRef.current;
    if (!root) return undefined;

    const io = new IntersectionObserver(
      ([entry]) => {
        heroInViewRef.current = Boolean(entry?.isIntersecting);
        syncVideoPlayback();
      },
      { threshold: 0.05 }
    );
    io.observe(root);

    const onVisibility = () => syncVideoPlayback();
    const onResize = () => syncVideoPlayback();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
  }, [syncVideoPlayback]);

  // Smooth slow Ken Burns fallback (scale: 1.04 -> 1.12) if video errors or cannot load
  useEffect(() => {
    if (!videoFailed || reduceMotion || !isCinemaActive) return undefined;
    const targets = [desktopKenBurnsRef.current, mobileKenBurnsRef.current].filter(Boolean);
    if (targets.length === 0) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        targets,
        { scale: 1.04 },
        { scale: 1.12, duration: 14, ease: 'sine.inOut', yoyo: true, repeat: -1, force3D: true }
      );
    }, rootRef);
    return () => ctx.revert();
  }, [videoFailed, reduceMotion, isCinemaActive]);

  // Listen to Shift+I replay event to seamlessly return to live cinema video & reset Hero reveal
  useEffect(() => {
    const onReplay = () => {
      if (reduceMotion) return;
      window.__dbIntroState = 'playing';
      window.__dbIntroParting = false;
      window.__dbIntroRevealed = false;
      window.__dbIntroDone = false;
      wipeTweenRef.current?.kill();
      wipeImgTweenRef.current?.kill();
      pendingWipeTargetRef.current = null;
      setWipeSceneIdx(null);
      setBaseSceneIdx(0);
      setActiveSceneIdx(0);
      setActiveMode('cinema');
      setIntroReplayTick((n) => n + 1);
      [desktopVideoRef.current, mobileVideoRef.current].forEach((vid) => {
        if (!vid) return;
        try {
          vid.currentTime = 0;
        } catch {
          // Ignore seek errors before metadata loads
        }
      });
    };
    window.addEventListener('db:intro-replay', onReplay);
    return () => window.removeEventListener('db:intro-replay', onReplay);
  }, [reduceMotion]);

  // Defer background preload of non-active scenes so initial Hero image decode stays uncontested
  useEffect(() => {
    const timerId = window.setTimeout(() => {
      const urls = [
        ...scenes.slice(1).flatMap((s) => [s.desktopUrl, s.mobileUrl, s.thumbUrl]),
        ...triptychPanels.flatMap((p) => [p.desktopUrl, p.cardUrl]),
      ];
      urls.forEach((src) => {
        if (!src) return;
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
      });
    }, 3200);
    return () => window.clearTimeout(timerId);
  }, [scenes, triptychPanels]);

  // Interactive switcher: live cinema Reel <-> 4 landscape photos with horizontal clip-path wipe
  const selectReel = useCallback(() => {
    if (reduceMotion) return;
    wipeTweenRef.current?.kill();
    wipeImgTweenRef.current?.kill();
    pendingWipeTargetRef.current = null;
    setWipeSceneIdx(null);
    setActiveMode('cinema');
  }, [reduceMotion]);

  const selectScene = useCallback(
    (nextIdx) => {
      if (nextIdx < 0 || nextIdx >= scenes.length) return;
      if (activeMode === 'photo' && nextIdx === safeActiveIdx && pendingWipeTargetRef.current === null) return;

      if (pendingWipeTargetRef.current !== null) {
        wipeTweenRef.current?.kill();
        wipeImgTweenRef.current?.kill();
        setBaseSceneIdx(pendingWipeTargetRef.current);
      }

      const wasCinema = activeMode === 'cinema';
      setActiveMode('photo');
      pendingWipeTargetRef.current = nextIdx;
      setActiveSceneIdx(nextIdx);
      setWipeSceneIdx(nextIdx);
      setWipeNonce((n) => n + 1);
      if (wasCinema) {
        heroInViewRef.current = true;
      }
    },
    [scenes.length, safeActiveIdx, activeMode]
  );

  useEffect(() => {
    return () => {
      if (pendingRealmListenerRef.current) {
        window.removeEventListener('db:view-rendered', pendingRealmListenerRef.current);
        pendingRealmListenerRef.current = null;
      }
      if (pendingRealmRafRef.current) {
        window.cancelAnimationFrame(pendingRealmRafRef.current);
        pendingRealmRafRef.current = 0;
      }
    };
  }, []);

  const handleRealmClick = useCallback(
    (chapterId) => {
      if (viewMode !== 'editorial') {
        if (pendingRealmListenerRef.current) {
          window.removeEventListener('db:view-rendered', pendingRealmListenerRef.current);
          pendingRealmListenerRef.current = null;
        }
        const onRendered = (ev) => {
          if (ev?.detail?.mode !== 'editorial') return;
          window.removeEventListener('db:view-rendered', onRendered);
          pendingRealmListenerRef.current = null;
          pendingRealmRafRef.current = window.requestAnimationFrame(() => {
            pendingRealmRafRef.current = 0;
            ScrollTrigger.refresh();
            scrollToTarget(`#${chapterId}`, { offset: -88 });
          });
        };
        pendingRealmListenerRef.current = onRendered;
        window.addEventListener('db:view-rendered', onRendered);
        setViewMode('editorial');
        return;
      }
      scrollToTarget(`#${chapterId}`, { offset: -88 });
    },
    [viewMode, setViewMode]
  );

  // Numeric-proxy horizontal clip-path wipe: inset(0% 0% 0% 100%) -> none
  useLayoutEffect(() => {
    if (wipeNonce === 0 || wipeSceneIdx === null) return undefined;

    const targetIdx = wipeSceneIdx;
    const layers = [wipeLayerRef.current, mobileWipeLayerRef.current].filter(Boolean);
    const imgs = [wipeImgRef.current, mobileWipeImgRef.current].filter(Boolean);

    if (layers.length === 0 || window.matchMedia(MEDIA.reduceMotion).matches) {
      pendingWipeTargetRef.current = null;
      setBaseSceneIdx(targetIdx);
      setWipeSceneIdx(null);
      return undefined;
    }

    const proxy = { left: 100 };
    const applyClip = () => {
      const clipVal = proxy.left <= 0.05 ? 'none' : `inset(0% 0% 0% ${proxy.left.toFixed(2)}%)`;
      layers.forEach((el) => {
        el.style.clipPath = clipVal;
      });
    };

    applyClip();
    gsap.set(imgs, { scale: 1.06, force3D: true });

    const wipeTween = gsap.to(proxy, {
      left: 0,
      duration: 0.7,
      ease: 'power3.inOut',
      onUpdate: applyClip,
      onComplete: () => {
        layers.forEach((el) => {
          el.style.clipPath = 'none';
        });
        pendingWipeTargetRef.current = null;
        setBaseSceneIdx(targetIdx);
        setWipeSceneIdx(null);
      },
    });

    const imgTween = gsap.to(imgs, {
      scale: 1,
      duration: 0.78,
      ease: 'expo.out',
      force3D: true,
      clearProps: 'transform',
    });

    wipeTweenRef.current = wipeTween;
    wipeImgTweenRef.current = imgTween;

    return () => {
      wipeTween.kill();
      imgTween.kill();
    };
  }, [wipeNonce, wipeSceneIdx]);

  // Intro Settle + Weighted Manifesto Line Wake + Desktop Pinned Triptych Runway
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !activeScene) return undefined;

    const onIntroDone = () => ScrollTrigger.refresh();
    window.addEventListener('db:intro-done', onIntroDone, { once: true });

    // 1. Synchronized Intro Backdrop Scale Settle (foreground reveal is driven directly by `introComplete`)
    let introCleanup = null;
    const arrivalCtx = gsap.context(() => {
      if (window.matchMedia(MEDIA.reduceMotion).matches) return;

      const isDesktopNow = typeof window !== 'undefined' && window.innerWidth >= 768 && !window.matchMedia(MEDIA.reduceMotion).matches;
      const scopeContainer = isDesktopNow ? pinStageRef.current : mobileWrapRef.current;
      const introScaleEls = (scopeContainer || root).querySelectorAll('[data-hero-intro-scale]');

      const isPlaying = window.__dbIntroState === 'playing' || introReplayTick > 0;
      const shouldWaitAperture = isPlaying && !window.__dbIntroRevealed;
      const shouldWaitPart = isPlaying && !window.__dbIntroParting;

      if (shouldWaitAperture && introScaleEls.length > 0) {
        // 1.04 * 1.0385 ≈ 1.08 subtle optical cinema settle + exposure lift during 2.39:1 aperture
        gsap.set(introScaleEls, { scale: 1.0385, opacity: 0.65, force3D: true });
      }

      let didAperture = false;
      const runApertureScale = () => {
        if (didAperture || introScaleEls.length === 0) return;
        didAperture = true;
        gsap.to(introScaleEls, {
          scale: 0.9808,
          opacity: 1,
          duration: 0.9,
          ease: 'power4.inOut',
          force3D: true,
          overwrite: 'auto',
        });
      };

      let didPart = false;
      const runPartScale = () => {
        if (didPart || introScaleEls.length === 0) return;
        didPart = true;
        gsap.to(introScaleEls, {
          scale: 1,
          opacity: 1,
          duration: 0.95,
          ease: 'expo.inOut',
          force3D: true,
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        });
      };

      if (shouldWaitAperture || shouldWaitPart) {
        const failsafeId = window.setTimeout(runPartScale, 5400);
        window.addEventListener('db:intro-aperture', runApertureScale, { once: true });
        window.addEventListener('db:intro-part', runPartScale, { once: true });
        window.addEventListener('db:intro-done', runPartScale, { once: true });

        introCleanup = () => {
          window.clearTimeout(failsafeId);
          window.removeEventListener('db:intro-aperture', runApertureScale);
          window.removeEventListener('db:intro-part', runPartScale);
          window.removeEventListener('db:intro-done', runPartScale);
        };
      }
    }, rootRef);

    // 2. Desktop Pinned 3-Act Panoramic Triptych Scroll + Mobile Vertical Cards
    const mm = gsap.matchMedia(rootRef);

    mm.add(
      {
        isDesktopStage: '(min-width: 768px)',
        finePointer: '(pointer: fine)',
        motion: MEDIA.motion,
      },
      (ctx) => {
        const { isDesktopStage, finePointer, motion } = ctx.conditions;
        if (!motion) return undefined;

        if (isDesktopStage) {
          const stage = pinStageRef.current;
          const aperture = apertureRef.current;
          if (!stage || !aperture) return undefined;

          const bgZoom = stage.querySelector('[data-hero-bg-zoom]');
          const vignetteShift = stage.querySelector('[data-hero-vignette-shift]');
          const manifestoWrap = stage.querySelector('[data-hero-manifesto-wrap]');
          const subActions = stage.querySelector('[data-hero-sub-actions]');
          const telemetryStrip = stage.querySelector('[data-hero-telemetry-strip]');
          const filmstripDock = stage.querySelector('[data-hero-filmstrip-dock]');
          const triptychWrap = stage.querySelector('[data-hero-triptych-wrap]');
          const triptychScrim = stage.querySelector('[data-hero-triptych-scrim]');
          const panelNodes = triptychPanels.map((_, i) => stage.querySelector(`[data-triptych-panel="${i}"]`));
          const panelImgs = triptychPanels.map((_, i) => stage.querySelector(`[data-triptych-img="${i}"]`));
          const statementWrap = stage.querySelector('[data-hero-statement-wrap]');
          const statementWords = stage.querySelectorAll('[data-hero-statement-word]');
          const statementSub = stage.querySelector('[data-hero-statement-sub]');

          if (statementWrap) statementWrap.style.pointerEvents = 'none';

          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: stage,
              start: 'top top',
              end: '+=220%',
              pin: true,
              scrub: 0.75,
              anticipatePin: 1,
              onUpdate: (self) => {
                const p = Math.max(0, Math.min(1, self.progress));
                if (progressFillRef.current) {
                  progressFillRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
                }
                if (actLabelRef.current) {
                  actLabelRef.current.textContent = getActMeta(p);
                }
                if (pctRef.current) {
                  pctRef.current.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
                }
                if (manifestoWrap) manifestoWrap.style.pointerEvents = p >= 0.32 ? 'none' : '';
                if (subActions) subActions.style.pointerEvents = p >= 0.24 ? 'none' : '';
                if (filmstripDock) filmstripDock.style.pointerEvents = p >= 0.22 ? 'none' : '';
                if (statementWrap) statementWrap.style.pointerEvents = p >= 0.46 ? 'auto' : 'none';
              },
            },
          });

          /* --- ACT A (0.00 -> 0.38): Weighted Manifesto Lift, Backdrop Push & Dock Recede --- */
          if (bgZoom) {
            tl.fromTo(bgZoom, { scale: 1.04 }, { scale: 1.18, duration: 0.42, ease: 'none' }, 0);
          }
          if (vignetteShift) {
            tl.fromTo(vignetteShift, { opacity: 0 }, { opacity: 0.62, duration: 0.34, ease: 'none' }, 0.1);
          }
          if (manifestoWrap) {
            tl.fromTo(
              manifestoWrap,
              { y: 0, opacity: 1 },
              { y: -36, opacity: 0, duration: 0.32, ease: 'power2.in', immediateRender: false },
              0.02
            );
          }
          if (subActions) {
            tl.fromTo(
              subActions,
              { y: 0, opacity: 1 },
              { y: -22, opacity: 0, duration: 0.22, ease: 'power2.in', immediateRender: false },
              0.02
            );
          }
          if (telemetryStrip) {
            tl.fromTo(
              telemetryStrip,
              { y: 0, opacity: 1 },
              { y: 18, opacity: 0, duration: 0.18, ease: 'power2.in', immediateRender: false },
              0.02
            );
          }
          if (filmstripDock) {
            tl.fromTo(
              filmstripDock,
              { y: 0, opacity: 1 },
              { y: 24, opacity: 0, duration: 0.2, ease: 'power2.in', immediateRender: false },
              0.02
            );
          }

          /* --- ACT B (0.30 -> 0.78): Panoramic 3-Panel Vertical Triptych + Floating Statement --- */
          if (triptychWrap) {
            tl.fromTo(triptychWrap, { opacity: 0 }, { opacity: 1, duration: 0.08, ease: 'power2.out' }, 0.3);
          }

          panelNodes.forEach((node, idx) => {
            const spec = triptychPanels[idx];
            if (!node || !spec) return;
            tl.fromTo(
              node,
              { yPercent: spec.yStart, opacity: 0 },
              { yPercent: spec.yEnd, opacity: 1, duration: 0.48, ease: 'none' },
              0.3
            );
            const innerImg = panelImgs[idx];
            if (innerImg) {
              tl.fromTo(
                innerImg,
                { scale: 1.16, yPercent: -12 },
                { scale: 1.16, yPercent: 12, duration: 0.48, ease: 'none' },
                0.3
              );
            }
          });

          if (triptychScrim) {
            tl.fromTo(triptychScrim, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'power2.out' }, 0.42);
          }
          if (statementSub) {
            tl.fromTo(
              statementSub,
              { y: 12, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.12, ease: 'power3.out' },
              0.44
            );
          }
          if (statementWords.length > 0) {
            tl.fromTo(
              statementWords,
              { yPercent: 110, opacity: 0 },
              { yPercent: 0, opacity: 1, duration: 0.14, stagger: 0.022, ease: 'power3.out' },
              0.46
            );
          }

          /* --- ACT C (0.78 -> 1.00): Curved Cinema Release into Four Realms --- */
          tl.fromTo(
            aperture,
            { scale: 1, y: 0, borderRadius: '0px' },
            { scale: 0.95, y: -12, borderRadius: '24px', duration: 0.22, ease: 'power2.inOut' },
            0.78
          );

          // Restrained damped pointer parallax between backdrop & editorial plane
          let cleanupParallax = null;
          if (finePointer) {
            const bgEl = bgParallaxRef.current;
            const metaEl = metaParallaxRef.current;
            const typeEl = typeParallaxRef.current;

            const bgX = bgEl ? gsap.quickTo(bgEl, 'x', { duration: 1.0, ease: 'power3.out' }) : null;
            const bgY = bgEl ? gsap.quickTo(bgEl, 'y', { duration: 1.0, ease: 'power3.out' }) : null;
            const metaX = metaEl ? gsap.quickTo(metaEl, 'x', { duration: 0.85, ease: 'power3.out' }) : null;
            const metaY = metaEl ? gsap.quickTo(metaEl, 'y', { duration: 0.85, ease: 'power3.out' }) : null;
            const typeX = typeEl ? gsap.quickTo(typeEl, 'x', { duration: 0.72, ease: 'power3.out' }) : null;
            const typeY = typeEl ? gsap.quickTo(typeEl, 'y', { duration: 0.72, ease: 'power3.out' }) : null;

            let stageRect = null;
            const refreshStageRect = () => {
              stageRect = stage.getBoundingClientRect();
            };

            const onEnter = () => {
              refreshStageRect();
            };

            const onMove = (e) => {
              if (!stageRect) refreshStageRect();
              if (!stageRect || !stageRect.width || !stageRect.height) return;
              const nx = ((e.clientX - stageRect.left) / stageRect.width - 0.5) * 2;
              const ny = ((e.clientY - stageRect.top) / stageRect.height - 0.5) * 2;
              bgX?.(-nx * 10);
              bgY?.(-ny * 8);
              metaX?.(nx * 5);
              metaY?.(ny * 4);
              typeX?.(nx * 6);
              typeY?.(ny * 4);
            };

            const onLeave = () => {
              stageRect = null;
              bgX?.(0);
              bgY?.(0);
              metaX?.(0);
              metaY?.(0);
              typeX?.(0);
              typeY?.(0);
            };

            stage.addEventListener('pointerenter', onEnter, { passive: true });
            stage.addEventListener('pointermove', onMove, { passive: true });
            stage.addEventListener('pointerleave', onLeave);
            window.addEventListener('resize', refreshStageRect, { passive: true });
            cleanupParallax = () => {
              stage.removeEventListener('pointerenter', onEnter);
              stage.removeEventListener('pointermove', onMove);
              stage.removeEventListener('pointerleave', onLeave);
              window.removeEventListener('resize', refreshStageRect);
            };
          }

          return () => {
            cleanupParallax?.();
          };
        }

        // Mobile vertical scroll reveal
        const mobileWrap = mobileWrapRef.current;
        if (!mobileWrap) return undefined;
        const cards = mobileWrap.querySelectorAll('[data-hero-mobile-card]');
        cards.forEach((card) => {
          gsap.fromTo(
            card,
            { y: 20, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.55,
              ease: 'power3.out',
              immediateRender: false,
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: card,
                start: 'top 92%',
                once: true,
                fastScrollEnd: true,
              },
            }
          );
        });
        return undefined;
      }
    );

    return () => {
      window.removeEventListener('db:intro-done', onIntroDone);
      introCleanup?.();
      arrivalCtx.revert();
      mm.revert();
    };
    // Intentionally omit `activeScene` identity changes; re-arm cleanly on `introReplayTick`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triptychPanels, introReplayTick]);

  // Post-intro foreground reveal triggered immediately when `introComplete` becomes true (zero scroll dependency)
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const ctx = gsap.context(() => {
      const isDesktopNow =
        typeof window !== 'undefined' && window.innerWidth >= 768 && !reduceMotion;
      const scopeContainer = isDesktopNow ? pinStageRef.current : mobileWrapRef.current;
      const scope = scopeContainer || root;

      const manifestoLines = scope.querySelectorAll('[data-hero-manifesto-line]');
      const lineMasks = scope.querySelectorAll('[data-hero-line-mask]');
      const arrivalFades = scope.querySelectorAll('[data-hero-arrival-fade]');
      const dockReveals = scope.querySelectorAll('[data-hero-dock-reveal]');

      if (!introComplete) {
        lineMasks.forEach((el) => {
          el.style.overflow = 'hidden';
        });
        if (manifestoLines.length > 0) {
          gsap.set(manifestoLines, { yPercent: 105, opacity: 0, force3D: true });
        }
        if (arrivalFades.length > 0) {
          gsap.set(arrivalFades, { y: 14, opacity: 0, force3D: true });
        }
        if (dockReveals.length > 0) {
          gsap.set(dockReveals, { y: 16, opacity: 0, force3D: true });
        }
        return;
      }

      if (reduceMotion) {
        lineMasks.forEach((el) => {
          el.style.overflow = 'visible';
        });
        gsap.set([manifestoLines, arrivalFades, dockReveals], {
          clearProps: 'transform,opacity',
          opacity: 1,
          y: 0,
          yPercent: 0,
        });
        return;
      }

      if (manifestoLines.length > 0) {
        gsap.fromTo(
          manifestoLines,
          { yPercent: 105, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.95,
            stagger: 0.08,
            ease: 'power4.out',
            force3D: true,
            overwrite: 'auto',
            clearProps: 'transform,opacity',
            onComplete: () => {
              lineMasks.forEach((el) => {
                el.style.overflow = 'visible';
              });
            },
          }
        );
      }

      if (arrivalFades.length > 0) {
        gsap.fromTo(
          arrivalFades,
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.6,
            stagger: 0.05,
            delay: 0.12,
            ease: 'expo.out',
            force3D: true,
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          }
        );
      }

      if (dockReveals.length > 0) {
        gsap.fromTo(
          dockReveals,
          { y: 16, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            stagger: 0.06,
            delay: 0.35,
            ease: 'expo.out',
            force3D: true,
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          }
        );
      }
    }, rootRef);

    return () => ctx.revert();
  }, [introComplete, reduceMotion]);

  if (!activeScene || !baseScene) return null;

  const renderRealmNoun = (idx, keyPrefix, trailing = null) => {
    const sc = scenes[idx];
    if (!sc) return null;
    return (
      <span key={`${keyPrefix}-${sc.spot.id}`} className="inline-block whitespace-nowrap">
        <button
          type="button"
          data-hero-realm-btn={idx}
          data-cursor-circle={sc.cursorLabel}
          onClick={() => handleRealmClick(sc.chapterId)}
          className="inline-block cursor-pointer border-b-[1.5px] border-white/40 pb-[0.04em] text-[#FAF9F6]/88 transition-[color,border-color] duration-200 hover:border-[#FAF9F6] hover:text-white focus-visible:border-[#FAF9F6] focus-visible:text-white focus-visible:outline-none"
        >
          {sc.realmLabel}
        </button>
        {trailing}
      </span>
    );
  };

  return (
    <section
      id={SECTION_IDS.top}
      ref={rootRef}
      data-reel-cinema-stage
      aria-label="Discover Bangladesh — Editorial Manifesto Showcase"
      className="relative bg-canvas text-white transition-colors duration-300 dark:bg-[#0A0A0B]"
    >
      <h1 className="sr-only">
        Discover the Hills, Sea, Forest &amp; Heritage of Bangladesh
      </h1>

      {/* =====================================================================
          DESKTOP PINNED 3-ACT MANIFESTO -> PANORAMIC TRIPTYCH (~320vh total)
          ===================================================================== */}
      <div
        ref={pinStageRef}
        data-reel-pin-stage
        className="relative hidden h-[100svh] w-full overflow-hidden bg-canvas dark:bg-[#0A0A0B] md:block motion-reduce:hidden"
      >
        <div
          ref={apertureRef}
          data-hero-aperture-frame
          className="relative h-full w-full overflow-hidden bg-[#0A0A0B] will-change-transform"
        >
          {/* 3-LAYER ZERO-CONFLICT BACKDROP STACK */}
          <div
            ref={bgParallaxRef}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 z-0 will-change-transform"
          >
            <div data-hero-intro-scale className="h-full w-full will-change-transform">
              <div
                data-hero-bg-zoom
                className="relative h-full w-full scale-[1.04] will-change-transform"
              >
                {/* Persistent base layer: live Hero video stays permanently mounted while Hero is supported */}
                {!videoFailed && !reduceMotion ? (
                  <video
                    ref={desktopVideoRef}
                    data-hero-cinema-video
                    data-video-paused="false"
                    src={videoSrc}
                    poster={heroPosterScene?.desktopUrl}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="auto"
                    aria-hidden="true"
                    onError={() => setVideoFailed(true)}
                    className="h-full w-full object-cover object-center opacity-100"
                  />
                ) : (
                  <img
                    ref={videoFailed ? desktopKenBurnsRef : undefined}
                    key="cinema-fallback"
                    data-hero-bg-img
                    data-hero-fallback={videoFailed ? 'ken-burns' : undefined}
                    src={heroPosterScene?.desktopUrl}
                    alt=""
                    loading="eager"
                    fetchPriority="high"
                    decoding="sync"
                    draggable={false}
                    className="h-full w-full object-cover object-center will-change-transform"
                  />
                )}

                {/* Optional static photo overlay only when explicitly chosen via Filmstrip Dock */}
                {!isCinemaActive && (
                  <img
                    key={baseScene.spot.id}
                    data-hero-bg-img
                    src={baseScene.desktopUrl}
                    alt=""
                    loading="eager"
                    decoding="sync"
                    draggable={false}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                  />
                )}

                {wipeScene && (
                  <div
                    ref={wipeLayerRef}
                    data-hero-wipe-layer
                    className="pointer-events-none absolute inset-0 overflow-hidden will-change-[clip-path]"
                    style={{ clipPath: 'inset(0% 0% 0% 100%)' }}
                  >
                    <img
                      ref={wipeImgRef}
                      src={wipeScene.desktopUrl}
                      alt=""
                      loading="eager"
                      decoding="sync"
                      draggable={false}
                      className="h-full w-full object-cover object-center will-change-transform"
                    />
                  </div>
                )}

                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(to bottom, rgba(10, 10, 11, 0.62) 0%, rgba(10, 10, 11, 0.34) 42%, rgba(10, 10, 11, 0.48) 72%, rgba(10, 10, 11, 0.90) 100%)',
                  }}
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(10, 10, 11, 0.14) 30%, rgba(10, 10, 11, 0.72) 100%)',
                  }}
                />
                <div data-hero-vignette-shift className="pointer-events-none absolute inset-0 bg-[#07080A] opacity-0" />
              </div>
            </div>
          </div>

          {/* [Graphic #7] Noise-free studio radial light-pool behind Hero typography */}
          <div
            data-hero-studio-light
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[16]"
            style={{
              background:
                'radial-gradient(ellipse at 50% 35%, rgba(242, 239, 233, 0.055), transparent 68%)',
            }}
          />

          {/* ACT B: PANORAMIC 3-PANEL VERTICAL TRIPTYCH */}
          <div
            data-hero-triptych-wrap
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[18] flex items-center justify-center pt-14 opacity-0"
          >
            <div className="mx-auto grid w-full max-w-[1320px] grid-cols-3 items-center gap-4 px-8 lg:gap-6 sm:px-14">
              {triptychPanels.map((panel, idx) => (
                <div
                  key={panel.spot.id}
                  data-triptych-panel={idx}
                  className={`relative ${panel.heightClass} overflow-hidden rounded-xl border border-white/15 bg-[#0F1012] opacity-0 will-change-transform`}
                >
                  <img
                    data-triptych-img={idx}
                    src={panel.cardUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="h-full w-full object-cover object-center will-change-transform"
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(to top, rgba(7, 8, 10, 0.82) 0%, rgba(7, 8, 10, 0.14) 45%, rgba(7, 8, 10, 0.25) 100%)',
                    }}
                  />
                  <div className="absolute inset-x-4 bottom-3.5 flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.16em] uppercase">
                    <span className="truncate font-medium text-white">{panel.spot.name}</span>
                    <span className="shrink-0 text-stone-300">{panel.indexLabel}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ACT B SUBTLE READABILITY SCRIM */}
          <div
            data-hero-triptych-scrim
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[22] opacity-0"
            style={{
              background:
                'radial-gradient(ellipse 72% 54% at 50% 50%, rgba(7, 8, 10, 0.72) 0%, rgba(7, 8, 10, 0.36) 56%, rgba(7, 8, 10, 0.08) 100%)',
            }}
          />

          {/* ACT B CENTRAL 7-WORD EDITORIAL STATEMENT */}
          <div
            data-hero-statement-wrap
            className="pointer-events-none absolute inset-0 z-[26] flex items-center justify-center px-8 text-center sm:px-14"
          >
            <div className="max-w-4xl">
              <p
                data-hero-statement-sub
                className="font-mono text-[10px] font-medium tracking-[0.24em] text-stone-300 uppercase opacity-0 sm:text-[11px]"
              >
                Hills · Sea · Forest · Heritage
              </p>

              <h2
                className="mt-4 font-display leading-[1.15] font-bold tracking-[-0.025em] text-white"
                style={{ fontSize: 'clamp(2.2rem, 4.9vw, 4.35rem)' }}
              >
                {STATEMENT_WORDS.map((word, idx) => (
                  <span
                    key={word}
                    className="mr-[0.26em] inline-block overflow-hidden px-[0.08em] -mx-[0.08em] py-[0.14em] -my-[0.14em] last:mr-0"
                  >
                    <span
                      data-hero-statement-word={idx}
                      className={`inline-block opacity-0 will-change-transform ${
                        idx >= 4 ? 'text-stone-300' : 'text-white'
                      }`}
                    >
                      {word}
                    </span>
                  </span>
                ))}
              </h2>
            </div>
          </div>

          {/* UNIFIED FIRST-VIEWPORT FLEX COLUMN: Metadata -> Manifesto & CTAs -> Telemetry & Reel Dock */}
          <div
            className={`relative z-20 mx-auto flex h-full w-full max-w-[1600px] flex-col justify-between px-8 pt-[72px] transition-[padding] duration-300 sm:px-14 sm:pt-[78px] ${
              hasJourneyDock ? 'pb-[84px] sm:pb-[92px]' : 'pb-9 sm:pb-10'
            }`}
          >
            {/* SLOT 1: TOP TELEMETRY METADATA PLANE */}
            <div
              ref={metaParallaxRef}
              data-hero-foreground-ui
              data-hero-arrival-fade
              className={`pointer-events-none flex shrink-0 items-baseline justify-between gap-4 font-mono text-[10px] font-medium tracking-[0.18em] text-white/75 uppercase tabular-nums will-change-transform sm:text-[11px] ${fgHiddenClass}`}
            >
              <div data-hero-top-coords className="flex items-baseline gap-2.5 tabular-nums">
                <span className="text-white/95">Visual Archive · 2026</span>
                <span className="text-white/30" aria-hidden="true">
                  ·
                </span>
                <span className="text-stone-300">{formatCoordinates(activeScene.spot.coordinates)}</span>
              </div>

              <HeroDesktopClockTelemetry activeSpot={activeScene?.spot} />
            </div>

            {/* SLOT 2: MONUMENTAL EDITORIAL MANIFESTO & ARCHITECTURAL ACTIONS */}
            <div
              ref={typeParallaxRef}
              data-hero-foreground-ui
              className={`my-auto w-full py-2 will-change-transform sm:py-3 ${fgHiddenClass}`}
            >
              <div className="max-w-[1260px]">
                {/* Interactive Multi-Line Architectural Manifesto */}
                <div
                  data-hero-manifesto-wrap
                  className="font-display leading-[1.14] font-semibold tracking-[-0.025em] will-change-transform"
                  style={{ fontSize: 'clamp(2.2rem, min(5.1vw, 7.2vh), 5.0rem)' }}
                >
                  <div data-hero-line-mask className="overflow-hidden px-[0.1em] -mx-[0.1em] py-[0.15em] -my-[0.15em]">
                    <div data-hero-manifesto-line className="will-change-transform">
                      <span className="text-[#FAF9F6]">Discover</span>{' '}
                      <span className="text-white/50">the</span>{' '}
                      {renderRealmNoun(0, 'dsk', <span className="text-white/50">,</span>)}
                    </div>
                  </div>

                  <div data-hero-line-mask className="overflow-hidden px-[0.1em] -mx-[0.1em] py-[0.15em] -my-[0.15em]">
                    <div data-hero-manifesto-line className="will-change-transform">
                      {renderRealmNoun(1, 'dsk', <span className="text-white/50">,</span>)}{' '}
                      {renderRealmNoun(2, 'dsk')}{' '}
                      <span className="text-white/50">&amp;</span>{' '}
                      {renderRealmNoun(3, 'dsk')}
                    </div>
                  </div>

                  <div data-hero-line-mask className="overflow-hidden px-[0.1em] -mx-[0.1em] py-[0.15em] -my-[0.15em]">
                    <div data-hero-manifesto-line className="will-change-transform">
                      <span className="text-white/50">of</span>{' '}
                      <span className="font-serif text-[1.08em] font-normal italic text-[#FAF9F6]">
                        Bangladesh.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Subcopy & Underlined Architectural Navigation Band */}
                <div
                  data-hero-sub-actions
                  className="mt-5 will-change-transform sm:mt-7"
                >
                  <div
                    data-hero-arrival-fade
                    className="flex flex-wrap items-end justify-between gap-5 border-t border-white/15 pt-4 will-change-transform sm:gap-6 sm:pt-5"
                  >
                    <div data-hero-line-mask className="overflow-hidden px-[0.1em] -mx-[0.1em] py-[0.15em] -my-[0.15em]">
                      <p
                        data-hero-manifesto-line
                        className="max-w-xl text-sm leading-relaxed text-[#C4C5CA] will-change-transform sm:text-base"
                      >
                        Eight divisions. Six seasons. Forty-eight curated landscapes across the Bengal delta and eastern highlands.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-6">
                      <button
                        ref={enterAtlasBtnRef}
                        type="button"
                        data-reel-cta="atlas"
                        data-cursor="magnetic"
                        onClick={() => scrollToTarget(`#${SECTION_IDS.showcase}`, { offset: -88 })}
                        className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#FAF9F6] px-5 text-sm font-semibold text-[#0A0A0B] transition-colors hover:bg-stone-200 active:scale-95"
                      >
                        <span>Enter Atlas</span>
                        <ArrowDown className="h-4 w-4" strokeWidth={1.25} />
                      </button>

                      <button
                        ref={tripFinderBtnRef}
                        type="button"
                        data-reel-cta="finder"
                        data-cursor="magnetic"
                        onClick={openTripFinder}
                        className="group inline-flex h-10 items-center gap-1.5 border-b border-white/45 px-1 text-sm font-medium text-[#FAF9F6] transition-colors hover:border-[#FAF9F6] active:scale-95"
                      >
                        <span>Find My Trip</span>
                        <ArrowUpRight
                          className="h-4 w-4 text-stone-300 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          strokeWidth={1.25}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* SLOT 3: TELEMETRY STRIP + INTERACTIVE 4-SCENE LIVE FILMSTRIP DOCK */}
            <div
              data-hero-foreground-ui
              className={`flex shrink-0 flex-col gap-2.5 sm:gap-3 ${fgHiddenClass}`}
            >
              {/* HERO ARCHITECTURAL TELEMETRY STRIP & MINIMAL 1px SCROLL HAIRLINE */}
              <div
                data-hero-telemetry-strip
                aria-hidden="true"
                className="pointer-events-none will-change-transform"
              >
                <div
                  data-hero-dock-reveal
                  className="flex items-end justify-between gap-6 font-mono text-[10px] font-medium tracking-[0.22em] text-[#FAF9F6]/75 uppercase tabular-nums will-change-transform"
                >
                  <span>23.6850° N · 90.3563° E</span>
                  <span className="relative block h-5 w-px overflow-hidden bg-white/25 sm:h-7">
                    <span className="hero-scroll-pulse absolute top-0 left-0 block h-3 w-full bg-[#FAF9F6]" />
                  </span>
                  <span>8 DIVISIONS · 48 ARCHIVED LANDSCAPES</span>
                </div>
              </div>

              {/* INTERACTIVE 4-SCENE LIVE FILMSTRIP DOCK + LOCATION CAPTION */}
              <div
                data-hero-filmstrip-dock
                className="relative z-30 will-change-transform"
              >
                <div
                  data-hero-dock-reveal
                  className="flex items-end justify-between gap-6 border-t border-white/[0.1] pt-2.5 will-change-transform sm:pt-3 lg:pr-24"
                >
                  {/* Quiet Live Location Caption */}
                  <div className="min-w-0 rounded-xl border border-white/12 bg-[#090A0C]/82 px-3.5 py-2">
                    <p
                      data-hero-scene-caption
                      className="truncate font-mono text-[11px] font-medium tracking-[0.18em] text-[#FAF9F6]/92 uppercase tabular-nums"
                    >
                      {isCinemaActive ? (
                        <>
                          <span className="text-stone-400">REEL</span>
                          <span className="mx-2.5 text-white/30" aria-hidden="true">
                            ·
                          </span>
                          <span>Bengal Aerial · Living Landscape</span>
                        </>
                      ) : (
                        <>
                          <span className="text-stone-400">
                            {activeScene.indexLabel} / 0{scenes.length}
                          </span>
                          <span className="mx-2.5 text-white/30" aria-hidden="true">
                            ·
                          </span>
                          <span>{activeScene.locationCaption}</span>
                        </>
                      )}
                    </p>
                    <p className="mt-1 font-mono text-[10px] tracking-[0.2em] text-white/60 uppercase">
                      Click a realm above or select frame ↓
                    </p>
                  </div>

                  {/* Reel Pill + 4-Thumbnail Micro Filmstrip Selector */}
                  <div
                    role="tablist"
                    aria-label="Select Hero landscape scene"
                    className="flex shrink-0 items-center gap-1.5 rounded-2xl border border-white/15 bg-[#090A0C]/86 p-1.5"
                  >
                    {!reduceMotion && (
                      <>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={isCinemaActive}
                          data-hero-reel-btn
                          data-scene-active={isCinemaActive ? 'true' : 'false'}
                          data-cursor="magnetic"
                          onClick={selectReel}
                          className={`group relative flex h-11 items-center gap-1.5 rounded-xl px-2.5 font-mono text-[10px] font-medium tracking-[0.16em] uppercase transition-colors ${
                            isCinemaActive
                              ? 'bg-white/12 text-white'
                              : 'text-stone-300 hover:bg-white/[0.06] hover:text-white'
                          }`}
                        >
                          <Film className="h-3.5 w-3.5 shrink-0" strokeWidth={1.25} aria-hidden="true" />
                          <span>Reel</span>
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-x-2 bottom-0 h-[1.5px] origin-left rounded-full bg-[#FAF9F6] transition-transform duration-300 ${
                              isCinemaActive ? 'scale-x-100' : 'scale-x-0'
                            }`}
                          />
                        </button>
                        <span aria-hidden="true" className="h-6 w-px shrink-0 bg-white/15" />
                      </>
                    )}

                    {scenes.map((scene, idx) => {
                      const isActive = !isCinemaActive && idx === safeActiveIdx;
                      return (
                        <button
                          key={scene.spot.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          data-hero-scene-btn={idx}
                          data-scene-active={isActive ? 'true' : 'false'}
                          data-cursor="magnetic"
                          onClick={() => selectScene(idx)}
                          className={`group relative flex items-center gap-2 rounded-xl px-1.5 py-1 text-left transition-colors ${
                            isActive ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="h-9 w-14 shrink-0 overflow-hidden rounded-lg border border-white/15">
                            <img
                              src={scene.thumbUrl}
                              alt={scene.spot.name}
                              loading="lazy"
                              decoding="async"
                              draggable={false}
                              className={`h-full w-full object-cover transition-transform duration-300 ${
                                isActive ? 'scale-105' : 'opacity-75 group-hover:opacity-100'
                              }`}
                            />
                          </div>
                          <div className="hidden pr-1 xl:block">
                            <span
                              className={`block font-mono text-[9px] tracking-[0.16em] uppercase ${
                                isActive ? 'text-stone-300' : 'text-stone-500'
                              }`}
                            >
                              {scene.indexLabel}
                            </span>
                            <span
                              className={`block text-[11px] font-medium tracking-tight ${
                                isActive ? 'text-white' : 'text-stone-300 group-hover:text-white'
                              }`}
                            >
                              {scene.realmLabel}
                            </span>
                          </div>

                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-x-1.5 bottom-0 h-[1.5px] origin-left rounded-full bg-[#FAF9F6] transition-transform duration-300 ${
                              isActive ? 'scale-x-100' : 'scale-x-0'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM HAIRLINE PROGRESS BAR (crisp light-on-dark over Hero video scrim) */}
          <div
            data-reel-scrubber
            data-hero-foreground-ui
            className={`pointer-events-none absolute inset-x-0 z-30 ${hasJourneyDock ? 'bottom-14 sm:bottom-16' : 'bottom-0'} ${fgHiddenClass}`}
          >
            <div data-hero-arrival-fade className="will-change-transform">
              <div className="mx-auto flex max-w-[1600px] items-baseline justify-between gap-4 px-8 pb-1.5 font-mono text-[10px] font-medium tracking-[0.18em] text-white/75 uppercase tabular-nums sm:px-14 lg:pr-24">
                <span ref={actLabelRef}>01 MANIFESTO</span>
                <span ref={pctRef} className="tabular-nums">00%</span>
              </div>
              <div className="h-[2px] w-full bg-white/15">
                <div
                  ref={progressFillRef}
                  className="h-full w-full origin-left scale-x-0 bg-white will-change-transform"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          MOBILE (< 768px) & REDUCED MOTION: Interactive Manifesto + Switcher
          ===================================================================== */}
      <div ref={mobileWrapRef} data-reel-mobile className="bg-[#0A0A0B] md:hidden motion-reduce:block">
        <div className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-[#0A0A0B] px-4 pt-20 pb-6">
          {/* Synchronized Intro Scale + Filmstrip Wipe Backdrop */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
            <div data-hero-intro-scale className="h-full w-full will-change-transform">
              <div className="relative h-full w-full scale-[1.04]">
                {!videoFailed && !reduceMotion ? (
                  <video
                    ref={mobileVideoRef}
                    data-hero-cinema-video-mobile
                    data-video-paused="false"
                    src={videoSrc}
                    poster={heroPosterScene?.mobileUrl}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="auto"
                    aria-hidden="true"
                    onError={() => setVideoFailed(true)}
                    className="h-full w-full object-cover object-center opacity-100"
                  />
                ) : (
                  <img
                    ref={videoFailed ? mobileKenBurnsRef : undefined}
                    key="mob-cinema-fallback"
                    src={heroPosterScene?.mobileUrl}
                    alt=""
                    loading="eager"
                    fetchPriority="high"
                    className="h-full w-full object-cover object-center will-change-transform"
                  />
                )}

                {!isCinemaActive && (
                  <img
                    key={`mob-${baseScene.spot.id}`}
                    src={baseScene.mobileUrl}
                    alt=""
                    loading="eager"
                    decoding="sync"
                    draggable={false}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                  />
                )}

                {wipeScene && (
                  <div
                    ref={mobileWipeLayerRef}
                    data-hero-wipe-layer-mobile
                    className="pointer-events-none absolute inset-0 overflow-hidden will-change-[clip-path]"
                    style={{ clipPath: 'inset(0% 0% 0% 100%)' }}
                  >
                    <img
                      ref={mobileWipeImgRef}
                      src={wipeScene.mobileUrl}
                      alt=""
                      loading="eager"
                      decoding="sync"
                      draggable={false}
                      className="h-full w-full object-cover object-center will-change-transform"
                    />
                  </div>
                )}
              </div>
            </div>

            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(10, 10, 11, 0.64) 0%, rgba(10, 10, 11, 0.34) 40%, rgba(10, 10, 11, 0.46) 72%, rgba(10, 10, 11, 0.92) 100%)',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(10, 10, 11, 0.14) 30%, rgba(10, 10, 11, 0.7) 100%)',
              }}
            />
          </div>

          {/* Mobile Top Telemetry */}
          <div
            data-hero-foreground-ui
            data-hero-arrival-fade
            className={`pointer-events-none relative z-10 flex items-center justify-between border-t border-white/15 pt-3 font-mono text-[10px] font-medium tracking-[0.15em] text-white/75 uppercase tabular-nums ${fgHiddenClass}`}
          >
            <span>Visual Archive · 2026</span>
            <HeroMobileClockTelemetry activeSpot={activeScene?.spot} />
          </div>

          {/* Mobile Editorial Manifesto + CTAs */}
          <div
            data-hero-foreground-ui
            className={`relative z-10 my-auto py-6 ${fgHiddenClass}`}
          >
            <div
              className="font-display leading-[1.15] font-semibold tracking-[-0.025em]"
              style={{ fontSize: 'clamp(2.05rem, 9.2vw, 3.2rem)' }}
            >
              <div data-hero-line-mask className="overflow-hidden px-[0.08em] -mx-[0.08em] py-[0.14em] -my-[0.14em]">
                <div data-hero-manifesto-line className="will-change-transform">
                  <span className="text-[#FAF9F6]">Discover</span>{' '}
                  <span className="text-white/50">the</span>{' '}
                  {renderRealmNoun(0, 'mob', <span className="text-white/50">,</span>)}
                </div>
              </div>

              <div data-hero-line-mask className="overflow-hidden px-[0.08em] -mx-[0.08em] py-[0.14em] -my-[0.14em]">
                <div data-hero-manifesto-line className="will-change-transform">
                  {renderRealmNoun(1, 'mob', <span className="text-white/50">,</span>)}{' '}
                  {renderRealmNoun(2, 'mob')} <span className="text-white/50">&amp;</span>{' '}
                  {renderRealmNoun(3, 'mob')}
                </div>
              </div>

              <div data-hero-line-mask className="overflow-hidden px-[0.08em] -mx-[0.08em] py-[0.14em] -my-[0.14em]">
                <div data-hero-manifesto-line className="will-change-transform">
                  <span className="text-white/50">of</span>{' '}
                  <span className="text-[#FAF9F6]">Bangladesh.</span>
                </div>
              </div>
            </div>

            <p
              data-hero-arrival-fade
              className="mt-5 max-w-md border-t border-white/15 pt-4 text-sm leading-relaxed text-[#C4C5CA] will-change-transform"
            >
              Eight divisions. Six seasons. Forty-eight curated landscapes across Bengal.
            </p>

            <div data-hero-arrival-fade className="mt-5 flex flex-wrap items-center gap-4 will-change-transform">
              <button
                type="button"
                onClick={() => scrollToTarget(`#${SECTION_IDS.showcase}`, { offset: -80 })}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#FAF9F6] px-5 text-xs font-semibold text-[#0A0A0B] active:scale-95"
              >
                <span>Enter Atlas</span>
                <ArrowDown className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={openTripFinder}
                className="inline-flex h-11 items-center gap-1.5 border-b border-white/45 px-1 text-xs font-medium text-[#FAF9F6] active:scale-95"
              >
                <span>Find My Trip</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-stone-300" strokeWidth={1.85} />
              </button>
            </div>
          </div>

          {/* Mobile 4-Scene Filmstrip Dock */}
          <div
            data-hero-foreground-ui
            data-hero-dock-reveal
            className={`relative z-10 space-y-2.5 border-t border-white/[0.1] pt-3 will-change-transform ${fgHiddenClass}`}
          >
            <p
              data-hero-scene-caption-mobile
              className="truncate font-mono text-[10px] font-medium tracking-[0.14em] text-[#FAF9F6]/85 uppercase tabular-nums"
            >
              {isCinemaActive ? (
                <>
                  <span className="text-stone-400">REEL</span>
                  <span className="mx-1.5 text-white/30" aria-hidden="true">
                    ·
                  </span>
                  <span>Bengal Aerial · Living Landscape</span>
                </>
              ) : (
                <>
                  <span className="text-stone-400">
                    {activeScene.indexLabel} / 0{scenes.length}
                  </span>
                  <span className="mx-1.5 text-white/30" aria-hidden="true">
                    ·
                  </span>
                  <span>{activeScene.locationCaption}</span>
                </>
              )}
            </p>

            <div
              role="tablist"
              aria-label="Select Hero landscape scene"
              className={`grid ${!reduceMotion ? 'grid-cols-5' : 'grid-cols-4'} gap-1.5 rounded-xl border border-white/15 bg-[#090A0C]/88 p-1.5`}
            >
              {!reduceMotion && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={isCinemaActive}
                  data-hero-reel-btn-mobile
                  onClick={selectReel}
                  className={`relative flex flex-col items-center justify-center rounded-lg p-1 text-center transition-colors ${
                    isCinemaActive ? 'bg-white/15 text-white' : 'text-stone-300 opacity-75'
                  }`}
                >
                  <Film className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                  <span className="mt-1 block truncate font-mono text-[9px] tracking-[0.12em] uppercase">
                    Reel
                  </span>
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 block h-[1.5px] w-full origin-left bg-[#FAF9F6] transition-transform duration-300 ${
                      isCinemaActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </button>
              )}

              {scenes.map((scene, idx) => {
                const isActive = !isCinemaActive && idx === safeActiveIdx;
                return (
                  <button
                    key={`mob-${scene.spot.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    data-hero-scene-btn-mobile={idx}
                    onClick={() => selectScene(idx)}
                    className={`relative overflow-hidden rounded-lg p-0.5 text-center transition-colors ${
                      isActive ? 'bg-white/15' : 'opacity-75'
                    }`}
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-md">
                      <img
                        src={scene.thumbUrl}
                        alt={scene.spot.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <span className="mt-1 block truncate font-mono text-[9px] tracking-[0.12em] text-stone-200 uppercase">
                      {scene.realmLabel}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 block h-[1.5px] w-full origin-left bg-[#FAF9F6] transition-transform duration-300 ${
                        isActive ? 'scale-x-100' : 'scale-x-0'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Panoramic 3-Panel Triptych + 7-Word Statement */}
        <div className="mx-auto max-w-[1600px] px-4 py-8">
          <div data-hero-mobile-card className="mb-4">
            <p className="font-mono text-[10px] tracking-[0.2em] text-stone-400 uppercase">
              Hills · Sea · Forest · Heritage
            </p>
            <h2 className="mt-1.5 font-display text-2xl leading-[1.15] font-bold tracking-[-0.03em] text-white">
              Eight divisions. Six seasons.{' '}
              <span className="text-stone-300">Forty-eight living worlds.</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {triptychPanels.map((panel) => (
              <button
                key={`mob-tri-${panel.spot.id}`}
                type="button"
                data-hero-mobile-card
                onClick={() => openSpot(panel.spot.id)}
                className="group relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/15 bg-[#111113] text-left sm:aspect-[3/4]"
              >
                <img
                  src={panel.cardUrl}
                  alt={panel.spot.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B]/90 via-[#0A0A0B]/20 to-transparent"
                />
                <div className="absolute inset-x-3.5 bottom-3 flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em] uppercase">
                  <span className="truncate font-semibold text-white">{panel.spot.name}</span>
                  <span className="shrink-0 text-stone-300">{panel.indexLabel}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
