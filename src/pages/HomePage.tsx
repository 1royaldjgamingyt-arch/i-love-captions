import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Cpu,
  Download,
  FileText,
  Film,
  Globe,
  Lock,
  Palette,
  Play,
  Pause,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { Layout, AdPlacementSlot } from '../components/Layout';
import { LivePresetPreview } from '../components/LivePresetPreview';
import { CAPTION_PRESETS, SUPPORTED_LANGUAGES, getPresetById } from '../data/presets';
import { usePageSEO } from '../lib/seo';

import heroImg16x9 from '../assets/images/hero_creator_studio_1796818285531.jpg';
import heroImg9x16 from '../assets/images/preview_vertical_reel_1796818286262.jpg';
import gamingImg from '../assets/images/preview_gaming_desk_1796818286641.jpg';

const HERO_IMG_16_9 = heroImg16x9;
const HERO_IMG_9_16 = heroImg9x16;
const GAMING_IMG = gamingImg;

const HERO_DEMO_PRESET_IDS = [
  'mrbeast-inspired',
  'hormozi-inspired',
  'tiktok-bold',
  'clean-podcast',
  'neon-gaming',
  'cinematic-gold',
];

const FEATURED_GALLERY_IDS = [
  'viral-yellow-pop',
  'mrbeast-inspired',
  'clean-podcast',
  'neon-gaming',
  'cinematic-gold',
  'karaoke-highlight',
];

const HOME_FAQS = [
  {
    question: 'Is I Love Captions really free without watermarks or accounts?',
    answer:
      'Yes. I Love Captions is free to use with no signup, no credit card, and no watermarks added to exported videos or subtitle files. All speech recognition and video rendering happen on your own device.',
  },
  {
    question: 'Are my videos uploaded to a cloud server?',
    answer:
      'Never. Your video files stay strictly inside your browser tab. Audio decoding uses the browser Web Audio API, transcription runs locally via WebAssembly Whisper models, and video rendering runs locally via Canvas and browser video encoders.',
  },
  {
    question: 'Which video formats and aspect ratios are supported?',
    answer:
      'You can import MP4, MOV, and WebM videos supported by your browser codecs. When exporting, choose Original, 2160p 4K, 1440p 2K, 1080p, 720p, or 480p (based on your source video and device) across 12 aspect ratios including 9:16, 16:9, 1:1, 4:5, 21:9, and custom dimensions.',
  },
  {
    question: 'How accurate is browser-based AI speech recognition?',
    answer:
      'I Love Captions uses open-source Whisper models compiled to WebAssembly. You can pick Whisper Tiny (~40 MB) for fast transcription or Whisper Base (~75 MB) for higher accuracy across 90+ languages, then fine-tune any word or timestamp directly in the editor.',
  },
  {
    question: 'Can I edit or export SRT, VTT, and TXT subtitle files?',
    answer:
      'Yes. You can import existing SRT or VTT subtitle files, adjust timing and text, customize individual word colors, and export updated SRT, VTT, or plain TXT transcripts alongside burned-in captioned videos.',
  },
  {
    question: 'Does I Love Captions work on iPhone, Android, and tablets?',
    answer:
      'Yes. The responsive editor adapts to smartphones, tablets, and desktop screens. For very long or high-bitrate 4K clips, desktop browsers provide more memory headroom for full-resolution local rendering.',
  },
];

export const HomePage: React.FC = () => {
  usePageSEO({
    title: 'Free AI Video Caption Generator Online | I Love Captions',
    description:
      'Make Every Video Speak. Generate free AI video captions privately in your browser, style 35+ animated presets, customize fonts, and export without watermarks.',
    path: '/',
    includeWebApplication: true,
    faqs: HOME_FAQS,
  });

  const [demoPresetId, setDemoPresetId] = useState<string>('mrbeast-inspired');
  const [demoAspect, setDemoAspect] = useState<'16:9' | '9:16'>('16:9');
  const [demoPlaying, setDemoPlaying] = useState(true);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const demoPreset = useMemo(() => getPresetById(demoPresetId), [demoPresetId]);

  const featuredGalleryPresets = useMemo(
    () => FEATURED_GALLERY_IDS.map((id) => getPresetById(id)),
    []
  );

  return (
    <Layout>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-40 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.16),transparent_65%)]"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-14 sm:pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-5 sm:space-y-6 min-w-0">
              <p className="text-xs sm:text-sm font-medium text-indigo-300">
                I Love Captions · Make Every Video Speak.
              </p>

              <h1 className="font-display cf-text-hero font-extrabold tracking-tight text-white">
                Free AI Video Caption Generator
              </h1>

              <p className="cf-text-lead text-slate-300 max-w-xl">
                Automatically generate captions for your videos, customize them with stylish fonts
                and animations, and export professional captioned videos. 100% private browser-based
                processing. No login required.
              </p>

              {/* Primary & Secondary CTAs */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Link
                  to="/video-caption-generator"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all shadow-lg shadow-indigo-500/20 whitespace-nowrap"
                >
                  Generate Captions Free
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/caption-styles"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] transition-colors whitespace-nowrap"
                >
                  Explore Caption Styles
                </Link>
              </div>

              {/* Clean Unboxed Trust Highlights */}
              <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-2 text-xs sm:text-sm text-slate-400">
                <span className="text-slate-200">100% Free to Use</span>
                <span aria-hidden="true">·</span>
                <span>No Signup Required</span>
                <span aria-hidden="true">·</span>
                <span>No Watermarks</span>
                <span aria-hidden="true">·</span>
                <span>Private Browser Processing</span>
                <span aria-hidden="true">·</span>
                <span>{CAPTION_PRESETS.length} Caption Styles</span>
              </div>
            </div>

            {/* Right Interactive Live Video Editing Preview */}
            <div className="lg:col-span-6 min-w-0 cf-hero-enter">
              <div className="rounded-2xl bg-[#12141C] border border-white/[0.1] overflow-hidden shadow-2xl">
                {/* Preview Toolbar */}
                <div className="flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-white/[0.08] bg-[#0F1118]">
                  <div className="flex items-center gap-2 text-xs text-slate-300 min-w-0">
                    <button
                      type="button"
                      onClick={() => setDemoPlaying((p) => !p)}
                      aria-label={demoPlaying ? 'Pause live style preview' : 'Play live style preview'}
                      className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-[28px] sm:min-h-[28px] rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-white transition-colors shrink-0"
                    >
                      {demoPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                      )}
                    </button>
                    <span className="font-medium text-white truncate">{demoPreset.name}</span>
                  </div>

                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0B0C10] border border-white/[0.06] shrink-0">
                    <button
                      type="button"
                      onClick={() => setDemoAspect('16:9')}
                      className={`min-h-[32px] sm:min-h-0 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                        demoAspect === '16:9'
                          ? 'bg-indigo-500 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      16:9
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoAspect('9:16')}
                      className={`min-h-[32px] sm:min-h-0 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                        demoAspect === '9:16'
                          ? 'bg-indigo-500 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      9:16
                    </button>
                  </div>
                </div>

                {/* Live Canvas Video Stage */}
                <div className="relative bg-[#090A0E] flex items-center justify-center p-3 sm:p-4 min-h-[240px] sm:min-h-[340px]">
                  <div
                    className={`relative overflow-hidden rounded-xl border border-white/[0.08] bg-black max-w-full ${
                      demoAspect === '9:16' ? 'w-[180px] sm:w-[200px] aspect-[9/16]' : 'w-full aspect-video'
                    }`}
                  >
                    <LivePresetPreview
                      preset={demoPreset}
                      backgroundImage={demoAspect === '9:16' ? HERO_IMG_9_16 : HERO_IMG_16_9}
                      aspect={demoAspect}
                      customSampleText="Make every video speak so viewers watch till the end."
                      animate={demoPlaying}
                    />
                  </div>
                </div>

                {/* Interactive Preset Selector Strip */}
                <div className="p-3.5 sm:p-4 border-t border-white/[0.08] bg-[#10121A] space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-400">Try a caption preset live:</span>
                    <Link
                      to={`/video-caption-generator?preset=${demoPreset.id}`}
                      className="text-indigo-300 hover:text-indigo-200 font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      Use in Editor
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {HERO_DEMO_PRESET_IDS.map((id) => {
                      const p = getPresetById(id);
                      const active = demoPreset.id === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setDemoPresetId(p.id)}
                          className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-indigo-500 text-white'
                              : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1] hover:text-white'
                          }`}
                        >
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <AdPlacementSlot slotId="home-below-hero" />

      {/* SECTION 1: HOW IT WORKS */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <p className="text-sm font-medium text-indigo-400 mb-2">Workflow</p>
          <h2 className="font-display cf-text-h2 font-bold text-white tracking-tight">
            How automatic browser captioning works
          </h2>
          <p className="text-slate-400 mt-3 leading-relaxed">
            Skip slow cloud upload queues and subscription paywalls. I Love Captions runs the entire
            speech-to-subtitle pipeline right inside your browser tab.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01',
              title: 'Select your local video',
              body: 'Drag and drop an MP4, MOV, or WebM clip. I Love Captions reads dimensions, duration, and audio locally without uploading a single byte.',
            },
            {
              step: '02',
              title: 'Transcribe with local Whisper',
              body: 'Download an open-source Whisper WebAssembly model once into browser cache and generate timestamped word-level captions offline-ready.',
            },
            {
              step: '03',
              title: 'Style & highlight words',
              body: `Pick from ${CAPTION_PRESETS.length} creator-tested caption presets, upload custom fonts, customize outlines and colors, or highlight individual words directly on the timeline.`,
            },
            {
              step: '04',
              title: 'Export video or subtitles',
              body: 'Burn animated captions into 12 aspect ratios (including 9:16, 16:9, 4:5, 1:1, and custom sizes) with audio controls preserved, or export clean SRT, VTT, and TXT files.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] flex flex-col justify-between"
            >
              <div>
                <span className="font-mono text-sm font-semibold text-indigo-400 tabular-nums">
                  {item.step}.
                </span>
                <h3 className="font-display text-lg font-semibold text-white mt-3 mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">{item.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 2: FEATURES ASYMMETRIC BENTO */}
      <section className="border-y border-white/[0.06] bg-[#0E1017]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="max-w-2xl mb-10 sm:mb-12">
            <p className="text-sm font-medium text-indigo-400 mb-2">Capabilities</p>
            <h2 className="font-display cf-text-h2 font-bold text-white tracking-tight">
              Built like a desktop editor, accessible in one click
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
            <div className="md:col-span-3 rounded-2xl p-7 bg-[#12141C] border border-white/[0.08] space-y-3">
              <Cpu className="w-5 h-5 text-indigo-400" />
              <h3 className="font-display text-xl font-semibold text-white">
                Genuine Local Whisper WebAssembly AI
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Runs real neural speech recognition in a background Web Worker using chunked audio
                processing. Switch between fast English-only or multilingual models with real
                download and transcription progress and instant cancellation.
              </p>
            </div>

            <div className="md:col-span-3 rounded-2xl p-7 bg-[#12141C] border border-white/[0.08] space-y-3">
              <Palette className="w-5 h-5 text-indigo-400" />
              <h3 className="font-display text-xl font-semibold text-white">
                35+ Animated Styles &amp; Per-Word Highlights
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Browse Viral, Podcast, Gaming, Premium, and Creative presets including MrBeast,
                Hormozi, Neon Gaming, Glass Text, Typewriter, and Glitch effects. Customize
                typography, outlines, shadows, spacing, and animation speed.
              </p>
            </div>

            <div className="md:col-span-2 rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-3">
              <Film className="w-5 h-5 text-blue-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                Multi-Ratio Burned-In Video Export
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Export 480p through 2160p or original resolution (based on source video and device
                capacity) across 12 aspect ratios and custom dimensions with audio controls preserved.
              </p>
            </div>

            <div className="md:col-span-2 rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-3">
              <FileText className="w-5 h-5 text-blue-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                Full SRT, VTT &amp; TXT Workflow
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Import existing SRT or VTT files, adjust cue timing, bulk time-shift captions, and
                download clean subtitle tracks for any platform.
              </p>
            </div>

            <div className="md:col-span-2 rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-3">
              <Sliders className="w-5 h-5 text-blue-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                Frame-Synced Timeline Editor
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Scrub the timeline, step with keyboard shortcuts, adjust playback speed from 0.5× to
                2×, and preview captions in fullscreen.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: CAPTION STYLE GALLERY PREVIEW */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-indigo-400 mb-2">Caption Style Gallery</p>
            <h2 className="font-display cf-text-h2 font-bold text-white tracking-tight">
              {CAPTION_PRESETS.length} animated styles engineered for viewer retention
            </h2>
          </div>
          <Link
            to="/caption-styles"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-300 hover:text-indigo-200 whitespace-nowrap"
          >
            Explore all {CAPTION_PRESETS.length} styles
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredGalleryPresets.map((preset, idx) => (
            <div
              key={preset.id}
              className="rounded-2xl overflow-hidden bg-[#12141C] border border-white/[0.08] flex flex-col"
            >
              <div className="aspect-video bg-[#090A0E] overflow-hidden border-b border-white/[0.06]">
                <LivePresetPreview
                  preset={preset}
                  backgroundImage={idx % 2 === 0 ? HERO_IMG_16_9 : GAMING_IMG}
                  aspect="16:9"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="font-display text-base font-semibold text-white">
                      {preset.name}
                    </h3>
                    <span className="text-xs text-slate-500">{preset.category}</span>
                  </div>
                  <p className="text-sm text-slate-400 leading-relaxed">{preset.description}</p>
                </div>
                <Link
                  to={`/video-caption-generator?preset=${preset.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-indigo-200"
                >
                  Open with this style
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4: SUPPORTED LANGUAGES & PRIVACY */}
      <section className="border-y border-white/[0.06] bg-[#0E1017]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Supported Languages */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center gap-2 text-indigo-400 text-sm font-medium">
              <Globe className="w-4 h-4" />
              <span>Multilingual Transcription</span>
            </div>
            <h2 className="font-display text-3xl font-bold text-white tracking-tight">
              Supported languages for global creators
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed max-w-2xl">
              Select Whisper Tiny Multilingual or Whisper Base inside the editor to detect spoken
              language automatically or lock transcription to a specific language.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-3 pt-2 text-sm">
              {SUPPORTED_LANGUAGES.filter((l) => l.code !== 'auto').map((lang) => (
                <div
                  key={lang.code}
                  className="py-2 border-b border-white/[0.06] flex items-baseline justify-between gap-2"
                >
                  <span className="text-slate-200 font-medium">{lang.name}</span>
                  <span className="text-xs text-slate-500 truncate">{lang.nativeName}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Privacy Architecture */}
          <div className="lg:col-span-5 rounded-2xl p-7 sm:p-8 bg-[#12141C] border border-white/[0.08] flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="w-11 h-11 rounded-xl bg-indigo-500/15 border border-indigo-400/25 flex items-center justify-center">
                <Lock className="w-5 h-5 text-indigo-300" />
              </div>
              <h2 className="font-display text-2xl font-bold text-white">
                Private by architecture, not just policy
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Most online subtitle tools upload your raw footage to remote GPU servers.
                I Love Captions processes audio extraction, Whisper speech recognition, and video
                rendering entirely inside your browser.
              </p>
              <ul className="space-y-2.5 text-sm text-slate-400 pt-1">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>Zero server-side video storage or file transfers.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>No mandatory accounts, emails, or usage tracking walls.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>Optional local IndexedDB drafts that you can wipe in one click.</span>
                </li>
              </ul>
            </div>

            <Link
              to="/privacy-policy"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-300 hover:text-indigo-200"
            >
              Read Privacy Policy &amp; Manage Local Data
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      <AdPlacementSlot slotId="home-mid-content" className="my-6 px-4" />

      {/* SECTION 5: FAQ */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="mb-8 sm:mb-10">
          <p className="text-sm font-medium text-indigo-400 mb-2">FAQ</p>
          <h2 className="font-display cf-text-h2 font-bold text-white tracking-tight">
            Frequently asked questions
          </h2>
        </div>

        <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
          {HOME_FAQS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={item.question} className="py-5">
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left"
                >
                  <span className="font-display text-base sm:text-lg font-semibold text-white">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-indigo-400' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-3 text-sm text-slate-400 leading-relaxed pr-8">{item.answer}</p>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-6">
          <Link
            to="/faq"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-300 hover:text-indigo-200"
          >
            View all frequently asked questions
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* SECTION 6: SEO-FRIENDLY PRODUCT DOCUMENTATION, FORMATS, RATIOS & INTERNAL LINKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 border-t border-white/[0.08] pt-16">
          <article className="lg:col-span-8 space-y-6 text-sm text-slate-400 leading-relaxed">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Add accurate captions to any video format or aspect ratio online
            </h2>
            <p>
              I Love Captions combines an{' '}
              <Link to="/auto-subtitle-generator" className="text-indigo-300 hover:underline">
                automatic speech-to-text subtitle generator
              </Link>{' '}
              with a visual{' '}
              <Link to="/video-subtitle-maker" className="text-indigo-300 hover:underline">
                video subtitle maker
              </Link>{' '}
              that runs directly inside Chrome, Safari, Edge, and Firefox. Because audio decoding,
              Whisper transcription, and video rendering stay on your computer or phone, you can
              caption client interviews, YouTube uploads, and unreleased clips privately.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
              <div className="space-y-2">
                <h3 className="font-display text-base font-semibold text-white">
                  Supported video &amp; subtitle formats
                </h3>
                <p>
                  Import MP4, MOV, WebM, M4V, and MKV videos with no artificial upload quotas—actual
                  maximum duration and resolution depend on your browser codecs and device memory.
                  Export burned-in MP4 (H.264 + AAC) or WebM videos with preserved audio, or
                  download clean{' '}
                  <Link to="/srt-editor" className="text-indigo-300 hover:underline">
                    SRT, WebVTT, and TXT subtitle files
                  </Link>
                  .
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-base font-semibold text-white">
                  12 aspect ratios with zero distortion
                </h3>
                <p>
                  Resize your canvas instantly for 9:16, 16:9, 1:1, 4:5, 5:4, 4:3, 3:4, 3:2, 2:3,
                  21:9, 9:21, or custom pixel dimensions. Switch between Crop to Fill, Fit + Blur
                  Background, and Fit + Solid Fill while keeping captions inside safe areas.
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-base font-semibold text-white">
                  Built for Reels, TikTok &amp; YouTube Shorts
                </h3>
                <p>
                  Explore dedicated workflows for{' '}
                  <Link to="/instagram-reels-captions" className="text-indigo-300 hover:underline">
                    Instagram Reels captions
                  </Link>
                  ,{' '}
                  <Link to="/youtube-shorts-captions" className="text-indigo-300 hover:underline">
                    YouTube Shorts captions
                  </Link>
                  ,{' '}
                  <Link to="/tiktok-captions" className="text-indigo-300 hover:underline">
                    TikTok video captions
                  </Link>
                  , and{' '}
                  <Link to="/animated-captions" className="text-indigo-300 hover:underline">
                    animated word-by-word captions
                  </Link>
                  .
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-base font-semibold text-white">
                  Transparent browser architecture
                </h3>
                <p>
                  Curious how on-device Whisper models and Canvas video rendering perform across
                  desktop and mobile hardware? Read our technical overview on{' '}
                  <Link to="/how-it-works" className="text-indigo-300 hover:underline">
                    how browser-based captioning works
                  </Link>{' '}
                  or browse our{' '}
                  <Link to="/guides" className="text-indigo-300 hover:underline">
                    step-by-step captioning guides
                  </Link>
                  .
                </p>
              </div>
            </div>
          </article>

          <div className="lg:col-span-4 rounded-2xl p-7 bg-[#12141C] border border-white/[0.08] flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <Download className="w-5 h-5 text-indigo-400" />
              <h3 className="font-display text-xl font-bold text-white">
                Ready to caption your next video?
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Open the workspace directly in your browser. Zero registration, zero watermarks, and
                100% local processing.
              </p>
            </div>
            <div className="space-y-2.5">
              <Link
                to="/video-caption-generator"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all"
              >
                Launch Caption Editor
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/guides"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium text-slate-300 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-colors"
              >
                Read Video Captioning Guides
              </Link>
            </div>
          </div>
        </div>
      </section>

      <AdPlacementSlot slotId="home-pre-footer" />
    </Layout>
  );
};
