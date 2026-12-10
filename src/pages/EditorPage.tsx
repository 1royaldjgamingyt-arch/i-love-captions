import React, { Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BrandLoadingScreen } from '../components/BrandLogo';
import { Layout } from '../components/Layout';
import { usePageSEO } from '../lib/seo';
import { ASPECT_RATIO_OPTIONS } from '../data/aspectRatios';
import { ExportAspectRatio } from '../types/caption';

// Lazy-load the full video editor workspace so heavy audio/WASM modules are only loaded when needed
const VideoEditorWorkspace = React.lazy(() =>
  import('../components/editor/VideoEditorWorkspace').then((mod) => ({
    default: mod.VideoEditorWorkspace,
  }))
);

const VALID_RATIOS = new Set<string>(ASPECT_RATIO_OPTIONS.map((opt) => opt.id));

export const EditorPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const presetParam = searchParams.get('preset') || undefined;
  const projectParam = searchParams.get('project') || undefined;
  const startNewParam = searchParams.get('new') === '1';
  const rawRatio = searchParams.get('ratio');
  const ratioParam: ExportAspectRatio | undefined =
    rawRatio && VALID_RATIOS.has(rawRatio) ? (rawRatio as ExportAspectRatio) : undefined;

  usePageSEO({
    title: 'AI Video Caption Editor Online | I Love Captions',
    description:
      'Open the free browser AI video caption editor. Transcribe MP4, MOV, or WebM locally with Whisper AI, style 35+ presets, and export in 12 aspect ratios.',
    path: '/video-caption-generator',
    includeWebApplication: true,
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'AI Video Caption Generator', path: '/video-caption-generator' },
    ],
  });

  return (
    <Layout fullWidth hideFooter>
      <h1 className="sr-only">Free Online AI Video Caption Generator Workspace</h1>
      <Suspense
        fallback={<BrandLoadingScreen message="Loading I Love Captions studio workspace..." />}
      >
        <VideoEditorWorkspace
          initialPresetId={presetParam}
          initialAspectRatio={ratioParam}
          initialProjectId={projectParam}
          startNewProject={startNewParam}
        />
      </Suspense>
    </Layout>
  );
};
