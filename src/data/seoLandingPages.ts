import { ExportAspectRatio } from '../types/caption';

export interface SeoLandingPageConfig {
  path: string;
  breadcrumbLabel: string;
  seoTitle: string;
  metaDescription: string;
  kicker: string;
  h1: string;
  lead: string;
  ctaLabel: string;
  editorPresetId: string;
  editorRatio: ExportAspectRatio;
  previewAspect: '16:9' | '9:16';
  previewSampleText: string;
  previewPresets: string[];
  keyHighlights: Array<{ title: string; body: string }>;
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
  specsTable?: {
    title: string;
    columns: [string, string, string];
    rows: Array<[string, string, string]>;
  };
  faqs: Array<{ question: string; answer: string }>;
  relatedLinks: Array<{ label: string; to: string; desc: string }>;
}

export const SEO_LANDING_PAGES: Record<string, SeoLandingPageConfig> = {
  '/auto-subtitle-generator': {
    path: '/auto-subtitle-generator',
    breadcrumbLabel: 'Auto Subtitle Generator',
    seoTitle: 'Free Auto Subtitle Generator Online | I Love Captions',
    metaDescription:
      'Generate accurate video subtitles automatically with local Whisper AI speech-to-text. Supports 90+ languages, word timing, and SRT, VTT, or MP4 export.',
    kicker: 'Automatic Speech-to-Text Video Subtitling',
    h1: 'Free Auto Subtitle Generator Online',
    lead: 'Turn spoken dialogue in any MP4, MOV, or WebM video into accurate, timestamped subtitles right inside your browser. Powered by local Whisper WebAssembly models with zero cloud uploads.',
    ctaLabel: 'Generate Subtitles Free',
    editorPresetId: 'podcast-style',
    editorRatio: '16:9',
    previewAspect: '16:9',
    previewSampleText: 'Automatic speech recognition directly inside your browser.',
    previewPresets: ['podcast-style', 'clean-professional', 'karaoke-highlight', 'minimal-white'],
    keyHighlights: [
      {
        title: 'Whisper Tiny & Base Models',
        body: 'Pick between a fast ~40 MB English model, a ~45 MB multilingual model, or the higher-accuracy ~75 MB Whisper Base model depending on your device and language.',
      },
      {
        title: 'Chunked Long-Video Processing',
        body: 'Audio is resampled to 16 kHz mono locally and transcribed in 28-second chunks inside a Web Worker so your browser stays responsive and lets you cancel anytime.',
      },
      {
        title: 'Word-Level Timestamp Sync',
        body: 'Captures fine-grained word timestamps for active highlighting, then lets you nudge start/end times or edit spelling directly on the timeline.',
      },
    ],
    specsTable: {
      title: 'Choosing the right local Whisper model',
      columns: ['Model', 'Download Size', 'Best Use Case'],
      rows: [
        ['Whisper Tiny (English)', '~40 MB (cached once)', 'Fast English vlogs, Shorts, Reels, and quick social drafts'],
        ['Whisper Tiny (Multilingual)', '~45 MB (cached once)', 'Fast multilingual clips across Spanish, French, German, Hindi, Japanese, and more'],
        ['Whisper Base (Multilingual)', '~75 MB (cached once)', 'Higher punctuation and word accuracy for podcasts, lectures, and interviews'],
      ],
    },
    sections: [
      {
        heading: 'How automatic speech-to-text video transcription works privately',
        paragraphs: [
          'Traditional auto caption generators upload your entire video file to remote servers before transcribing speech. I Love Captions flips that model: your browser extracts the audio track with the Web Audio API and runs neural speech recognition locally using WebAssembly.',
          'Once a model downloads the first time, your browser caches it locally so future videos transcribe immediately without waiting on repeated downloads or cloud queues.',
        ],
      },
      {
        heading: 'Tips for maximizing automatic subtitle accuracy',
        paragraphs: [
          'Even strong speech recognition models perform noticeably better when given clean voice input. Before generating subtitles, verify your video has a clear vocal track without loud background music overpowering the speaker.',
        ],
        bullets: [
          'Select the exact spoken language instead of Auto-Detect when you know the video language.',
          'Use Whisper Base (~75 MB) on desktop browsers for technical vocabulary or interviews.',
          'Review proper nouns, brand names, and acronyms inside the Captions panel before exporting.',
          'Export both a burned-in video for social feeds and an SRT or VTT file for YouTube or web players.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Does the auto subtitle generator work without an API key or account?',
        answer:
          'Yes. Whisper runs locally in WebAssembly inside your browser—no API keys, subscriptions, or logins are required.',
      },
      {
        question: 'What if my video audio codec cannot be decoded or Whisper fails to load?',
        answer:
          'I Love Captions displays a clear explanation and lets you immediately import an existing SRT or VTT file or add timed captions manually on the timeline.',
      },
      {
        question: 'Which languages are supported by the AI subtitle generator?',
        answer:
          'The multilingual Whisper models support English, Spanish, French, German, Italian, Portuguese, Dutch, Polish, Turkish, Russian, Ukrainian, Arabic, Hindi, Japanese, Korean, Chinese, Vietnamese, Indonesian, Swedish, and dozens more.',
      },
    ],
    relatedLinks: [
      {
        label: 'Video Subtitle Maker',
        to: '/video-subtitle-maker',
        desc: 'Burn custom subtitles into videos or download SRT/VTT files.',
      },
      {
        label: 'SRT & VTT Editor',
        to: '/srt-editor',
        desc: 'Bulk time-shift, find-and-replace, and convert subtitle files.',
      },
      {
        label: 'Guide: How to Generate Automatic Subtitles',
        to: '/guides/how-to-generate-automatic-subtitles',
        desc: 'Step-by-step walkthrough for clean AI speech-to-text subtitles.',
      },
    ],
  },

  '/video-subtitle-maker': {
    path: '/video-subtitle-maker',
    breadcrumbLabel: 'Video Subtitle Maker',
    seoTitle: 'Free Online Video Subtitle Maker | I Love Captions',
    metaDescription:
      'Add captions to video online for free with no watermarks or signup. Burn custom animated subtitles into MP4 or WebM or export clean SRT and VTT tracks.',
    kicker: 'Add Captions to Video Online',
    h1: 'Free Online Video Subtitle Maker',
    lead: 'Create hard-coded (burned-in) captioned videos or downloadable SRT and WebVTT tracks in one browser workspace. Resize to 12 aspect ratios without stretching your footage and export watermark-free.',
    ctaLabel: 'Open Video Subtitle Maker',
    editorPresetId: 'clean-professional',
    editorRatio: '16:9',
    previewAspect: '16:9',
    previewSampleText: 'Clear, readable subtitles make every video accessible.',
    previewPresets: ['clean-professional', 'bold-yellow', 'minimal-white', 'cinematic'],
    keyHighlights: [
      {
        title: 'Hard-Coded & Soft-Coded Outputs',
        body: 'Burn styled typography directly into MP4 or WebM video frames, or export portable SRT, WebVTT, and TXT files for YouTube, Vimeo, and NLE timelines.',
      },
      {
        title: 'Full Typography & Safe-Area Control',
        body: 'Choose from 35+ curated fonts or upload your own, adjust stroke outlines, drop shadows, background box opacity, and drag captions directly on the preview within safe margins.',
      },
      {
        title: 'Smart Video Framing Without Distortion',
        body: 'Convert landscape footage for square or vertical feeds using Crop to Fill, Fit + Blur Background, or Fit + Solid Color Fill—never stretching your original video.',
      },
    ],
    sections: [
      {
        heading: 'Burned-in captions vs. closed caption files: when to use each',
        paragraphs: [
          'Hard-coded (open) captions are rendered directly into the video pixels. They are essential on platforms like Instagram Reels, TikTok, and LinkedIn autoplay feeds where custom fonts, colored word emphasis, and exact placement matter.',
          'Soft-coded closed captions (.srt and .vtt files) sit alongside the video stream. They are ideal for YouTube long-form uploads, online courses, and accessible web players where viewers need to toggle subtitles on or off or switch languages.',
        ],
      },
      {
        heading: 'How to add subtitles to a video online in four steps',
        paragraphs: [
          'Open the I Love Captions workspace and drop your MP4, MOV, or WebM clip. Generate subtitles automatically with local Whisper AI—or import an existing SRT/VTT script if you already have a transcript.',
          'Pick a preset or fine-tune font size, outline contrast, and vertical placement. Preview playback in real time, then export your finished captioned video or subtitle file directly to your device.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Does I Love Captions add a watermark to exported videos?',
        answer:
          'No. Every video rendered with I Love Captions is completely free of logos, badges, or watermarks.',
      },
      {
        question: 'Will my original audio track stay in sync when exporting?',
        answer:
          'Yes. The browser export engine captures your video’s original audio track via the Web Audio API alongside each composited video frame so dialogue and captions remain tightly aligned.',
      },
      {
        question: 'Can I style a single important word differently inside a caption line?',
        answer:
          'Yes. Select any caption segment in the Captions tab and click individual words to toggle emphasis or assign a custom accent color.',
      },
    ],
    relatedLinks: [
      {
        label: 'Animated Captions Generator',
        to: '/animated-captions',
        desc: 'Explore karaoke sweep, active word pop, and highlight-box animations.',
      },
      {
        label: '35+ Video Caption Styles',
        to: '/caption-styles',
        desc: 'Preview every caption preset live before opening the editor.',
      },
      {
        label: 'Guide: How to Add Captions to Videos for Free',
        to: '/guides/how-to-add-captions-to-videos-for-free',
        desc: 'Complete beginner-to-pro walkthrough.',
      },
    ],
  },

  '/animated-captions': {
    path: '/animated-captions',
    breadcrumbLabel: 'Animated Captions',
    seoTitle: 'Free Animated Captions Generator | I Love Captions',
    metaDescription:
      'Create animated word-by-word, karaoke highlight, pop, and highlight-box captions online. Customize fonts, colors, and outlines with zero watermarks.',
    kicker: 'Word-by-Word & Karaoke Subtitle Motion',
    h1: 'Free Animated Captions Generator',
    lead: 'Bring spoken dialogue to life with synchronized active-word highlighting, karaoke color sweeps, punchy highlight boxes, and rapid single-word pacing—rendered identically in preview and final video export.',
    ctaLabel: 'Create Animated Captions',
    editorPresetId: 'mrbeast-inspired',
    editorRatio: '16:9',
    previewAspect: '16:9',
    previewSampleText: 'HIGHLIGHT EVERY SPOKEN WORD AUTOMATICALLY',
    previewPresets: ['mrbeast-inspired', 'hormozi-inspired', 'karaoke-highlight', 'word-by-word'],
    keyHighlights: [
      {
        title: '6 Synchronization Animation Modes',
        body: 'Switch instantly between Karaoke Sweep, Active Word Pop, Highlight Box, Word-by-Word, Smooth Fade, and Static subtitles without rebuilding your timestamps.',
      },
      {
        title: 'Pixel-Exact Canvas Export',
        body: 'Because the live editor preview and local video exporter share the exact same Canvas 2D renderer, every glow, stroke, pill highlight, and word pop exports identically.',
      },
      {
        title: 'Controls Over Pacing & Line Length',
        body: 'Adjust Words Per Line from 1 (rapid-fire hooks) up to 10 (documentary lower-thirds) to match your speaker’s cadence.',
      },
    ],
    specsTable: {
      title: 'Six built-in caption animation modes',
      columns: ['Animation Mode', 'Visual Effect', 'Recommended Format'],
      rows: [
        ['Active Word Pop', 'Scales and recolors the currently spoken word with crisp outline', 'YouTube Shorts, high-energy hooks, gaming'],
        ['Highlight Box', 'Draws a vivid rounded badge behind each active word as it is spoken', 'TikTok explainers, Instagram Reels'],
        ['Karaoke Sweep', 'Progressively illuminates words from muted to accent color across the line', 'Podcasts, interviews, lyric clips'],
        ['Word-by-Word', 'Displays one bold centered word at a time for maximum focus', '3-second hooks, motivational reels'],
        ['Smooth Fade', 'Clean subtle opacity fade-in and fade-out per cue', 'Documentaries, tutorials, brand films'],
        ['Static', 'Classic high-contrast broadcast subtitles with zero motion', 'Accessibility-first training & webinars'],
      ],
    },
    sections: [
      {
        heading: 'Why animated word highlighting holds attention on mute',
        paragraphs: [
          'Static two-line blocks of text force viewers on small mobile screens to scan ahead while listening. Highlighting each word at the exact moment it is spoken anchors the viewer’s eye to the speaker’s rhythm and improves reading comprehension even with sound off.',
          'I Love Captions captures real per-word timestamps automatically during Whisper transcription whenever supported by the speech model, and cleanly animates imported SRT or VTT subtitles at the sentence level without inventing fake word timings.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Do animated captions appear in the exported MP4 video?',
        answer:
          'Yes. When "Burn styled captions into exported video" is checked, all animations, word highlights, outlines, and glows are baked directly into every exported frame.',
      },
      {
        question: 'Can I combine animated presets with custom brand colors?',
        answer:
          'Yes. Start with any of our 35+ presets, then open the Type and Fonts tabs to customize text color, active highlight color, highlight box color, custom uploaded fonts, and stroke thickness.',
      },
    ],
    relatedLinks: [
      {
        label: 'Instagram Reels Caption Generator',
        to: '/instagram-reels-captions',
        desc: '9:16 & 4:5 Reels safe areas and creator styles.',
      },
      {
        label: 'Caption Style Gallery (35+ Presets)',
        to: '/caption-styles',
        desc: 'Test custom phrases live across all 35+ presets.',
      },
      {
        label: 'Guide: Best Caption Styles for Social Media',
        to: '/guides/best-caption-styles-for-social-media-videos',
        desc: 'Match typography and motion to your video niche.',
      },
    ],
  },

  '/instagram-reels-captions': {
    path: '/instagram-reels-captions',
    breadcrumbLabel: 'Instagram Reels Captions',
    seoTitle: 'Instagram Reels Caption Generator Free | I Love Captions',
    metaDescription:
      'Generate animated captions for Instagram Reels in your browser. Built-in 9:16 and 4:5 safe areas, viral presets, and blur-background framing free.',
    kicker: 'Built for 9:16 Reels & 4:5 Portrait Posts',
    h1: 'Instagram Reels Caption Generator',
    lead: 'Create clean, scroll-stopping captions for Instagram Reels without overlapping the right-side action buttons or bottom profile overlay. Auto-transcribe locally, drag captions into the safe zone, and export sharp 9:16 video.',
    ctaLabel: 'Caption an Instagram Reel',
    editorPresetId: 'instagram-reels',
    editorRatio: '9:16',
    previewAspect: '9:16',
    previewSampleText: 'Keep captions inside the Reels safe zone.',
    previewPresets: ['instagram-reels', 'hormozi-inspired', 'tiktok-viral', 'minimal-white'],
    keyHighlights: [
      {
        title: '9:16 Reels & 4:5 Feed Presets',
        body: 'Switch between 9:16 (1080×1920) for full-screen Reels and 4:5 (1080×1350) for Instagram Portrait posts with live visual frame previews.',
      },
      {
        title: 'Interactive Safe-Area Guides',
        body: 'Toggle the built-in Safe Area overlay and drag your captions vertically to avoid Instagram’s bottom description text, audio ticker, and right-hand icons.',
      },
      {
        title: 'Turn Landscape Footage into Reels',
        body: 'Drop a horizontal 16:9 clip and pick Crop to Fill or Fit + Blur Background to convert it into a crisp 9:16 Reel without distorting faces.',
      },
    ],
    sections: [
      {
        heading: 'Where to position captions on Instagram Reels',
        paragraphs: [
          'The bottom 15–20% of an Instagram Reel is occupied by your username, caption preview, and audio bar, while the right margin holds the like, comment, and share buttons. Placing captions too low makes them unreadable in the feed.',
          'In I Love Captions, center-aligned captions positioned between 62% and 78% vertical height (or centered around 52% for punchy 2-word hooks) remain visible across both full-screen Reels playback and the cropped 4:5 profile grid preview.',
        ],
      },
      {
        heading: 'Best fonts and styles for Instagram Reels',
        paragraphs: [
          'Lifestyle and educational creators often prefer the translucent white card look of our Instagram Reels preset (Poppins bold) or Minimal White (DM Sans). High-tempo business and marketing reels perform strongly with Hormozi Inspired or TikTok Viral active-word highlight boxes.',
        ],
      },
    ],
    faqs: [
      {
        question: 'What resolution should I export for Instagram Reels?',
        answer:
          'Select 9:16 aspect ratio and 1080p resolution in I Love Captions to export crisp 1080×1920 MP4 video—Instagram’s recommended native Reels specification.',
      },
      {
        question: 'Can I repurpose a 16:9 podcast clip for Instagram Reels?',
        answer:
          'Yes. Open the Ratio tab, choose 9:16, and select Fit + Blur Background to display the full landscape shot cleanly over a live blurred backdrop with captions positioned underneath.',
      },
    ],
    relatedLinks: [
      {
        label: 'YouTube Shorts Caption Generator',
        to: '/youtube-shorts-captions',
        desc: 'Optimize vertical captions for YouTube Shorts.',
      },
      {
        label: 'TikTok Video Caption Generator',
        to: '/tiktok-captions',
        desc: 'Add active highlight-box captions for TikTok.',
      },
      {
        label: 'Guide: How to Create Animated Captions for Reels',
        to: '/guides/how-to-create-animated-captions-for-reels',
        desc: 'Reels safe-area tips, pacing, and export checklist.',
      },
    ],
  },

  '/youtube-shorts-captions': {
    path: '/youtube-shorts-captions',
    breadcrumbLabel: 'YouTube Shorts Captions',
    seoTitle: 'YouTube Shorts Caption Generator Free | I Love Captions',
    metaDescription:
      'Add bold word-by-word captions to YouTube Shorts in 9:16 vertical format. Transcribe speech locally with AI, check safe areas, and export 1080p MP4.',
    kicker: '9:16 Vertical Captions for YouTube Creators',
    h1: 'YouTube Shorts Caption Generator',
    lead: 'Caption YouTube Shorts automatically with bold, high-contrast typography and synchronized word pops. Edit every cue locally in your browser and export clean 1080×1920 vertical videos with zero watermarks.',
    ctaLabel: 'Caption a YouTube Short',
    editorPresetId: 'youtube-shorts',
    editorRatio: '9:16',
    previewAspect: '9:16',
    previewSampleText: 'HOOK VIEWERS IN THE FIRST TWO SECONDS',
    previewPresets: ['youtube-shorts', 'mrbeast-inspired', 'word-by-word', 'bold-yellow'],
    keyHighlights: [
      {
        title: 'High-Contrast Shorts Typography',
        body: 'Heavy outlines and vivid active-word boxes stay crisp even over fast-moving outdoor vlogs, gaming highlights, or bright studio shots.',
      },
      {
        title: 'Per-Word Emphasis for Strong Hooks',
        body: 'Click any word inside your opening 3-second hook to highlight it in yellow, red, or brand colors so the core premise lands immediately.',
      },
      {
        title: 'Dual Output: Burned-In + SRT',
        body: 'Export your 9:16 video with burned-in captions AND download the matching SRT file if you also publish landscape compilations to YouTube.',
      },
    ],
    sections: [
      {
        heading: 'Designing YouTube Shorts captions for fast mobile scrolling',
        paragraphs: [
          'Shorts viewers swipe quickly if the opening line is unclear. Keeping lines concise—2 to 4 words per line—lets viewers absorb your hook effortlessly without pausing the video.',
          'Use I Love Captions’s Safe Area toggle to keep subtitles comfortably above YouTube’s bottom channel handle, Subscribe button, and title overlay while leaving room below the top search icon.',
        ],
      },
    ],
    faqs: [
      {
        question: 'What aspect ratio and resolution work best for YouTube Shorts?',
        answer:
          'YouTube Shorts uses 9:16 vertical video at 1080×1920. Selecting 9:16 and 1080p in I Love Captions outputs exact 1080×1920 dimensions.',
      },
      {
        question: 'Can I use I Love Captions on my phone to caption Shorts?',
        answer:
          'Yes. The responsive editor works on Android and iPhone browsers, though desktop browsers provide faster transcription and rendering for longer clips.',
      },
    ],
    relatedLinks: [
      {
        label: 'Instagram Reels Caption Generator',
        to: '/instagram-reels-captions',
        desc: '9:16 & 4:5 Reels styling and framing.',
      },
      {
        label: 'TikTok Video Caption Generator',
        to: '/tiktok-captions',
        desc: 'Create viral highlight captions for TikTok.',
      },
      {
        label: 'Guide: How to Add Captions to YouTube Shorts',
        to: '/guides/how-to-add-captions-to-youtube-shorts',
        desc: 'Step-by-step Shorts captioning workflow.',
      },
    ],
  },

  '/tiktok-captions': {
    path: '/tiktok-captions',
    breadcrumbLabel: 'TikTok Captions',
    seoTitle: 'TikTok Video Caption Generator Free | I Love Captions',
    metaDescription:
      'Auto-generate eye-catching TikTok captions with active word highlighting, 35+ animated presets, and 9:16 framing. 100% browser-based, private, and free.',
    kicker: 'Auto Subtitles & Viral Word Highlights for TikTok',
    h1: 'TikTok Video Caption Generator',
    lead: 'Automatically transcribe spoken audio and style expressive TikTok captions with pill highlight boxes, pop animations, and custom brand colors—completely private in your browser with no watermarks.',
    ctaLabel: 'Generate TikTok Captions',
    editorPresetId: 'tiktok-viral',
    editorRatio: '9:16',
    previewAspect: '9:16',
    previewSampleText: 'Turn horizontal clips into crisp 9:16 TikToks.',
    previewPresets: ['tiktok-viral', 'mrbeast-inspired', 'hormozi-inspired', 'neon-glow'],
    keyHighlights: [
      {
        title: 'TikTok-Ready Highlight Box & Pop Styles',
        body: 'Start with TikTok Viral, Hormozi Inspired, or MrBeast Inspired presets and tailor active highlight colors to match your creator branding.',
      },
      {
        title: 'Convert 16:9 Clips to 9:16 Without Stretching',
        body: 'Bring in gameplay, Twitch clips, or YouTube segments and switch to 9:16 with Fit + Blur Background or Crop to Fill in a single click.',
      },
      {
        title: 'Drag Captions Clear of TikTok UI',
        body: 'Drag directly on the preview frame to place captions cleanly in the upper-middle or lower-middle zone away from TikTok’s bottom caption stack and right sidebar.',
      },
    ],
    sections: [
      {
        heading: 'Why custom browser captions outperform default in-app captions',
        paragraphs: [
          'TikTok’s built-in auto-captions offer limited font control and lock your styled video inside the TikTok editor. Creating captions in I Love Captions gives you 35+ customizable styles, individual word coloring, and a clean watermark-free MP4 you can cross-post directly to Reels and YouTube Shorts.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can I reuse my exported TikTok video on Instagram Reels and YouTube Shorts?',
        answer:
          'Yes. Because I Love Captions exports clean 9:16 video with zero platform watermarks, one export works seamlessly across TikTok, Reels, and Shorts.',
      },
      {
        question: 'How fast can I caption a 60-second TikTok clip?',
        answer:
          'After the ~40 MB Whisper Tiny model caches once in your browser, a typical 30–60 second clip transcribes locally in under a minute on modern laptops and phones.',
      },
    ],
    relatedLinks: [
      {
        label: 'Animated Captions Generator',
        to: '/animated-captions',
        desc: 'Compare all 6 word-highlight animation modes.',
      },
      {
        label: 'Instagram Reels Caption Generator',
        to: '/instagram-reels-captions',
        desc: 'Caption Reels in 9:16 and 4:5 formats.',
      },
      {
        label: 'Guide: Best Caption Styles for Social Media',
        to: '/guides/best-caption-styles-for-social-media-videos',
        desc: 'Pick the right look for short-form growth.',
      },
    ],
  },
};
