import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Copy, Mail, MessageSquare, ShieldCheck } from 'lucide-react';
import { Layout, Breadcrumbs } from '../components/Layout';
import { usePageSEO } from '../lib/seo';
import { getSupportEmail } from '../lib/integrations';

export const ContactPage: React.FC = () => {
  const supportEmail = getSupportEmail();

  usePageSEO({
    title: 'Contact & Support | I Love Captions',
    description:
      'Contact the I Love Captions team with feedback, browser compatibility reports, accessibility suggestions, or caption preset requests.',
    path: '/contact',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Contact Us', path: '/contact' },
    ],
  });

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Feedback & Feature Request');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [prepared, setPrepared] = useState(false);
  const [copied, setCopied] = useState(false);

  const formattedBody = `Name: ${name.trim()}\nReply Email: ${email.trim()}\nTopic: ${topic}\n\n${message.trim()}`;
  const mailtoHref = `mailto:${supportEmail}?subject=${encodeURIComponent(
    `[I Love Captions] ${topic}`
  )}&body=${encodeURIComponent(formattedBody)}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCopied(false);

    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please enter a message of at least 10 characters.');
      return;
    }

    setPrepared(true);
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(
        `To: ${supportEmail}\nSubject: [I Love Captions] ${topic}\n\n${formattedBody}`
      );
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact Us' }]} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <h1 className="font-display cf-text-h1 font-extrabold text-white tracking-tight">
              Contact I Love Captions
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Have a question about browser compatibility, Whisper language accuracy, accessibility,
              privacy choices, or a caption style you would like to see added? Reach out below.
            </p>

            <div className="space-y-4 pt-3 border-t border-white/[0.08] text-sm">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-indigo-400 mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-white">Support Email</p>
                  <a
                    href={`mailto:${supportEmail}`}
                    className="text-indigo-300 hover:underline break-all"
                  >
                    {supportEmail}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MessageSquare className="w-4 h-4 text-indigo-400 mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-white">Helpful Bug Report Details</p>
                  <p className="text-slate-400">
                    Include your browser name and version, device type, video format (MP4/MOV/WebM),
                    and approximate clip duration so we can reproduce issues quickly.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-indigo-400 mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-white">Quick Self-Help</p>
                  <p className="text-slate-400">
                    Looking for immediate answers? Check our{' '}
                    <Link to="/faq" className="text-indigo-300 hover:underline">
                      FAQ
                    </Link>{' '}
                    or{' '}
                    <Link to="/how-it-works" className="text-indigo-300 hover:underline">
                      How It Works
                    </Link>{' '}
                    guide.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl p-6 sm:p-8 bg-[#12141C] border border-white/[0.08]">
              {prepared ? (
                <div className="py-6 text-center space-y-4">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                  <h2 className="font-display text-xl font-bold text-white">
                    Your email draft is ready to send
                  </h2>
                  <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                    Because I Love Captions runs without a central user-data server, click below to
                    open this formatted message in your email app or copy it to send directly to{' '}
                    <strong className="text-white">{supportEmail}</strong>.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <a
                      href={mailtoHref}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all"
                    >
                      <Mail className="w-4 h-4" />
                      Open in Email App
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyDraft()}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] transition-colors"
                    >
                      <Copy className="w-4 h-4" />
                      {copied ? 'Copied to Clipboard' : 'Copy Email Draft'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPrepared(false);
                      setCopied(false);
                      setName('');
                      setEmail('');
                      setMessage('');
                    }}
                    className="mt-2 px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white transition-colors"
                  >
                    Compose Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full rounded-xl bg-[#0B0C10] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-indigo-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex@example.com"
                      className="w-full rounded-xl bg-[#0B0C10] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-indigo-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-topic" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Topic
                    </label>
                    <select
                      id="contact-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full rounded-xl bg-[#0B0C10] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
                    >
                      <option>Feedback &amp; Feature Request</option>
                      <option>Technical Support / Bug Report</option>
                      <option>Privacy &amp; Data Question</option>
                      <option>Accessibility Suggestion</option>
                      <option>General Inquiry</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      rows={5}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us how we can help..."
                      className="w-full rounded-xl bg-[#0B0C10] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-indigo-400 focus:outline-none resize-none"
                    />
                  </div>

                  {error && (
                    <p role="alert" className="text-xs text-rose-300">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full min-h-[46px] py-3 px-5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all"
                  >
                    Prepare Email Message
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};
