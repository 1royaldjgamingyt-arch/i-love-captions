import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, ShieldCheck } from 'lucide-react';
import { Layout, Breadcrumbs, AdPlacementSlot } from '../components/Layout';
import { LivePresetPreview } from '../components/LivePresetPreview';
import { getPresetById } from '../data/presets';
import { SEO_LANDING_PAGES } from '../data/seoLandingPages';
import { usePageSEO } from '../lib/seo';

import heroImg16x9 from '../assets/images/hero_creator_studio_1796818285531.jpg';
import heroImg9x16 from '../assets/images/preview_vertical_reel_1796818286262.jpg';

const HERO_IMG_16_9 = heroImg16x9;
const HERO_IMG_9_16 = heroImg9x16;

interface SeoLandingPageProps {
  routePath: string;
}

export const SeoLandingPage: React.FC<SeoLandingPageProps> = ({ routePath }) => {
  const config = SEO_LANDING_PAGES[routePath] ?? SEO_LANDING_PAGES['/auto-subtitle-generator'];

  usePageSEO({
    title: config.seoTitle,
    description: config.metaDescription,
    path: config.path,
    includeWebApplication: true,
    faqs: config.faqs,
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: config.breadcrumbLabel, path: config.path },
    ],
  });

  const [activePresetId, setActivePresetId] = useState(config.editorPresetId);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const activePreset = useMemo(() => getPresetById(activePresetId), [activePresetId]);

  const editorLaunchHref = `/video-caption-generator?preset=${encodeURIComponent(
    activePreset.id
  )}&ratio=${encodeURIComponent(config.editorRatio)}`;

  return (
    <Layout>
      {/* Hero Section */}
      <section className="border-b border-white/[0.06] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-36 h-[460px] bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.14),transparent_65%)]"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16 lg:pt-14 lg:pb-20">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: config.breadcrumbLabel }]} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5 min-w-0">
              <p className="text-xs sm:text-sm font-medium text-indigo-300">{config.kicker}</p>
              <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
                {config.h1}
              </h1>
              <p className="cf-text-lead text-slate-300 max-w-2xl">
                {config.lead}
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
                <Link
                  to={editorLaunchHref}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all shadow-lg shadow-indigo-500/20 whitespace-nowrap"
                >
                  {config.ctaLabel}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/caption-styles"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] transition-colors whitespace-nowrap"
                >
                  Browse 35+ Styles
                </Link>
              </div>

              <div className="pt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
                  Private browser processing
                </span>
                <span aria-hidden="true">·</span>
                <span>No signup required</span>
                <span aria-hidden="true">·</span>
                <span>Zero watermarks</span>
              </div>
            </div>

            {/* Interactive Live Style Preview */}
            <div className="lg:col-span-5 min-w-0">
              <div className="rounded-2xl bg-[#12141C] border border-white/[0.1] overflow-hidden shadow-2xl">
                <div className="bg-[#090A0E] p-3.5 sm:p-4 flex items-center justify-center min-h-[240px]">
                  <div
                    className={`rounded-xl overflow-hidden border border-white/[0.08] bg-black max-w-full ${
                      config.previewAspect === '9:16'
                        ? 'w-[184px] sm:w-[196px] aspect-[9/16]'
                        : 'w-full aspect-video'
                    }`}
                  >
                    <LivePresetPreview
                      preset={activePreset}
                      backgroundImage={
                        config.previewAspect === '9:16' ? HERO_IMG_9_16 : HERO_IMG_16_9
                      }
                      aspect={config.previewAspect}
                      customSampleText={config.previewSampleText}
                    />
                  </div>
                </div>
                <div className="p-3.5 border-t border-white/[0.08] bg-[#10121A] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Live style preview:</span>
                    <span className="font-mono text-[11px] text-indigo-300">
                      {config.previewAspect}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {config.previewPresets.map((pid) => {
                      const preset = getPresetById(pid);
                      const isActive = activePreset.id === preset.id;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setActivePresetId(preset.id)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-indigo-500 text-white'
                              : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]'
                          }`}
                        >
                          {preset.name}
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

      {/* Key Highlights */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {config.keyHighlights.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] space-y-2.5"
            >
              <h2 className="font-display text-lg font-semibold text-white">{item.title}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Optional Comparison / Specs Table */}
      {config.specsTable && (
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-6">
            {config.specsTable.title}
          </h2>
          <div className="rounded-2xl border border-white/[0.08] bg-[#12141C] overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0F1118] text-xs text-slate-400">
                  {config.specsTable.columns.map((col) => (
                    <th key={col} className="py-3.5 px-4 font-semibold">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {config.specsTable.rows.map((row) => (
                  <tr key={row[0]} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-4 font-semibold text-white whitespace-nowrap">
                      {row[0]}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300">{row[1]}</td>
                    <td className="py-3.5 px-4 text-slate-400">{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Substantive Educational Sections */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-16 space-y-12">
        {config.sections.map((sec) => (
          <article key={sec.heading} className="space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {sec.heading}
            </h2>
            {sec.paragraphs.map((p, idx) => (
              <p key={idx} className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {p}
              </p>
            ))}
            {sec.bullets && (
              <ul className="space-y-2.5 pt-2 text-sm text-slate-300">
                {sec.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </section>

      <AdPlacementSlot slotId={`landing-${config.path.replace('/', '')}`} className="my-4 px-4" />

      {/* Related FAQs */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-6">
          Common questions
        </h2>
        <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
          {config.faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.question} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left"
                >
                  <span className="font-display text-base font-semibold text-white">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180 text-indigo-400' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-sm text-slate-400 leading-relaxed pr-6">{faq.answer}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Related Internal Links + Final Editor CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-8 space-y-10">
        <div>
          <h2 className="font-display text-xl font-bold text-white mb-5">
            Related I Love Captions tools &amp; guides
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {config.relatedLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="group rounded-2xl p-5 bg-[#12141C] border border-white/[0.08] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <h3 className="font-display text-base font-semibold text-white group-hover:text-indigo-300 transition-colors">
                    {link.label}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{link.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-300">
                  Explore
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl p-7 sm:p-8 bg-[#12141C] border border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Start editing your captions right now
            </h2>
            <p className="text-sm text-slate-400">
              100% browser-based, free without watermarks, and ready in one click.
            </p>
          </div>
          <Link
            to={editorLaunchHref}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 whitespace-nowrap"
          >
            {config.ctaLabel}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </Layout>
  );
};
