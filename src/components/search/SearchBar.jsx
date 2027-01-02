import { Search } from 'lucide-react';
import { useShowcase } from '@hooks';

/**
 * Spotlight Command Palette trigger bar (`Ctrl + K` / `⌘K`).
 * Clicking anywhere on the bar (or pressing `Ctrl+K` / `Cmd+K`) opens `CommandPalette` (`z-[105]`).
 */
export function SearchBar({ inline = false, onNavigate, className = '' }) {
  const { spots, openCommandPalette } = useShowcase();
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

  const handleOpenSpotlight = () => {
    onNavigate?.();
    window.setTimeout(() => {
      openCommandPalette();
    }, inline ? 80 : 0);
  };

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        data-spotlight-trigger
        data-cursor="magnetic"
        onClick={handleOpenSpotlight}
        aria-label={`Search ${spots.length} destinations or run commands (${isMac ? 'Command K' : 'Control K'})`}
        className="group flex h-9 w-full items-center justify-between gap-2 rounded-xl border border-line bg-[#EAE0D0] pr-1.5 pl-3 text-left transition-colors duration-200 hover:border-haze hover:bg-[#E2D6C3] active:scale-[0.99] dark:border-white/[0.1] dark:bg-[#111113] dark:hover:border-white/25"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Search
            className="h-3.5 w-3.5 shrink-0 text-mist transition-colors group-hover:text-ink dark:group-hover:text-stone-100"
            strokeWidth={1.85}
            aria-hidden="true"
          />
          <span className="truncate text-xs text-mist transition-colors group-hover:text-ink-soft dark:text-zinc-400 dark:group-hover:text-stone-200">
            Search {spots.length} places…
          </span>
        </span>

        <kbd
          data-spotlight-kbd
          aria-hidden="true"
          className="inline-flex shrink-0 items-center rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-soft transition-colors group-hover:border-haze group-hover:text-ink dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:group-hover:text-white"
        >
          {isMac ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>
    </div>
  );
}
