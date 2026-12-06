import { formatCoordinates, getImageSrc } from './spots.js';

export const POSTER_RATIOS = {
  post: {
    id: 'post',
    label: 'Post',
    ratioLabel: '4:5',
    dimsLabel: '1080×1350',
    width: 1080,
    height: 1350,
  },
  story: {
    id: 'story',
    label: 'Story',
    ratioLabel: '9:16',
    dimsLabel: '1080×1920',
    width: 1080,
    height: 1920,
  },
};

export const POSTER_TEMPLATES = [
  {
    id: 'swiss',
    name: 'Swiss Atlas',
    subtitle: 'Museum border · Stacked sans · Coordinates',
  },
  {
    id: 'cinema',
    name: 'Cinema 35mm',
    subtitle: 'Obsidian frame · Viewfinder · Telemetry',
  },
  {
    id: 'minimal',
    name: 'Minimal Story',
    subtitle: 'Full-bleed · Weather pill · Editorial type',
  },
];

const CHAPTER_NUMBERS = {
  Hills: '01',
  Sea: '02',
  Forest: '03',
  Heritage: '04',
};

const DIVISION_BN = {
  Dhaka: 'ঢাকা',
  Chattogram: 'চট্টগ্রাম',
  Sylhet: 'সিলেট',
  Khulna: 'খুলনা',
  Rajshahi: 'রাজশাহী',
  Barishal: 'বরিশাল',
  Rangpur: 'রংপুর',
  Mymensingh: 'ময়মনসিংহ',
};

const BN_FONT = '"Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif';

const DISPLAY_FONT = '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
const MONO_FONT = 'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace';

// Cached procedural grain tile so repeated live renders stay 60fps
let cachedGrainCanvas = null;

function getGrainPatternCanvas() {
  if (cachedGrainCanvas) return cachedGrainCanvas;
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const ctx = tile.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(tile.width, tile.height);
  const data = imgData.data;
  // Deterministic lightweight LCG noise so grain looks crisp and filmic
  let seed = 133742;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  cachedGrainCanvas = tile;
  return tile;
}

function loadImageElement(src, useCors = true) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCors) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve({ img, corsSafe: useCors });
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

/**
 * Loads a destination image with CORS-safe priority (`full` → `card`),
 * falling back cleanly to a non-CORS image for live preview if a host blocks CORS.
 */
export async function loadPosterPhoto(rawUrl, preferFull = true) {
  if (!rawUrl) return { img: null, corsSafe: true };
  const primary = getImageSrc(rawUrl, preferFull ? 'full' : 'card');
  const fallback = getImageSrc(rawUrl, 'card');

  try {
    return await loadImageElement(primary, true);
  } catch {
    if (fallback !== primary) {
      try {
        return await loadImageElement(fallback, true);
      } catch {
        // Continue to non-CORS preview fallback
      }
    }
    try {
      return await loadImageElement(fallback, false);
    } catch {
      return { img: null, corsSafe: true };
    }
  }
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawImageCover(ctx, img, x, y, w, h) {
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    drawAtmosphericFallback(ctx, x, y, w, h);
    return;
  }
  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/**
 * Curated obsidian-emerald topographic backdrop used if an external image host
 * ever blocks CORS during high-res export, ensuring PNG download never fails silently.
 */
function drawAtmosphericFallback(ctx, x, y, w, h) {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x + w * 0.25, y + h);
  grad.addColorStop(0, '#0b1622');
  grad.addColorStop(0.5, '#0f2822');
  grad.addColorStop(1, '#060a10');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  const glow = ctx.createRadialGradient(x + w * 0.65, y + h * 0.35, 20, x + w * 0.65, y + h * 0.35, w * 0.8);
  glow.addColorStop(0, 'rgba(52, 211, 153, 0.28)');
  glow.addColorStop(0.5, 'rgba(251, 191, 36, 0.08)');
  glow.addColorStop(1, 'rgba(6, 10, 16, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  // Sculpted topographic contour lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 9; i += 1) {
    const baseY = y + h * (0.22 + i * 0.085);
    ctx.beginPath();
    for (let px = 0; px <= w; px += 24) {
      const wave =
        Math.sin((px / w) * Math.PI * 2.4 + i * 0.65) * 34 +
        Math.cos((px / w) * Math.PI * 4.1 - i * 0.4) * 14;
      if (px === 0) ctx.moveTo(x + px, baseY + wave);
      else ctx.lineTo(x + px, baseY + wave);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function wrapTextLines(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return ['Bangladesh'];

  const lines = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Append remaining words onto the final line
        const rest = words.slice(i).join(' ');
        current = rest;
        break;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function fitTitleFont(ctx, text, maxWidth, startSize, minSize, weight = 900, maxLines = 2) {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${DISPLAY_FONT}`;
    const lines = wrapTextLines(ctx, text, maxWidth, maxLines);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (widest <= maxWidth) {
      return { size, lines };
    }
    size -= 4;
  }
  ctx.font = `${weight} ${minSize}px ${DISPLAY_FONT}`;
  return { size: minSize, lines: wrapTextLines(ctx, text, maxWidth, maxLines) };
}

function drawFilmGrain(ctx, w, h, alpha = 0.055) {
  const tile = getGrainPatternCanvas();
  if (!tile) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function formatWeatherSummary(weather) {
  if (!weather) return null;
  const temp = weather.temperature != null ? `${Math.round(weather.temperature)}°C` : null;
  const label = weather.label || 'Clear';
  return temp ? `${temp} · ${label}` : label;
}

function drawSwissTemplate(ctx, { width, height, spot, img, weather, showCoords, showWeather, caption }) {
  const isStory = height > 1500;
  const pad = 68;
  const innerW = width - pad * 2;
  const chapterNum = CHAPTER_NUMBERS[spot.category] || '01';

  // Warm museum archival paper
  ctx.fillStyle = '#F5F3EE';
  ctx.fillRect(0, 0, width, height);

  // Subtle paper frame border
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Top editorial bar
  const topY = pad + 18;
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 20px ${MONO_FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVER BANGLADESH // ATLAS 2026', pad, topY);

  ctx.fillStyle = '#047857';
  ctx.textAlign = 'right';
  ctx.fillText(`${chapterNum} · ${spot.category.toUpperCase()}`, width - pad, topY);

  // Top hairline rule
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, topY + 22);
  ctx.lineTo(width - pad, topY + 22);
  ctx.stroke();

  // Framed photograph
  const photoX = pad;
  const photoY = topY + 46;
  const photoW = innerW;
  const photoH = isStory ? 1140 : 750;

  ctx.save();
  drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 20);
  ctx.clip();
  drawImageCover(ctx, img, photoX, photoY, photoW, photoH);

  // Subtle inner frame edge
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, photoX + 1, photoY + 1, photoW - 2, photoH - 2, 19);
  ctx.stroke();

  // Optional live weather pill tucked inside top-right of photo
  const weatherText = showWeather ? formatWeatherSummary(weather) : null;
  if (weatherText) {
    ctx.font = `600 21px ${MONO_FONT}`;
    const textW = ctx.measureText(weatherText).width;
    const pillW = textW + 58;
    const pillH = 48;
    const pillX = photoX + photoW - pillW - 24;
    const pillY = photoY + 24;

    ctx.fillStyle = 'rgba(8, 12, 18, 0.72)';
    drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Glowing emerald dot
    ctx.fillStyle = '#34D399';
    ctx.beginPath();
    ctx.arc(pillX + 24, pillY + pillH / 2, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(weatherText, pillX + 40, pillY + pillH / 2 + 1);
  }
  ctx.restore();

  // Stacked geometric sans-serif title block
  const titleStartY = photoY + photoH + (isStory ? 96 : 74);
  const { size: titleSize, lines } = fitTitleFont(
    ctx,
    spot.name.toUpperCase(),
    innerW,
    isStory ? 98 : 88,
    48,
    900,
    2
  );

  ctx.fillStyle = '#0B1120';
  ctx.font = `900 ${titleSize}px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const lineHeight = titleSize * 1.02;
  lines.forEach((line, idx) => {
    ctx.fillText(line, pad, titleStartY + idx * lineHeight);
  });

  // Tagline or custom travel caption
  const noteY = titleStartY + (lines.length - 1) * lineHeight + (isStory ? 54 : 44);
  const noteText = caption?.trim() || spot.tagline;
  ctx.fillStyle = '#475569';
  ctx.font = `500 ${isStory ? 29 : 25}px ${DISPLAY_FONT}`;
  const noteLines = wrapTextLines(ctx, noteText, innerW, 2);
  noteLines.forEach((l, i) => {
    ctx.fillText(l, pad, noteY + i * (isStory ? 38 : 34));
  });

  // Swiss Footer bar
  const footerLineY = height - pad - 62;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, footerLineY);
  ctx.lineTo(width - pad, footerLineY);
  ctx.stroke();

  const footerTextY = footerLineY + 42;
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`${spot.division.toUpperCase()} DIVISION · ${spot.district.toUpperCase()}`, pad, footerTextY);

  if (showCoords) {
    ctx.fillStyle = '#334155';
    ctx.font = `600 21px ${MONO_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(formatCoordinates(spot.coordinates), width - pad, footerTextY);
  }
}

function drawCinemaTemplate(ctx, { width, height, spot, img, weather, showCoords, showWeather, caption }) {
  const isStory = height > 1500;
  const pad = 64;
  const innerW = width - pad * 2;
  const chapterNum = CHAPTER_NUMBERS[spot.category] || '01';

  // Pitch-black obsidian cinema stage
  ctx.fillStyle = '#050608';
  ctx.fillRect(0, 0, width, height);

  // Letterbox photo viewport
  const frameX = pad;
  const frameY = isStory ? 164 : 132;
  const frameW = innerW;
  const frameH = isStory ? 1480 : 980;

  ctx.save();
  drawRoundedRectPath(ctx, frameX, frameY, frameW, frameH, 14);
  ctx.clip();
  drawImageCover(ctx, img, frameX, frameY, frameW, frameH);

  // Cinematic letterbox vignette & gradient scrim
  const topScrim = ctx.createLinearGradient(0, frameY, 0, frameY + 260);
  topScrim.addColorStop(0, 'rgba(5, 6, 8, 0.72)');
  topScrim.addColorStop(1, 'rgba(5, 6, 8, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(frameX, frameY, frameW, 260);

  const botScrim = ctx.createLinearGradient(0, frameY + frameH - 460, 0, frameY + frameH);
  botScrim.addColorStop(0, 'rgba(5, 6, 8, 0)');
  botScrim.addColorStop(0.55, 'rgba(5, 6, 8, 0.68)');
  botScrim.addColorStop(1, 'rgba(5, 6, 8, 0.94)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(frameX, frameY + frameH - 460, frameW, 460);

  // Subtle amber radial edge glow
  const warmGlow = ctx.createRadialGradient(
    frameX + frameW * 0.5,
    frameY + frameH * 0.45,
    frameW * 0.25,
    frameX + frameW * 0.5,
    frameY + frameH * 0.5,
    frameH * 0.75
  );
  warmGlow.addColorStop(0, 'rgba(0, 0, 0, 0)');
  warmGlow.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
  ctx.fillStyle = warmGlow;
  ctx.fillRect(frameX, frameY, frameW, frameH);

  // 4-Corner Viewfinder L-Brackets inside the frame
  const bPad = 32;
  const bLen = 30;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2.5;
  const corners = [
    [frameX + bPad, frameY + bPad, 1, 1],
    [frameX + frameW - bPad, frameY + bPad, -1, 1],
    [frameX + bPad, frameY + frameH - bPad, 1, -1],
    [frameX + frameW - bPad, frameY + frameH - bPad, -1, -1],
  ];
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * bLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * bLen, cy);
    ctx.stroke();
  });

  // Inside-frame typography (bottom left)
  const textX = frameX + 46;
  const textMaxW = frameW - 92;
  const { size: titleSize, lines } = fitTitleFont(
    ctx,
    spot.name,
    textMaxW,
    isStory ? 92 : 82,
    46,
    900,
    2
  );

  const lineHeight = titleSize * 1.04;
  const hasNote = Boolean(caption?.trim() || spot.tagline);
  const bottomAnchor = frameY + frameH - (hasNote ? 104 : 62);
  const firstLineY = bottomAnchor - (lines.length - 1) * lineHeight;

  // Amber Act eyebrow
  ctx.fillStyle = '#FBBF24';
  ctx.font = `700 20px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`ACT ${chapterNum} · ${spot.category.toUpperCase()} · ${spot.division.toUpperCase()}`, textX, firstLineY - titleSize * 0.92);

  // Headline
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 ${titleSize}px ${DISPLAY_FONT}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, textX, firstLineY + i * lineHeight);
  });

  if (hasNote) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.84)';
    ctx.font = `500 25px ${DISPLAY_FONT}`;
    const noteText = caption?.trim() || spot.tagline;
    const singleLine = wrapTextLines(ctx, noteText, textMaxW, 1)[0];
    ctx.fillText(singleLine, textX, bottomAnchor + 48);
  }

  ctx.restore();

  // Outer 1px obsidian glass border around cinema frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, frameX, frameY, frameW, frameH, 14);
  ctx.stroke();

  // Top Cinema HUD Bar (above frame)
  const hudTopY = frameY - 42;
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(pad + 8, hudTopY - 7, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = `700 21px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('BENGAL 35MM // ATLAS STUDIO', pad + 26, hudTopY);

  const weatherText = showWeather ? formatWeatherSummary(weather) : null;
  if (weatherText) {
    ctx.fillStyle = '#FDE68A';
    ctx.font = `600 21px ${MONO_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(weatherText.toUpperCase(), width - pad, hudTopY);
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = `600 20px ${MONO_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`FRM 0${chapterNum} / 48`, width - pad, hudTopY);
  }

  // Bottom Monospace Telemetry Bar (below frame)
  const hudBotY = frameY + frameH + (isStory ? 84 : 68);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, hudBotY - 38);
  ctx.lineTo(width - pad, hudBotY - 38);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = `600 20px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`${spot.district.toUpperCase()}, BANGLADESH`, pad, hudBotY);

  ctx.textAlign = 'right';
  ctx.fillStyle = showCoords ? '#34D399' : 'rgba(255, 255, 255, 0.52)';
  ctx.fillText(
    showCoords ? formatCoordinates(spot.coordinates) : 'DISCOVER BANGLADESH · 2026',
    width - pad,
    hudBotY
  );
}

function drawMinimalTemplate(ctx, { width, height, spot, img, weather, showCoords, showWeather, caption }) {
  const isStory = height > 1500;
  const pad = 72;
  const innerW = width - pad * 2;

  // Full-bleed edge-to-edge photograph
  drawImageCover(ctx, img, 0, 0, width, height);

  // Subtle top scrim for header legibility
  const topScrim = ctx.createLinearGradient(0, 0, 0, 320);
  topScrim.addColorStop(0, 'rgba(4, 5, 7, 0.62)');
  topScrim.addColorStop(1, 'rgba(4, 5, 7, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, width, 320);

  // Silky lower editorial scrim
  const botScrimH = isStory ? 820 : 620;
  const botScrim = ctx.createLinearGradient(0, height - botScrimH, 0, height);
  botScrim.addColorStop(0, 'rgba(4, 5, 7, 0)');
  botScrim.addColorStop(0.45, 'rgba(4, 5, 7, 0.54)');
  botScrim.addColorStop(1, 'rgba(4, 5, 7, 0.92)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, height - botScrimH, width, botScrimH);

  // Top-left minimal monogram
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DISCOVER BANGLADESH', pad, pad + 26);

  // Top-right glowing frosted live weather badge
  const weatherText = showWeather ? formatWeatherSummary(weather) : null;
  if (weatherText) {
    ctx.save();
    ctx.font = `600 22px ${MONO_FONT}`;
    const textW = ctx.measureText(weatherText).width;
    const pillW = textW + 64;
    const pillH = 54;
    const pillX = width - pad - pillW;
    const pillY = pad;

    ctx.shadowColor = 'rgba(251, 191, 36, 0.24)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = 'rgba(8, 12, 20, 0.56)';
    drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 27);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Glowing amber/emerald indicator dot
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(pillX + 26, pillY + pillH / 2, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(weatherText, pillX + 44, pillY + pillH / 2 + 1);
    ctx.restore();
  }

  // Bottom typography stack
  const { size: titleSize, lines } = fitTitleFont(
    ctx,
    spot.name,
    innerW,
    isStory ? 104 : 92,
    50,
    900,
    2
  );
  const lineHeight = titleSize * 1.02;

  const hasCaption = Boolean(caption?.trim());
  const captionText = caption?.trim() || spot.tagline;
  let cursorY = height - pad;

  // Coordinates footer line
  if (showCoords) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.font = `600 21px ${MONO_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(
      `${formatCoordinates(spot.coordinates)}  ·  ${spot.division.toUpperCase()}`,
      pad,
      cursorY
    );
    cursorY -= 54;
  }

  // Caption / Tagline
  ctx.fillStyle = hasCaption ? '#FDE68A' : 'rgba(241, 245, 249, 0.86)';
  ctx.font = `${hasCaption ? 600 : 500} ${isStory ? 30 : 27}px ${DISPLAY_FONT}`;
  const noteLines = wrapTextLines(ctx, captionText, innerW, 2);
  for (let i = noteLines.length - 1; i >= 0; i -= 1) {
    ctx.fillText(noteLines[i], pad, cursorY);
    cursorY -= isStory ? 40 : 36;
  }
  cursorY -= 16;

  // Title lines (bottom-up)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 ${titleSize}px ${DISPLAY_FONT}`;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    ctx.fillText(lines[i], pad, cursorY);
    cursorY -= lineHeight;
  }

  // Category frosted pill above title
  const pillLabel = `${spot.category.toUpperCase()}  ·  ${spot.district.toUpperCase()}`;
  ctx.font = `700 20px ${MONO_FONT}`;
  const catW = ctx.measureText(pillLabel).width + 40;
  const catH = 44;
  const catY = cursorY - 26;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  drawRoundedRectPath(ctx, pad, catY, catW, catH, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillLabel, pad + 20, catY + catH / 2 + 1);
}

function drawArchivalStamp(ctx, width, height, spot, template) {
  if (!spot) return;
  const isStory = height > 1500;
  const stampW = 248;
  const stampH = 74;

  let sx;
  let sy;

  if (template === 'swiss') {
    const photoH = isStory ? 1140 : 750;
    const photoY = 68 + 18 + 46;
    sx = width - 68 - 26 - stampW;
    sy = photoY + photoH - 26 - stampH;
  } else if (template === 'cinema') {
    const frameY = isStory ? 164 : 132;
    const frameH = isStory ? 1480 : 980;
    sx = width - 64 - 44 - stampW;
    sy = frameY + frameH - 44 - stampH;
  } else {
    sx = width - 72 - stampW;
    sy = height - 72 - stampH;
  }

  const bnDiv = DIVISION_BN[spot.division] || 'বাংলাদেশ';
  const coords = formatCoordinates(spot.coordinates);

  ctx.save();
  ctx.fillStyle = 'rgba(10, 10, 11, 0.72)';
  ctx.fillRect(sx, sy, stampW, stampH);

  // Double hairline archival border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(sx, sy, stampW, stampH);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 4, sy + 4, stampW - 8, stampH - 8);

  // Bengali + English division header
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 16px ${BN_FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText(bnDiv, sx + 14, sy + 27);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = `700 12px ${MONO_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(spot.division.toUpperCase(), sx + stampW - 14, sy + 26);

  // Mid rule
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.moveTo(sx + 14, sy + 38);
  ctx.lineTo(sx + stampW - 14, sy + 38);
  ctx.stroke();

  // Coordinates + BD ARCHIVE
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.font = `600 11px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(coords, sx + 14, sy + 58);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.textAlign = 'right';
  ctx.fillText('BD · ARCHIVE', sx + stampW - 14, sy + 58);
  ctx.restore();
}

/**
 * Renders the selected editorial poster onto any target `<canvas>` at full resolution.
 */
export function renderPosterToCanvas(canvas, options) {
  const {
    spot,
    img,
    template = 'swiss',
    ratio = 'post',
    weather = null,
    showCoords = true,
    showWeather = true,
    filmGrain = true,
    showStamp = true,
    caption = '',
  } = options;

  if (!canvas || !spot) return;
  const spec = POSTER_RATIOS[ratio] ?? POSTER_RATIOS.post;
  const { width, height } = spec;

  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const payload = { width, height, spot, img, weather, showCoords, showWeather, caption };
  if (template === 'cinema') {
    drawCinemaTemplate(ctx, payload);
  } else if (template === 'minimal') {
    drawMinimalTemplate(ctx, payload);
  } else {
    drawSwissTemplate(ctx, payload);
  }

  if (showStamp) {
    drawArchivalStamp(ctx, width, height, spot, template);
  }

  if (filmGrain) {
    drawFilmGrain(ctx, width, height, template === 'swiss' ? 0.035 : 0.055);
  }

  ctx.restore();
}

/**
 * Exports a crisp high-resolution PNG Blob (`1080×1350` or `1080×1920`).
 * If an external image tainted the canvas due to CORS restrictions, gracefully
 * re-renders with the curated topographic fallback backdrop so download never fails.
 */
export async function exportPosterPngBlob(options) {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts
    }
  }

  const offscreen = document.createElement('canvas');
  const exportImg = options.corsSafe ? options.img : null;

  renderPosterToCanvas(offscreen, {
    ...options,
    img: exportImg,
  });

  const toBlobSafe = (canvasEl) =>
    new Promise((resolve, reject) => {
      try {
        canvasEl.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Canvas returned empty blob'));
        }, 'image/png');
      } catch (err) {
        reject(err);
      }
    });

  try {
    const blob = await toBlobSafe(offscreen);
    return { blob, usedFallbackBackdrop: !exportImg && Boolean(options.img) };
  } catch {
    // Re-render without tainted image and export cleanly
    renderPosterToCanvas(offscreen, {
      ...options,
      img: null,
    });
    const blob = await toBlobSafe(offscreen);
    return { blob, usedFallbackBackdrop: true };
  }
}
