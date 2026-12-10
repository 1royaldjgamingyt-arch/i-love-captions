import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Breadcrumbs, Layout } from '../components/Layout';
import { ProjectsDashboard } from '../components/projects/ProjectsDashboard';
import { usePageSEO } from '../lib/seo';
import { getActiveProjectId } from '../lib/storage';

export const ProjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const activeProjectId = getActiveProjectId();

  usePageSEO({
    title: 'My Saved Local Projects | I Love Captions',
    description:
      'Open, rename, duplicate, back up, or restore your locally saved I Love Captions video caption projects directly in your browser with complete privacy.',
    path: '/projects',
    noindex: true,
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'My Projects', path: '/projects' },
    ],
  });

  return (
    <Layout>
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-10">
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'My Projects' },
          ]}
        />

        <ProjectsDashboard
          asPageHeading
          activeProjectId={activeProjectId}
          onOpenProject={(proj) => {
            navigate(`/video-caption-generator?project=${encodeURIComponent(proj.id)}`);
          }}
          onCreateNewProject={() => {
            navigate('/video-caption-generator?new=1');
          }}
        />
      </div>
    </Layout>
  );
};
