import { BookOpen, LayoutGrid, List } from 'lucide-react';

const VIEW_MODES = [
  { key: 'editorial', label: 'Editorial', icon: BookOpen },
  { key: 'expo', label: 'Expo Bento', icon: LayoutGrid },
  { key: 'index', label: 'Index', icon: List },
];

/**
 * Accessible 3-way view-mode switcher (`Editorial` | `Expo Bento` | `Index`)
 * used inside the floating Navbar pill. Supports legacy boolean `checked` fallback.
 */
export function ExpoSwitch({ value, checked, onChange, className = '' }) {
  const currentMode = value ?? (checked ? 'expo' : 'editorial');

  const handleSelect = (modeKey) => {
    if (!onChange) return;
    if (value !== undefined) {
      onChange(modeKey);
    } else {
      onChange(modeKey === 'expo');
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label="Destination view mode"
      data-navbar-view-toggle
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-neutral-200/85 bg-white/85 p-0.5 transition-colors duration-300 dark:border-white/[0.1] dark:bg-white/[0.05] sm:p-1 ${className}`}
    >
      {VIEW_MODES.map(({ key, label, icon: Icon }) => {
        const selected = currentMode === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={label}
            title={label}
            data-nav-view-btn={key}
            data-cursor="magnetic"
            onClick={() => handleSelect(key)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors duration-200 active:scale-95 sm:px-2.5 lg:px-3 lg:text-xs ${
              selected
                ? 'bg-ink text-[#FAF9F6] dark:bg-stone-100 dark:text-[#0A0A0B]'
                : 'text-ink-soft hover:text-ink dark:text-zinc-400 dark:hover:text-stone-100'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span className="hidden lg:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
