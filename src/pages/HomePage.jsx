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

export function HomePage() {
  return (
    <>
      <ReelCinemaStage />
      <FourRealmsShowcase />
      <StatsStrip />
      <KineticMarquee />
      <EditorialStatement />
      <Showcase />
      <KineticMarquee className="mt-20 sm:mt-28" />
      <SixSeasonsShowcase />
      <SpotAtlas />
      <BengalPortal />
    </>
  );
}
