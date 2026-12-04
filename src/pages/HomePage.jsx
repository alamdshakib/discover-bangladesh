import {
  BengalPortal,
  DualNatureReveal,
  EditorialStatement,
  KineticMarquee,
  ReelCinemaStage,
  Showcase,
  SpotAtlas,
  StatsStrip,
} from '@components';

export function HomePage() {
  return (
    <>
      <ReelCinemaStage />
      <DualNatureReveal />
      <StatsStrip />
      <KineticMarquee />
      <EditorialStatement />
      <Showcase />
      <KineticMarquee className="mt-20 sm:mt-28" />
      <SpotAtlas />
      <BengalPortal />
    </>
  );
}
