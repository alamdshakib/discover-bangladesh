import { Component } from 'react';
import { RotateCcw } from 'lucide-react';

/**
 * Lightweight, presentation-safe React Error Boundary so an unexpected runtime or GPU
 * error in one module (3D Relief Map, D3 Route Visualizer, Poster Studio) renders a
 * quiet fallback card with a Retry button instead of white-screening the entire page.
 */
export class SectionErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, retryKey: 0 };
    this.handleRetry = this.handleRetry.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) {
      console.error(`[SectionErrorBoundary:${this.props.title ?? 'module'}]`, error);
    }
  }

  handleRetry() {
    this.setState((prev) => ({ hasError: false, retryKey: prev.retryKey + 1 }));
    this.props.onReset?.();
  }

  render() {
    if (!this.state.hasError) {
      return <div key={this.state.retryKey} className="contents">{this.props.children}</div>;
    }

    const {
      title = 'Module temporarily unavailable',
      description = 'Something interrupted rendering this section. You can retry without reloading the page.',
      compact = false,
    } = this.props;

    return (
      <div
        role="alert"
        data-error-boundary-fallback
        className={`flex w-full flex-col items-center justify-center rounded-2xl border border-hairline-editorial bg-[#FAF9F6] text-center text-ink dark:bg-[#0A0A0B] dark:text-stone-100 ${
          compact ? 'px-4 py-6' : 'h-full min-h-[260px] px-6 py-10'
        }`}
      >
        <p className={`font-display font-semibold tracking-tight ${compact ? 'text-sm' : 'text-base'}`}>
          {title}
        </p>
        <p className={`mt-1.5 max-w-xs text-ink-soft dark:text-zinc-400 ${compact ? 'text-[11px]' : 'text-xs'}`}>
          {description}
        </p>
        <button
          type="button"
          onClick={this.handleRetry}
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-ink px-3.5 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-neutral-800 active:scale-[0.98] dark:bg-stone-100 dark:text-[#0A0A0B] dark:hover:bg-stone-200"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    );
  }
}
