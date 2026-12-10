import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Cpu,
  Database,
  Film,
  HardDrive,
  Lock,
  MonitorSmartphone,
  ShieldCheck,
} from 'lucide-react';
import { Layout, Breadcrumbs } from '../components/Layout';
import { ASPECT_RATIO_OPTIONS } from '../data/aspectRatios';
import { usePageSEO } from '../lib/seo';

export const HowItWorksPage: React.FC = () => {
  usePageSEO({
    title: 'How I Love Captions Works – Local Browser AI',
    description:
      'Learn how I Love Captions extracts audio locally, runs Whisper WebAssembly AI inside your browser, and exports captioned videos without server uploads.',
    path: '/how-it-works',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'How It Works', path: '/how-it-works' },
    ],
  });

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-14">
        <div>
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'How It Works' }]} />
          <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight mb-4">
            How Browser-Based Video Captioning Works
          </h1>
          <p className="text-base text-slate-300 leading-relaxed max-w-3xl">
            I Love Captions is built to be transparent about what runs on your device, what gets
            downloaded from public model CDNs, and what realistic browser and hardware limits apply.
          </p>
        </div>

        {/* 4-Stage Local Pipeline */}
        <section className="space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            The four-stage local processing pipeline
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-2.5">
              <span className="font-mono text-xs text-indigo-400">01. Local File Inspection</span>
              <h3 className="font-display text-lg font-semibold text-white">
                Video stays in browser memory
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                When you choose a file, your browser creates a temporary local object URL in memory.
                I Love Captions reads video dimensions, duration, and a preview thumbnail via HTML5
                Video without sending a single byte of your footage over the network.
              </p>
            </div>

            <div className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-2.5">
              <span className="font-mono text-xs text-indigo-400">02. Web Audio Extraction</span>
              <h3 className="font-display text-lg font-semibold text-white">
                16 kHz mono PCM resampling
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Clicking Generate AI Captions decodes the video&apos;s audio track locally with the
                Web Audio API and resamples it to 16 kHz mono audio—the exact input format required by
                Whisper speech recognition models.
              </p>
            </div>

            <div className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-2.5">
              <span className="font-mono text-xs text-indigo-400">03. Whisper WebAssembly Worker</span>
              <h3 className="font-display text-lg font-semibold text-white">
                On-device neural transcription
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                An open-source Whisper model (40–75 MB quantized) downloads on demand into your
                browser cache and runs inside a background Web Worker in 28-second chunks. Keeping
                inference in a worker prevents the interface from freezing and lets you cancel
                anytime.
              </p>
            </div>

            <div className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-2.5">
              <span className="font-mono text-xs text-indigo-400">04. Canvas &amp; Media Export</span>
              <h3 className="font-display text-lg font-semibold text-white">
                WYSIWYG framing and local encoding
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                During export, every video frame is drawn proportionally (Crop to Fill, Fit + Blur
                Background, or Fit + Color Fill) alongside your styled captions on a Canvas 2D
                context while preserving original audio. Modern Chrome, Edge, and Safari record MP4
                directly; other browsers lazy-load FFmpeg WebAssembly to package MP4 or fall back
                cleanly to WebM + SRT/VTT.
              </p>
            </div>
          </div>
        </section>

        {/* Honest Disclosure: Do Videos Ever Leave Your Device? */}
        <section className="rounded-2xl p-7 bg-[#12141C] border border-white/[0.08] space-y-4">
          <div className="flex items-center gap-2.5 text-white">
            <Lock className="w-5 h-5 text-indigo-400" />
            <h2 className="font-display text-2xl font-bold">Do your videos ever leave your device?</h2>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            No. I Love Captions has no file upload endpoint and no cloud video storage. The only external
            network requests made during editing are fetching open-source Whisper model files (from
            Hugging Face CDN) when you choose to run AI speech recognition, and fetching FFmpeg
            WebAssembly binaries (from unpkg CDN) only if your browser cannot natively encode MP4
            during video export. Neither service receives your video, audio, or captions.
          </p>
        </section>

        {/* Honest Browser & Hardware Limitations */}
        <section className="space-y-5">
          <div className="flex items-center gap-2.5 text-white">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-2xl font-bold">
              Honest browser, codec, and hardware limitations
            </h2>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">
            Because I Love Captions runs entirely inside your web browser instead of on paid cloud GPUs,
            there are practical limits you should know upfront:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
            <div className="rounded-xl p-5 bg-[#12141C] border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2 text-white font-semibold">
                <HardDrive className="w-4 h-4 text-indigo-400" />
                <span>Unrestricted file sizes &amp; device resources</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                I Love Captions imposes no artificial 50 MB, 500 MB, or 1 GB upload limits and no daily
                quotas. Large and long-duration videos are streamed directly from your device in
                28-second chunks so the full file is never loaded into RAM at once. Practical limits
                depend strictly on your browser&apos;s codec support, available memory, and device
                storage.
              </p>
            </div>

            <div className="rounded-xl p-5 bg-[#12141C] border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2 text-white font-semibold">
                <Film className="w-4 h-4 text-indigo-400" />
                <span>Supported video formats &amp; codecs</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                Standard H.264 MP4 and VP9/VP8 WebM with AAC, MP3, or Opus audio work across almost
                every browser. MOV files work when encoded in H.264. Some iPhone HEVC (H.265) or
                ProRes clips may not decode on non-Safari browsers; converting to H.264 MP4 resolves
                this.
              </p>
            </div>

            <div className="rounded-xl p-5 bg-[#12141C] border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2 text-white font-semibold">
                <Cpu className="w-4 h-4 text-indigo-400" />
                <span>Real-time export speed &amp; MP4 fallback</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                Canvas video export renders in real time while playing through your timeline so audio
                and word animations stay tightly synced. If a browser session lacks MP4 encoding or
                cannot load FFmpeg WebAssembly, I Love Captions saves the burned-in video as WebM and
                always lets you download SRT, VTT, and TXT files.
              </p>
            </div>

            <div className="rounded-xl p-5 bg-[#12141C] border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2 text-white font-semibold">
                <Database className="w-4 h-4 text-indigo-400" />
                <span>Temporary local storage (IndexedDB &amp; Cache)</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                Edited caption text, timestamps, and style settings are saved locally in IndexedDB so
                a page refresh does not erase your script. Raw video files are never saved to disk.
                You can inspect and erase all local data anytime on the{' '}
                <Link to="/privacy-policy" className="text-indigo-300 hover:underline">
                  Privacy Policy
                </Link>{' '}
                page.
              </p>
            </div>
          </div>
        </section>

        {/* Supported Aspect Ratios Summary */}
        <section className="space-y-4">
          <div className="flex items-center gap-2.5 text-white">
            <MonitorSmartphone className="w-5 h-5 text-indigo-400" />
            <h2 className="font-display text-2xl font-bold">
              Supported aspect ratios &amp; framing modes
            </h2>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">
            Switch between Original Video and 12 built-in ratios (including Custom width × height)
            using Crop to Fill, Fit + Blur Background, or Fit + Solid Color Fill without stretching
            your source video:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 text-xs">
            {ASPECT_RATIO_OPTIONS.map((opt) => (
              <div
                key={opt.id}
                className="p-3 rounded-xl bg-[#12141C] border border-white/[0.08]"
              >
                <span className="font-mono font-bold text-white">{opt.label}</span>
                <p className="text-slate-400 mt-0.5">{opt.platform}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA Footer Block */}
        <section className="rounded-2xl p-7 bg-[#12141C] border border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-indigo-300 text-xs font-medium">
              <ShieldCheck className="w-4 h-4" />
              <span>100% private local processing</span>
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              Ready to test I Love Captions with your own video?
            </h2>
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
