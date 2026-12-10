import React from 'react';
import { Link } from 'react-router-dom';
import { Layout, Breadcrumbs } from '../components/Layout';
import { usePageSEO } from '../lib/seo';
import { getSupportEmail } from '../lib/integrations';

export const TermsPage: React.FC = () => {
  const supportEmail = getSupportEmail();

  usePageSEO({
    title: 'Terms & Conditions | I Love Captions',
    description:
      'Review the I Love Captions Terms and Conditions covering free browser-based usage, creator media ownership, acceptable use, and service disclaimers.',
    path: '/terms',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Terms & Conditions', path: '/terms' },
    ],
  });

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Terms & Conditions' }]} />

        <header className="space-y-3 mb-10">
          <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
            Terms &amp; Conditions
          </h1>
          <p className="text-sm text-slate-400">Effective date: December 2026</p>
          <p className="text-base text-slate-300 leading-relaxed">
            Welcome to I Love Captions. By accessing or using this website and its browser-based
            captioning tools, you agree to the terms described below.
          </p>
        </header>

        <article className="space-y-8 text-sm text-slate-400 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-xl font-bold text-white">1. Acceptance of Terms</h2>
            <p>
              I Love Captions is provided as a free, browser-based video captioning and subtitle
              editing web application that requires no account registration. If you do not agree
              with these Terms &amp; Conditions, please discontinue use of the site.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-bold text-white">
              2. Ownership of Your Videos &amp; Subtitles
            </h2>
            <p>
              You retain 100% ownership and copyright over every video, audio track, subtitle file
              (SRT, VTT, TXT), custom font, and exported video you process using I Love Captions.
              Because all media processing executes locally inside your web browser, I Love Captions
              claims no ownership, license, or distribution rights over your media.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-bold text-white">3. Acceptable Use</h2>
            <p>
              You are solely responsible for ensuring that you hold the necessary rights,
              permissions, or licenses for any video, audio, subtitle, or font files you process and
              distribute. You agree not to misuse the site, automate abusive requests, interfere
              with site availability, or use the site in violation of applicable laws.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-bold text-white">
              4. Automated Captions &amp; Browser Hardware Limits
            </h2>
            <p>
              Automatic speech recognition relies on open-source Whisper neural models running on
              your device. Transcription accuracy varies depending on audio clarity, background
              noise, accents, and overlapping speech. Always proofread generated captions before
              publishing. Supported file sizes, export resolutions, and encoding speeds depend on
              your device hardware, memory, and browser codecs. See our{' '}
              <Link to="/disclaimer" className="text-indigo-300 hover:underline">
                Disclaimer
              </Link>{' '}
              for full details.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-bold text-white">
              5. Third-Party Services &amp; Advertising
            </h2>
            <p>
              To remain free without paywalls or watermarks, I Love Captions relies on public CDNs
              for on-demand Whisper models, FFmpeg WebAssembly, and web fonts, and may display
              clearly labeled advertisements through Google AdSense on informational pages. Your use
              of third-party links or services is governed by their respective policies. Review our{' '}
              <Link to="/privacy-policy" className="text-indigo-300 hover:underline">
                Privacy Policy
              </Link>{' '}
              for details.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-bold text-white">
              6. Intellectual Property of Site Design &amp; Editorial Content
            </h2>
            <p>
              The I Love Captions brand identity, website interface, custom logo assets, and
              original written guides are protected by applicable copyright and trademark laws. You
              may link to our guides and share screenshots of your own captioned videos, but you may
              not republish our editorial articles or scrape the site as your own product.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-bold text-white">
              7. Disclaimer of Warranties &amp; Limitation of Liability
            </h2>
            <p>
              I Love Captions is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
              warranties of any kind, whether express or implied, including merchantability, fitness
              for a particular purpose, or uninterrupted availability. Always maintain backup copies
              of your original videos. To the maximum extent permitted by law, I Love Captions shall
              not be liable for indirect, incidental, or consequential damages resulting from use of
              the site or browser-local data loss.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-bold text-white">
              8. Updates to These Terms &amp; Contact
            </h2>
            <p>
              We may update these Terms &amp; Conditions periodically as features evolve; the
              effective date at the top of this page reflects the latest revision. For questions
              about these terms, contact us at{' '}
              <a href={`mailto:${supportEmail}`} className="text-indigo-300 hover:underline">
                {supportEmail}
              </a>{' '}
              or via our{' '}
              <Link to="/contact" className="text-indigo-300 hover:underline">
                Contact page
              </Link>
              .
            </p>
          </section>
        </article>
      </div>
    </Layout>
  );
};
