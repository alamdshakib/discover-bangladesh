import { lazy, Suspense, useCallback, useState } from 'react';
import {
  BookSpineHead,
  ChapterAtmosphere,
  ChapterRail,
  CinemaTimelineBar,
  EditorialCursor,
  Footer,
  GlobalMotion,
  Navbar,
  PresenterShortcutsModal,
  ScrollCompassHUD,
  SeamlessIntro,
  SeasonalAtmosphere,
} from '@components';
import { ShowcaseProvider } from '@context/ShowcaseProvider.jsx';
import { useLenis, useShowcase } from '@hooks';
import { HomePage } from '@pages';
import { MEDIA } from '@animations';
import { SectionErrorBoundary } from './components/SectionErrorBoundary.jsx';
import { JourneyDrawer } from './components/JourneyDrawer.jsx';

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
    tripFinderOpen,
    commandPaletteOpen,
    activeSpot,
    posterStudioOpen,
    lightbox,
  } = useShowcase();

  return (
    <>
      <SectionErrorBoundary compact title="Journey drawer unavailable">
        <JourneyDrawer />
      </SectionErrorBoundary>
      <Suspense fallback={null}>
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
    </>
  );
}

export default function App() {
  useLenis();
  const [introComplete, setIntroComplete] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia(MEDIA.reduceMotion).matches
  );
  const handleIntroStart = useCallback(() => setIntroComplete(false), []);
  const handleIntroComplete = useCallback(() => setIntroComplete(true), []);

  return (
    <ShowcaseProvider>
      <div
        data-page-wrapper
        className="relative min-h-screen"
        style={{
          '--chapter-accent': '#2D5A3D',
          '--chapter-glow': 'rgba(45, 90, 61, 0.12)',
        }}
      >
        <SeamlessIntro
          onIntroStart={handleIntroStart}
          onIntroComplete={handleIntroComplete}
        />
        <GlobalMotion />
        <EditorialCursor />
        <ChapterAtmosphere />
        <SeasonalAtmosphere introComplete={introComplete} />
        <ChapterRail />
        <BookSpineHead />
        <Navbar />
        <main className="relative z-10 bg-canvas transition-colors duration-[900ms] ease-out">
          <HomePage introComplete={introComplete} />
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
