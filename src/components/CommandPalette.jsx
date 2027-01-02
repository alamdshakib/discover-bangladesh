import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  CornerDownLeft,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Map as MapIcon,
  Moon,
  Route,
  Sun,
  X,
} from 'lucide-react';
import { CHAPTERS, SECTION_IDS } from '@data';
import { useScrollLock, useShowcase, useTheme } from '@hooks';
import { gsap, MEDIA, scrollToTarget } from '@animations';
import { getImageSrc, getSeasonShort, handleImageFallback } from '@utils';
import { LiveWeatherPill } from './ui/WeatherBadge.jsx';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from './ui/command.jsx';

const normalizeText = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '');

/**
 * Character-subsequence + substring fuzzy scorer (Apple Spotlight / Linear style).
 * Subsequence matching is enabled only on short identifier fields (`allowSubsequence`)
 * so queries like `"sjk"` match `"Sajek Valley"` without over-matching long prose.
 */
function scoreTokenFuzzy(haystack, token, allowSubsequence = false) {
  if (!token) return 1;
  if (haystack.startsWith(token)) return 120;
  const wordIdx = haystack.indexOf(` ${token}`);
  if (wordIdx !== -1) return 95;
  const subIdx = haystack.indexOf(token);
  if (subIdx !== -1) return Math.max(55, 85 - subIdx);

  if (!allowSubsequence || token.length < 2 || token.length > 8) return 0;

  // Tight ordered subsequence match (e.g. "sjk" -> "sajek valley", "cxs" -> "coxs bazar")
  let tIdx = 0;
  let firstMatch = -1;
  let lastMatch = -1;
  let consecutive = 0;
  let bonus = 0;
  for (let i = 0; i < haystack.length && tIdx < token.length; i += 1) {
    if (haystack[i] === token[tIdx]) {
      if (firstMatch === -1) firstMatch = i;
      lastMatch = i;
      tIdx += 1;
      consecutive += 1;
      bonus += consecutive * 4;
    } else {
      consecutive = 0;
    }
  }
  if (tIdx !== token.length) return 0;
  const span = lastMatch - firstMatch + 1;
  if (span > token.length * 3 + 2) return 0;
  return 24 + Math.min(28, bonus);
}

function fuzzyScoreSpot(spot, rawQuery) {
  const clean = normalizeText(rawQuery).trim();
  if (!clean) return 1;

  const tokens = clean.split(/\s+/).filter(Boolean);
  const name = normalizeText(spot.name);
  const district = normalizeText(spot.district);
  const division = normalizeText(spot.division);
  const category = normalizeText(spot.category);
  const seasonShort = normalizeText(getSeasonShort(spot));
  const seasons = normalizeText((spot.seasons || []).join(' '));
  const bestTime = normalizeText(spot.bestTime);
  const tagline = normalizeText(spot.tagline);

  let total = 0;
  for (const token of tokens) {
    const bestFieldScore = Math.max(
      scoreTokenFuzzy(name, token, true) * 1.4,
      scoreTokenFuzzy(district, token, true) * 1.15,
      scoreTokenFuzzy(division, token, false) * 1.15,
      scoreTokenFuzzy(category, token, false) * 1.1,
      scoreTokenFuzzy(seasonShort, token, false),
      scoreTokenFuzzy(seasons, token, false),
      scoreTokenFuzzy(bestTime, token, false) * 0.85,
      scoreTokenFuzzy(tagline, token, false) * 0.75
    );
    if (bestFieldScore <= 0) return 0;
    total += bestFieldScore;
  }
  return total;
}

function fuzzyScoreAction(action, rawQuery) {
  const clean = normalizeText(rawQuery).trim();
  if (!clean) return 1;
  const tokens = clean.split(/\s+/).filter(Boolean);
  const label = normalizeText(action.label);
  const target = normalizeText(`${action.label} ${action.subtitle} ${action.keywords || ''}`);

  let total = 0;
  for (const token of tokens) {
    const s = Math.max(scoreTokenFuzzy(label, token, true), scoreTokenFuzzy(target, token, false));
    if (s <= 0) return 0;
    total += s;
  }
  return total;
}

function CommandPaletteDialog({ onClose }) {
  const {
    spots,
    viewMode,
    setViewMode,
    openSpot,
    openTripFinder,
    openPosterStudio,
    journeySpots,
    setJourneyDrawerOpen,
  } = useShowcase();
  const { isDark, toggleTheme } = useTheme();

  const [query, setQuery] = useState('');

  const labelId = useId();
  const backdropRef = useRef(null);
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const closingRef = useRef(false);

  useScrollLock(true);

  // Close first so useScrollLock releases Lenis (`resumeScroll()`), then execute scroll callback cleanly
  const closeThenRun = useCallback(
    (afterClose) => {
      onClose();
      window.setTimeout(() => {
        afterClose?.();
      }, 45);
    },
    [onClose]
  );

  const quickActions = useMemo(() => {
    const chapterActions = CHAPTERS.map((chapter) => ({
      id: `action-chapter-${chapter.id}`,
      kind: 'action',
      label: `Jump to ${chapter.number} ${chapter.title}`,
      subtitle: chapter.kicker,
      badge: `Chapter ${chapter.number}`,
      keywords: `chapter ${chapter.number} ${chapter.title} ${chapter.kicker} jump section`,
      icon: Compass,
      onSelect: () =>
        closeThenRun(() => {
          if (viewMode !== 'editorial') {
            setViewMode('editorial');
            window.setTimeout(() => scrollToTarget(`#${chapter.id}`, { offset: -148 }), 380);
          } else {
            scrollToTarget(`#${chapter.id}`, { offset: -148 });
          }
        }),
    }));

    return [
      {
        id: 'action-trip-finder',
        kind: 'action',
        label: 'Launch Smart Trip Finder',
        subtitle: '3-step interactive quiz to match your top 3 destinations',
        badge: 'Guide',
        keywords: 'find my trip quiz itinerary recommend smart finder',
        icon: Compass,
        onSelect: () => closeThenRun(() => openTripFinder()),
      },
      {
        id: 'action-poster-studio',
        kind: 'action',
        label: 'Open Bengal Poster Studio',
        subtitle: 'Create & download custom 1080×1350 or 1080×1920 editorial posters',
        badge: 'Studio',
        keywords: 'poster studio create download png story instagram print magazine editorial',
        icon: ImageIcon,
        onSelect: () => closeThenRun(() => openPosterStudio()),
      },
      {
        id: 'action-my-journey',
        kind: 'action',
        label: 'Open My Journey',
        subtitle:
          journeySpots.length > 0
            ? `Review your ${journeySpots.length}-stop itinerary, reorder stops & share link`
            : 'Build and share a custom multi-stop itinerary across Bangladesh',
        badge:
          journeySpots.length > 0
            ? `${journeySpots.length} ${journeySpots.length === 1 ? 'Stop' : 'Stops'}`
            : 'Itinerary',
        keywords: 'my journey itinerary drawer sheet saved stops route trip planner',
        icon: Route,
        onSelect: () => closeThenRun(() => setJourneyDrawerOpen(true)),
      },
      {
        id: 'action-toggle-theme',
        kind: 'action',
        label: isDark ? 'Toggle Light Mode' : 'Toggle Dark Mode',
        subtitle: isDark ? 'Switch to crisp Slate editorial light palette' : 'Switch to Midnight Atlas dark palette',
        badge: isDark ? 'Light' : 'Dark',
        keywords: 'toggle dark light mode theme midnight appearance sun moon',
        icon: isDark ? Sun : Moon,
        onSelect: () =>
          closeThenRun(() =>
            toggleTheme({ x: window.innerWidth / 2, y: Math.min(240, window.innerHeight / 3) })
          ),
      },
      {
        id: 'action-view-editorial',
        kind: 'action',
        label: 'Switch View: Editorial',
        subtitle: 'Chapter-by-chapter scrollytelling bento showcase',
        badge: viewMode === 'editorial' ? 'Active' : 'View',
        keywords: 'switch view editorial chapters bento cards',
        icon: BookOpen,
        onSelect: () =>
          closeThenRun(() => {
            setViewMode('editorial');
            scrollToTarget(`#${SECTION_IDS.showcase}`, { offset: -88 });
          }),
      },
      {
        id: 'action-view-expo',
        kind: 'action',
        label: 'Switch View: Expo Bento',
        subtitle: 'High-density bento matrix with multi-tag division & season filters',
        badge: viewMode === 'expo' ? 'Active' : 'View',
        keywords: 'switch view expo bento matrix grid',
        icon: LayoutGrid,
        onSelect: () =>
          closeThenRun(() => {
            setViewMode('expo');
            scrollToTarget(`#${SECTION_IDS.showcase}`, { offset: -88 });
          }),
      },
      {
        id: 'action-view-index',
        kind: 'action',
        label: 'Switch View: Archive Index',
        subtitle: 'Swiss 01–48 destination directory with floating cursor photo preview',
        badge: viewMode === 'index' ? 'Active' : 'View',
        keywords: 'switch view index archive table list directory',
        icon: List,
        onSelect: () =>
          closeThenRun(() => {
            setViewMode('index');
            scrollToTarget(`#${SECTION_IDS.showcase}`, { offset: -88 });
          }),
      },
      {
        id: 'action-jump-atlas',
        kind: 'action',
        label: 'Jump to Coordinate Atlas Map',
        subtitle: 'Interactive 3D relief map of all 48 GPS pins & My Journey route',
        badge: 'Atlas',
        keywords: 'jump coordinate atlas map gps pins location 3d relief',
        icon: MapIcon,
        onSelect: () => closeThenRun(() => scrollToTarget(`#${SECTION_IDS.atlas}`, { offset: -88 })),
      },
      ...chapterActions,
    ];
  }, [
    closeThenRun,
    isDark,
    journeySpots.length,
    openPosterStudio,
    openTripFinder,
    setJourneyDrawerOpen,
    setViewMode,
    toggleTheme,
    viewMode,
  ]);

  const hasQuery = query.trim().length > 0;

  const matchedActions = useMemo(() => {
    if (!hasQuery) return quickActions;
    return quickActions
      .map((action) => ({ action, score: fuzzyScoreAction(action, query) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.action);
  }, [hasQuery, query, quickActions]);

  const matchedSpots = useMemo(() => {
    if (!hasQuery) return spots;
    return spots
      .map((spot) => ({ spot, score: fuzzyScoreSpot(spot, query) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.spot);
  }, [hasQuery, query, spots]);

  // Unified flat keyboard navigation list: when typing, prioritize matching destinations first then actions;
  // when query is empty, show Quick Actions first then all 48 destinations!
  const sections = useMemo(() => {
    const actionItems = matchedActions;
    const spotItems = matchedSpots.map((spot) => ({
      id: `spot-${spot.id}`,
      kind: 'spot',
      spot,
      onSelect: () => {
        onClose();
        openSpot(spot.id);
      },
    }));

    if (hasQuery) {
      return [
        ...(spotItems.length > 0 ? [{ key: 'spots', title: `Destinations (${spotItems.length})`, items: spotItems }] : []),
        ...(actionItems.length > 0 ? [{ key: 'actions', title: `Quick Actions (${actionItems.length})`, items: actionItems }] : []),
      ];
    }

    return [
      { key: 'actions', title: 'Quick actions', items: actionItems },
      { key: 'spots', title: `All destinations (${spotItems.length})`, items: spotItems },
    ];
  }, [hasQuery, matchedActions, matchedSpots, onClose, openSpot]);

  // Controlled selection keeps the top match active whenever custom `shouldFilter={false}` results change
  const firstItemId = sections[0]?.items[0]?.id ?? '';
  const visibleItemIds = useMemo(
    () => new Set(sections.flatMap((s) => s.items.map((item) => item.id))),
    [sections]
  );
  const [selectedValue, setSelectedValue] = useState(firstItemId);
  const activeValue = visibleItemIds.has(selectedValue) ? selectedValue : firstItemId;

  // Entrance animation + auto-focus search input
  useLayoutEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    if (window.matchMedia(MEDIA.reduceMotion).matches) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power2.out' });
      gsap.fromTo(
        panelRef.current,
        { y: -12, scale: 0.98, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.26, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    });
    return () => ctx.revert();
  }, []);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      onClose();
      return;
    }

    const tl = gsap.timeline({ onComplete: onClose });
    tl.to(backdropRef.current, { opacity: 0, duration: 0.16, ease: 'power2.in' }, 0);
    tl.to(panelRef.current, { y: -8, scale: 0.985, opacity: 0, duration: 0.16, ease: 'power2.in' }, 0);
  }, [onClose]);

  // Escape key listener & restore prior focus on close
  useEffect(() => {
    const prevFocus = document.activeElement;
    const onKey = (e) => {
      if (document.querySelector('[data-presenter-legend]')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        requestClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      if (prevFocus instanceof HTMLElement && prevFocus.isConnected) {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, [requestClose]);

  return (
    <div
      data-command-palette
      className="fixed inset-0 z-[105] flex items-start justify-center px-3 pt-14 sm:px-5 sm:pt-[11vh]"
    >
      <div
        ref={backdropRef}
        onClick={requestClose}
        aria-hidden="true"
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        data-lenis-prevent
        className="modal-starting-enter relative z-10 flex max-h-[78svh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-hairline-editorial bg-[#FAF5EC] shadow-[0_28px_80px_-24px_rgba(46,36,26,0.35)] dark:bg-[#111113] dark:shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9)]"
      >
        <span id={labelId} className="sr-only">
          Spotlight Command Palette
        </span>

        <Command
          shouldFilter={false}
          loop
          value={activeValue}
          onValueChange={setSelectedValue}
          className="min-h-0 flex-1"
        >
          <CommandInput
            ref={inputRef}
            data-cmd-input
            value={query}
            onValueChange={setQuery}
            placeholder={`Search ${spots.length} destinations, districts, or commands…`}
            rightSlot={
              <div className="flex shrink-0 items-center gap-1.5">
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    aria-label="Clear query"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-line text-ink-soft hover:bg-haze dark:bg-white/10 dark:text-stone-200"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                )}
                <button
                  type="button"
                  data-cmd-close
                  onClick={requestClose}
                  aria-label="Close Spotlight Command Palette"
                  className="rounded-md border border-line bg-[#EAE0D0] px-2 py-1 font-mono text-[10px] font-medium text-mist transition-colors hover:border-haze hover:bg-[#E2D6C3] hover:text-ink dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:text-white"
                >
                  ESC
                </button>
              </div>
            }
          />

          <CommandList data-lenis-prevent className="min-h-0 flex-1">
            {sections.length === 0 ? (
              <CommandEmpty className="py-12">
                <p className="font-display text-base font-semibold text-ink dark:text-stone-100">
                  No destinations or commands match “{query.trim()}”
                </p>
                <p className="mt-1 text-xs text-mist">
                  Try a destination name, division (e.g., Sylhet), season (e.g., Winter), or “Poster Studio”.
                </p>
              </CommandEmpty>
            ) : (
              sections.map((section) => (
                <CommandGroup key={section.key} heading={section.title}>
                  {section.items.map((item) => {
                    if (item.kind === 'action') {
                      const Icon = item.icon;
                      return (
                        <CommandItem
                          key={item.id}
                          value={item.id}
                          data-cmd-item={item.id}
                          onSelect={item.onSelect}
                          className="group py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-[#EAE0D0] text-ink transition-colors group-data-[selected=true]:border-white/20 group-data-[selected=true]:bg-white/15 group-data-[selected=true]:text-inherit dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-200 dark:group-data-[selected=true]:border-black/15 dark:group-data-[selected=true]:bg-black/10">
                              <Icon className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{item.label}</p>
                              <p className="truncate text-xs opacity-65">{item.subtitle}</p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {item.badge && (
                              <span className="rounded-md border border-line bg-[#EAE0D0] px-2 py-0.5 font-mono text-[10px] font-medium text-mist group-data-[selected=true]:border-current/25 group-data-[selected=true]:bg-transparent group-data-[selected=true]:text-inherit dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300">
                                {item.badge}
                              </span>
                            )}
                            <ArrowRight
                              className="h-3.5 w-3.5 opacity-40 group-data-[selected=true]:opacity-100"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          </div>
                        </CommandItem>
                      );
                    }

                    const { spot } = item;
                    return (
                      <CommandItem
                        key={item.id}
                        value={item.id}
                        data-cmd-item={item.id}
                        data-cmd-spot={spot.id}
                        onSelect={item.onSelect}
                        className="group py-2"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={getImageSrc(spot.images.cover, 'thumb')}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            onError={(e) => handleImageFallback(e, spot.images.cover)}
                            className="h-10 w-12 shrink-0 rounded-lg bg-line object-cover"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-semibold">{spot.name}</p>
                              <span className="shrink-0 rounded-md border border-line bg-[#EAE0D0] px-1.5 py-0.5 text-[10px] font-medium text-ink-soft group-data-[selected=true]:border-current/25 group-data-[selected=true]:bg-transparent group-data-[selected=true]:text-inherit dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300">
                                {spot.category}
                              </span>
                            </div>
                            <p className="truncate text-xs opacity-65">
                              {spot.district}, {spot.division} · {getSeasonShort(spot)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="hidden sm:inline-flex">
                            <LiveWeatherPill
                              spot={spot}
                              variant="expo"
                              className="!border-line !bg-[#EAE0D0] !text-ink group-data-[selected=true]:!border-current/25 group-data-[selected=true]:!bg-transparent group-data-[selected=true]:!text-inherit dark:!border-white/10 dark:!bg-white/[0.08] dark:!text-stone-100"
                            />
                          </span>
                          <CornerDownLeft
                            className="h-3.5 w-3.5 opacity-35 group-data-[selected=true]:opacity-100"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        </div>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ))
            )}
          </CommandList>

          {/* Bottom Keyboard Legend Footer */}
          <div className="flex shrink-0 items-center justify-between border-t border-line bg-[#EAE0D0]/55 px-4 py-2.5 text-[11px] text-mist sm:px-5 dark:border-white/[0.08] dark:bg-white/[0.02]">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-line bg-[#FAF5EC] px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink dark:border-white/10 dark:bg-white/10 dark:text-stone-200">
                  ↑↓
                </kbd>
                <span>Navigate</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-line bg-[#FAF5EC] px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink dark:border-white/10 dark:bg-white/10 dark:text-stone-200">
                  ↵
                </kbd>
                <span>Select</span>
              </span>
              <span className="hidden items-center gap-1 sm:inline-flex">
                <kbd className="rounded border border-line bg-[#FAF5EC] px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink dark:border-white/10 dark:bg-white/10 dark:text-stone-200">
                  ESC
                </kbd>
                <span>Close</span>
              </span>
            </div>
            <span className="font-mono text-[10px] font-medium tabular-nums">
              {spots.length} places indexed
            </span>
          </div>
        </Command>
      </div>
    </div>
  );
}

/**
 * Global `Ctrl + K` / `Cmd + K` Spotlight Command Palette (`z-[105]`).
 */
export function CommandPalette() {
  const { commandPaletteOpen, closeCommandPalette } = useShowcase();

  if (!commandPaletteOpen) return null;
  return createPortal(<CommandPaletteDialog onClose={closeCommandPalette} />, document.body);
}
