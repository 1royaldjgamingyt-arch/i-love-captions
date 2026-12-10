import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileQuestion } from 'lucide-react';
import { Layout } from '../components/Layout';
import { usePageSEO } from '../lib/seo';

export const NotFoundPage: React.FC = () => {
  usePageSEO({
    title: 'Page Not Found (404) | I Love Captions',
    description: 'The requested page could not be found on I Love Captions.',
    path: '/',
    noindex: true,
  });

  return (
    <Layout>
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-24 text-center">
        <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-400/25 flex items-center justify-center mb-6">
          <FileQuestion className="w-7 h-7 text-indigo-300" />
        </div>
        <p className="font-mono text-sm text-indigo-400 mb-2">Error 404</p>
        <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight mb-3">
          Page not found
        </h1>
        <p className="text-sm sm:text-base text-slate-400 max-w-md mb-8 leading-relaxed">
          The URL you visited does not exist or may have moved. Jump straight into our free caption
          editor or browse our subtitle tools below.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/video-caption-generator"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all"
          >
            Open Caption Editor
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] transition-colors"
          >
            Back to Homepage
          </Link>
          <Link
            to="/guides"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium text-slate-300 hover:text-white transition-colors"
          >
            Browse Guides
          </Link>
        </div>
      </div>
    </Layout>
  );
};
