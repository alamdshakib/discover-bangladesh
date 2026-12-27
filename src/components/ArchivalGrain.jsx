import { useState } from 'react';

let cachedGrainUri = null;

function generateGrainTile() {
  if (cachedGrainUri) return cachedGrainUri;
  if (typeof document === 'undefined') return null;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  cachedGrainUri = canvas.toDataURL('image/png');
  return cachedGrainUri;
}

/**
 * Lightweight static pre-generated 128×128 PNG noise tile overlay:
 * - Replaces expensive live full-viewport SVG turbulence filters.
 * - Generated once on an offscreen Canvas and tiled via pure GPU compositor texture.
 */
export function ArchivalGrain() {
  const [tileUri] = useState(() => generateGrainTile());

  return (
    <div
      data-archival-grain
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] opacity-[0.025] dark:opacity-[0.035]"
      style={
        tileUri
          ? {
              backgroundImage: `url(${tileUri})`,
              backgroundRepeat: 'repeat',
              backgroundSize: '128px 128px',
            }
          : undefined
      }
    />
  );
}
