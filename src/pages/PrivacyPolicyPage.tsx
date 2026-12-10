import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Database, Lock, ShieldCheck, SlidersHorizontal, Trash2 } from 'lucide-react';
import { Layout, Breadcrumbs } from '../components/Layout';
import { clearAllLocalData, getLocalStorageInfo } from '../lib/storage';
import { usePageSEO } from '../lib/seo';
import {
  ConsentStatus,
  getStoredConsent,
  getSupportEmail,
  hasOptionalThirdPartyIntegrations,
  setStoredConsent,
} from '../lib/integrations';

export const PrivacyPolicyPage: React.FC = () => {
  const supportEmail = getSupportEmail();
  const integrationsActive = hasOptionalThirdPartyIntegrations();

  usePageSEO({
    title: 'Privacy Policy & Local Data Controls | I Love Captions',
    description:
      'Read how I Love Captions protects your videos with 100% browser-based processing, zero server video uploads, and one-click local storage removal.',
    path: '/privacy-policy',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Privacy Policy', path: '/privacy-policy' },
    ],
  });

  const [storageInfo, setStorageInfo] = useState<Awaited<
    ReturnType<typeof getLocalStorageInfo>
  > | null>(null);
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [consent, setConsent] = useState<ConsentStatus>(() => getStoredConsent());

  const refreshInfo = async () => {
    const info = await getLocalStorageInfo();
    setStorageInfo(info);
  };

  useEffect(() => {
    void refreshInfo();
  }, []);

  const handleClearAll = async () => {
    setClearing(true);
    setCleared(false);
    await clearAllLocalData();
    await refreshInfo();
    setClearing(false);
    setCleared(true);
  };

  const handleUpdateConsent = (choice: 'accepted' | 'essential_only') => {
    setStoredConsent(choice);
    setConsent(choice);
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Privacy Policy' }]} />

        <header className="space-y-4 mb-10">
          <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-sm text-slate-400">Last updated: December 2026</p>
          <p className="text-base text-slate-300 leading-relaxed">
            I Love Captions is engineered around a local-first architecture. Your videos, spoken
            audio, and edited captions are processed directly inside your web browser and are never
            uploaded to I Love Captions servers. This policy transparently explains what stays on
            your device, which external services your browser connects to, and how to manage your
            privacy choices.
          </p>
        </header>

        {/* Interactive On-Device Storage Control Panel */}
        <section className="rounded-2xl p-6 sm:p-7 bg-[#12141C] border border-white/[0.1] mb-8 space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
                <Database className="w-5 h-5 text-indigo-400" />
                Manage Your Local Browser Data
              </h2>
              <p className="text-xs text-slate-400 max-w-xl leading-relaxed">
                I Love Captions uses your browser&apos;s IndexedDB and localStorage to save your
                caption projects, custom fonts, and editor preferences locally, plus browser Cache
                Storage when you download an on-device Whisper speech model. You can erase all of it
                anytime below.
              </p>
            </div>

            <button
              type="button"
              disabled={clearing}
              onClick={() => void handleClearAll()}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2.5 rounded-xl text-xs font-semibold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              {clearing ? 'Clearing...' : 'Clear All Local Data'}
            </button>
          </div>

          {storageInfo && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/[0.06] text-xs">
              <div>
                <span className="text-slate-500 block">Saved Local Projects</span>
                <span className="text-white font-medium font-mono tabular-nums mt-0.5 block">
                  {storageInfo.savedProjectCount > 0
                    ? `${storageInfo.savedProjectCount} ${
                        storageInfo.savedProjectCount === 1 ? 'project' : 'projects'
                      } · ${storageInfo.totalProjectSegments} captions`
                    : storageInfo.hasDraft
                    ? `1 legacy draft · ${storageInfo.segmentCount} captions`
                    : 'None'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Last Saved</span>
                <span className="text-white font-medium mt-0.5 block">
                  {storageInfo.latestSavedAt
                    ? new Date(storageInfo.latestSavedAt).toLocaleString()
                    : 'Not stored'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Browser Origin Storage</span>
                <span className="text-white font-medium font-mono tabular-nums mt-0.5 block">
                  {storageInfo.estimatedUsageMB !== null
                    ? `${storageInfo.estimatedUsageMB} MB`
                    : 'Unavailable'}
                </span>
              </div>
            </div>
          )}

          {cleared && (
            <p role="status" className="text-xs text-emerald-300 flex items-center gap-1.5 pt-1">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              All I Love Captions IndexedDB projects, local preferences, and cached AI models have
              been removed from this browser.
            </p>
          )}
        </section>

        {/* Optional Privacy Preference Control (shown when analytics/advertising integrations are enabled) */}
        {integrationsActive && (
          <section className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] mb-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
                Analytics &amp; Cookie Preference
              </h2>
              <p className="text-xs text-slate-400">
                Current preference:{' '}
                <strong className="text-slate-200">
                  {consent === 'accepted'
                    ? 'Optional analytics & ads enabled'
                    : consent === 'essential_only'
                    ? 'Essential storage only'
                    : 'Not yet selected'}
                </strong>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleUpdateConsent('accepted')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  consent === 'accepted'
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                }`}
              >
                Allow Optional
              </button>
              <button
                type="button"
                onClick={() => handleUpdateConsent('essential_only')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  consent === 'essential_only'
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                }`}
              >
                Essential Only
              </button>
            </div>
          </section>
        )}

        {/* Detailed Policy Prose */}
        <article className="space-y-8 text-sm text-slate-300 leading-relaxed">
          <section className="space-y-2.5">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-400" />
              1. Local Browser Video Processing (Zero Video Uploads)
            </h2>
            <p className="text-slate-400">
              When you select a video file in I Love Captions, your browser creates a temporary local
              Blob URL in memory. Audio extraction runs locally via the HTML5 Web Audio API (or
              local FFmpeg WebAssembly for large streams), speech recognition runs locally inside a
              Web Worker via WebAssembly, and video export renders locally via HTML5 Canvas and
              browser media encoders. Your video files, audio tracks, and subtitle transcripts do
              not leave your device.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              2. Local Project Saving &amp; Browser Storage
            </h2>
            <p className="text-slate-400">
              To save your editing progress across browser refreshes and allow multi-project
              management in{' '}
              <Link to="/projects" className="text-indigo-300 hover:underline">
                My Projects
              </Link>
              , I Love Captions stores project metadata, caption segments, timestamps, style
              settings, audio settings, and uploaded custom fonts inside your browser&apos;s
              IndexedDB database. Lightweight editor preferences (such as favorite caption presets,
              custom keyboard shortcuts, and privacy preferences) are stored in browser{' '}
              <code>localStorage</code>. Raw video files are never stored in IndexedDB—only small
              metadata fields and an optional preview thumbnail.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-xl font-bold text-white">
              3. Third-Party Resource Downloads &amp; Network Requests
            </h2>
            <p className="text-slate-400">
              While your media stays local, standard web hosting and optional client-side tool
              assets require your browser to fetch resources from the following third-party networks
              (which receive standard HTTP connection data such as your IP address and browser user
              agent, but never your video files or transcripts):
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-400">
              <li>
                <strong className="text-slate-200">Hugging Face Hub CDN:</strong> Fetched only when
                you run automatic speech recognition, to download open-source Whisper model weights
                into your local browser Cache Storage.
              </li>
              <li>
                <strong className="text-slate-200">Public FFmpeg WebAssembly CDN (unpkg):</strong>{' '}
                Fetched only on demand when your browser requires FFmpeg WebAssembly to decode large
                streams or package an MP4 export.
              </li>
              <li>
                <strong className="text-slate-200">Google Fonts:</strong> Delivers web typography
                used across the interface and curated caption font library.
              </li>
              <li>
                <strong className="text-slate-200">Hosting Infrastructure:</strong> Standard web
                server access logs (such as request URL, timestamp, and HTTP status code) may be
                recorded temporarily by our hosting provider for reliability and security.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-xl font-bold text-white">
              4. Cookies, Analytics &amp; Google AdSense Advertising
            </h2>
            <p className="text-slate-400">
              I Love Captions does not require user accounts or login cookies. To understand
              aggregate site usage (such as which guides are most helpful) and keep the tool free
              without watermarks, we support optional integration with{' '}
              <strong className="text-slate-200">Google Analytics 4</strong> and{' '}
              <strong className="text-slate-200">Google AdSense</strong> on informational pages
              (never inside the interactive video editor workspace).
            </p>
            <p className="text-slate-400">
              When Google AdSense is enabled, Google and its third-party vendors may use cookies
              (including the DoubleClick / advertising cookies) to serve ads based on your visits to
              this website or other sites on the internet, subject to your consent choices and
              applicable regional privacy laws. You can opt out of personalized advertising anytime
              through{' '}
              <a
                href="https://adssettings.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-300 hover:underline"
              >
                Google Ads Settings
              </a>{' '}
              or learn how Google uses data on partner sites at{' '}
              <a
                href="https://policies.google.com/technologies/partner-sites"
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-300 hover:underline"
              >
                Google Privacy &amp; Terms
              </a>
              .
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-xl font-bold text-white">
              5. Your Privacy Rights &amp; Contact Information
            </h2>
            <p className="text-slate-400">
              Because I Love Captions does not maintain user accounts or store your videos on remote
              servers, you have direct control over your data right inside your browser—you can
              export project backups as JSON, delete individual projects, or wipe all local browser
              data using the control at the top of this page.
            </p>
            <p className="text-slate-400">
              If you contact us by email, we use your message solely to respond to your inquiry. For
              any privacy questions or requests, please visit our{' '}
              <Link to="/contact" className="text-indigo-300 hover:underline">
                Contact page
              </Link>{' '}
              or email{' '}
              <a href={`mailto:${supportEmail}`} className="text-indigo-300 hover:underline">
                {supportEmail}
              </a>
              .
            </p>
          </section>
        </article>
      </div>
    </Layout>
  );
};
