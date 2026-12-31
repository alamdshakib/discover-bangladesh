import { memo } from 'react';
import { BrandLogoMark } from '../BrandLogoMark.jsx';

/**
 * [Graphic #4] Branded Delta/DB Chapter End-Mark Ornament.
 * Minimal 15px vector monogram derived from BrandLogoMark centered inside a split 1px hairline rule.
 */
export const ChapterEndMark = memo(function ChapterEndMark({
  tone = 'adaptive',
  className = '',
}) {
  const ruleColor =
    tone === 'obsidian' ? 'bg-white/10' : 'bg-[var(--hairline-editorial)]';
  const markColor =
    tone === 'obsidian' ? 'text-[#F2EFE9]' : 'text-ink dark:text-[#F2EFE9]';

  return (
    <div
      aria-hidden="true"
      data-chapter-end-mark
      className={`mx-auto flex w-full max-w-[1600px] items-center gap-4 px-4 select-none sm:px-6 lg:px-8 ${className}`}
    >
      <span className={`h-px flex-1 ${ruleColor}`} />
      <BrandLogoMark size={15} className={`shrink-0 opacity-45 ${markColor}`} />
      <span className={`h-px flex-1 ${ruleColor}`} />
    </div>
  );
});
