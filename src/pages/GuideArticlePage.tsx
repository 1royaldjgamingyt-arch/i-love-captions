import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Layout, Breadcrumbs, AdPlacementSlot } from '../components/Layout';
import { GUIDE_ARTICLES, findGuideBySlug } from '../data/guides';
import { usePageSEO } from '../lib/seo';
import { NotFoundPage } from './NotFoundPage';

export const GuideArticlePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const article = slug ? findGuideBySlug(slug) : undefined;

  usePageSEO({
    title: article ? article.seoTitle : 'Page Not Found (404) | I Love Captions',
    description: article
      ? article.metaDescription
      : 'The requested guide could not be found on I Love Captions.',
    path: article ? article.path : '/',
    ogType: article ? 'article' : 'website',
    noindex: !article,
    breadcrumbs: article
      ? [
          { name: 'Home', path: '/' },
          { name: 'Guides', path: '/guides' },
          { name: article.title, path: article.path },
        ]
      : undefined,
    article: article
      ? {
          headline: article.title,
          description: article.metaDescription,
          datePublished: article.publishedDate,
          dateModified: article.updatedDate,
        }
      : undefined,
  });

  if (!article) {
    return <NotFoundPage />;
  }

  const relatedArticles = article.relatedSlugs
    .map((s) => GUIDE_ARTICLES.find((g) => g.slug === s))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Guides', to: '/guides' },
            { label: article.title },
          ]}
        />

        <article className="space-y-10">
          <header className="space-y-4 border-b border-white/[0.08] pb-8">
            <div className="flex items-center flex-wrap gap-2 text-xs text-slate-400">
              <span className="text-indigo-300 font-medium">{article.category}</span>
              <span aria-hidden="true">·</span>
              <span>{article.readTime}</span>
              <span aria-hidden="true">·</span>
              <span>Updated {article.updatedDate}</span>
            </div>

            <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
              {article.title}
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">{article.summary}</p>

            {article.sections.length > 2 && (
              <nav
                aria-label="Table of contents"
                className="mt-4 rounded-xl bg-[#12141C] border border-white/[0.08] p-4 space-y-2"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  In this guide
                </p>
                <ol className="space-y-1.5 text-xs sm:text-sm text-indigo-300 list-decimal list-inside">
                  {article.sections.map((section, idx) => (
                    <li key={section.heading}>
                      <a
                        href={`#section-${idx + 1}`}
                        className="hover:text-indigo-200 hover:underline"
                      >
                        {section.heading}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}
          </header>

          {/* Article Body Sections */}
          <div className="space-y-10">
            {article.sections.map((section, sectionIdx) => (
              <React.Fragment key={section.heading}>
                <section id={`section-${sectionIdx + 1}`} className="space-y-4 scroll-mt-24">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    {section.heading}
                  </h2>
                  {section.paragraphs.map((para, idx) => (
                    <p key={idx} className="text-sm sm:text-base text-slate-300 leading-relaxed">
                      {para}
                    </p>
                  ))}
                  {section.bullets && (
                    <ul className="space-y-2.5 pt-1 text-sm sm:text-base text-slate-300">
                      {section.bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2.5">
                          <Check aria-hidden="true" className="w-4 h-4 text-indigo-400 shrink-0 mt-1" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {section.codeExample && (
                    <pre className="p-4 rounded-xl bg-[#0D0F16] border border-white/[0.08] overflow-x-auto text-xs font-mono text-slate-200 leading-relaxed">
                      <code>{section.codeExample}</code>
                    </pre>
                  )}
                </section>
                {sectionIdx === 1 && article.sections.length >= 3 && (
                  <AdPlacementSlot slotId={`guide-mid-${article.slug}`} />
                )}
              </React.Fragment>
            ))}
          </div>

          <AdPlacementSlot slotId={`guide-bottom-${article.slug}`} />

          {/* Action CTA Block */}
          <div className="rounded-2xl p-7 bg-[#12141C] border border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-bold text-white">
                Try this workflow in I Love Captions
              </h2>
              <p className="text-sm text-slate-400">
                100% browser-based processing, no account required, and zero watermarks.
              </p>
            </div>
            <Link
              to={article.ctaHref}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 whitespace-nowrap"
            >
              {article.ctaLabel}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Related Guides */}
          {relatedArticles.length > 0 && (
            <section className="pt-8 border-t border-white/[0.08] space-y-5">
              <h2 className="font-display text-xl font-bold text-white">Continue reading</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {relatedArticles.map((rel) => (
                  <Link
                    key={rel.slug}
                    to={rel.path}
                    className="group rounded-2xl p-5 bg-[#12141C] border border-white/[0.08] hover:border-indigo-400/50 transition-all space-y-2"
                  >
                    <p className="text-xs text-slate-500">
                      {rel.category} · {rel.readTime}
                    </p>
                    <h3 className="font-display text-base font-semibold text-white group-hover:text-indigo-300 transition-colors">
                      {rel.title}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{rel.summary}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <div className="pt-4">
            <Link
              to="/guides"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to all guides
            </Link>
          </div>
        </article>
      </div>
    </Layout>
  );
};
