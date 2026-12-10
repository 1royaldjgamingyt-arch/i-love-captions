export interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  codeExample?: string;
}

export interface GuideArticle {
  slug: string;
  path: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  category: 'Workflow' | 'Social Video' | 'Subtitles' | 'Technology';
  readTime: string;
  publishedDate: string;
  updatedDate: string;
  summary: string;
  ctaLabel: string;
  ctaHref: string;
  sections: GuideSection[];
  relatedSlugs: string[];
}

export const GUIDE_ARTICLES: GuideArticle[] = [
  {
    slug: 'how-to-add-captions-to-videos-for-free',
    path: '/guides/how-to-add-captions-to-videos-for-free',
    title: 'How to Add Captions to Videos for Free',
    seoTitle: 'How to Add Captions to Videos for Free | I Love Captions',
    metaDescription:
      'Learn how to add accurate, watermark-free captions to MP4, MOV, or WebM videos right in your browser without subscriptions or cloud video uploads.',
    category: 'Workflow',
    readTime: '5 min read',
    publishedDate: '2026-12-09',
    updatedDate: '2026-12-09',
    summary:
      'A step-by-step workflow to transcribe speech, edit timestamps, style readable typography, and export watermark-free captioned videos without cloud subscriptions.',
    ctaLabel: 'Open Free Video Caption Editor',
    ctaHref: '/video-caption-generator',
    sections: [
      {
        heading: 'Why free captioning tools usually add watermarks (and how browser tools avoid them)',
        paragraphs: [
          'Most cloud-based video captioning websites incur server storage and GPU transcription bills every time a creator uploads a clip. To offset those infrastructure costs, they restrict free exports to low resolutions, cap video length at 60 seconds, or stamp a visible watermark across the corner.',
          'Browser-based captioning shifts transcription and rendering onto your own computer or smartphone using WebAssembly and HTML5 Canvas. Because no remote servers process your footage, I Love Captions can stay free, private, and watermark-free without requiring an account.',
        ],
      },
      {
        heading: 'Step 1: Prepare and load your video file locally',
        paragraphs: [
          'Start with an MP4 (H.264), MOV, WebM, M4V, or MKV video containing a clear spoken audio track—there are no artificial file size limits or daily quotas. Open the I Love Captions workspace and drag the file into the upload zone. Your browser inspects dimensions, duration, and a preview thumbnail directly via the File API without uploading a single byte.',
        ],
      },
      {
        heading: 'Step 2: Generate automatic captions with local Whisper AI',
        paragraphs: [
          'In the AI Audio panel, select a Whisper model suited to your video. Whisper Tiny (English, ~40 MB) is fastest for English social clips, while Whisper Base (~75 MB) provides stronger punctuation and multilingual accuracy across 90+ languages. Click Generate AI Captions to download the model once into your browser cache and transcribe audio in resumable 28-second chunks.',
        ],
      },
      {
        heading: 'Step 3: Proofread text, adjust timing, and pick a style',
        paragraphs: [
          'Automated speech recognition occasionally misspells proper names, industry acronyms, or overlapping dialogue. Review the Captions list while scrubbing the timeline, fix any words, and click individual words if you want to apply a custom accent color.',
          'Next, open the Presets or Style tab to pick from 35+ animated caption styles and adjust font size, stroke outline, or vertical placement. You can drag directly on the video preview to position captions cleanly inside the safe area.',
        ],
      },
      {
        heading: 'Step 4: Choose your aspect ratio and export',
        paragraphs: [
          'Before exporting, open the Ratio tab if you need to reframe your video for 9:16 vertical, 1:1 square, 4:5 portrait, or 16:9 widescreen using Crop to Fill or Fit + Blur Background. In the Export tab, render a burned-in MP4/WebM video with original audio preserved—and optionally download SRT, VTT, or TXT files for closed captions.',
        ],
      },
    ],
    relatedSlugs: ['how-to-generate-automatic-subtitles', 'how-to-customize-video-subtitle-fonts'],
  },

  {
    slug: 'how-to-generate-automatic-subtitles',
    path: '/guides/how-to-generate-automatic-subtitles',
    title: 'How to Generate Automatic Subtitles',
    seoTitle: 'How to Generate Automatic AI Subtitles | I Love Captions',
    metaDescription:
      'A practical guide to automatic speech-to-text subtitling: choosing a Whisper model, cleaning audio, proofreading timestamps, and exporting SRT or VTT.',
    category: 'Subtitles',
    readTime: '6 min read',
    publishedDate: '2026-12-09',
    updatedDate: '2026-12-09',
    summary:
      'How to get clean, accurate automated subtitles using local Whisper speech recognition, including practical audio prep and timing cleanup techniques.',
    ctaLabel: 'Launch Auto Subtitle Generator',
    ctaHref: '/auto-subtitle-generator',
    sections: [
      {
        heading: 'Understanding automatic speech recognition (ASR) in the browser',
        paragraphs: [
          'Automatic subtitle generators convert spoken audio waveforms into time-aligned text segments. I Love Captions runs quantized OpenAI Whisper models compiled to WebAssembly via ONNX Runtime inside a dedicated Web Worker. Processing audio in 28-second chunks keeps memory predictable and prevents tab freezes on multi-minute videos.',
        ],
      },
      {
        heading: 'Selecting the right Whisper model and language setting',
        paragraphs: [
          'Choosing the right model balances speed and recognition accuracy:',
        ],
        bullets: [
          'Whisper Tiny (English, ~40 MB): Best for clear, fast-paced English YouTube Shorts, Reels, and screen recordings.',
          'Whisper Tiny (Multilingual, ~45 MB): Ideal for fast multilingual drafts when working on mobile or mid-range laptops.',
          'Whisper Base (Multilingual, ~75 MB): Recommended on desktop for interviews, accented speech, or technical podcasts.',
          'Lock the language dropdown to the speaker’s actual language whenever known—this reduces accidental language switching during brief pauses.',
        ],
      },
      {
        heading: 'Quick proofreading checklist before exporting SRT or VTT',
        paragraphs: [
          'Even high-accuracy AI transcripts benefit from a 60-second editorial pass before publishing:',
        ],
        bullets: [
          'Verify brand names, URLs, product names, and personal names.',
          'Keep individual subtitle cues concise (typically 1–2 lines and under 42 characters per line for closed captions).',
          'Check that cue start and end times do not overlap when adjusting timestamps manually.',
          'Export both .SRT (for YouTube, LinkedIn, Premiere Pro) and .VTT (for HTML5 web players and courses) from the Export tab.',
        ],
      },
    ],
    relatedSlugs: ['how-to-convert-srt-to-vtt', 'how-browser-based-video-captioning-works'],
  },

  {
    slug: 'how-to-create-animated-captions-for-reels',
    path: '/guides/how-to-create-animated-captions-for-reels',
    title: 'How to Create Animated Captions for Reels',
    seoTitle: 'Animated Captions for Instagram Reels | I Love Captions',
    metaDescription:
      'Master 9:16 and 4:5 Instagram Reels safe zones, word-by-word highlight animations, readable mobile typography, and clean video export settings.',
    category: 'Social Video',
    readTime: '5 min read',
    publishedDate: '2026-12-09',
    updatedDate: '2026-12-09',
    summary:
      'Design animated Instagram Reels captions that stay clear of UI overlays, match speaking cadence, and look sharp on mobile screens.',
    ctaLabel: 'Open Reels Caption Generator',
    ctaHref: '/video-caption-generator?preset=instagram-reels&ratio=9:16',
    sections: [
      {
        heading: 'Respecting Instagram Reels safe zones (9:16 and 4:5 grid crop)',
        paragraphs: [
          'Instagram displays Reels at 9:16 (1080×1920), yet overlays your handle, description, and audio name across the bottom 18% of the frame and stacks interaction buttons along the right edge. Meanwhile, your main profile grid crops the center 4:5 region.',
          'In I Love Captions, enable the Safe Area toggle in the editor toolbar and drag your captions into the lower-middle band (roughly 65–76% from the top) or center-middle (50–55%) for fast hook lines. That keeps every word legible in both full-screen playback and profile previews.',
        ],
      },
      {
        heading: 'Choosing animation styles that elevate—not distract from—your story',
        paragraphs: [
          'Match caption motion to your content style rather than using maximum visual noise on every clip:',
        ],
        bullets: [
          'Talking-head tips & tutorials: Highlight Box or Karaoke Sweep with 3–4 words per line.',
          'Lifestyle & behind-the-scenes Reels: Frosted card Instagram Reels preset or Minimal White with Smooth Fade.',
          'High-energy hooks & commentary: Hormozi Inspired or Active Word Pop with bold sans-serif outlines.',
        ],
      },
      {
        heading: 'Repurposing horizontal 16:9 clips into Reels without stretching',
        paragraphs: [
          'If your original clip was filmed horizontally on a camera or podcast desk, open the Ratio tab, pick 9:16, and choose either Crop to Fill (for centered talking heads) or Fit + Blur Background (to preserve the entire widescreen composition over a soft blurred backdrop).',
        ],
      },
    ],
    relatedSlugs: ['how-to-add-captions-to-youtube-shorts', 'best-caption-styles-for-social-media-videos'],
  },

  {
    slug: 'how-to-add-captions-to-youtube-shorts',
    path: '/guides/how-to-add-captions-to-youtube-shorts',
    title: 'How to Add Captions to YouTube Shorts',
    seoTitle: 'How to Add Captions to YouTube Shorts | I Love Captions',
    metaDescription:
      'Step-by-step instructions for adding bold, accurately timed captions to YouTube Shorts while staying clear of the title, subscribe button, and UI.',
    category: 'Social Video',
    readTime: '5 min read',
    publishedDate: '2026-12-09',
    updatedDate: '2026-12-09',
    summary:
      'Practical pacing, framing, and safe-area positioning strategies for adding high-retention captions to 9:16 YouTube Shorts.',
    ctaLabel: 'Open YouTube Shorts Captioner',
    ctaHref: '/video-caption-generator?preset=youtube-shorts&ratio=9:16',
    sections: [
      {
        heading: 'Why burned-in captions outperform YouTube auto-CC on Shorts',
        paragraphs: [
          'YouTube’s default closed captions render at the very bottom of the viewport where they frequently collide with the Shorts title bar and channel subscribe button. Burning styled captions directly into your 9:16 export gives you full control over placement, font weight, and active-word emphasis.',
        ],
      },
      {
        heading: 'Optimizing pacing for the first three seconds',
        paragraphs: [
          'Short-form retention depends heavily on clarity during the opening hook. Keep your first two caption segments tight—between 2 and 4 words per line—and use individual word highlighting to emphasize the single most important noun or number in your hook.',
        ],
      },
      {
        heading: 'Recommended export settings for YouTube Shorts',
        paragraphs: [
          'Inside I Love Captions’s Export tab, set Aspect Ratio to 9:16, Resolution to 1080p (1080×1920), and Format to MP4 (H.264). Verify "Burn styled captions into exported video" is enabled, then render locally and upload directly to YouTube Studio.',
        ],
      },
    ],
    relatedSlugs: ['how-to-create-animated-captions-for-reels', 'how-to-add-captions-to-videos-for-free'],
  },

  {
    slug: 'how-to-convert-srt-to-vtt',
    path: '/guides/how-to-convert-srt-to-vtt',
    title: 'How to Convert SRT to VTT',
    seoTitle: 'How to Convert SRT to VTT Subtitles | I Love Captions',
    metaDescription:
      'Understand the exact syntax differences between SubRip (.srt) and WebVTT (.vtt) subtitle files and convert between them cleanly in your browser.',
    category: 'Subtitles',
    readTime: '4 min read',
    publishedDate: '2026-12-09',
    updatedDate: '2026-12-09',
    summary:
      'A clear technical comparison of SubRip (.srt) and WebVTT (.vtt) syntax, plus how to convert and validate subtitle tracks in seconds.',
    ctaLabel: 'Open Free SRT & VTT Converter',
    ctaHref: '/srt-editor',
    sections: [
      {
        heading: 'Three exact syntax differences between SRT and WebVTT',
        paragraphs: [
          'Although SubRip (.srt) and WebVTT (.vtt) look nearly identical, web browsers will reject a renamed .srt file inside an HTML5 <track> element because of three small format differences:',
        ],
        bullets: [
          'File Header: WebVTT files must begin with the literal line "WEBVTT" followed by a blank line. SRT files have no header.',
          'Millisecond Separator: SRT separates seconds and milliseconds with a comma (00:00:02,500), whereas WebVTT requires a period (00:00:02.500).',
          'Cue Numbers: Sequential cue numbers (1, 2, 3) are mandatory in SRT and optional in WebVTT.',
        ],
        codeExample: `// SRT format
1
00:00:01,200 --> 00:00:03,800
Browser-based captioning keeps your video private.

// WebVTT format
WEBVTT

00:00:01.200 --> 00:00:03.800
Browser-based captioning keeps your video private.`,
      },
      {
        heading: 'Converting SRT to VTT (and fixing sync drift) in I Love Captions',
        paragraphs: [
          'Open I Love Captions’s standalone SRT Editor, import your .srt file (or paste raw subtitle text), inspect the automatic overlap check, and click Download .VTT. If your subtitles run slightly early or late after trimming an intro, use the Bulk Shift control to nudge all cues forward or backward by exact tenths of a second before exporting.',
        ],
      },
    ],
    relatedSlugs: ['how-to-generate-automatic-subtitles', 'how-to-add-captions-to-videos-for-free'],
  },

  {
    slug: 'how-to-customize-video-subtitle-fonts',
    path: '/guides/how-to-customize-video-subtitle-fonts',
    title: 'How to Customize Video Subtitle Fonts',
    seoTitle: 'How to Customize Video Subtitle Fonts | I Love Captions',
    metaDescription:
      'Practical typography rules for video captions: choosing sans-serif vs display fonts, setting stroke outlines, balancing backdrop opacity, and contrast.',
    category: 'Workflow',
    readTime: '5 min read',
    publishedDate: '2026-12-09',
    updatedDate: '2026-12-09',
    summary:
      'How to choose subtitle fonts, outline widths, shadow depth, and background opacity so your captions remain effortless to read on bright and dark footage.',
    ctaLabel: 'Customize Fonts in Editor',
    ctaHref: '/video-caption-generator',
    sections: [
      {
        heading: 'Prioritize legibility at small smartphone viewing sizes',
        paragraphs: [
          'Captions compete with moving backgrounds, skin tones, and fluctuating light levels. Clean geometric or humanist sans-serifs—such as Montserrat, Plus Jakarta Sans, Poppins, DM Sans, and Lato—retain crisp letterforms even when scaled down on a 6-inch mobile screen. Reserve decorative or serif faces like Bangers or Playfair Display for short punchy headers or calm documentary scenes.',
        ],
      },
      {
        heading: 'Ensuring high contrast over any video background',
        paragraphs: [
          'White text with no outline or backdrop disappears whenever a speaker wears a bright shirt or steps into sunlight. Use one of two reliable contrast techniques:',
        ],
        bullets: [
          'Crisp Dark Stroke + Soft Shadow: Ideal for energetic short-form presets (outline width 5–10 px in #000000 with soft drop shadow).',
          'Semi-Transparent Background Box: Ideal for educational videos, podcasts, and accessibility compliance (dark #09090B box at 70–85% opacity behind light text).',
        ],
      },
      {
        heading: 'Controlling letter spacing, line height, and line breaks',
        paragraphs: [
          'Tighten Words Per Line to 3–5 words on vertical 9:16 videos so captions never span edge-to-edge. Keep line height between 1.15× and 1.3× so stacked lines feel cohesive without descenders colliding.',
        ],
      },
    ],
    relatedSlugs: ['best-caption-styles-for-social-media-videos', 'how-to-create-animated-captions-for-reels'],
  },

  {
    slug: 'best-caption-styles-for-social-media-videos',
    path: '/guides/best-caption-styles-for-social-media-videos',
    title: 'Best Caption Styles for Social Media Videos',
    seoTitle: 'Best Social Media Video Caption Styles | I Love Captions',
    metaDescription:
      'Compare high-retention creator styles, karaoke word sweeps, podcast lower-thirds, and minimalist editorial subtitles for every social video channel.',
    category: 'Social Video',
    readTime: '6 min read',
    publishedDate: '2026-12-09',
    updatedDate: '2026-12-09',
    summary:
      'Match your video format and audience expectations to the right typography, color accent, and word animation style.',
    ctaLabel: 'Explore All 35+ Caption Styles',
    ctaHref: '/caption-styles',
    sections: [
      {
        heading: 'Matching caption aesthetics to video genre',
        paragraphs: [
          'There is no single caption preset that fits every channel. A comic-display gaming style looks out of place on a B2B software walkthrough, while plain small subtitles can feel too quiet on a 20-second TikTok hook.',
        ],
        bullets: [
          'Business, Finance & Coaching Clips: Hormozi Inspired or TikTok Viral (bold uppercase or clean sans with vivid single-word emphasis).',
          'Entertainment & Challenge Vlogs: MrBeast Inspired or Word-by-Word for rapid kinetic momentum.',
          'Podcast Clips & Interviews: Podcast Style or Karaoke Highlight with a subtle dark translucent lower-third backdrop.',
          'Tutorials, SaaS Demos & Courses: Clean Professional or Minimal White for calm, distraction-free comprehension.',
          'Film Essays & Travel Edits: Cinematic serif (Playfair Display italic) with subtle tracking and fade transitions.',
        ],
      },
      {
        heading: 'Testing custom copy before committing to a preset',
        paragraphs: [
          'Open the I Love Captions Caption Styles gallery, type your actual video hook into the live preview box, and toggle between 16:9 and 9:16 to see how each of our 35+ presets wraps and animates before loading your footage.',
        ],
      },
    ],
    relatedSlugs: ['how-to-customize-video-subtitle-fonts', 'how-to-add-captions-to-youtube-shorts'],
  },

  {
    slug: 'how-browser-based-video-captioning-works',
    path: '/guides/how-browser-based-video-captioning-works',
    title: 'How Browser-Based Video Captioning Works',
    seoTitle: 'How Browser Video Captioning Works | I Love Captions',
    metaDescription:
      'A transparent technical breakdown of Web Audio PCM extraction, Whisper WebAssembly inference in Web Workers, Canvas 2D compositing, and codec limits.',
    category: 'Technology',
    readTime: '6 min read',
    publishedDate: '2026-12-09',
    updatedDate: '2026-12-09',
    summary:
      'Inside the modern web technologies—WebAssembly, Web Audio, Web Workers, Canvas 2D, and MediaRecorder—that let I Love Captions edit and export videos locally.',
    ctaLabel: 'Read Technical Architecture Overview',
    ctaHref: '/how-it-works',
    sections: [
      {
        heading: '1. Memory-efficient local audio extraction',
        paragraphs: [
          'Instead of sending gigabytes of video to a remote server just to read its audio track, I Love Captions reads your chosen File handle directly on your device. Compact clips decode through Web Audio API, while large or long-duration videos mount zero-copy via FFmpeg WebAssembly WORKERFS (with a streaming media fallback) so audio is extracted incrementally in 28-second 16 kHz mono slices without loading the full video into RAM.',
        ],
      },
      {
        heading: '2. Running Whisper AI inside a Web Worker',
        paragraphs: [
          'Heavy neural inference on the main UI thread would freeze buttons and playback controls. I Love Captions transfers each 28-second audio chunk zero-copy to a dedicated Web Worker running quantized Whisper models via ONNX Runtime WebAssembly. Chunked processing enables live progress bars, streaming partial subtitles into the editor, duplicate-free boundary merging, and instant pause-and-resume.',
        ],
      },
      {
        heading: '3. WYSIWYG Canvas 2D framing & video export',
        paragraphs: [
          'Both the live editor stage and the export renderer call the same Canvas 2D drawing pipeline. That guarantees aspect ratio framing (Crop to Fill, Fit + Blur Background, Fit + Solid Fill) and animated captions look identical in the final export. MediaRecorder captures the canvas stream plus original Web Audio stream; when a browser does not natively record MP4, I Love Captions mounts the recorded output via FFmpeg WebAssembly WORKERFS to package H.264 MP4 and releases temporary buffers immediately afterward.',
        ],
      },
      {
        heading: '4. Practical trade-offs compared to cloud video editors',
        paragraphs: [
          'Local browser processing gives you immediate privacy, zero upload wait time, no artificial upload caps, and zero subscription fees. The honest trade-off is that processing speed and maximum supported video length depend on your device’s CPU, available RAM, disk space, and your browser’s supported video codecs.',
        ],
      },
    ],
    relatedSlugs: ['how-to-generate-automatic-subtitles', 'how-to-burn-subtitles-into-mp4-videos'],
  },

  {
    slug: 'how-to-export-srt-subtitle-files',
    path: '/guides/how-to-export-srt-subtitle-files',
    title: 'How to Export SRT Subtitle Files',
    seoTitle: 'How to Export SRT Subtitle Files | I Love Captions',
    metaDescription:
      'Step-by-step guide to creating, validating, and exporting clean UTF-8 SubRip (.srt) subtitle files for YouTube, LinkedIn, Vimeo, and video editors.',
    category: 'Subtitles',
    readTime: '5 min read',
    publishedDate: '2026-12-10',
    updatedDate: '2026-12-10',
    summary:
      'Create properly formatted UTF-8 SubRip (.srt) subtitle tracks from any video and upload them cleanly to YouTube, LinkedIn, Premiere Pro, or DaVinci Resolve.',
    ctaLabel: 'Open Subtitle File Generator',
    ctaHref: '/subtitle-generator',
    sections: [
      {
        heading: 'Why SRT remains the universal closed-caption format',
        paragraphs: [
          'SubRip Subtitle (.srt) is a lightweight plain-text format accepted by YouTube Studio, LinkedIn, Vimeo, Facebook, Adobe Premiere Pro, Final Cut Pro, DaVinci Resolve, and desktop media players like VLC. Because each cue stores only a sequence number, start/end timestamps, and UTF-8 text, an entire hour-long transcript is typically smaller than 100 KB.',
          'Uploading an accurate SRT file alongside your video lets viewers toggle closed captions on or off, lets search engines read your spoken dialogue, and keeps accessibility captions crisp at any playback resolution.',
        ],
      },
      {
        heading: 'Exact SRT formatting rules to avoid upload errors',
        paragraphs: [
          'Most platform upload rejections happen because of a stray comma, reversed timestamp, or missing blank line between cues. Valid SRT entries follow four strict rules:',
        ],
        bullets: [
          'Number cues sequentially starting at 1 with no skipped lines between the cue index and its timestamp.',
          'Use HH:MM:SS,mmm format with a comma (not a period) separating seconds and milliseconds.',
          'Ensure every cue end time is strictly greater than its start time and avoid overlapping cues.',
          'Save files with UTF-8 encoding so accented characters, curly apostrophes, and non-Latin scripts display properly.',
        ],
        codeExample: `1
00:00:00,400 --> 00:00:03,100
Welcome back to our weekly editing workflow.

2
00:00:03,250 --> 00:00:06,400
Today we are exporting clean UTF-8 SRT subtitles.`,
      },
      {
        heading: 'Exporting SRT files in I Love Captions',
        paragraphs: [
          'Open the Caption Editor, load your local video, and generate captions with Whisper AI (or type/import your transcript). Review timestamps on the timeline, then open the Export tab and click Download .SRT. If you already have an SRT draft that needs timing adjustments or cleanup, use our standalone SRT & VTT Editor to validate and re-export it instantly.',
        ],
      },
    ],
    relatedSlugs: ['how-to-convert-srt-to-vtt', 'how-to-make-accessible-video-captions'],
  },

  {
    slug: 'how-to-create-captions-for-tiktok-videos',
    path: '/guides/how-to-create-captions-for-tiktok-videos',
    title: 'How to Create Captions for TikTok Videos',
    seoTitle: 'How to Create Captions for TikTok Videos | I Love Captions',
    metaDescription:
      'Create high-contrast, watermark-free 9:16 TikTok captions with active word highlighting, safe-zone placement, and cross-posting compatibility.',
    category: 'Social Video',
    readTime: '5 min read',
    publishedDate: '2026-12-10',
    updatedDate: '2026-12-10',
    summary:
      'Style punchy 9:16 TikTok captions that stay clear of UI buttons, emphasize spoken hooks, and export clean without platform watermarks.',
    ctaLabel: 'Open TikTok Caption Generator',
    ctaHref: '/video-caption-generator?preset=tiktok-viral&ratio=9:16',
    sections: [
      {
        heading: 'Keeping TikTok captions clear of interface overlays',
        paragraphs: [
          'On TikTok’s vertical 9:16 feed, the bottom 20–24% of the screen holds your account handle, post description, sound ticker, and search suggestions, while the right edge holds profile, like, comment, bookmark, and share icons.',
          'Turn on the Safe Area overlay inside I Love Captions and position captions either in the center band (around 50–56% height for rapid hooks) or upper-lower third (around 64–72% height) with generous left/right margins so no letter is clipped on smaller smartphones.',
        ],
      },
      {
        heading: 'Pacing and typography choices that work on muted feeds',
        paragraphs: [
          'Many viewers discover clips while scrolling with sound turned down. Crisp, tightly paced captions turn silent views into full watches:',
        ],
        bullets: [
          'Limit lines to 2–4 words per segment so the viewer reads effortlessly without losing sight of facial expressions.',
          'Use high-contrast outlines (dark stroke + subtle drop shadow) or an active highlight box so text stays legible over bright outdoor scenes.',
          'Highlight one key noun or number per hook line using individual word emphasis rather than coloring every word.',
        ],
      },
      {
        heading: 'Cross-posting one clean 9:16 export across TikTok, Reels & Shorts',
        paragraphs: [
          'Editing captions inside TikTok’s mobile app locks your typography to that app and often stamps a watermark if downloaded later. Rendering your 1080×1920 MP4 locally in I Love Captions gives you a clean master file you can upload directly to TikTok, Instagram Reels, and YouTube Shorts with identical visual quality.',
        ],
      },
    ],
    relatedSlugs: ['how-to-create-animated-captions-for-reels', 'how-to-add-captions-to-youtube-shorts'],
  },

  {
    slug: 'how-to-burn-subtitles-into-mp4-videos',
    path: '/guides/how-to-burn-subtitles-into-mp4-videos',
    title: 'How to Burn Subtitles Into MP4 Videos',
    seoTitle: 'How to Burn Subtitles Into MP4 Videos | I Love Captions',
    metaDescription:
      'Learn how to hard-code animated captions directly into MP4 videos in your browser while preserving audio sync, aspect ratio, and visual clarity.',
    category: 'Workflow',
    readTime: '6 min read',
    publishedDate: '2026-12-10',
    updatedDate: '2026-12-10',
    summary:
      'A practical guide to burning styled captions permanently into MP4 video frames locally—covering codecs, audio preservation, resolution tiers, and memory tips.',
    ctaLabel: 'Open MP4 Caption Exporter',
    ctaHref: '/video-caption-generator',
    sections: [
      {
        heading: 'When hard-coded (burned-in) subtitles make sense',
        paragraphs: [
          'Burning subtitles into an MP4 merges your styled typography directly into the video picture stream. Unlike sidecar SRT or VTT files, burned-in captions always appear with your exact font, color accents, animations, and vertical positioning—even on platforms or messaging apps that strip external subtitle tracks.',
          'Hard-coded captions are best for short-form social clips, promotional trailers, and multi-platform edits. For long-form YouTube videos or accessible courses, export an SRT or VTT file as well so viewers can customize or toggle captions.',
        ],
      },
      {
        heading: 'Choosing resolution, frame rate, and audio settings',
        paragraphs: [
          'Before clicking Export Video inside I Love Captions, match your export settings to your source footage and device capabilities:',
        ],
        bullets: [
          'Resolution: Choose Original or 1080p for most social and YouTube uploads. Higher tiers like 1440p or 2160p require a high-resolution source video and sufficient desktop RAM.',
          'Audio Controls: Verify your volume level (0%–200%) and any fade-in or fade-out transitions in the Audio tab before exporting so dialogue remains balanced and synchronized.',
          'Container Format: Select MP4 (H.264 + AAC) for broadest compatibility across iOS, Android, macOS, Windows, and social uploads, or WebM for lightweight web playback.',
        ],
      },
      {
        heading: 'Tips for reliable local browser rendering',
        paragraphs: [
          'Because video compositing runs inside your browser tab, keep the tab active during export and close heavy background tabs if rendering multi-minute 1080p or higher clips. If a mobile browser runs low on memory on a very long clip, switch to 720p or export on a desktop browser for extra headroom.',
        ],
      },
    ],
    relatedSlugs: ['video-aspect-ratios-explained', 'how-browser-based-video-captioning-works'],
  },

  {
    slug: 'video-aspect-ratios-explained',
    path: '/guides/video-aspect-ratios-explained',
    title: 'Video Aspect Ratios Explained',
    seoTitle: 'Video Aspect Ratios Explained (9:16, 16:9, 4:5) | I Love Captions',
    metaDescription:
      'Compare 9:16, 16:9, 4:5, 1:1, and 21:9 video aspect ratios, pixel dimensions, and framing modes (Crop, Blur, Solid Fill) without stretching footage.',
    category: 'Social Video',
    readTime: '6 min read',
    publishedDate: '2026-12-10',
    updatedDate: '2026-12-10',
    summary:
      'Choose the right aspect ratio and framing strategy for YouTube, Instagram, TikTok, LinkedIn, and cinema—without squishing or distorting your footage.',
    ctaLabel: 'Try 12 Aspect Ratios in Editor',
    ctaHref: '/video-caption-generator',
    sections: [
      {
        heading: 'Common video aspect ratios and standard 1080p dimensions',
        paragraphs: [
          'An aspect ratio describes the proportional relationship between a video’s width and height. Matching your export ratio to each destination platform prevents ugly black bars and unexpected cropping:',
        ],
        bullets: [
          '16:9 Widescreen (1920×1080): Standard for YouTube long-form, desktop tutorials, presentations, and TV screens.',
          '9:16 Vertical (1080×1920): Native full-screen mobile format for TikTok, Instagram Reels, and YouTube Shorts.',
          '4:5 Portrait (1080×1350): Maximizes vertical feed real estate on Instagram and LinkedIn photo/video feeds.',
          '1:1 Square (1080×1080): Clean, versatile framing for LinkedIn, X/Twitter, product embeds, and carousels.',
          '21:9 Ultrawide (2560×1080): Anamorphic cinematic look for trailers, film essays, and widescreen storytelling.',
        ],
      },
      {
        heading: 'Three distortion-free ways to reframe existing footage',
        paragraphs: [
          'Never stretch a 16:9 video vertically to fit 9:16. Instead, use one of three proportion-preserving fit modes available in the I Love Captions Ratio tab:',
        ],
        bullets: [
          'Crop to Fill: Zooms proportionally to fill the new frame cleanly—ideal when the speaker stays near the center.',
          'Fit + Blur Background: Displays your full original frame with a soft blurred copy filling the top/bottom or side margins—ideal for podcasts, gaming, and screen recordings.',
          'Fit + Solid Color Fill: Frames the intact video against a clean brand background color, leaving uncluttered space for subtitles below.',
        ],
      },
    ],
    relatedSlugs: ['how-to-burn-subtitles-into-mp4-videos', 'how-to-create-captions-for-tiktok-videos'],
  },

  {
    slug: 'how-to-edit-automatic-captions',
    path: '/guides/how-to-edit-automatic-captions',
    title: 'How to Edit Automatic Captions',
    seoTitle: 'How to Edit Automatic Captions Fast | I Love Captions',
    metaDescription:
      'Learn a fast editing workflow for cleaning up AI-generated subtitles: fixing names, splitting and merging cues, nudging timestamps, and using shortcuts.',
    category: 'Workflow',
    readTime: '5 min read',
    publishedDate: '2026-12-10',
    updatedDate: '2026-12-10',
    summary:
      'Turn a raw AI transcript into polished, publication-ready subtitles in minutes using timeline nudging, split/merge tools, word highlights, and keyboard shortcuts.',
    ctaLabel: 'Open Caption Timeline Editor',
    ctaHref: '/video-caption-generator',
    sections: [
      {
        heading: 'A fast 3-pass editorial workflow for AI transcripts',
        paragraphs: [
          'Automated Whisper transcription saves 80–90% of manual typing time, but a quick structured polish makes the difference between amateur and studio-grade captions:',
        ],
        bullets: [
          'Pass 1 — Names & Punctuation: Skim the Captions list to correct proper nouns, acronyms, numbers, and sentence punctuation.',
          'Pass 2 — Line Length & Rhythm: Split long run-on segments into crisp 1–2 line cues or merge awkward one-word fragments so each caption matches natural breathing pauses.',
          'Pass 3 — Visual Emphasis & Timing: Play back the video while watching the timeline; drag caption edges or tap Alt + Left/Right to tighten entrances and highlight key words.',
        ],
      },
      {
        heading: 'Keyboard shortcuts that speed up proofreading',
        paragraphs: [
          'Keeping your hands on the keyboard lets you proofread a 2-minute clip in roughly real time:',
        ],
        bullets: [
          'Space: Play or pause preview playback.',
          'Left / Right Arrow (hold Shift for 5s): Jump backward or forward to replay a tricky phrase.',
          'Up / Down Arrow: Step between caption cues; press Enter to edit text and Escape to cancel.',
          'Ctrl/Cmd + Z and Ctrl/Cmd + Shift + Z: Full multi-step Undo and Redo across text, timing, and styling changes.',
          'Ctrl/Cmd + D: Duplicate the selected caption cue when building repeated title or callout lines.',
        ],
      },
    ],
    relatedSlugs: ['how-to-generate-automatic-subtitles', 'how-to-make-accessible-video-captions'],
  },

  {
    slug: 'how-to-create-multilingual-subtitles',
    path: '/guides/how-to-create-multilingual-subtitles',
    title: 'How to Create Multilingual Subtitles',
    seoTitle: 'How to Create Multilingual Subtitles | I Love Captions',
    metaDescription:
      'Generate accurate subtitles in Spanish, French, Hindi, German, Japanese, Arabic, and 90+ languages locally using multilingual Whisper AI models.',
    category: 'Subtitles',
    readTime: '5 min read',
    publishedDate: '2026-12-10',
    updatedDate: '2026-12-10',
    summary:
      'Best practices for transcribing non-English and bilingual videos locally with Whisper, choosing readable fonts for international scripts, and exporting UTF-8 tracks.',
    ctaLabel: 'Start Multilingual Transcription',
    ctaHref: '/auto-subtitle-generator',
    sections: [
      {
        heading: 'Selecting the right Whisper model for non-English audio',
        paragraphs: [
          'Whisper Tiny (English) is strictly trained on English speech and will produce garbled output on other languages. Whenever your video contains Spanish, French, German, Hindi, Portuguese, Arabic, Japanese, Korean, or other languages, switch the model selector to Whisper Tiny (Multilingual) or Whisper Base (Multilingual).',
          'For best accuracy—especially on technical vocabulary, regional accents, or softer speakers—choose Whisper Base (~75 MB) on a desktop browser and explicitly select the spoken language from the dropdown instead of leaving it on Auto-Detect.',
        ],
      },
      {
        heading: 'Typography and encoding checklist for international captions',
        paragraphs: [
          'Different writing systems require careful font and layout testing before burning captions into video:',
        ],
        bullets: [
          'Verify diacritics and glyphs: Test accents (é, ñ, ü, ç) or non-Latin characters directly in the live preview; if a decorative display font lacks a glyph, switch to clean international sans-serifs or upload your own .TTF/.OTF/.WOFF2 font.',
          'Watch line length: Languages like German, Spanish, and French often expand 15–25% longer than English phrases, so lower Words Per Line slightly to prevent crowding.',
          'Always distribute multi-language soft captions as separate UTF-8 .SRT or .VTT files so YouTube and HTML5 players let global viewers pick their preferred track.',
        ],
      },
    ],
    relatedSlugs: ['how-to-export-srt-subtitle-files', 'how-to-customize-video-subtitle-fonts'],
  },

  {
    slug: 'how-to-make-accessible-video-captions',
    path: '/guides/how-to-make-accessible-video-captions',
    title: 'Accessible Video Captions & Fixing Timing Issues',
    seoTitle: 'Accessible Video Captions & Timing Fixes | I Love Captions',
    metaDescription:
      'Follow practical WCAG caption accessibility guidelines (contrast, reading speed, speaker labels) and fix common subtitle sync drift and overlap errors.',
    category: 'Subtitles',
    readTime: '6 min read',
    publishedDate: '2026-12-10',
    updatedDate: '2026-12-10',
    summary:
      'Make your videos genuinely inclusive for deaf and hard-of-hearing audiences while diagnosing and fixing subtitle sync drift, overlapping cues, and fast flashing text.',
    ctaLabel: 'Validate & Fix Subtitles in SRT Editor',
    ctaHref: '/srt-editor',
    sections: [
      {
        heading: 'Core accessibility standards for readable captions',
        paragraphs: [
          'Captions do more than boost social engagement—they make educational, informational, and entertainment videos usable for deaf and hard-of-hearing viewers as well as people watching in noisy environments. Follow these widely adopted WCAG-aligned practices:',
        ],
        bullets: [
          'Comfortable Reading Speed: Aim for roughly 15–20 characters per second (CPS) and keep each caption visible for at least 1.0–1.5 seconds so viewers are not forced to speed-read.',
          'High Visual Contrast: Use light text over a dark semi-transparent background box (70–85% opacity) or a bold dark stroke outline so captions stay legible over bright scenes.',
          'Include Meaningful Non-Speech Audio: Add brief bracketed cues like [upbeat music], [applause], or speaker names (Alex:) when off-screen speakers change.',
          'Limit to Two Lines: Keep closed captions to 1–2 concise lines at the lower third so they never cover important visual demonstrations or faces.',
        ],
      },
      {
        heading: 'How to fix the 4 most common subtitle timing problems',
        paragraphs: [
          'When importing transcripts or editing videos after captioning, four timing issues appear frequently—and each is easy to fix inside I Love Captions:',
        ],
        bullets: [
          'Constant Sync Drift (all captions 1.5s early or late): Usually caused by trimming an intro after generating subtitles. Use the Bulk Time-Shift control in the SRT Editor to nudge every cue by an exact offset in seconds.',
          'Overlapping Timestamps: When cue #4 ends at 00:12.400 but cue #5 starts at 00:12.100, players may flicker or stack text awkwardly. Inspect the overlap validator in the SRT Editor and snap the previous end time just before the next start time.',
          'Blink-and-Miss Short Cues: Short utterances under 0.6 seconds flash too quickly to read. Drag the cue’s right edge slightly on the timeline or merge it with the adjacent phrase.',
          'Captions Lagging Behind Fast Cuts: Use the audio waveform on the editor timeline to align cue starts visually with the exact onset of each spoken phrase.',
        ],
      },
    ],
    relatedSlugs: ['how-to-edit-automatic-captions', 'how-to-export-srt-subtitle-files'],
  },
];

export function findGuideBySlug(slug: string): GuideArticle | undefined {
  return GUIDE_ARTICLES.find((article) => article.slug === slug);
}
