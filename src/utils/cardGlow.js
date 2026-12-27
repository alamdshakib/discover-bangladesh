const cardRectCache = new WeakMap();

/**
 * Updates CSS custom properties (`--card-x`, `--card-y`, `--card-glow`) for Linear/Raycast-style
 * luminous 1px border highlight with cached bounding rects (1 `getBoundingClientRect` per hover).
 */
export function handleCardPointerMove(event) {
  if (event.pointerType === 'touch') return;
  const el = event.currentTarget;
  let cached = cardRectCache.get(el);
  if (!cached) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    cached = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      scrollY: window.scrollY || 0,
    };
    cardRectCache.set(el, cached);
  }

  const x = event.clientX - cached.left;
  const y = event.clientY - (cached.top - ((window.scrollY || 0) - cached.scrollY));
  el.style.setProperty('--card-x', `${x.toFixed(1)}px`);
  el.style.setProperty('--card-y', `${y.toFixed(1)}px`);
  el.style.setProperty('--card-glow', '1');
}

export function handleCardPointerLeave(event) {
  const el = event.currentTarget;
  cardRectCache.delete(el);
  el.style.setProperty('--card-glow', '0');
}
