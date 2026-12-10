import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, HelpCircle } from 'lucide-react';
import { Layout, Breadcrumbs, AdPlacementSlot } from '../components/Layout';
import { usePageSEO } from '../lib/seo';

interface FaqGroup {
  category: string;
  items: Array<{ question: string; answer: string }>;
}

const FAQ_GROUPS: FaqGroup[] = [
  {
    category: 'General & Pricing',
    items: [
      {
        question: 'Is I Love Captions completely free without watermarks or signups?',
        answer:
          'Yes. You can open the editor, generate AI captions, customize fonts and styles, and export captioned videos or SRT, VTT, and TXT subtitle files without creating an account, entering a credit card, or seeing watermarks stamped on your video.',
      },
      {
        question: 'How does I Love Captions stay free?',
        answer:
          'Because audio decoding, Whisper speech recognition, and video rendering execute locally on your own device rather than on expensive cloud GPU servers, our hosting overhead stays minimal. Informational pages may also display non-intrusive advertising via Google AdSense to help fund maintenance.',
      },
      {
        question: 'Do I own the videos and subtitle files I export?',
        answer:
          'Yes. You retain 100% ownership and copyright over your original media, edited transcripts, SRT/VTT files, and exported videos. I Love Captions never receives your videos and claims no rights over your work.',
      },
    ],
  },
  {
    category: 'Privacy & Local Processing',
    items: [
      {
        question: 'Are my videos ever uploaded to a server?',
        answer:
          'No. When you select a video, your browser creates a temporary local Blob URL in memory. Audio extraction uses the browser Web Audio API, transcription runs inside a local Web Worker using WebAssembly, and video rendering happens inside HTML5 Canvas and local browser encoders.',
      },
      {
        question: 'Why does my browser download files when I click Generate AI Captions?',
        answer:
          'To transcribe speech privately on your device, your browser downloads open-source Whisper model weights (roughly 40 MB for Whisper Tiny English or 75 MB for Whisper Base Multilingual) from Hugging Face Hub CDN into your browser cache. Your video and audio are never sent to Hugging Face—only the model weights download once and stay cached locally.',
      },
      {
        question: 'Where are my saved projects stored and can I delete them?',
        answer:
          'Saved projects—including caption text, timestamps, style settings, audio settings, and uploaded custom fonts—are stored privately inside your browser’s IndexedDB and localStorage on your device. Raw video files are never saved to IndexedDB. You can delete individual projects in My Projects or wipe all stored data and cached AI models in one click on the Privacy Policy page.',
      },
    ],
  },
  {
    category: 'AI Transcription & Languages',
    items: [
      {
        question: 'Which Whisper model should I choose?',
        answer:
          'Choose Whisper Tiny (English, ~40 MB) for fast transcription of clear English social clips and short videos. Choose Whisper Tiny (Multilingual, ~45 MB) for quick drafts in non-English languages, or Whisper Base (Multilingual, ~75 MB) on desktop browsers for higher punctuation and recognition accuracy on podcasts, interviews, and accented speech.',
      },
      {
        question: 'What languages are supported?',
        answer:
          'The multilingual Whisper models support 90+ languages—including English, Spanish, French, German, Italian, Portuguese, Hindi, Arabic, Japanese, Korean, Chinese, Dutch, Polish, Russian, Turkish, and more. Selecting the exact spoken language rather than Auto-Detect usually produces cleaner results.',
      },
      {
        question: 'Can I edit or fix inaccurate AI captions?',
        answer:
          'Yes. You can click any caption segment to fix spelling, adjust start and end timestamps, split long lines, merge adjacent cues, duplicate or delete captions, highlight individual words in custom colors, and use Undo/Redo (Ctrl+Z / Ctrl+Shift+Z) at any time.',
      },
    ],
  },
  {
    category: 'Styling, Aspect Ratios & Exporting',
    items: [
      {
        question: 'What video formats and export resolutions are supported?',
        answer:
          'You can load MP4, MOV, WebM, M4V, and MKV videos supported by your browser’s built-in codecs. For burned-in video export, you can select Original, 480p, 720p, 1080p, 1440p, or 2160p depending on your source video and your device’s browser encoding capacity—plus export clean SRT, VTT, and TXT files.',
      },
      {
        question: 'Why does the editor say video file limits depend on my device?',
        answer:
          'I Love Captions imposes no artificial paywall quotas or duration caps, but browsers enforce per-tab memory limits that vary by device. Short and medium clips process smoothly on phones and laptops, while long or high-resolution 4K files require a desktop browser with sufficient RAM.',
      },
      {
        question: 'Can I convert a 16:9 horizontal video into 9:16 for Reels, TikTok, or Shorts?',
        answer:
          'Yes. Open the Ratio tab in the editor to switch between 12 aspect ratios (including 9:16, 4:5, 1:1, 16:9, 21:9, and custom pixel sizes). Choose Crop to Fill, Fit + Blur Background, or Fit + Solid Color Fill so your video reframes cleanly without stretching.',
      },
      {
        question: 'Does the exported video keep my original audio and fade effects?',
        answer:
          'Yes. You can adjust volume (0%–200%), mute or unmute audio, apply smooth fade-in and fade-out durations, preview live changes, and preserve synchronized audio in your exported video—or export without audio if needed.',
      },
    ],
  },
];

export const FaqPage: React.FC = () => {
  const allFaqs = useMemo(() => FAQ_GROUPS.flatMap((g) => g.items), []);
  const [openKey, setOpenKey] = useState<string | null>('0-0');

  usePageSEO({
    title: 'Frequently Asked Questions (FAQ) | I Love Captions',
    description:
      'Answers to common questions about I Love Captions: free watermark-free exports, local browser privacy, Whisper AI languages, SRT/VTT export, and browser limits.',
    path: '/faq',
    faqs: allFaqs,
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'FAQ', path: '/faq' },
    ],
  });

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'FAQ' }]} />

        <header className="space-y-4 mb-12">
          <div className="inline-flex items-center gap-2 text-sm font-medium text-indigo-300">
            <HelpCircle className="w-4 h-4" />
            <span>Help &amp; Transparency</span>
          </div>
          <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
            Frequently Asked Questions
          </h1>
          <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
            Straightforward answers about how I Love Captions works in your browser, how your
            privacy is protected, what export formats are supported, and what to expect on mobile vs
            desktop hardware.
          </p>
        </header>

        <div className="space-y-12">
          {FAQ_GROUPS.map((group, gIdx) => (
            <section key={group.category} className="space-y-4">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                {group.category}
              </h2>
              <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                {group.items.map((item, iIdx) => {
                  const key = `${gIdx}-${iIdx}`;
                  const isOpen = openKey === key;
                  return (
                    <div key={item.question} className="py-4">
                      <button
                        type="button"
                        onClick={() => setOpenKey(isOpen ? null : key)}
                        aria-expanded={isOpen}
                        className="w-full flex items-center justify-between gap-4 text-left py-1"
                      >
                        <h3 className="font-display text-base font-semibold text-white">
                          {item.question}
                        </h3>
                        <ChevronDown
                          aria-hidden="true"
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-indigo-400' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2.5 text-sm text-slate-400 leading-relaxed pr-6">
                          {item.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <AdPlacementSlot slotId="faq-bottom" />

        <section className="mt-12 rounded-2xl p-7 bg-[#12141C] border border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-white">Still have a question?</h2>
            <p className="text-sm text-slate-400">
              Read our technical breakdown on How It Works or reach out to our team directly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/contact"
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] transition-colors"
            >
              Contact Us
            </Link>
            <Link
              to="/video-caption-generator"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all whitespace-nowrap"
            >
              Open Caption Editor
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </div>
    </Layout>
  );
};
