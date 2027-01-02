import raw from '../../articles.json';

interface RawPost {
  id?: string;
  _id?: string;
  cuid?: string;
  slug: string;
  title: string;
  brief?: string;
  contentMarkdown?: string;
  content?: string;
  coverImage?: string;
  dateAdded?: string;
  createdAt?: string;
  updatedAt?: string;
  readTime?: string | number;
  tags?: string | Array<string | { name?: string; slug?: string }>;
  isFeatured?: string | boolean;
  isPinnedToBlog?: string | boolean;
}

export interface Post {
  id: string;
  slug: string;
  title: string;
  brief: string;
  content: string;
  coverImage?: string;
  date: Date;
  updatedAt: Date;
  readTime: number;
  tags: string[];
}

function parseTags(value: RawPost['tags']): string[] {
  if (!value) return [];
  let parsed: unknown = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object' && 'name' in item) {
        return String((item as { name?: unknown }).name ?? '').trim();
      }
      return '';
    })
    .filter(Boolean);
}

function normalizePost(item: RawPost): Post {
  const content = String(item.contentMarkdown || item.content || '').trim();
  const date = new Date(item.dateAdded || item.createdAt || 0);
  const updatedAt = new Date(item.updatedAt || item.dateAdded || item.createdAt || 0);
  const wordCount = content ? content.split(/\s+/).filter(Boolean).length : 0;
  const parsedReadTime = Number(item.readTime);
  const readTime =
    Number.isFinite(parsedReadTime) && parsedReadTime > 0
      ? Math.round(parsedReadTime)
      : Math.max(1, Math.round(wordCount / 200));

  const coverImage = typeof item.coverImage === 'string' && item.coverImage.trim()
    ? item.coverImage.trim()
    : undefined;

  return {
    id: String(item.id || item._id || item.cuid || item.slug),
    slug: String(item.slug),
    title: String(item.title),
    brief: String(item.brief || '').trim(),
    content,
    coverImage,
    date,
    updatedAt,
    readTime,
    tags: parseTags(item.tags),
  };
}

let cachedPosts: Post[] | null = null;

export function getPosts(): Post[] {
  if (cachedPosts) return cachedPosts;
  const posts = ((raw as { posts?: RawPost[] }).posts || []).map(normalizePost);
  posts.sort((a, b) => b.date.getTime() - a.date.getTime());
  cachedPosts = posts;
  return posts;
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatDate(date: Date): string {
  if (Number.isNaN(date.getTime())) return '';
  return dateFormatter.format(date);
}

export function getAdjacent(slug: string): { prev: Post | null; next: Post | null } {
  const posts = getPosts();
  const idx = posts.findIndex((post) => post.slug === slug);
  if (idx === -1) return { prev: null, next: null };
  // posts are sorted newest -> oldest, so "prev" (older) is idx + 1 and "next" (newer) is idx - 1
  return {
    prev: idx + 1 < posts.length ? posts[idx + 1] : null,
    next: idx - 1 >= 0 ? posts[idx - 1] : null,
  };
}
