/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { BrandLoadingScreen } from './components/BrandLogo';
import { HomePage } from './pages/HomePage';

// Lazy-load secondary and heavy workspace routes so homepage LCP and initial JS bundle stay fast
const EditorPage = React.lazy(() =>
  import('./pages/EditorPage').then((m) => ({ default: m.EditorPage }))
);
const ProjectsPage = React.lazy(() =>
  import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);
const SubtitleGeneratorPage = React.lazy(() =>
  import('./pages/SubtitleGeneratorPage').then((m) => ({ default: m.SubtitleGeneratorPage }))
);
const SrtEditorPage = React.lazy(() =>
  import('./pages/SrtEditorPage').then((m) => ({ default: m.SrtEditorPage }))
);
const CaptionStylesPage = React.lazy(() =>
  import('./pages/CaptionStylesPage').then((m) => ({ default: m.CaptionStylesPage }))
);
const SeoLandingPage = React.lazy(() =>
  import('./pages/SeoLandingPage').then((m) => ({ default: m.SeoLandingPage }))
);
const GuidesHubPage = React.lazy(() =>
  import('./pages/GuidesHubPage').then((m) => ({ default: m.GuidesHubPage }))
);
const GuideArticlePage = React.lazy(() =>
  import('./pages/GuideArticlePage').then((m) => ({ default: m.GuideArticlePage }))
);
const HowItWorksPage = React.lazy(() =>
  import('./pages/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage }))
);
const PrivacyPolicyPage = React.lazy(() =>
  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = React.lazy(() =>
  import('./pages/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const AboutPage = React.lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = React.lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const DisclaimerPage = React.lazy(() =>
  import('./pages/DisclaimerPage').then((m) => ({ default: m.DisclaimerPage }))
);
const FaqPage = React.lazy(() =>
  import('./pages/FaqPage').then((m) => ({ default: m.FaqPage }))
);
const NotFoundPage = React.lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const RouteFallback: React.FC = () => (
  <BrandLoadingScreen message="Loading I Love Captions..." fullHeight />
);

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/video-caption-generator" element={<EditorPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/subtitle-generator" element={<SubtitleGeneratorPage />} />
          <Route path="/srt-editor" element={<SrtEditorPage />} />
          <Route path="/caption-styles" element={<CaptionStylesPage />} />

          {/* Dedicated SEO Landing Pages */}
          <Route
            path="/auto-subtitle-generator"
            element={<SeoLandingPage routePath="/auto-subtitle-generator" />}
          />
          <Route
            path="/video-subtitle-maker"
            element={<SeoLandingPage routePath="/video-subtitle-maker" />}
          />
          <Route
            path="/animated-captions"
            element={<SeoLandingPage routePath="/animated-captions" />}
          />
          <Route
            path="/instagram-reels-captions"
            element={<SeoLandingPage routePath="/instagram-reels-captions" />}
          />
          <Route
            path="/youtube-shorts-captions"
            element={<SeoLandingPage routePath="/youtube-shorts-captions" />}
          />
          <Route
            path="/tiktok-captions"
            element={<SeoLandingPage routePath="/tiktok-captions" />}
          />

          {/* Educational Guides Hub & Articles */}
          <Route path="/guides" element={<GuidesHubPage />} />
          <Route path="/guides/:slug" element={<GuideArticlePage />} />

          {/* Transparency, Legal, & Company Pages */}
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/disclaimer" element={<DisclaimerPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />

          {/* Genuine 404 Page (no soft-404 redirect) */}
          <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
    </BrowserRouter>
  );
}
