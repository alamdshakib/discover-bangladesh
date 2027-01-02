import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { usePresenterKeys, useScrollLock } from '@hooks';

const SHORTCUT_ITEMS = [
  { keys: ['1', '2', '3', '4'], label: 'Chapters 01–04 (Hills · Sea · Forest · Heritage)' },
  { keys: ['S'], label: 'Six Seasons (ষড়ঋতু) Gallery' },
  { keys: ['M'], label: '3D Bangladesh Relief Map' },
  { keys: ['T'], label: 'Light / Dark Theme Ripple' },
  { keys: ['Shift', 'I'], label: 'Replay Opening Intro from Top' },
  { keys: ['Ctrl / ⌘', 'K'], label: 'Open Command Palette' },
  { keys: ['?', 'Esc'], label: 'Toggle or Dismiss Legend' },
];

/**
 * Minimal architectural floating keyboard-shortcuts legend triggered by `?` for live PC presentations.
 */
export function PresenterShortcutsModal() {
  const { legendOpen, closeLegend } = usePresenterKeys();

  useScrollLock(legendOpen);

  if (!legendOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-presenter-legend
      role="dialog"
      aria-modal="true"
      aria-label="Presenter keyboard shortcuts"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeLegend();
      }}
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    >
      <div className="modal-starting-enter w-full max-w-lg overflow-hidden rounded-2xl border border-hairline-editorial bg-canvas text-ink shadow-[0_28px_72px_-20px_rgba(0,0,0,0.45)] dark:bg-[#0D0E10] dark:text-stone-100">
        <div className="flex items-center justify-between border-b border-line px-6 py-4 dark:border-white/[0.1]">
          <div>
            <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-mist uppercase">
              01 · PRESENTER CONTROLS
            </p>
            <h2 className="mt-1 font-display text-xl leading-[1.15] font-bold tracking-[-0.02em]">
              Keyboard Navigation
            </h2>
          </div>

          <button
            type="button"
            data-presenter-legend-close
            onClick={closeLegend}
            aria-label="Close keyboard shortcuts"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-[#EAE0D0] text-ink-soft transition-colors hover:bg-[#E2D6C3] hover:text-ink dark:border-white/10 dark:bg-transparent dark:hover:bg-white/[0.08] dark:hover:text-white"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <ul className="divide-y divide-line dark:divide-white/[0.08]">
          {SHORTCUT_ITEMS.map((item) => (
            <li
              key={item.label}
              className="flex items-center justify-between gap-4 px-6 py-3 text-sm"
            >
              <span className="text-ink-soft dark:text-stone-300">{item.label}</span>
              <span className="flex shrink-0 items-center gap-1.5">
                {item.keys.map((key) => (
                  <kbd
                    key={key}
                    className="inline-flex min-w-[26px] items-center justify-center rounded-md border border-line bg-[#EAE0D0] px-2 py-0.5 font-mono text-[11px] font-medium text-ink tabular-nums dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-100"
                  >
                    {key}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body
  );
}
