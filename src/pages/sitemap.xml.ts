import type { APIRoute } from 'astro';
import { getPosts } from '../lib/posts';

const SITE = 'https://mahbubbello.com';

const staticPages = ['/', '/projects', '/blog', '/books', '/quotes', '/bio'];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = () => {
  const posts = getPosts();

  const urls = [
    ...staticPages.map((path) => ({
      loc: `${SITE}${path}`,
      lastmod: null as string | null,
    })),
    ...posts.map((post) => ({
      loc: `${SITE}/blog/${post.slug}`,
      lastmod: Number.isNaN(post.updatedAt.getTime())
        ? null
        : post.updatedAt.toISOString().slice(0, 10),
    })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map((entry) => {
    const lastmodTag = entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
    return `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>${lastmodTag}\n  </url>`;
  })
  .join('\n')}
</urlset>
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
