import { Moon, Sun } from 'lucide-react';
import { useMagnetic, useTheme } from '@hooks';

/**
 * Sleek pill-shaped Sun/Moon theme toggle button.
 * Reads and persists the user's light/dark preference via useTheme().
 */
export function ThemeToggle({ className = '', showLabel = false }) {
  const { isDark, toggleTheme } = useTheme();
  const toggleRef = useMagnetic({ strengthX: 10, strengthY: 8 });

  return (
    <button
      ref={toggleRef}
      type="button"
      data-theme-toggle
      data-cursor="magnetic"
      onClick={(e) => toggleTheme(e)}
      aria-pressed={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`group inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-neutral-200/85 bg-white/85 text-xs font-medium tracking-wide text-ink transition-colors duration-300 hover:bg-white active:scale-95 dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-stone-200 dark:hover:bg-white/[0.1] ${
        showLabel ? 'h-9 px-3.5' : 'h-9 w-9 px-0 sm:w-auto sm:px-3'
      } ${className}`}
    >
      <span className="relative flex h-4 w-4 items-center justify-center">
        <Sun
          className={`h-4 w-4 transition-[transform,opacity] duration-200 ${
            isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0'
          }`}
          strokeWidth={2.2}
          aria-hidden="true"
        />
        <Moon
          className={`absolute h-4 w-4 text-ink transition-[transform,opacity] duration-200 ${
            isDark ? '-rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
          }`}
          strokeWidth={2.2}
          aria-hidden="true"
        />
      </span>
      <span className={showLabel ? 'inline' : 'hidden sm:inline'}>
        {isDark ? 'Light' : 'Dark'}
      </span>
    </button>
  );
}
