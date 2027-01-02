import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CloudFog, CloudRain, EyeOff, Sun, Wind } from 'lucide-react';
import { useTheme } from '@hooks';
import { MEDIA } from '@animations';
import { getBangladeshMonth } from '@utils';

const SESSION_OVERRIDE_KEY = 'discover-bd-atmosphere-override-v1';
const SESSION_WEATHER_KEY = 'discover-bd-atmosphere-weather-v1';
const WEATHER_TTL_MS = 30 * 60 * 1000;
const FETCH_TIMEOUT_MS = 6000;
const MAX_PARTICLES = 32;
const MAX_DPR = 1.5;

// Dhaka (23.8103, 90.4125) & Chattogram (22.3569, 91.7832) lightweight live weather endpoint
const OPEN_METEO_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=23.8103,22.3569&longitude=90.4125,91.7832&current_weather=true';

const ATMOSPHERE_CYCLE = ['auto', 'winter', 'monsoon', 'spring', 'autumn', 'summer', 'off'];

const SEASON_META = {
  winter: {
    id: 'winter',
    bn: 'শীত',
    en: 'Winter',
    icon: CloudFog,
    count: 28,
  },
  monsoon: {
    id: 'monsoon',
    bn: 'বর্ষা',
    en: 'Monsoon',
    icon: CloudRain,
    count: 32,
  },
  spring: {
    id: 'spring',
    bn: 'বসন্ত',
    en: 'Spring',
    icon: Sun,
    count: 26,
  },
  autumn: {
    id: 'autumn',
    bn: 'শরৎ',
    en: 'Autumn',
    icon: Wind,
    count: 24,
  },
  summer: {
    id: 'summer',
    bn: 'গ্রীষ্ম',
    en: 'Summer',
    icon: Sun,
    count: 24,
  },
  off: {
    id: 'off',
    bn: 'Off',
    en: 'Off',
    icon: EyeOff,
    count: 0,
  },
};

function isRainCode(code) {
  if (!Number.isFinite(code)) return false;
  return (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82) ||
    (code >= 95 && code <= 99)
  );
}

function isMistCode(code) {
  return code === 45 || code === 48;
}

function detectCalendarSeason(monthIdx) {
  // 0=Jan .. 11=Dec in Asia/Dhaka
  if (monthIdx === 11 || monthIdx === 0 || monthIdx === 1) return 'winter';
  if (monthIdx === 2 || monthIdx === 3) return 'spring';
  if (monthIdx === 5 || monthIdx === 6 || monthIdx === 7) return 'monsoon';
  if (monthIdx === 8 || monthIdx === 9) return 'autumn';
  return 'summer'; // May (4) & Nov (10) warm sunlit dust shimmer
}

function resolveAutoSeason(liveWeather) {
  const monthIdx = getBangladeshMonth();
  const codes = Array.isArray(liveWeather?.codes) ? liveWeather.codes : [];

  if (codes.some(isRainCode)) return 'monsoon';
  if (codes.some(isMistCode) && (monthIdx === 10 || monthIdx === 11 || monthIdx <= 1)) {
    return 'winter';
  }
  return detectCalendarSeason(monthIdx);
}

// --- Lightweight module-level store (zero app-wide React Context re-renders) ---
const storeListeners = new Set();

function readStoredMode() {
  if (typeof window === 'undefined' || !window.sessionStorage) return 'auto';
  try {
    const raw = window.sessionStorage.getItem(SESSION_OVERRIDE_KEY);
    if (raw && ATMOSPHERE_CYCLE.includes(raw)) return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'auto';
}

function readStoredWeather() {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_WEATHER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.expiresAt === 'number' && parsed.expiresAt > Date.now() && Array.isArray(parsed.codes)) {
      return parsed;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

let currentMode = readStoredMode();
let liveWeatherSnapshot = readStoredWeather();
let weatherFetchStarted = false;
let snapshotCache = buildSnapshot();

function buildSnapshot() {
  const autoSeason = resolveAutoSeason(liveWeatherSnapshot);
  const activeSeason = currentMode === 'auto' ? autoSeason : currentMode;
  return {
    mode: currentMode,
    activeSeason,
    isAuto: currentMode === 'auto',
    hasLiveWeather: Boolean(liveWeatherSnapshot?.codes?.length),
  };
}

function emitStoreChange() {
  snapshotCache = buildSnapshot();
  storeListeners.forEach((fn) => fn());
}

function subscribeAtmosphere(listener) {
  storeListeners.add(listener);
  return () => storeListeners.delete(listener);
}

function getAtmosphereSnapshot() {
  return snapshotCache;
}

function cycleAtmosphereMode() {
  const idx = ATMOSPHERE_CYCLE.indexOf(currentMode);
  const next = ATMOSPHERE_CYCLE[(idx + 1) % ATMOSPHERE_CYCLE.length];
  currentMode = next;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (next === 'auto') window.sessionStorage.removeItem(SESSION_OVERRIDE_KEY);
      else window.sessionStorage.setItem(SESSION_OVERRIDE_KEY, next);
    }
  } catch {
    // Ignore quota errors
  }
  emitStoreChange();
  return next;
}

function ensureLiveBangladeshWeather(signal) {
  if (weatherFetchStarted || liveWeatherSnapshot) return;
  weatherFetchStarted = true;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onParentAbort = () => controller?.abort();
  signal?.addEventListener('abort', onParentAbort, { once: true });

  const timeoutId =
    controller && typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
      : null;

  fetch(OPEN_METEO_URL, controller ? { signal: controller.signal } : undefined)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data) return;
      const list = Array.isArray(data) ? data : [data];
      const codes = list
        .map((item) => item?.current_weather?.weathercode)
        .filter((code) => Number.isFinite(code));
      if (codes.length === 0) return;

      const nextWeather = {
        codes,
        expiresAt: Date.now() + WEATHER_TTL_MS,
      };
      liveWeatherSnapshot = nextWeather;
      try {
        window.sessionStorage?.setItem(SESSION_WEATHER_KEY, JSON.stringify(nextWeather));
      } catch {
        // Ignore storage errors
      }
      emitStoreChange();
    })
    .catch((err) => {
      if (err?.name === 'AbortError' || controller?.signal.aborted) {
        weatherFetchStarted = false;
      }
      // Graceful offline fallback: calendar season remains active silently
    })
    .finally(() => {
      if (timeoutId) window.clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onParentAbort);
    });
}

// --- Offscreen pre-baked soft bokeh sprite for GPU-fast zero-filter mist/motes ---
function createSoftSprite(rgb) {
  const size = 32;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = off.getContext('2d');
  if (c) {
    const grad = c.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, `rgba(${rgb}, 1)`);
    grad.addColorStop(0.45, `rgba(${rgb}, 0.48)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = grad;
    c.fillRect(0, 0, size, size);
  }
  return off;
}

function getPaletteRGB(season, isDark) {
  if (season === 'winter') {
    return isDark ? '220, 228, 238' : '96, 108, 122';
  }
  if (season === 'monsoon') {
    return isDark ? '194, 214, 230' : '74, 96, 114';
  }
  if (season === 'spring') {
    return isDark ? '244, 212, 146' : '168, 122, 46';
  }
  if (season === 'autumn') {
    return isDark ? '244, 240, 232' : '122, 112, 100';
  }
  // summer / late autumn warm sunlit dust shimmer
  return isDark ? '240, 216, 174' : '158, 118, 68';
}

function spawnParticle(season, w, h, scatterY = true) {
  const depth = 0.45 + Math.random() * 0.55; // 0.45 (far) .. 1.0 (near)
  const y = scatterY ? Math.random() * h : -24 - Math.random() * 40;
  const x = Math.random() * w;
  const phase = Math.random() * Math.PI * 2;

  if (season === 'monsoon') {
    return {
      x,
      y,
      depth,
      phase,
      len: 16 + depth * 20,
      vx: -36 - depth * 26,
      vy: 230 + depth * 170,
      alpha: 0.18 + depth * 0.14,
      size: 0.75 + depth * 0.35,
    };
  }

  if (season === 'winter') {
    return {
      x,
      y,
      depth,
      phase,
      vx: 6 + depth * 9,
      vy: 4 + depth * 7,
      alpha: 0.18 + depth * 0.14,
      size: 4 + depth * 9.5, // soft mist / dew micro-orb diameter
      swayAmp: 0.35 + Math.random() * 0.45,
      swayFreq: 0.4 + Math.random() * 0.35,
    };
  }

  if (season === 'spring') {
    return {
      x,
      y,
      depth,
      phase,
      vx: 8 + depth * 11,
      vy: -5 - depth * 7, // gentle warm buoyant pollen rise
      alpha: 0.19 + depth * 0.13,
      size: 3.5 + depth * 6.5,
      swayAmp: 0.6 + Math.random() * 0.5,
      swayFreq: 0.65 + Math.random() * 0.45,
    };
  }

  if (season === 'autumn') {
    return {
      x,
      y,
      depth,
      phase,
      vx: 13 + depth * 14,
      vy: 3 + depth * 6,
      alpha: 0.18 + depth * 0.14,
      size: 6 + depth * 7, // delicate airy Kashful wisp length
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.55,
      swayFreq: 0.5 + Math.random() * 0.4,
    };
  }

  // summer: warm sunlit dust shimmer
  return {
    x,
    y,
    depth,
    phase,
    vx: 4 + depth * 6,
    vy: -2 + (Math.random() - 0.5) * 5,
    alpha: 0.18 + depth * 0.13,
    size: 3 + depth * 5.5,
    swayAmp: 0.4 + Math.random() * 0.35,
    swayFreq: 0.55 + Math.random() * 0.45,
  };
}

/**
 * Editorial GPU-accelerated Bangladesh Live Weather & Six Seasons Atmospheric Overlay.
 * - Single `<canvas>` (`fixed inset-0 pointer-events-none z-20`, DPR <= 1.5, max 32 particles).
 * - Hides during `SeamlessIntro` (`!introComplete`), pauses on `document.hidden`, and honors reduced motion.
 */
export function SeasonalAtmosphere({ introComplete = true }) {
  const { isDark } = useTheme();
  const { activeSeason } = useSyncExternalStore(
    subscribeAtmosphere,
    getAtmosphereSnapshot,
    getAtmosphereSnapshot
  );

  const canvasRef = useRef(null);
  const [reduceMotion, setReduceMotion] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(MEDIA.reduceMotion).matches : false
  );

  // Sync prefers-reduced-motion dynamically
  useEffect(() => {
    const mq = window.matchMedia(MEDIA.reduceMotion);
    const onChange = (e) => setReduceMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Fetch lightweight Open-Meteo Bangladesh weather once per 30-min session
  useEffect(() => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    ensureLiveBangladeshWeather(controller?.signal);
    return () => controller?.abort();
  }, []);

  const isActive = introComplete && !reduceMotion && activeSeason !== 'off';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    if (!isActive) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return undefined;
    }

    const meta = SEASON_META[activeSeason] ?? SEASON_META.winter;
    const particleCount = Math.min(MAX_PARTICLES, meta.count);
    const rgb = getPaletteRGB(activeSeason, isDark);
    const sprite = activeSeason === 'monsoon' || activeSeason === 'autumn' ? null : createSoftSprite(rgb);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles = Array.from({ length: particleCount }, () =>
      spawnParticle(activeSeason, width, height, true)
    );

    let rafId = 0;
    let prevTs = performance.now();
    let elapsed = 0;

    const drawFrame = (now) => {
      rafId = 0;
      if (document.hidden) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000));
      prevTs = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      if (activeSeason === 'monsoon') {
        ctx.lineCap = 'round';
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          if (p.y > height + 40 || p.x < -40) {
            const next = spawnParticle('monsoon', width, height, false);
            p.x = next.x + 60;
            p.y = next.y;
          }

          ctx.strokeStyle = `rgba(${rgb}, ${p.alpha.toFixed(3)})`;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.len * 0.17, p.y + p.len);
          ctx.stroke();
        }
      } else if (activeSeason === 'autumn') {
        ctx.lineCap = 'round';
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          p.x += (p.vx + Math.sin(elapsed * p.swayFreq + p.phase) * 5) * dt;
          p.y += (p.vy + Math.cos(elapsed * (p.swayFreq * 0.8) + p.phase) * 4) * dt;
          p.angle += p.spin * dt;

          if (p.x > width + 32) p.x = -24;
          if (p.y > height + 32) p.y = -20;
          if (p.y < -32) p.y = height + 20;

          const shimmer = 0.78 + 0.22 * Math.sin(elapsed * 0.9 + p.phase);
          const a = p.alpha * shimmer;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.strokeStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(-p.size * 0.5, 0);
          ctx.quadraticCurveTo(0, -p.size * 0.28, p.size * 0.5, 0);
          ctx.stroke();
          ctx.strokeStyle = `rgba(${rgb}, ${(a * 0.55).toFixed(3)})`;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(-p.size * 0.25, -1);
          ctx.lineTo(p.size * 0.2, 2.2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (sprite) {
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          const waveX = Math.sin(elapsed * p.swayFreq + p.phase) * (p.swayAmp || 0.4) * 8;
          const waveY = Math.cos(elapsed * (p.swayFreq * 0.75) + p.phase) * (p.swayAmp || 0.4) * 5;
          p.x += (p.vx + waveX) * dt;
          p.y += (p.vy + waveY) * dt;

          if (p.x > width + 24) p.x = -20;
          if (p.x < -24) p.x = width + 20;
          if (p.y > height + 24) p.y = -20;
          if (p.y < -24) p.y = height + 20;

          const breathe = 0.74 + 0.26 * Math.sin(elapsed * 0.85 + p.phase);
          ctx.globalAlpha = Math.max(0.12, Math.min(0.32, p.alpha * breathe));
          ctx.drawImage(sprite, p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        }
        ctx.globalAlpha = 1;
      }

      if (!document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const startLoop = () => {
      if (!rafId && !document.hidden) {
        prevTs = performance.now();
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startLoop();
      }
    };

    let resizeTimer = 0;
    const onResize = () => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 120);
    };

    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    startLoop();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (resizeTimer) window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isActive, activeSeason, isDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-seasonal-atmosphere={activeSeason}
      data-atmosphere-active={isActive ? 'true' : 'false'}
      className={`pointer-events-none fixed inset-0 z-20 h-full w-full will-change-transform transition-opacity duration-700 ease-out ${
        isActive ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}

/**
 * Minimal, understated Footer pill control beside the live Asia/Dhaka clock.
 * Cycles: Auto (Live) -> শীত (Winter) -> বর্ষা (Monsoon) -> বসন্ত (Spring) -> শরৎ (Autumn) -> গ্রীষ্ম (Summer) -> Off.
 */
export function AtmosphereControlPill() {
  const { mode, activeSeason, isAuto } = useSyncExternalStore(
    subscribeAtmosphere,
    getAtmosphereSnapshot,
    getAtmosphereSnapshot
  );

  const meta = SEASON_META[activeSeason] ?? SEASON_META.winter;
  const Icon = meta.icon;
  const isOff = activeSeason === 'off';

  const labelText = isOff ? 'Off' : meta.bn;
  const suffix = isAuto ? 'Live' : isOff ? 'Atmosphere' : meta.en;

  return (
    <button
      type="button"
      data-atmosphere-toggle
      data-atmosphere-mode={mode}
      data-atmosphere-season={activeSeason}
      data-cursor="magnetic"
      onClick={cycleAtmosphereMode}
      title="Cycle Bangladesh seasonal atmosphere overlay (Auto → Winter → Monsoon → Spring → Autumn → Summer → Off)"
      aria-label={`Seasonal atmosphere overlay: ${isAuto ? `Auto (${meta.en})` : meta.en}. Click to cycle.`}
      className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium whitespace-nowrap text-[#C8C3B9] transition-colors duration-200 hover:border-white/25 hover:bg-white/[0.08] hover:text-[#F2EFE9] active:scale-95"
    >
      <Icon className="h-3 w-3 shrink-0 text-[#9C978E]" strokeWidth={1.25} aria-hidden="true" />
      <span
        className="leading-none tracking-normal"
        style={
          !isOff
            ? { fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif" }
            : undefined
        }
      >
        {labelText}
      </span>
      <span className="text-white/25" aria-hidden="true">
        ·
      </span>
      <span className="font-mono text-[9.5px] tracking-[0.12em] text-[#9C978E] uppercase">
        {suffix}
      </span>
    </button>
  );
}
