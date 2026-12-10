import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Cpu, Globe, Lock, Sparkles } from 'lucide-react';
import { Layout, Breadcrumbs } from '../components/Layout';
import { usePageSEO } from '../lib/seo';

export const AboutPage: React.FC = () => {
  usePageSEO({
    title: 'About I Love Captions – Private Browser Captioning',
    description:
      'Learn why I Love Captions was built as a free, local-first AI video caption generator powered by WebAssembly so creators can subtitle videos privately.',
    path: '/about',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'About Us', path: '/about' },
    ],
  });

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-12">
        <header className="space-y-4">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'About Us' }]} />
          <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
            Built to make every video speak
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            I Love Captions started with a straightforward question: why should adding accurate
            captions to a video require uploading private footage to a remote server, signing up for
            an account, and paying a subscription just to remove a watermark?
          </p>
          <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
            Whether you are an independent creator editing short-form Reels and Shorts, a teacher
            making lectures accessible to deaf and hard-of-hearing students, a podcaster repurposing
            interviews, or a marketer localizing product clips, readable subtitles should be fast,
            private, and accessible from any modern web browser.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-2.5">
            <Lock className="w-5 h-5 text-indigo-400" />
            <h2 className="font-display text-lg font-semibold text-white">Local-First Privacy</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Modern browsers include WebAssembly, Web Workers, Web Audio, and HTML5 video
              pipelines. Running the entire captioning workflow directly on your device eliminates
              upload wait times and keeps unreleased client footage completely private.
            </p>
          </div>

          <div className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-2.5">
            <Cpu className="w-5 h-5 text-indigo-400" />
            <h2 className="font-display text-lg font-semibold text-white">Open Speech Models</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              I Love Captions runs open-source Whisper speech recognition locally via ONNX
              WebAssembly, enabling creators worldwide to generate timestamped transcripts across
              90+ languages without API keys or cloud queues.
            </p>
          </div>

          <div className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-2.5">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <h2 className="font-display text-lg font-semibold text-white">Editorial Typography</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Every preset in our 35+ style library is designed for legibility across phones and
              desktop screens, with customizable fonts, custom font uploads, outlines, shadows,
              word-level highlights, and 12 aspect ratios.
            </p>
          </div>

          <div className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-2.5">
            <Globe className="w-5 h-5 text-indigo-400" />
            <h2 className="font-display text-lg font-semibold text-white">
              Transparent Free Model
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Because your device performs the heavy computation instead of remote cloud servers, we
              can keep I Love Captions free without watermarks or mandatory accounts—supported by
              non-intrusive advertising on informational pages only.
            </p>
          </div>
        </div>

        <section className="space-y-4 border-t border-white/[0.08] pt-10">
          <h2 className="font-display text-2xl font-bold text-white">
            Honest engineering &amp; accessibility standards
          </h2>
          <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
            Browser-based processing has real technical boundaries—export speed and maximum
            supported video length depend on your computer or phone&apos;s RAM, CPU, and supported
            codecs. We believe in being upfront about those trade-offs rather than hiding behind
            inflated claims. Learn more in our{' '}
            <Link to="/how-it-works" className="text-indigo-300 hover:underline">
              How It Works overview
            </Link>
            , browse practical answers in our{' '}
            <Link to="/faq" className="text-indigo-300 hover:underline">
              FAQ
            </Link>
            , or inspect your local browser storage anytime on our{' '}
            <Link to="/privacy-policy" className="text-indigo-300 hover:underline">
              Privacy Policy
            </Link>{' '}
            page.
          </p>
        </section>

        <section className="rounded-2xl p-7 bg-[#12141C] border border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-white">
              Try I Love Captions in your browser right now
            </h2>
            <p className="text-sm text-slate-400">
              No account registration, local video processing, and zero watermarks.
            </p>
          </div>
          <Link
            to="/video-caption-generator"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 whitespace-nowrap"
          >
            Open Caption Editor
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>
      </div>
    </Layout>
  );
};
