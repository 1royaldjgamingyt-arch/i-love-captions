import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Search } from 'lucide-react';
import { Layout, Breadcrumbs, AdPlacementSlot } from '../components/Layout';
import { GUIDE_ARTICLES } from '../data/guides';
import { usePageSEO } from '../lib/seo';

const CATEGORIES = ['All', 'Workflow', 'Social Video', 'Subtitles', 'Technology'] as const;

export const GuidesHubPage: React.FC = () => {
  usePageSEO({
    title: 'Video Captioning & Subtitle Guides | I Love Captions',
    description:
      'Practical guides on adding free captions to videos, generating AI subtitles, converting SRT and VTT files, and styling Reels, Shorts, and TikTok text.',
    path: '/guides',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Guides', path: '/guides' },
    ],
  });

  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GUIDE_ARTICLES.filter((g) => {
      if (category !== 'All' && g.category !== category) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Guides' }]} />

        <div className="max-w-3xl space-y-4 mb-10">
          <div className="inline-flex items-center gap-2 text-sm font-medium text-indigo-300">
            <BookOpen className="w-4 h-4" />
            <span>I Love Captions Learning Center · {GUIDE_ARTICLES.length} Original Guides</span>
          </div>
          <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
            Video Captioning &amp; Subtitle Guides
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Practical, original tutorials covering free browser-based video captioning, Whisper
            speech-to-text workflows, Reels, TikTok, and YouTube Shorts safe zones, SRT/VTT
            formatting, aspect ratios, multilingual captions, and accessibility best practices.
          </p>
        </div>

        {/* Category Filter Tabs + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
          <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Guide categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                onClick={() => setCategory(cat)}
                className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-indigo-500 text-white'
                    : 'bg-[#12141C] border border-white/[0.08] text-slate-300 hover:text-white hover:border-white/[0.2]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search guides..."
              aria-label="Search video captioning guides"
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-lg bg-[#12141C] border border-white/[0.08] text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Articles Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl p-10 bg-[#12141C] border border-white/[0.08] text-center space-y-3">
            <p className="text-sm text-slate-300">No guides matched &ldquo;{query}&rdquo;.</p>
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setQuery('');
              }}
              className="px-4 py-2 rounded-lg text-xs font-medium text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((article) => (
              <article
                key={article.slug}
                className="rounded-2xl p-6 bg-[#12141C] border border-white/[0.08] hover:border-indigo-400/40 transition-all flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="text-indigo-300 font-medium">{article.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.readTime}</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-white leading-snug">
                    <Link
                      to={article.path}
                      className="hover:text-indigo-300 transition-colors"
                    >
                      {article.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-slate-400 leading-relaxed">{article.summary}</p>
                </div>

                <Link
                  to={article.path}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-indigo-200"
                >
                  Read guide
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </article>
            ))}
          </div>
        )}

        <AdPlacementSlot slotId="guides-hub-bottom" />
      </div>
    </Layout>
  );
};
