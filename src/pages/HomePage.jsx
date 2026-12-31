import {
  BengalPortal,
  EditorialStatement,
  FourRealmsShowcase,
  KineticMarquee,
  ReelCinemaStage,
  Showcase,
  SixSeasonsShowcase,
  SpotAtlas,
  StatsStrip,
} from '@components';

function SectionDivider({ index, label, meta }) {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-[1600px] px-4 pt-6 sm:px-6 lg:px-8"
    >
      <div className="flex items-center justify-between gap-4 border-t border-hairline-editorial pt-3 font-mono text-[10px] font-medium tracking-[0.2em] text-ink-soft uppercase tabular-nums dark:text-[#9C978E]">
        <span>
          {index} · {label}
        </span>
        {meta && <span className="hidden sm:inline">{meta}</span>}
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
      <StatsStrip />
      <KineticMarquee />
      <EditorialStatement />
      <SectionDivider index="SEC. 02" label="ARCHIVE COLLECTION" meta="48 COORDINATES · 08 DIVISIONS" />
      <Showcase />
      <KineticMarquee className="mt-20 sm:mt-28" />
      <SectionDivider index="SEC. 03" label="SIX SEASONS · ষড়ঋতু" meta="12 MONTHS · 06 RITU" />
      <SixSeasonsShowcase />
      <SectionDivider index="SEC. 04" label="TOPOGRAPHIC ATLAS" meta="23.6850° N · 90.3563° E" />
      <SpotAtlas />
      <SectionDivider index="SEC. 05" label="TWILIGHT PORTAL" meta="EXHIBITION FINALE" />
      <BengalPortal />
    </>
  );
}
