import {
  ArchivalGrain,
  ChapterAtmosphere,
  CinemaLightbox,
  CinemaTimelineBar,
  CommandPalette,
  EditorialCursor,
  ExhibitionMode,
  Footer,
  GlobalMotion,
  JourneyDrawer,
  Navbar,
  PosterStudioModal,
  PresentationTour,
  PresenterShortcutsModal,
  ScrollCompassHUD,
  SeamlessIntro,
  SpotDetail,
  TripFinderModal,
} from '@components';
import { ShowcaseProvider } from '@context/ShowcaseProvider.jsx';
import { useLenis } from '@hooks';
import { HomePage } from '@pages';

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
        <JourneyDrawer />
        <TripFinderModal />
        <CommandPalette />
        <SpotDetail />
        <PosterStudioModal />
        <PresenterShortcutsModal />
        <ExhibitionMode />
        <PresentationTour />
        <CinemaLightbox />
      </div>
    </ShowcaseProvider>
  );
}
