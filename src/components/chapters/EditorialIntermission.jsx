import { memo } from 'react';
import { ArchitecturalRule } from '../ui/ArchitecturalRule.jsx';

/**
 * [Micro-Craft #12] Typographic Pull-Quote Intermission.
 * Serene, photo-free editorial breathing pause placed between Chapter 02 Sea and Chapter 03 Forest.
 */
export const EditorialIntermission = memo(function EditorialIntermission() {
  return (
    <aside
      data-editorial-intermission
      aria-label="Editorial intermission"
      className="mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-8"
    >
      <ArchitecturalRule className="bg-[var(--hairline-editorial)]" />
      <div className="py-24 text-center lg:py-32">
        <p
          className="text-base leading-[1.35] font-medium tracking-normal text-ink-soft dark:text-[#9C978E] sm:text-lg"
          style={{ fontFamily: "'Noto Serif Bengali', 'Hind Siliguri', serif" }}
        >
          নদীমাতৃক বাংলা
        </p>
        <blockquote
          className="editorial-hanging mx-auto mt-5 max-w-4xl pb-[0.14em] -mb-[0.14em] font-serif leading-[1.16] font-normal italic text-ink dark:text-[#F2EFE9]"
          style={{ fontSize: 'clamp(2.1rem, 4.4vw, 4.25rem)' }}
        >
          “A land written in silt, monsoon, and light.”
        </blockquote>
      </div>
      <ArchitecturalRule className="bg-[var(--hairline-editorial)]" />
    </aside>
  );
});
