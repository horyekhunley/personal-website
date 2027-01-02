import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getPosts } from '../lib/posts';

export const GET: APIRoute = (context) => {
  const posts = getPosts();
  return rss({
    title: 'Mahbub Bello — Blog',
    description:
      'Technical articles on AI engineering, RAG systems, LLMs, data science, and backend development.',
    site: context.site ?? 'https://mahbubbello.com',
    trailingSlash: false,
    items: posts.map((post) => ({
      title: post.title,
      pubDate: post.date,
      description: post.brief,
      link: `/blog/${post.slug}`,
    })),
  });
};
