/**
 * Updates CSS custom properties (`--card-x`, `--card-y`, `--card-glow`) for Linear/Raycast-style
 * luminous 1px border and radial surface sheen with zero layout shift or 3D tilt.
 */
export function handleCardPointerMove(event) {
  if (event.pointerType === 'touch') return;
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  el.style.setProperty('--card-x', `${x.toFixed(1)}px`);
  el.style.setProperty('--card-y', `${y.toFixed(1)}px`);
  el.style.setProperty('--card-glow', '1');
}

export function handleCardPointerLeave(event) {
  event.currentTarget.style.setProperty('--card-glow', '0');
}
