/**
 * Procedural Web Audio Ambient Soundscape (`muted` by default, zero external audio assets).
 * Lazily constructs an `AudioContext` strictly upon user interaction (`toggleAmbientAudio()`),
 * synthesizes 4 chapter-aware nature atmospheres (hills, sea, forest, heritage),
 * crossfades smoothly as the active chapter changes, adds an ultra-subtle 12ms tactile click,
 * and automatically mutes when the browser tab becomes hidden.
 */

const VALID_CHAPTERS = new Set(['hills', 'sea', 'forest', 'heritage']);

let audioCtx = null;
let masterGain = null;
let enabled = false;
let currentChapter = 'hills';
let chapterGains = null;
let cleanupNodes = [];
let visibilityAttached = false;
const listeners = new Set();

function notify() {
  listeners.forEach((fn) => fn(enabled));
}

function getEffectiveMasterVolume() {
  if (!enabled) return 0;
  if (typeof document !== 'undefined' && document.hidden) return 0;
  return 0.28;
}

function syncMasterGain(tc = 0.2) {
  if (!audioCtx || !masterGain) return;
  const now = audioCtx.currentTime;
  masterGain.gain.setTargetAtTime(getEffectiveMasterVolume(), now, tc);
}

function syncChapterGains(tc = 0.4) {
  if (!audioCtx || !chapterGains) return;
  const now = audioCtx.currentTime;
  Object.entries(chapterGains).forEach(([key, gainNode]) => {
    const target = key === currentChapter ? 1.0 : 0.0;
    gainNode.gain.setTargetAtTime(target, now, tc);
  });
}

function onVisibilityChange() {
  syncMasterGain(0.08);
}

function createPinkNoiseBuffer(ctx, durationSec = 4) {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const out = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
    b6 = white * 0.115926;
  }
  return buffer;
}

function ensureAudioGraph() {
  if (audioCtx) return true;
  if (typeof window === 'undefined') return false;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return false;

  try {
    audioCtx = new AudioCtx();
  } catch {
    return false;
  }

  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0;

  // Soft low-shelf safety rolloff keeps speaker output warm and non-fatiguing
  const masterFilter = audioCtx.createBiquadFilter();
  masterFilter.type = 'lowpass';
  masterFilter.frequency.value = 4200;
  masterFilter.connect(masterGain);
  masterGain.connect(audioCtx.destination);

  const noiseBuffer = createPinkNoiseBuffer(audioCtx, 4);
  const makeNoiseLoop = () => {
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    src.start(0);
    cleanupNodes.push(() => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore teardown errors
      }
    });
    return src;
  };

  chapterGains = {
    hills: audioCtx.createGain(),
    sea: audioCtx.createGain(),
    forest: audioCtx.createGain(),
    heritage: audioCtx.createGain(),
  };

  Object.values(chapterGains).forEach((g) => {
    g.gain.value = 0;
    g.connect(masterFilter);
  });

  // 1. Hills: Soft highland mountain wind sweeping bandpass 280Hz..560Hz
  const hillsNoise = makeNoiseLoop();
  const hillsFilter = audioCtx.createBiquadFilter();
  hillsFilter.type = 'bandpass';
  hillsFilter.frequency.value = 420;
  hillsFilter.Q.value = 1.4;
  const hillsLfo = audioCtx.createOscillator();
  const hillsLfoGain = audioCtx.createGain();
  hillsLfo.frequency.value = 0.11;
  hillsLfoGain.gain.value = 140;
  hillsLfo.connect(hillsLfoGain);
  hillsLfoGain.connect(hillsFilter.frequency);
  hillsLfo.start(0);
  hillsNoise.connect(hillsFilter);
  hillsFilter.connect(chapterGains.hills);
  cleanupNodes.push(() => {
    try {
      hillsLfo.stop();
    } catch {
      // Ignore
    }
  });

  // 2. Sea: Gentle coastal Bay of Bengal wave swells
  const seaNoise = makeNoiseLoop();
  const seaFilter = audioCtx.createBiquadFilter();
  seaFilter.type = 'lowpass';
  seaFilter.frequency.value = 320;
  seaFilter.Q.value = 0.65;
  const seaSwellGain = audioCtx.createGain();
  seaSwellGain.gain.value = 0.34;
  const seaLfo = audioCtx.createOscillator();
  const seaLfoDepth = audioCtx.createGain();
  seaLfo.frequency.value = 0.14;
  seaLfoDepth.gain.value = 0.22;
  seaLfo.connect(seaLfoDepth);
  seaLfoDepth.connect(seaSwellGain.gain);
  seaLfo.start(0);
  seaNoise.connect(seaFilter);
  seaFilter.connect(seaSwellGain);
  seaSwellGain.connect(chapterGains.sea);
  cleanupNodes.push(() => {
    try {
      seaLfo.stop();
    } catch {
      // Ignore
    }
  });

  // 3. Forest: Light monsoon rain shimmer + canopy murmur
  const rainNoise = makeNoiseLoop();
  const rainHighBand = audioCtx.createBiquadFilter();
  rainHighBand.type = 'bandpass';
  rainHighBand.frequency.value = 1750;
  rainHighBand.Q.value = 0.85;
  const rainHighGain = audioCtx.createGain();
  rainHighGain.gain.value = 0.28;

  const rainLowBand = audioCtx.createBiquadFilter();
  rainLowBand.type = 'bandpass';
  rainLowBand.frequency.value = 520;
  rainLowBand.Q.value = 1.1;
  const rainLowGain = audioCtx.createGain();
  rainLowGain.gain.value = 0.45;

  rainNoise.connect(rainHighBand);
  rainHighBand.connect(rainHighGain);
  rainHighGain.connect(chapterGains.forest);
  rainNoise.connect(rainLowBand);
  rainLowBand.connect(rainLowGain);
  rainLowGain.connect(chapterGains.forest);

  // 4. Heritage: Warm minimal D-fifth harmonic pad (146.83Hz / 220Hz / 293.66Hz)
  const heritageFilter = audioCtx.createBiquadFilter();
  heritageFilter.type = 'lowpass';
  heritageFilter.frequency.value = 460;
  const heritageTrim = audioCtx.createGain();
  heritageTrim.gain.value = 0.055;
  heritageFilter.connect(heritageTrim);
  heritageTrim.connect(chapterGains.heritage);

  [146.83, 220.0, 293.66].forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const oscGain = audioCtx.createGain();
    osc.type = idx === 1 ? 'triangle' : 'sine';
    osc.frequency.value = freq;
    oscGain.gain.value = idx === 0 ? 0.5 : 0.25;
    osc.connect(oscGain);
    oscGain.connect(heritageFilter);
    osc.start(0);
    cleanupNodes.push(() => {
      try {
        osc.stop();
      } catch {
        // Ignore
      }
    });
  });

  if (!visibilityAttached && typeof document !== 'undefined') {
    visibilityAttached = true;
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  syncChapterGains(0.05);
  return true;
}

export function isAmbientAudioEnabled() {
  return enabled;
}

export function subscribeAmbientAudio(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setAmbientChapter(chapterKey) {
  const normalized = String(chapterKey || '').toLowerCase();
  if (!VALID_CHAPTERS.has(normalized) || normalized === currentChapter) return;
  currentChapter = normalized;
  syncChapterGains(0.45);
}

export async function toggleAmbientAudio() {
  if (!enabled) {
    if (!ensureAudioGraph()) return false;
    if (audioCtx.state === 'suspended') {
      try {
        await audioCtx.resume();
      } catch {
        // Ignore resume failure
      }
    }
    enabled = true;
    syncChapterGains(0.25);
    syncMasterGain(0.35);
    notify();
    return true;
  }

  enabled = false;
  syncMasterGain(0.18);
  notify();
  return false;
}

/**
 * Plays a feather-light 12ms tactile click strictly when the user has enabled ambient sound.
 */
export function playTactileClick() {
  if (!enabled || !audioCtx || audioCtx.state !== 'running') return;
  if (typeof document !== 'undefined' && document.hidden) return;

  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1800, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.012);

    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.014);
  } catch {
    // Ignore transient audio scheduling errors
  }
}

export function disposeAmbientAudio() {
  enabled = false;
  if (visibilityAttached && typeof document !== 'undefined') {
    visibilityAttached = false;
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }
  cleanupNodes.forEach((fn) => fn());
  cleanupNodes = [];
  chapterGains = null;
  masterGain = null;
  if (audioCtx) {
    try {
      audioCtx.close();
    } catch {
      // Ignore close errors
    }
    audioCtx = null;
  }
  notify();
}
