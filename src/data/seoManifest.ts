export interface SeoRouteEntry {
  path: string;
  title: string;
  description: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  ogType?: 'website' | 'article';
  includeInSitemap: boolean;
}

export const SITE_LASTMOD = '2026-12-10';

export const PUBLIC_SEO_ROUTES: SeoRouteEntry[] = [
  {
    path: '/',
    title: 'Free AI Video Caption Generator Online | I Love Captions',
    description:
      'Make Every Video Speak. Generate free AI video captions privately in your browser, style 35+ animated presets, customize fonts, and export without watermarks.',
    changefreq: 'weekly',
    priority: '1.0',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/video-caption-generator',
    title: 'AI Video Caption Editor Online | I Love Captions',
    description:
      'Open the free browser AI video caption editor. Transcribe MP4, MOV, or WebM locally with Whisper AI, style 35+ presets, and export in 12 aspect ratios.',
    changefreq: 'weekly',
    priority: '0.95',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/projects',
    title: 'My Saved Local Projects | I Love Captions',
    description:
      'Open, rename, duplicate, back up, or restore your locally saved I Love Captions video caption projects directly in your browser with complete privacy.',
    changefreq: 'weekly',
    priority: '0.60',
    ogType: 'website',
    includeInSitemap: false,
  },
  {
    path: '/auto-subtitle-generator',
    title: 'Free Auto Subtitle Generator Online | I Love Captions',
    description:
      'Generate accurate video subtitles automatically with local Whisper AI speech-to-text. Supports 90+ languages, word timing, and SRT, VTT, or MP4 export.',
    changefreq: 'weekly',
    priority: '0.90',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/video-subtitle-maker',
    title: 'Free Online Video Subtitle Maker | I Love Captions',
    description:
      'Add captions to video online for free with no watermarks or signup. Burn custom animated subtitles into MP4 or WebM or export clean SRT and VTT tracks.',
    changefreq: 'weekly',
    priority: '0.90',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/srt-editor',
    title: 'Free Online SRT & VTT Subtitle Editor | I Love Captions',
    description:
      'Import, edit, bulk time-shift, find-and-replace, validate, and convert SRT and WebVTT subtitle files privately in your browser with zero uploads.',
    changefreq: 'weekly',
    priority: '0.90',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/animated-captions',
    title: 'Free Animated Captions Generator | I Love Captions',
    description:
      'Create animated word-by-word, karaoke highlight, pop, and highlight-box captions online. Customize fonts, colors, and outlines with zero watermarks.',
    changefreq: 'weekly',
    priority: '0.90',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/instagram-reels-captions',
    title: 'Instagram Reels Caption Generator Free | I Love Captions',
    description:
      'Generate animated captions for Instagram Reels in your browser. Built-in 9:16 and 4:5 safe areas, viral presets, and blur-background framing free.',
    changefreq: 'weekly',
    priority: '0.90',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/youtube-shorts-captions',
    title: 'YouTube Shorts Caption Generator Free | I Love Captions',
    description:
      'Add bold word-by-word captions to YouTube Shorts in 9:16 vertical format. Transcribe speech locally with AI, check safe areas, and export 1080p MP4.',
    changefreq: 'weekly',
    priority: '0.90',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/tiktok-captions',
    title: 'TikTok Video Caption Generator Free | I Love Captions',
    description:
      'Auto-generate eye-catching TikTok captions with active word highlighting, 35+ animated presets, and 9:16 framing. 100% browser-based, private, and free.',
    changefreq: 'weekly',
    priority: '0.90',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/caption-styles',
    title: '35+ Animated Video Caption Styles | I Love Captions',
    description:
      'Explore 35+ free animated video caption styles across Viral, Podcast, Gaming, Premium, and Creative collections. Preview live animations and export free.',
    changefreq: 'weekly',
    priority: '0.85',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/subtitle-generator',
    title: 'Video Subtitle Generator (SRT, VTT, TXT) | I Love Captions',
    description:
      'Create synced SRT, WebVTT, and plain text transcripts from MP4, MOV, or WebM videos directly inside your browser using local Whisper speech recognition.',
    changefreq: 'weekly',
    priority: '0.80',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/how-it-works',
    title: 'How I Love Captions Works – Local Browser AI',
    description:
      'Learn how I Love Captions extracts audio locally, runs Whisper WebAssembly AI inside your browser, and exports captioned videos without server uploads.',
    changefreq: 'monthly',
    priority: '0.80',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/guides',
    title: 'Video Captioning & Subtitle Guides | I Love Captions',
    description:
      'Practical guides on adding free captions to videos, generating AI subtitles, converting SRT and VTT files, and styling Reels, Shorts, and TikTok text.',
    changefreq: 'weekly',
    priority: '0.85',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-add-captions-to-videos-for-free',
    title: 'How to Add Captions to Videos for Free | I Love Captions',
    description:
      'Learn how to add accurate, watermark-free captions to MP4, MOV, or WebM videos right in your browser without subscriptions or cloud video uploads.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-generate-automatic-subtitles',
    title: 'How to Generate Automatic AI Subtitles | I Love Captions',
    description:
      'A practical guide to automatic speech-to-text subtitling: choosing a Whisper model, cleaning audio, proofreading timestamps, and exporting SRT or VTT.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-create-animated-captions-for-reels',
    title: 'Animated Captions for Instagram Reels | I Love Captions',
    description:
      'Master 9:16 and 4:5 Instagram Reels safe zones, word-by-word highlight animations, readable mobile typography, and clean video export settings.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-add-captions-to-youtube-shorts',
    title: 'How to Add Captions to YouTube Shorts | I Love Captions',
    description:
      'Step-by-step instructions for adding bold, accurately timed captions to YouTube Shorts while staying clear of the title, subscribe button, and UI.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-convert-srt-to-vtt',
    title: 'How to Convert SRT to VTT Subtitles | I Love Captions',
    description:
      'Understand the exact syntax differences between SubRip (.srt) and WebVTT (.vtt) subtitle files and convert between them cleanly in your browser.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-customize-video-subtitle-fonts',
    title: 'How to Customize Video Subtitle Fonts | I Love Captions',
    description:
      'Practical typography rules for video captions: choosing sans-serif vs display fonts, setting stroke outlines, balancing backdrop opacity, and contrast.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/best-caption-styles-for-social-media-videos',
    title: 'Best Social Media Video Caption Styles | I Love Captions',
    description:
      'Compare high-retention creator styles, karaoke word sweeps, podcast lower-thirds, and minimalist editorial subtitles for every social video channel.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-browser-based-video-captioning-works',
    title: 'How Browser Video Captioning Works | I Love Captions',
    description:
      'A transparent technical breakdown of Web Audio PCM extraction, Whisper WebAssembly inference in Web Workers, Canvas 2D compositing, and codec limits.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-export-srt-subtitle-files',
    title: 'How to Export SRT Subtitle Files | I Love Captions',
    description:
      'Step-by-step guide to creating, validating, and exporting clean UTF-8 SubRip (.srt) subtitle files for YouTube, LinkedIn, Vimeo, and video editors.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-create-captions-for-tiktok-videos',
    title: 'How to Create Captions for TikTok Videos | I Love Captions',
    description:
      'Create high-contrast, watermark-free 9:16 TikTok captions with active word highlighting, safe-zone placement, and cross-posting compatibility.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-burn-subtitles-into-mp4-videos',
    title: 'How to Burn Subtitles Into MP4 Videos | I Love Captions',
    description:
      'Learn how to hard-code animated captions directly into MP4 videos in your browser while preserving audio sync, aspect ratio, and visual clarity.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/video-aspect-ratios-explained',
    title: 'Video Aspect Ratios Explained (9:16, 16:9, 4:5) | I Love Captions',
    description:
      'Compare 9:16, 16:9, 4:5, 1:1, and 21:9 video aspect ratios, pixel dimensions, and framing modes (Crop, Blur, Solid Fill) without stretching footage.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-edit-automatic-captions',
    title: 'How to Edit Automatic Captions Fast | I Love Captions',
    description:
      'Learn a fast editing workflow for cleaning up AI-generated subtitles: fixing names, splitting and merging cues, nudging timestamps, and using shortcuts.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-create-multilingual-subtitles',
    title: 'How to Create Multilingual Subtitles | I Love Captions',
    description:
      'Generate accurate subtitles in Spanish, French, Hindi, German, Japanese, Arabic, and 90+ languages locally using multilingual Whisper AI models.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/guides/how-to-make-accessible-video-captions',
    title: 'Accessible Video Captions & Timing Fixes | I Love Captions',
    description:
      'Follow practical WCAG caption accessibility guidelines (contrast, reading speed, speaker labels) and fix common subtitle sync drift and overlap errors.',
    changefreq: 'monthly',
    priority: '0.75',
    ogType: 'article',
    includeInSitemap: true,
  },
  {
    path: '/faq',
    title: 'Frequently Asked Questions (FAQ) | I Love Captions',
    description:
      'Answers to common questions about I Love Captions: free watermark-free exports, local browser privacy, Whisper AI languages, SRT/VTT export, and browser limits.',
    changefreq: 'monthly',
    priority: '0.70',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/about',
    title: 'About I Love Captions – Private Browser Captioning',
    description:
      'Learn why I Love Captions was built as a free, local-first AI video caption generator powered by WebAssembly so creators can subtitle videos privately.',
    changefreq: 'monthly',
    priority: '0.60',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/contact',
    title: 'Contact & Support | I Love Captions',
    description:
      'Contact the I Love Captions team with feedback, browser compatibility reports, accessibility suggestions, or caption preset requests.',
    changefreq: 'monthly',
    priority: '0.50',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/privacy-policy',
    title: 'Privacy Policy & Local Data Controls | I Love Captions',
    description:
      'Read how I Love Captions protects your videos with 100% browser-based processing, zero server video uploads, and one-click local storage removal.',
    changefreq: 'monthly',
    priority: '0.50',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/terms',
    title: 'Terms & Conditions | I Love Captions',
    description:
      'Review the I Love Captions Terms and Conditions covering free browser-based usage, creator media ownership, acceptable use, and service disclaimers.',
    changefreq: 'monthly',
    priority: '0.50',
    ogType: 'website',
    includeInSitemap: true,
  },
  {
    path: '/disclaimer',
    title: 'Disclaimer – AI Accuracy & Browser Limits | I Love Captions',
    description:
      'Disclaimer covering local Whisper AI transcription accuracy, browser hardware and codec limits, creator media responsibility, and advertising disclosures.',
    changefreq: 'monthly',
    priority: '0.45',
    ogType: 'website',
    includeInSitemap: true,
  },
];

export function findSeoRoute(pathname: string): SeoRouteEntry | undefined {
  const normalized = pathname === '/' ? '/' : `/${pathname.replace(/^\/+|\/+$/g, '')}`;
  return PUBLIC_SEO_ROUTES.find((entry) => entry.path === normalized);
}
