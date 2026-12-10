import React, { Suspense } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { BrandLoadingScreen } from '../components/BrandLogo';
import { Layout, Breadcrumbs } from '../components/Layout';
import { usePageSEO } from '../lib/seo';

const VideoEditorWorkspace = React.lazy(() =>
  import('../components/editor/VideoEditorWorkspace').then((mod) => ({
    default: mod.VideoEditorWorkspace,
  }))
);

export const SubtitleGeneratorPage: React.FC = () => {
  usePageSEO({
    title: 'Video Subtitle Generator (SRT, VTT, TXT) | I Love Captions',
    description:
      'Create synced SRT, WebVTT, and plain text transcripts from MP4, MOV, or WebM videos directly inside your browser using local Whisper speech recognition.',
    path: '/subtitle-generator',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Online Subtitle Generator', path: '/subtitle-generator' },
    ],
  });

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-8">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Subtitle Generator' }]} />
        <div className="max-w-3xl space-y-3 mb-8">
          <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
            Online Video Subtitle Generator
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Automatically generate synced SRT, VTT, and TXT subtitle tracks for YouTube videos,
            courses, webinars, and podcasts. Everything runs on your device with zero uploads.
          </p>
        </div>
      </div>

      {/* Embedded Lazy-Loaded Studio */}
      <div className="border-y border-white/[0.08] bg-[#0B0C10]">
        <Suspense
          fallback={<BrandLoadingScreen message="Loading subtitle generator workspace..." />}
        >
          <VideoEditorWorkspace initialPresetId="clean-professional" />
        </Suspense>
      </div>

      {/* Supporting Format & Platform Guide */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-8">
          Subtitle format guide by platform
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              format: 'SRT (.srt)',
              bestFor: 'YouTube, LinkedIn, Premiere Pro, DaVinci Resolve',
              points: [
                'Accepted by almost every video platform and NLE',
                'Standard millisecond timestamps for clean sync',
                'Improves video discoverability and watch completion',
              ],
            },
            {
              format: 'WebVTT (.vtt)',
              bestFor: 'HTML5 web players, Vimeo, LMS courses, SaaS docs',
              points: [
                'Native browser <track> standard for accessibility',
                'Clean UTF-8 encoding for multilingual accents',
                'Lightweight text track for fast web delivery',
              ],
            },
            {
              format: 'Plain Text (.txt)',
              bestFor: 'Show notes, blog drafts, transcripts, study guides',
              points: [
                'Strips timecodes for clean readable paragraphs',
                'Ideal for repurposing podcasts into articles',
                'Instant copy-paste into newsletters or docs',
              ],
            },
          ].map((card) => (
            <div
              key={card.format}
              className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-4"
            >
              <div>
                <h3 className="font-display text-lg font-semibold text-white">{card.format}</h3>
                <p className="text-xs text-indigo-300 mt-1">{card.bestFor}</p>
              </div>
              <ul className="space-y-2 text-sm text-slate-400">
                {card.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-4 text-sm">
          <Link
            to="/srt-editor"
            className="inline-flex items-center gap-1.5 font-semibold text-indigo-300 hover:text-indigo-200"
          >
            Already have an SRT file? Edit it in our SRT Editor
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </Layout>
  );
};
