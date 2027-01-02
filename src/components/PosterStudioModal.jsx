import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Compass,
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Type,
  X,
} from 'lucide-react';
import { useLiveWeather, useScrollLock, useShowcase } from '@hooks';
import { gsap, MEDIA } from '@animations';
import { getImageSrc, getSpotImages, handleImageFallback } from '@utils';
import {
  exportPosterPngBlob,
  loadPosterPhoto,
  POSTER_RATIOS,
  POSTER_TEMPLATES,
  renderPosterToCanvas,
} from '../utils/posterRenderer.js';

function StudioToggle({ icon: Icon, label, checked, onChange, testId }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      data-poster-toggle={testId}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
        checked
          ? 'border-emerald-500/40 bg-emerald-500/[0.08] text-ink dark:border-emerald-400/35 dark:bg-emerald-400/[0.09] dark:text-slate-100'
          : 'border-line bg-[#EAE0D0]/80 text-ink-soft hover:border-haze hover:bg-[#E2D6C3] dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400 dark:hover:border-white/20'
      }`}
    >
      <span className="inline-flex items-center gap-2 text-xs font-semibold">
        <Icon
          className={`h-3.5 w-3.5 ${
            checked ? 'text-emerald-600 dark:text-emerald-400' : 'text-mist dark:text-slate-500'
          }`}
          strokeWidth={2}
          aria-hidden="true"
        />
        <span>{label}</span>
      </span>

      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-line dark:bg-white/15'
        }`}
      >
        <span
          className={`h-3.5 w-3.5 rounded-full bg-[#FAF5EC] shadow-sm transition-transform dark:bg-[#090c12] ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

function PosterStudioDialog({ initialSpotId, onClose }) {
  const { spots } = useShowcase();

  const initialSpot = useMemo(() => {
    if (initialSpotId) {
      const found = spots.find((s) => s.id === initialSpotId);
      if (found) return found;
    }
    return spots[0] ?? null;
  }, [spots, initialSpotId]);

  const [selectedSpotId, setSelectedSpotId] = useState(() => initialSpot?.id ?? '');
  const [photoIndex, setPhotoIndex] = useState(0);
  const [template, setTemplate] = useState('swiss');
  const [ratio, setRatio] = useState('post');
  const [showCoords, setShowCoords] = useState(true);
  const [showWeather, setShowWeather] = useState(true);
  const [filmGrain, setFilmGrain] = useState(true);
  const [showStamp, setShowStamp] = useState(true);
  const [caption, setCaption] = useState('');

  const [loadedPhoto, setLoadedPhoto] = useState({ url: null, img: null, corsSafe: true });
  const [photoLoading, setPhotoLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [exportNote, setExportNote] = useState('');

  const titleId = useId();
  const backdropRef = useRef(null);
  const panelRef = useRef(null);
  const canvasRef = useRef(null);
  const confirmRef = useRef(null);
  const closingRef = useRef(false);
  const downloadedTimerRef = useRef(null);

  useScrollLock(true);

  const selectedSpot = useMemo(
    () => spots.find((s) => s.id === selectedSpotId) ?? spots[0] ?? null,
    [spots, selectedSpotId]
  );

  const selectedSpotIdx = useMemo(
    () => Math.max(0, spots.findIndex((s) => s.id === selectedSpot?.id)),
    [spots, selectedSpot]
  );

  const galleryImages = useMemo(() => (selectedSpot ? getSpotImages(selectedSpot) : []), [selectedSpot]);
  const activePhotoUrl = galleryImages[photoIndex] ?? galleryImages[0] ?? null;

  const { weather } = useLiveWeather(selectedSpot);

  const handleSelectSpot = useCallback((nextId) => {
    setSelectedSpotId(nextId);
    setPhotoIndex(0);
    setExportNote('');
  }, []);

  const stepSpot = useCallback(
    (delta) => {
      if (spots.length === 0) return;
      const nextIdx = (selectedSpotIdx + delta + spots.length) % spots.length;
      handleSelectSpot(spots[nextIdx].id);
    },
    [spots, selectedSpotIdx, handleSelectSpot]
  );

  // Load selected photograph cleanly with CORS priority
  useEffect(() => {
    if (!activePhotoUrl) return undefined;
    let cancelled = false;
    const rafStart = window.requestAnimationFrame(() => {
      if (!cancelled) setPhotoLoading(true);
    });

    loadPosterPhoto(activePhotoUrl, true).then((result) => {
      if (cancelled) return;
      setLoadedPhoto({ url: activePhotoUrl, img: result.img, corsSafe: result.corsSafe });
      setPhotoLoading(false);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafStart);
    };
  }, [activePhotoUrl]);

  // Live canvas redraw whenever any poster control or image/weather state updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedSpot) return undefined;

    let cancelled = false;
    const draw = () => {
      if (cancelled || !canvasRef.current) return;
      renderPosterToCanvas(canvasRef.current, {
        spot: selectedSpot,
        img: loadedPhoto.url === activePhotoUrl ? loadedPhoto.img : null,
        template,
        ratio,
        weather,
        showCoords,
        showWeather,
        filmGrain,
        showStamp,
        caption,
      });
    };

    draw();

    // Redraw once web fonts settle so typography matches export 1:1
    if (document.fonts?.ready) {
      document.fonts.ready.then(draw).catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [
    selectedSpot,
    loadedPhoto,
    activePhotoUrl,
    template,
    ratio,
    weather,
    showCoords,
    showWeather,
    filmGrain,
    showStamp,
    caption,
  ]);

  // Smooth GSAP modal entrance
  useLayoutEffect(() => {
    const backdrop = backdropRef.current;
    const panel = panelRef.current;
    if (!backdrop || !panel) return undefined;

    if (window.matchMedia(MEDIA.reduceMotion).matches) {
      gsap.set([backdrop, panel], { opacity: 1, y: 0, scale: 1 });
      return undefined;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.28, ease: 'power2.out' });
      gsap.fromTo(
        panel,
        { opacity: 0, y: 16, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.45,
          ease: 'power4.out',
          clearProps: 'transform,opacity',
        }
      );
      const staggerEls = panel.querySelectorAll('[data-poster-stagger]');
      if (staggerEls.length > 0) {
        gsap.fromTo(
          staggerEls,
          { y: 12, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.45,
            stagger: 0.04,
            delay: 0.08,
            ease: 'expo.out',
            clearProps: 'transform,opacity',
          }
        );
      }
    });

    return () => ctx.revert();
  }, []);

  const handleAnimatedClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;

    const backdrop = backdropRef.current;
    const panel = panelRef.current;
    if (!backdrop || !panel || window.matchMedia(MEDIA.reduceMotion).matches) {
      onClose();
      return;
    }

    gsap.to(panel, { opacity: 0, y: 14, scale: 0.97, duration: 0.2, ease: 'power2.in' });
    gsap.to(backdrop, { opacity: 0, duration: 0.22, ease: 'power2.in', onComplete: onClose });
  }, [onClose]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (document.querySelector('[data-command-palette]')) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleAnimatedClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [handleAnimatedClose]);

  useEffect(
    () => () => {
      if (downloadedTimerRef.current) window.clearTimeout(downloadedTimerRef.current);
    },
    []
  );

  const handleDownload = useCallback(async () => {
    if (!selectedSpot || exporting) return;
    setExporting(true);
    setExportNote('');

    try {
      const { blob, usedFallbackBackdrop } = await exportPosterPngBlob({
        spot: selectedSpot,
        img: loadedPhoto.url === activePhotoUrl ? loadedPhoto.img : null,
        corsSafe: loadedPhoto.corsSafe,
        template,
        ratio,
        weather,
        showCoords,
        showWeather,
        filmGrain,
        showStamp,
        caption,
      });

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `discover-bangladesh-${selectedSpot.id}-${template}-${ratio}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

      setDownloaded(true);
      if (usedFallbackBackdrop) {
        setExportNote('Source host restricted direct export — rendered with Bengal topographic backdrop.');
      }

      if (confirmRef.current && !window.matchMedia(MEDIA.reduceMotion).matches) {
        gsap.fromTo(
          confirmRef.current,
          { scale: 0.94, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.6)', clearProps: 'transform,opacity' }
        );
      }

      if (downloadedTimerRef.current) window.clearTimeout(downloadedTimerRef.current);
      downloadedTimerRef.current = window.setTimeout(() => {
        setDownloaded(false);
      }, 3200);
    } catch {
      setExportNote('Could not generate PNG on this browser. Please try another photo.');
    } finally {
      setExporting(false);
    }
  }, [
    selectedSpot,
    exporting,
    loadedPhoto,
    activePhotoUrl,
    template,
    ratio,
    weather,
    showCoords,
    showWeather,
    filmGrain,
    showStamp,
    caption,
  ]);

  const ratioSpec = POSTER_RATIOS[ratio] ?? POSTER_RATIOS.post;

  return createPortal(
    <div
      data-poster-studio
      data-poster-studio-modal
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[103] flex items-center justify-center p-2.5 sm:p-5 lg:p-8"
    >
      {/* [Graphic #18] Deep obsidian optical dimmer (no heavy blur) */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        onClick={handleAnimatedClose}
        className="absolute inset-0 bg-black/72"
      />

      {/* Split Workspace Panel */}
      <div
        ref={panelRef}
        className="dark-top-rim relative flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-line bg-canvas dark:border-white/[0.1] dark:bg-[#090A0C] dark:ring-1 dark:ring-inset dark:ring-white/10"
      >
        {/* Top Studio Bar */}
        <div
          data-poster-stagger
          className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-[#FAF5EC] px-4 py-3 dark:border-white/[0.09] dark:bg-[#111113] sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas text-ink dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-100">
              <Layers className="h-4 w-4" strokeWidth={1.25} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="truncate font-display text-sm font-bold tracking-tight text-ink dark:text-slate-50 sm:text-base"
              >
                Bengal Poster Studio
              </h2>
              <p className="hidden font-mono text-[10px] tracking-[0.14em] text-mist uppercase sm:block">
                Editorial Canvas Engine · {ratioSpec.dimsLabel} PNG
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-line bg-canvas px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.14em] text-ink-soft uppercase tabular-nums dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300 md:inline-flex">
              {String(selectedSpotIdx + 1).padStart(2, '0')} / {spots.length}
            </span>
            <button
              type="button"
              data-poster-close
              onClick={handleAnimatedClose}
              aria-label="Close Bengal Poster Studio"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-[#EAE0D0] text-ink transition-colors hover:border-haze hover:bg-[#E2D6C3] active:scale-95 dark:border-white/12 dark:bg-white/[0.06] dark:text-slate-100 dark:hover:bg-white/12"
            >
              <X className="h-4 w-4" strokeWidth={1.25} />
            </button>
          </div>
        </div>

        {/* Body: Split Workspace (Live Preview Left/Top, Controls Right/Bottom) */}
        <div
          className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1.08fr)_minmax(340px,0.92fr)] lg:overflow-hidden"
          data-lenis-prevent
        >
          {/* Left / Top — Live Poster Canvas Stage */}
          <div
            data-poster-stagger
            className="relative flex flex-col items-center justify-center border-b border-line bg-[#ece9e2] p-4 dark:border-white/[0.09] dark:bg-[#060607] sm:p-6 lg:border-r lg:border-b-0 lg:p-8"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 1px 1px, rgba(120, 113, 108, 0.25) 1px, transparent 0)',
                backgroundSize: '20px 20px',
              }}
            />

            <div className="relative z-10 flex w-full flex-col items-center justify-center">
              <div
                className={`relative overflow-hidden rounded-xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] ring-1 ring-black/10 transition-[max-height] duration-300 dark:ring-white/15 ${
                  ratio === 'story'
                    ? 'aspect-[9/16] max-h-[46vh] sm:max-h-[54vh] lg:max-h-[70vh]'
                    : 'aspect-[4/5] max-h-[46vh] sm:max-h-[54vh] lg:max-h-[70vh]'
                }`}
              >
                <canvas
                  ref={canvasRef}
                  data-poster-canvas
                  className="block h-full w-full object-contain"
                />
                {photoLoading && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-[2px]">
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/70 px-3 py-1.5 font-mono text-[11px] font-semibold text-white">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                      Loading photo…
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.14em] text-ink-soft uppercase tabular-nums dark:text-slate-400">
                <span>Live Preview</span>
                <span aria-hidden="true">·</span>
                <span>{POSTER_TEMPLATES.find((t) => t.id === template)?.name}</span>
                <span aria-hidden="true">·</span>
                <span>{ratioSpec.dimsLabel}</span>
              </div>
            </div>
          </div>

          {/* Right / Bottom — Tactile Controls Panel */}
          <div
            data-poster-stagger
            className="flex flex-col gap-5 bg-canvas p-4 pb-6 dark:bg-[#0A0A0B] sm:p-6 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
            data-lenis-prevent
          >
            {/* 1. Destination & Photo Picker */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="poster-spot-select"
                  className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.18em] text-mist uppercase"
                >
                  <MapPin className="h-3.5 w-3.5 text-ink dark:text-slate-200" strokeWidth={2} />
                  Destination ({spots.length})
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => stepSpot(-1)}
                    aria-label="Previous destination"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-[#EAE0D0] text-ink transition hover:border-haze hover:bg-[#E2D6C3] active:scale-95 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepSpot(1)}
                    aria-label="Next destination"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-[#EAE0D0] text-ink transition hover:border-haze hover:bg-[#E2D6C3] active:scale-95 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <select
                id="poster-spot-select"
                data-poster-spot-select
                value={selectedSpot?.id ?? ''}
                onChange={(e) => handleSelectSpot(e.target.value)}
                className="mt-2 w-full rounded-2xl border border-line bg-[#EAE0D0] px-3.5 py-2.5 text-sm font-semibold text-ink outline-none transition focus:border-emerald-500 dark:border-white/12 dark:bg-[#111113] dark:text-slate-100"
              >
                {spots.map((s, idx) => (
                  <option key={s.id} value={s.id}>
                    {String(idx + 1).padStart(2, '0')} · {s.name} ({s.division})
                  </option>
                ))}
              </select>

              {/* 4 Gallery Photo Thumbnails */}
              <div className="mt-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] text-mist uppercase">
                  <ImageIcon className="h-3 w-3" strokeWidth={2} />
                  Photo Frame
                </p>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {galleryImages.map((imgUrl, idx) => {
                    const active = idx === photoIndex;
                    return (
                      <button
                        key={`${selectedSpot?.id}-thumb-${idx}`}
                        type="button"
                        data-poster-photo-btn={idx}
                        onClick={() => setPhotoIndex(idx)}
                        aria-label={`Use photo ${idx + 1}`}
                        aria-pressed={active}
                        className={`group relative aspect-[4/3] overflow-hidden rounded-xl border-2 transition ${
                          active
                            ? 'border-emerald-500 shadow-md dark:border-emerald-400'
                            : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={getImageSrc(imgUrl, 'thumb')}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          onError={(e) => handleImageFallback(e, imgUrl)}
                          className="h-full w-full object-cover"
                        />
                        {active && (
                          <span className="absolute right-1 bottom-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 2. 3 Signature Editorial Templates */}
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.18em] text-mist uppercase">
                <Layers className="h-3.5 w-3.5 text-ink dark:text-slate-200" strokeWidth={2} />
                Editorial Template
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {POSTER_TEMPLATES.map((tpl) => {
                  const active = template === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      data-poster-template={tpl.id}
                      aria-pressed={active}
                      onClick={() => setTemplate(tpl.id)}
                      className={`flex flex-col rounded-2xl border p-2.5 text-left transition active:scale-[0.98] ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/[0.08] shadow-sm dark:border-emerald-400 dark:bg-emerald-400/12'
                          : 'border-line bg-[#EAE0D0]/65 hover:border-haze hover:bg-[#EAE0D0] dark:border-white/10 dark:bg-[#111113] dark:hover:border-white/25'
                      }`}
                    >
                      <span
                        className={`text-xs font-bold ${
                          active ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink dark:text-slate-100'
                        }`}
                      >
                        {tpl.name}
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-mist dark:text-slate-400">
                        {tpl.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Aspect Ratio Segmented Toggle */}
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-mist uppercase">Aspect Ratio</p>
              <div className="mt-2 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-[#EAE0D0] p-1 dark:border-white/10 dark:bg-[#111113]">
                {Object.values(POSTER_RATIOS).map((spec) => {
                  const active = ratio === spec.id;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      data-poster-ratio={spec.id}
                      aria-pressed={active}
                      onClick={() => setRatio(spec.id)}
                      className={`flex flex-col items-center justify-center rounded-xl px-3 py-2 text-center transition ${
                        active
                          ? 'bg-ink text-white shadow-sm dark:bg-white dark:text-[#040507]'
                          : 'text-ink-soft hover:text-ink dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      <span className="text-xs font-bold">
                        {spec.label} ({spec.ratioLabel})
                      </span>
                      <span
                        className={`font-mono text-[10px] ${
                          active ? 'opacity-80' : 'opacity-65'
                        }`}
                      >
                        {spec.dimsLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Toggles & Custom 1-Line Caption */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold tracking-[0.18em] text-mist uppercase">
                Details &amp; Texture
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <StudioToggle
                  icon={MapPin}
                  label="GPS Coords"
                  checked={showCoords}
                  onChange={setShowCoords}
                  testId="coords"
                />
                <StudioToggle
                  icon={CloudSun}
                  label="Live Weather"
                  checked={showWeather}
                  onChange={setShowWeather}
                  testId="weather"
                />
                <StudioToggle
                  icon={Film}
                  label="Film Grain"
                  checked={filmGrain}
                  onChange={setFilmGrain}
                  testId="grain"
                />
                <StudioToggle
                  icon={Compass}
                  label="Archival Stamp"
                  checked={showStamp}
                  onChange={setShowStamp}
                  testId="stamp"
                />
              </div>

              <div className="pt-1">
                <label
                  htmlFor="poster-caption-input"
                  className="flex items-center justify-between text-[11px] font-semibold tracking-[0.16em] text-mist uppercase"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Type className="h-3.5 w-3.5 text-ink dark:text-slate-200" strokeWidth={2} />
                    Custom Travel Note
                  </span>
                  <span className="font-mono text-[10px] tabular-nums">{caption.length}/48</span>
                </label>
                <input
                  id="poster-caption-input"
                  data-poster-caption
                  type="text"
                  maxLength={48}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Winter 2026 · Chattogram"
                  className="mt-1.5 w-full rounded-2xl border border-line bg-[#EAE0D0] px-3.5 py-2.5 text-sm text-ink placeholder:text-mist/70 outline-none transition focus:border-emerald-500 dark:border-white/12 dark:bg-[#111113] dark:text-slate-100 dark:placeholder:text-slate-500"
                />
              </div>
            </div>

            {/* 5. High-Res PNG Export CTA */}
            <div className="mt-auto pt-2">
              <button
                type="button"
                data-poster-download
                disabled={exporting || !selectedSpot}
                onClick={handleDownload}
                className={`flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold shadow-lg transition active:scale-[0.98] disabled:opacity-60 ${
                  downloaded
                    ? 'bg-emerald-600 text-white shadow-emerald-600/25 dark:bg-emerald-400 dark:text-[#040507]'
                    : 'bg-ink text-[#FAF5EC] hover:bg-[#312922] dark:bg-stone-100 dark:text-[#0A0A0B] dark:hover:bg-stone-200'
                }`}
              >
                {exporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Rendering {ratioSpec.dimsLabel} PNG…</span>
                  </>
                ) : downloaded ? (
                  <span ref={confirmRef} data-poster-downloaded className="inline-flex items-center gap-1.5">
                    <Check className="h-4 w-4" strokeWidth={2.6} />
                    <span>Downloaded ✓</span>
                  </span>
                ) : (
                  <>
                    <Download className="h-4 w-4" strokeWidth={2.2} />
                    <span>Download High-Res PNG ({ratioSpec.dimsLabel})</span>
                  </>
                )}
              </button>

              {exportNote && (
                <p className="mt-2 text-center text-[11px] leading-snug text-amber-700 dark:text-amber-300">
                  {exportNote}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function PosterStudioModal() {
  const { posterStudioOpen, posterStudioSpotId, closePosterStudio } = useShowcase();
  if (!posterStudioOpen) return null;
  return <PosterStudioDialog initialSpotId={posterStudioSpotId} onClose={closePosterStudio} />;
}
