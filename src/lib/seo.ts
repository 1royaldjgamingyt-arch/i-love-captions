import { useEffect } from 'react';
import { buildCanonicalUrl, getProductionSiteUrl } from './siteConfig';

export interface ArticleSchemaInput {
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  authorName?: string;
}

export interface FaqSchemaItem {
  question: string;
  answer: string;
}

export interface PageSEOConfig {
  title: string;
  description: string;
  path: string;
  ogType?: 'website' | 'article';
  noindex?: boolean;
  breadcrumbs?: Array<{ name: string; path: string }>;
  article?: ArticleSchemaInput;
  faqs?: FaqSchemaItem[];
  includeWebApplication?: boolean;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, hreflang?: string): void {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.querySelector(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function usePageSEO({
  title,
  description,
  path,
  ogType = 'website',
  noindex = false,
  breadcrumbs,
  article,
  faqs,
  includeWebApplication = false,
}: PageSEOConfig): void {
  useEffect(() => {
    const siteUrl = getProductionSiteUrl();
    const canonicalUrl = buildCanonicalUrl(path, siteUrl);
    const ogImageUrl = `${siteUrl}/og-cover.png`;

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noindex ? 'noindex, follow' : 'index, follow');

    // Open Graph
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:site_name', 'I Love Captions');
    upsertMeta('property', 'og:locale', 'en_US');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', ogImageUrl);
    upsertMeta('property', 'og:image:type', 'image/png');
    upsertMeta('property', 'og:image:width', '1200');
    upsertMeta('property', 'og:image:height', '630');
    upsertMeta('property', 'og:image:alt', 'I Love Captions — Make Every Video Speak.');

    // Twitter Card
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', ogImageUrl);
    upsertMeta('name', 'twitter:image:alt', 'I Love Captions — Make Every Video Speak.');

    // Canonical + International English hreflang
    upsertLink('canonical', canonicalUrl);
    upsertLink('alternate', canonicalUrl, 'en');
    upsertLink('alternate', canonicalUrl, 'x-default');

    // Route-specific valid Schema.org JSON-LD (no fake ratings, reviews, or non-compliant claims)
    const scriptId = 'captionflow-route-jsonld';
    const existing = document.getElementById(scriptId);
    if (existing) existing.remove();

    const graph: Record<string, unknown>[] = [];

    if (breadcrumbs && breadcrumbs.length > 0) {
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((crumb, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: crumb.name,
          item: buildCanonicalUrl(crumb.path, siteUrl),
        })),
      });
    }

    if (includeWebApplication) {
      graph.push({
        '@type': 'SoftwareApplication',
        name: 'I Love Captions',
        url: canonicalUrl,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Web Browser',
        inLanguage: 'en',
        description,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      });
    }

    if (article) {
      graph.push({
        '@type': 'Article',
        headline: article.headline,
        description: article.description,
        inLanguage: 'en-US',
        datePublished: article.datePublished,
        dateModified: article.dateModified,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
        author: {
          '@type': 'Organization',
          name: article.authorName ?? 'I Love Captions Editorial Team',
          url: siteUrl,
        },
        publisher: {
          '@type': 'Organization',
          name: 'I Love Captions',
          url: siteUrl,
        },
      });
    }

    if (faqs && faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: faqs.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      });
    }

    if (graph.length > 0) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': graph,
      });
      document.head.appendChild(script);
    }

    return () => {
      const node = document.getElementById(scriptId);
      if (node) node.remove();
    };
  }, [title, description, path, ogType, noindex, breadcrumbs, article, faqs, includeWebApplication]);
}
