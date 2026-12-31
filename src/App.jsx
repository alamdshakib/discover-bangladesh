import { lazy, Suspense } from 'react';
import {
  ArchivalGrain,
  ChapterAtmosphere,
  CinemaTimelineBar,
  EditorialCursor,
  Footer,
  GlobalMotion,
  Navbar,
  PresenterShortcutsModal,
  ScrollCompassHUD,
  SeamlessIntro,
} from '@components';
import { ShowcaseProvider } from '@context/ShowcaseProvider.jsx';
import { useLenis, useShowcase } from '@hooks';
import { HomePage } from '@pages';
import { SectionErrorBoundary } from './components/SectionErrorBoundary.jsx';

const JourneyDrawer = lazy(() =>
  import('./components/JourneyDrawer.jsx').then((m) => ({ default: m.JourneyDrawer }))
);
const TripFinderModal = lazy(() =>
  import('./components/TripFinderModal.jsx').then((m) => ({ default: m.TripFinderModal }))
);
const CommandPalette = lazy(() =>
  import('./components/CommandPalette.jsx').then((m) => ({ default: m.CommandPalette }))
);
const SpotDetail = lazy(() =>
  import('./components/detail/SpotDetail.jsx').then((m) => ({ default: m.SpotDetail }))
);
const PosterStudioModal = lazy(() =>
  import('./components/PosterStudioModal.jsx').then((m) => ({ default: m.PosterStudioModal }))
);
const CinemaLightbox = lazy(() =>
  import('./components/CinemaLightbox.jsx').then((m) => ({ default: m.CinemaLightbox }))
);

function AppOverlays() {
  const {
    journeyDrawerOpen,
    journeySpots,
    tripFinderOpen,
    commandPaletteOpen,
    activeSpot,
    posterStudioOpen,
    lightbox,
  } = useShowcase();

  return (
    <Suspense fallback={null}>
      {(journeyDrawerOpen || journeySpots.length > 0) && (
        <SectionErrorBoundary compact title="Journey drawer unavailable">
          <JourneyDrawer />
        </SectionErrorBoundary>
      )}
      {tripFinderOpen && <TripFinderModal />}
      {commandPaletteOpen && <CommandPalette />}
      {Boolean(activeSpot) && <SpotDetail />}
      {posterStudioOpen && (
        <SectionErrorBoundary
          title="Poster Studio unavailable"
          description="Canvas export hit a temporary issue. Retry to reopen Poster Studio."
        >
          <PosterStudioModal />
        </SectionErrorBoundary>
      )}
      {Boolean(lightbox) && <CinemaLightbox />}
    </Suspense>
  );
}

export default function App() {
  useLenis();

  return (
    <ShowcaseProvider>
      <div
        data-page-wrapper
        className="relative min-h-screen"
        style={{
          '--chapter-accent': '#10b981',
          '--chapter-glow': 'rgba(16, 185, 129, 0.16)',
        }}
      >
        <SeamlessIntro />
        <GlobalMotion />
        <ArchivalGrain />
        <EditorialCursor />
        <ChapterAtmosphere />
        <Navbar />
        <main className="relative z-0">
          <HomePage />
        </main>
        <Footer />
        <ScrollCompassHUD />
        <CinemaTimelineBar />
        <AppOverlays />
        <PresenterShortcutsModal />
      </div>
    </ShowcaseProvider>
  );
}
