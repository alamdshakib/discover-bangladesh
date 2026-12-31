import {
  AtmosphereCurtain,
  BengalPortal,
  EditorialStatement,
  FourRealmsShowcase,
  KineticMarquee,
  ReelCinemaStage,
  RiversAndLightGallery,
  Showcase,
  SixSeasonsShowcase,
  SpotAtlas,
  StatsStrip,
} from '@components';
import { ArchitecturalRule } from '../components/ui/ArchitecturalRule.jsx';

function SectionDivider({ index, label, meta }) {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-[1600px] px-4 pt-6 sm:px-6 lg:px-8"
    >
      {/* [Micro-Craft #13] Architectural hairline drawing rule */}
      <ArchitecturalRule className="bg-[var(--hairline-editorial)]" />
      <div className="flex items-baseline justify-between gap-4 pt-3 font-mono text-[10px] font-medium tracking-[0.2em] text-ink-soft uppercase tabular-nums dark:text-[#9C978E]">
        <span>
          {index} · {label}
        </span>
        {meta && <span className="hidden tabular-nums sm:inline">{meta}</span>}
      </div>
    </div>
  );
}

export function HomePage() {
  return (
    <>
      <ReelCinemaStage />
      <SectionDivider index="SEC. 01" label="FOUR REALMS" meta="04 LANDSCAPES · BENGAL" />
      <FourRealmsShowcase />
      <AtmosphereCurtain />
      <StatsStrip />
      <KineticMarquee />
      <EditorialStatement />
      <SectionDivider index="SEC. 02" label="ARCHIVE COLLECTION" meta="48 COORDINATES · 08 DIVISIONS" />
      <Showcase />
      <div className="mt-20 sm:mt-28">
        <SectionDivider index="SEC. 03" label="RIVERS & LIGHT" meta="07 PLATES · HORIZONTAL ESSAY" />
        <RiversAndLightGallery />
      </div>
      <SectionDivider index="SEC. 04" label="SIX SEASONS · ষড়ঋতু" meta="12 MONTHS · 06 RITU" />
      <SixSeasonsShowcase />
      <SectionDivider index="SEC. 05" label="TOPOGRAPHIC ATLAS" meta="23.6850° N · 90.3563° E" />
      <div className="mt-6">
        <SpotAtlas />
      </div>
      <BengalPortal />
    </>
  );
}
