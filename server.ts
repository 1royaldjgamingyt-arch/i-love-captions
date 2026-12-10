import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { PUBLIC_SEO_ROUTES, SITE_LASTMOD, findSeoRoute } from './src/data/seoManifest.ts';
import { buildCanonicalUrl, normalizeProductionSiteUrl } from './src/lib/siteConfig.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getServerSiteUrl(): string {
  return normalizeProductionSiteUrl(process.env.SITE_URL || process.env.VITE_SITE_URL);
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectRouteSeoIntoHtml(
  html: string,
  opts: {
    title: string;
    description: string;
    canonicalUrl: string;
    siteUrl: string;
    ogType: 'website' | 'article';
    robots: string;
  }
): string {
  const safeTitle = escapeHtmlAttr(opts.title);
  const safeDesc = escapeHtmlAttr(opts.description);
  const safeCanonical = escapeHtmlAttr(opts.canonicalUrl);
  const safeRobots = escapeHtmlAttr(opts.robots);
  const safeOgImage = escapeHtmlAttr(`${opts.siteUrl}/og-cover.png`);

  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  out = out.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  out = out.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${safeRobots}" />`
  );
  out = out.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${safeCanonical}" />`
  );
  out = out.replace(
    /<link\s+rel="alternate"\s+hreflang="en"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="alternate" hreflang="en" href="${safeCanonical}" />`
  );
  out = out.replace(
    /<link\s+rel="alternate"\s+hreflang="x-default"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="alternate" hreflang="x-default" href="${safeCanonical}" />`
  );
  out = out.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${opts.ogType}" />`
  );
  out = out.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  out = out.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  out = out.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${safeCanonical}" />`
  );
  out = out.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${safeOgImage}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${safeOgImage}" />`
  );

  const gscToken = (process.env.GSC_VERIFICATION || process.env.VITE_GSC_VERIFICATION || '').trim();
  if (gscToken && !/name="google-site-verification"/i.test(out)) {
    const safeGsc = escapeHtmlAttr(gscToken);
    out = out.replace(
      /<\/head>/i,
      `    <meta name="google-site-verification" content="${safeGsc}" />\n  </head>`
    );
  }

  return out;
}

function buildSitemapXml(siteUrl: string): string {
  const urls = PUBLIC_SEO_ROUTES.filter((r) => r.includeInSitemap)
    .map((route) => {
      const loc = buildCanonicalUrl(route.path, siteUrl);
      return [
        '  <url>',
        `    <loc>${loc}</loc>`,
        `    <lastmod>${SITE_LASTMOD}</lastmod>`,
        `    <changefreq>${route.changefreq}</changefreq>`,
        `    <priority>${route.priority}</priority>`,
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

async function startServer() {
  const app = express();
  const siteUrl = getServerSiteUrl();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=()');
    next();
  });

  // Dynamic robots.txt aligned with configured production SITE_URL
  app.get('/robots.txt', (_req, res) => {
    const robots = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /*?preset=',
      'Disallow: /*?ratio=',
      'Disallow: /*?project=',
      'Disallow: /*?new=',
      'Disallow: /api/',
      '',
      `Sitemap: ${siteUrl}/sitemap.xml`,
      '',
    ].join('\n');
    res.type('text/plain; charset=utf-8').send(robots);
  });

  // Dynamic XML sitemap containing all valid public SEO routes (no temporary states or duplicates)
  app.get('/sitemap.xml', (_req, res) => {
    res.type('application/xml; charset=utf-8').send(buildSitemapXml(siteUrl));
  });

  // Serve real multi-resolution favicon.ico (16/32/48) with SVG fallback
  app.get('/favicon.ico', (_req, res) => {
    const icoPath = path.resolve(__dirname, IS_PROD ? 'dist/favicon.ico' : 'public/favicon.ico');
    if (fs.existsSync(icoPath)) {
      res.set('Cache-Control', 'public, max-age=604800');
      return res.type('image/x-icon').sendFile(icoPath);
    }
    const svgPath = path.resolve(__dirname, IS_PROD ? 'dist/favicon.svg' : 'public/favicon.svg');
    if (fs.existsSync(svgPath)) {
      res.set('Cache-Control', 'public, max-age=604800');
      return res.type('image/svg+xml').sendFile(svgPath);
    }
    return res.status(204).end();
  });

  let vite: Awaited<ReturnType<typeof createViteServer>> | null = null;
  const distDir = path.resolve(__dirname, 'dist');

  if (!IS_PROD) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '7d',
      })
    );
  }

  // Catch-all HTML route handler returning proper 200 for valid routes and true 404 for unknown routes
  app.get('*', async (req, res, next) => {
    const urlPath = new URL(req.originalUrl, 'http://localhost').pathname || '/';

    // Do not hijack missing static asset files with HTML
    if (/\.(js|css|map|json|png|jpe?g|webp|svg|ico|woff2?|wasm|txt|xml|webmanifest)$/i.test(urlPath)) {
      return res.status(404).end();
    }

    try {
      const templatePath = IS_PROD
        ? path.resolve(distDir, 'index.html')
        : path.resolve(__dirname, 'index.html');
      let template = fs.readFileSync(templatePath, 'utf-8');

      if (!IS_PROD && vite) {
        template = await vite.transformIndexHtml(req.originalUrl, template);
      }

      const matched = findSeoRoute(urlPath);
      if (matched) {
        const canonicalUrl = buildCanonicalUrl(matched.path, siteUrl);
        const html = injectRouteSeoIntoHtml(template, {
          title: matched.title,
          description: matched.description,
          canonicalUrl,
          siteUrl,
          ogType: matched.ogType ?? 'website',
          robots: matched.includeInSitemap ? 'index, follow' : 'noindex, follow',
        });
        return res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(html);
      }

      // True HTTP 404 for nonexistent pages (prevents soft-404 issues in Google Search Console)
      const html = injectRouteSeoIntoHtml(template, {
        title: 'Page Not Found (404) | I Love Captions',
        description: 'The requested page could not be found on I Love Captions.',
        canonicalUrl: buildCanonicalUrl('/', siteUrl),
        siteUrl,
        ogType: 'website',
        robots: 'noindex, follow',
      });
      return res.status(404).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(html);
    } catch (err) {
      if (!IS_PROD && vite && err instanceof Error) {
        vite.ssrFixStacktrace(err);
      }
      return next(err);
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`I Love Captions server running on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

void startServer();
