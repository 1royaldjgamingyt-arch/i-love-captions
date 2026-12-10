import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ChevronRight } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import {
  ConsentStatus,
  ensureGoogleSiteVerificationMeta,
  getAdSenseClientId,
  getStoredConsent,
  hasOptionalThirdPartyIntegrations,
  initializeAdSenseIfPermitted,
  isAdRestrictedRoute,
  setStoredConsent,
  trackPageViewIfPermitted,
} from '../lib/integrations';

interface LayoutProps {
  children: React.ReactNode;
  fullWidth?: boolean;
  hideFooter?: boolean;
}

const NAV_LINKS = [
  { label: 'Editor', to: '/video-caption-generator' },
  { label: 'My Projects', to: '/projects' },
  { label: 'Caption Styles', to: '/caption-styles' },
  { label: 'SRT Editor', to: '/srt-editor' },
  { label: 'Guides', to: '/guides' },
];

export const Layout: React.FC<LayoutProps> = ({
  children,
  fullWidth = false,
  hideFooter = false,
}) => {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [consent, setConsent] = useState<ConsentStatus>(() => getStoredConsent());
  const integrationsConfigured = hasOptionalThirdPartyIntegrations();

  // Close mobile drawer automatically on route navigation
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  // Sync optional Google Search Console, GA4, and AdSense integrations cleanly
  useEffect(() => {
    ensureGoogleSiteVerificationMeta();
    const onConsentChange = () => setConsent(getStoredConsent());
    window.addEventListener('ilc:consent-change', onConsentChange);
    return () => window.removeEventListener('ilc:consent-change', onConsentChange);
  }, []);

  useEffect(() => {
    if (!integrationsConfigured) return;
    trackPageViewIfPermitted(location.pathname);
    initializeAdSenseIfPermitted(location.pathname);
  }, [location.pathname, consent, integrationsConfigured]);

  const handleConsentChoice = (choice: 'accepted' | 'essential_only') => {
    setStoredConsent(choice);
    setConsent(choice);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#0B0C10] text-[#F1F3F9]">
      {/* Accessible Skip Navigation Link for Keyboard & Screen Reader Users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-indigo-500 focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Strict 3-Zone Top Bar Contract with safe-area & compact studio height on mobile */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0B0C10]/92 backdrop-blur-md pt-safe px-safe">
        <div
          className={`${
            fullWidth ? 'max-w-[1920px]' : 'max-w-7xl'
          } mx-auto px-3 sm:px-6 ${
            hideFooter ? 'h-12 sm:h-14 lg:h-16' : 'h-14 sm:h-16'
          } flex items-center justify-between gap-3 sm:gap-6 lg:gap-8`}
        >
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            aria-label="I Love Captions — Home"
            className="inline-flex items-center whitespace-nowrap shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            <BrandLogo size="md" />
          </Link>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-slate-300"
          >
            {NAV_LINKS.map((item) => {
              const active =
                location.pathname === item.to ||
                (item.to === '/guides' && location.pathname.startsWith('/guides/'));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b ${
                    active
                      ? 'text-white border-indigo-400'
                      : 'text-slate-300 border-transparent hover:text-white hover:border-white/25'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              to="/video-caption-generator"
              className="hidden sm:inline-flex items-center justify-center min-h-[38px] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all shadow-sm whitespace-nowrap shrink-0"
            >
              Generate Captions
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-1.5 rounded-lg border border-white/10 text-slate-200 hover:bg-white/5 active:bg-white/10 transition-colors"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer with backdrop & safe-area support */}
        {mobileOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
              className="md:hidden fixed inset-0 top-[calc(3.5rem+env(safe-area-inset-top,0px))] z-30 bg-black/60 backdrop-blur-[2px]"
            />
            <nav
              aria-label="Mobile navigation"
              className="md:hidden relative z-40 border-t border-white/[0.08] bg-[#101219] px-4 py-3 pb-safe-3 space-y-1 max-h-[calc(100dvh-4rem)] overflow-y-auto shadow-2xl"
            >
              {NAV_LINKS.map((item) => {
                const active =
                  location.pathname === item.to ||
                  (item.to === '/guides' && location.pathname.startsWith('/guides/'));
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-indigo-500/15 text-white border border-indigo-400/25'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <div className="pt-2.5">
                <Link
                  to="/video-caption-generator"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center w-full min-h-[46px] px-4 py-2.5 text-sm font-semibold text-white rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all"
                >
                  Generate Captions Free
                </Link>
              </div>
            </nav>
          </>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col min-w-0 focus:outline-none">
        {children}
      </main>

      {/* Non-intrusive consent banner — ONLY rendered if GA4 or AdSense IDs are actually configured */}
      {integrationsConfigured && consent === 'unset' && !hideFooter && (
        <div
          role="dialog"
          aria-label="Privacy and cookie preferences"
          className="fixed bottom-4 inset-x-4 sm:left-auto sm:right-6 sm:max-w-md z-50 rounded-2xl bg-[#12141E]/95 backdrop-blur-md border border-white/[0.12] p-4 shadow-2xl space-y-3"
        >
          <p className="text-xs text-slate-300 leading-relaxed">
            Your videos are always processed locally on your device. To keep I Love Captions free,
            we use optional analytics and non-intrusive ads on informational pages.{' '}
            <Link to="/privacy-policy" className="text-indigo-300 hover:underline">
              Privacy Policy
            </Link>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleConsentChoice('accepted')}
              className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-500 hover:bg-indigo-400 transition-colors"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => handleConsentChoice('essential_only')}
              className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] transition-colors"
            >
              Essential Only
            </button>
          </div>
        </div>
      )}

      {!hideFooter && (
        <footer className="border-t border-white/[0.08] bg-[#0D0F15] mt-16 sm:mt-20 pb-safe px-safe">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10">
              <div className="sm:col-span-2 lg:col-span-1 space-y-3">
                <Link
                  to="/"
                  aria-label="I Love Captions — Home"
                  className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  <BrandLogo size="md" />
                </Link>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Make Every Video Speak. Free, private browser-based AI video caption
                  generator and subtitle editor.
                </p>
                <p className="text-xs text-slate-500">
                  100% local video processing · Zero uploads
                </p>
              </div>

              <div>
                <h2 className="text-sm font-semibold text-white mb-3">Caption Tools</h2>
                <ul className="space-y-2.5 text-sm text-slate-400">
                  <li>
                    <Link to="/video-caption-generator" className="hover:text-white transition-colors">
                      AI Video Caption Generator
                    </Link>
                  </li>
                  <li>
                    <Link to="/projects" className="hover:text-white transition-colors">
                      My Local Projects
                    </Link>
                  </li>
                  <li>
                    <Link to="/auto-subtitle-generator" className="hover:text-white transition-colors">
                      Auto Subtitle Generator
                    </Link>
                  </li>
                  <li>
                    <Link to="/video-subtitle-maker" className="hover:text-white transition-colors">
                      Video Subtitle Maker
                    </Link>
                  </li>
                  <li>
                    <Link to="/srt-editor" className="hover:text-white transition-colors">
                      SRT &amp; VTT Editor
                    </Link>
                  </li>
                  <li>
                    <Link to="/subtitle-generator" className="hover:text-white transition-colors">
                      Subtitle File Generator
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h2 className="text-sm font-semibold text-white mb-3">Social Formats</h2>
                <ul className="space-y-2.5 text-sm text-slate-400">
                  <li>
                    <Link to="/animated-captions" className="hover:text-white transition-colors">
                      Animated Captions
                    </Link>
                  </li>
                  <li>
                    <Link to="/instagram-reels-captions" className="hover:text-white transition-colors">
                      Instagram Reels Captions
                    </Link>
                  </li>
                  <li>
                    <Link to="/youtube-shorts-captions" className="hover:text-white transition-colors">
                      YouTube Shorts Captions
                    </Link>
                  </li>
                  <li>
                    <Link to="/tiktok-captions" className="hover:text-white transition-colors">
                      TikTok Video Captions
                    </Link>
                  </li>
                  <li>
                    <Link to="/caption-styles" className="hover:text-white transition-colors">
                      35+ Caption Styles
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h2 className="text-sm font-semibold text-white mb-3">Resources</h2>
                <ul className="space-y-2.5 text-sm text-slate-400">
                  <li>
                    <Link to="/guides" className="hover:text-white transition-colors">
                      All Captioning Guides
                    </Link>
                  </li>
                  <li>
                    <Link to="/how-it-works" className="hover:text-white transition-colors">
                      How It Works
                    </Link>
                  </li>
                  <li>
                    <Link to="/faq" className="hover:text-white transition-colors">
                      Frequently Asked Questions
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/guides/how-to-add-captions-to-videos-for-free"
                      className="hover:text-white transition-colors"
                    >
                      Add Captions for Free
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/guides/how-to-convert-srt-to-vtt"
                      className="hover:text-white transition-colors"
                    >
                      SRT vs VTT Guide
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h2 className="text-sm font-semibold text-white mb-3">Company &amp; Legal</h2>
                <ul className="space-y-2.5 text-sm text-slate-400">
                  <li>
                    <Link to="/about" className="hover:text-white transition-colors">
                      About Us
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="hover:text-white transition-colors">
                      Contact Us
                    </Link>
                  </li>
                  <li>
                    <Link to="/privacy-policy" className="hover:text-white transition-colors">
                      Privacy Policy
                    </Link>
                  </li>
                  <li>
                    <Link to="/terms" className="hover:text-white transition-colors">
                      Terms &amp; Conditions
                    </Link>
                  </li>
                  <li>
                    <Link to="/disclaimer" className="hover:text-white transition-colors">
                      Disclaimer
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-12 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
              <p>© {new Date().getFullYear()} I Love Captions. All rights reserved.</p>
              <p>Processed locally on your device using WebAssembly &amp; HTML5 Video.</p>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};

export const Breadcrumbs: React.FC<{
  items: Array<{ label: string; to?: string }>;
}> = ({ items }) => {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-slate-400 mb-6">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={item.label}>
            {idx > 0 && <ChevronRight aria-hidden="true" className="w-3.5 h-3.5 text-slate-600 shrink-0" />}
            {item.to && !isLast ? (
              <Link to={item.to} className="hover:text-white transition-colors">
                {item.label}
              </Link>
            ) : (
              <span aria-current={isLast ? 'page' : undefined} className={isLast ? 'text-slate-200 font-medium' : ''}>
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

/**
 * Policy-compliant, responsive Google AdSense placement container.
 * - Renders NOTHING (null) when VITE_ADSENSE_CLIENT_ID is not configured,
 *   preventing empty boxes, fake ads, or wasted layout space.
 * - Never renders on interactive editor, project, or upload routes.
 * - Clearly labeled as "Advertisement" above the unit when active.
 */
export const AdPlacementSlot: React.FC<{
  slotId: string;
  adSlotCode?: string;
  className?: string;
}> = ({ slotId, adSlotCode, className = '' }) => {
  const location = useLocation();
  const insRef = useRef<HTMLModElement | null>(null);
  const clientId = getAdSenseClientId();
  const restricted = isAdRestrictedRoute(location.pathname);

  useEffect(() => {
    if (!clientId || restricted || !adSlotCode || !insRef.current) return;
    const consent = getStoredConsent();
    if (consent === 'unset') return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // AdSense script not yet ready or blocked by browser extension
    }
  }, [clientId, restricted, adSlotCode]);

  if (!clientId || restricted || !adSlotCode) {
    return null;
  }

  return (
    <aside
      aria-label="Advertisement"
      data-ad-placement={slotId}
      className={`w-full max-w-4xl mx-auto my-8 px-4 ${className}`}
    >
      <p className="text-[11px] text-slate-500 text-center mb-2 tracking-wide uppercase">
        Advertisement
      </p>
      <div className="min-h-[90px] rounded-xl bg-[#0F1118]/70 border border-white/[0.06] overflow-hidden flex items-center justify-center">
        <ins
          ref={insRef}
          className="adsbygoogle block w-full"
          data-ad-client={clientId}
          data-ad-slot={adSlotCode}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
};
