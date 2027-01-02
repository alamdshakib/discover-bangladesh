import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SECTION_IDS, spotsData } from '@data';
import { getLenis, resumeScroll, ScrollTrigger } from '@animations';
import { computeJourneyMetrics, resolveTripSlug } from '@utils';
import { ShowcaseContext } from './showcaseContext.js';

const STORAGE_KEY = 'db_my_journey';
const spotsById = new Map(spotsData.map((spot) => [spot.id, spot]));

function dedupeValidIds(rawIds) {
  const seen = new Set();
  const next = [];
  rawIds.forEach((raw) => {
    const resolved = resolveTripSlug(raw, spotsData);
    if (resolved && spotsById.has(resolved) && !seen.has(resolved)) {
      seen.add(resolved);
      next.push(resolved);
    }
  });
  return next;
}

function readInitialJourneyIds() {
  if (typeof window === 'undefined') return [];
  try {
    const params = new URLSearchParams(window.location.search);
    const tripParam = params.get('trip');
    if (tripParam) {
      const fromUrl = dedupeValidIds(tripParam.split(','));
      if (fromUrl.length > 0) return fromUrl;
    }
  } catch {
    // Ignore malformed query strings
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return dedupeValidIds(parsed);
    }
  } catch {
    // Ignore localStorage access restrictions
  }
  return [];
}

const VALID_VIEW_MODES = new Set(['editorial', 'expo', 'index']);

export function ShowcaseProvider({ children }) {
  const [viewMode, setViewModeState] = useState('editorial');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSpotId, setActiveSpotId] = useState(null);
  const [lightboxState, setLightboxState] = useState(null);

  const [journeyIds, setJourneyIds] = useState(() => readInitialJourneyIds());
  const [routeMode, setRouteMode] = useState(() => readInitialJourneyIds().length >= 2);
  const [routeFocusTick, setRouteFocusTick] = useState(0);
  const [journeyDrawerOpen, setJourneyDrawerOpen] = useState(false);
  const [tripFinderOpen, setTripFinderOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [posterStudioState, setPosterStudioState] = useState({ open: false, spotId: null });

  // Sync journey to localStorage (`db_my_journey`) & shareable URL `?trip=...`
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(journeyIds));
    } catch {
      // Ignore storage quota errors
    }

    try {
      const url = new URL(window.location.href);
      if (journeyIds.length > 0) url.searchParams.set('trip', journeyIds.join(','));
      else url.searchParams.delete('trip');
      const nextRelative = `${url.pathname}${url.search}${url.hash}`;
      const curRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextRelative !== curRelative) {
        window.history.replaceState(null, '', nextRelative);
      }
    } catch {
      // Ignore history API restrictions
    }
  }, [journeyIds]);

  const setViewMode = useCallback((next) => {
    setViewModeState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      return VALID_VIEW_MODES.has(resolved) ? resolved : 'editorial';
    });
  }, []);

  const expoMode = viewMode === 'expo';
  const setExpoMode = useCallback(
    (value) => {
      setViewMode((prev) => {
        const boolVal = typeof value === 'function' ? value(prev === 'expo') : Boolean(value);
        return boolVal ? 'expo' : 'editorial';
      });
    },
    [setViewMode]
  );

  const toggleExpo = useCallback(
    () => setViewMode((prev) => (prev === 'expo' ? 'editorial' : 'expo')),
    [setViewMode]
  );
  const openSpot = useCallback((id) => {
    if (spotsById.has(id)) setActiveSpotId(id);
  }, []);
  const closeSpot = useCallback(() => setActiveSpotId(null), []);

  const openLightbox = useCallback((spotId, index = 0) => {
    if (!spotsById.has(spotId)) return;
    setLightboxState({ spotId, index });
  }, []);
  const closeLightbox = useCallback(() => setLightboxState(null), []);

  const toggleJourneySpot = useCallback((id) => {
    if (!spotsById.has(id)) return;
    setJourneyIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }, []);

  const addManyToJourney = useCallback((ids) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    setJourneyIds((prev) => {
      const seen = new Set(prev);
      const next = [...prev];
      ids.forEach((id) => {
        if (spotsById.has(id) && !seen.has(id)) {
          seen.add(id);
          next.push(id);
        }
      });
      return next;
    });
  }, []);

  const openJourneyDrawer = useCallback(() => {
    setCommandPaletteOpen(false);
    setActiveSpotId(null);
    setTripFinderOpen(false);
    setPosterStudioState((prev) => ({ ...prev, open: false }));
    setJourneyDrawerOpen(true);
  }, []);

  const openTripFinder = useCallback(() => {
    setCommandPaletteOpen(false);
    setActiveSpotId(null);
    setPosterStudioState((prev) => ({ ...prev, open: false }));
    setTripFinderOpen(true);
  }, []);
  const closeTripFinder = useCallback(() => setTripFinderOpen(false), []);
  const openCommandPalette = useCallback(() => setCommandPaletteOpen(true), []);
  const closeCommandPalette = useCallback(() => setCommandPaletteOpen(false), []);

  // Global Ctrl+K / Cmd+K shortcut lives here so CommandPalette can be lazy-loaded on demand
  useEffect(() => {
    const onGlobalKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);
  const openPosterStudio = useCallback((spotId = null) => {
    const validId = spotId && spotsById.has(spotId) ? spotId : null;
    setCommandPaletteOpen(false);
    setActiveSpotId(null);
    setTripFinderOpen(false);
    setPosterStudioState({ open: true, spotId: validId });
  }, []);
  const closePosterStudio = useCallback(() => {
    setPosterStudioState((prev) => ({ ...prev, open: false }));
  }, []);

  const moveJourneySpot = useCallback((index, direction) => {
    setJourneyIds((prev) => {
      const target = index + direction;
      if (index < 0 || index >= prev.length || target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }, []);

  const removeJourneySpot = useCallback((id) => {
    setJourneyIds((prev) => prev.filter((item) => item !== id));
  }, []);

  const clearJourney = useCallback(() => {
    setJourneyIds([]);
    setRouteMode(false);
  }, []);

  const visRafRef = useRef(0);
  const visTimerRef = useRef(0);

  useEffect(() => {
    return () => {
      if (visRafRef.current) window.cancelAnimationFrame(visRafRef.current);
      if (visTimerRef.current) window.clearTimeout(visTimerRef.current);
    };
  }, []);

  const visualizeJourneyOnMap = useCallback(() => {
    setJourneyDrawerOpen(false);
    setRouteMode(true);
    setRouteFocusTick((n) => n + 1);
    resumeScroll();
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';

    if (visRafRef.current) {
      window.cancelAnimationFrame(visRafRef.current);
      visRafRef.current = 0;
    }
    if (visTimerRef.current) {
      window.clearTimeout(visTimerRef.current);
      visTimerRef.current = 0;
    }

    visRafRef.current = window.requestAnimationFrame(() => {
      visRafRef.current = 0;
      visTimerRef.current = window.setTimeout(() => {
        visTimerRef.current = 0;
        resumeScroll();
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
        const mapEl = document.getElementById(SECTION_IDS.atlas);
        if (!mapEl) return;
        const lenis = getLenis();
        if (lenis) {
          lenis.start();
          lenis.resize();
          lenis.scrollTo(mapEl, {
            offset: -64,
            duration: 1.05,
            force: true,
            onComplete: () => {
              ScrollTrigger.refresh();
              lenis.resize();
              const drift = mapEl.getBoundingClientRect().top - 64;
              if (Math.abs(drift) > 24) {
                lenis.scrollTo(mapEl, {
                  offset: -64,
                  duration: 0.45,
                  force: true,
                  onComplete: () => ScrollTrigger.refresh(),
                });
              }
            },
          });
        } else {
          mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 80);
    });
  }, []);

  const value = useMemo(() => {
    const activeSpot = activeSpotId ? spotsById.get(activeSpotId) ?? null : null;
    const lightboxSpot = lightboxState ? spotsById.get(lightboxState.spotId) ?? null : null;
    const lightbox = lightboxSpot ? { spot: lightboxSpot, index: lightboxState.index ?? 0 } : null;

    const journeySpots = journeyIds.map((id) => spotsById.get(id)).filter(Boolean);
    const journeySet = new Set(journeyIds);
    const journeyMetrics = computeJourneyMetrics(journeySpots);
    const effectiveRouteMode = routeMode && journeySpots.length >= 2;

    return {
      spots: spotsData,
      viewMode,
      setViewMode,
      searchQuery,
      setSearchQuery,
      expoMode,
      setExpoMode,
      toggleExpo,
      activeSpot,
      openSpot,
      closeSpot,
      lightbox,
      openLightbox,
      closeLightbox,
      journeyIds,
      journeySpots,
      journeyMetrics,
      isInJourney: (id) => journeySet.has(id),
      toggleJourneySpot,
      addManyToJourney,
      moveJourneySpot,
      removeJourneySpot,
      clearJourney,
      routeMode: effectiveRouteMode,
      setRouteMode,
      routeFocusTick,
      journeyDrawerOpen,
      setJourneyDrawerOpen,
      openJourneyDrawer,
      visualizeJourneyOnMap,
      tripFinderOpen,
      setTripFinderOpen,
      openTripFinder,
      closeTripFinder,
      commandPaletteOpen,
      setCommandPaletteOpen,
      openCommandPalette,
      closeCommandPalette,
      posterStudioOpen: posterStudioState.open,
      posterStudioSpotId: posterStudioState.spotId,
      openPosterStudio,
      closePosterStudio,
    };
  }, [
    viewMode,
    setViewMode,
    searchQuery,
    expoMode,
    setExpoMode,
    toggleExpo,
    activeSpotId,
    openSpot,
    closeSpot,
    lightboxState,
    openLightbox,
    closeLightbox,
    journeyIds,
    toggleJourneySpot,
    addManyToJourney,
    moveJourneySpot,
    removeJourneySpot,
    clearJourney,
    routeMode,
    routeFocusTick,
    journeyDrawerOpen,
    openJourneyDrawer,
    visualizeJourneyOnMap,
    tripFinderOpen,
    openTripFinder,
    closeTripFinder,
    commandPaletteOpen,
    openCommandPalette,
    closeCommandPalette,
    posterStudioState,
    openPosterStudio,
    closePosterStudio,
  ]);

  return <ShowcaseContext.Provider value={value}>{children}</ShowcaseContext.Provider>;
}
