import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const HOST = process.env.HASHNODE_HOST || 'mahbubbello.hashnode.dev';
const RSS_URL = `https://${HOST}/rss.xml`;
const ARTICLES_PATH = path.resolve('articles.json');
const BLOG_ASSETS_DIR = path.resolve('public/assets/blog');

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

function extractTag(block, tagName) {
  const match = block.match(new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i'));
  return match ? decodeXmlEntities(match[1]) : '';
}

function extractAllTags(block, tagName) {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'gi');
  return [...block.matchAll(regex)]
    .map((m) => decodeXmlEntities(m[1]))
    .filter(Boolean);
}

function parseRssItems(xml) {
  const items = [];
  for (const match of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = match[1];
    const link = extractTag(block, 'link');
    let slug = '';
    try {
      slug = new URL(link).pathname.replace(/^\/+|\/+$/g, '');
    } catch {
      continue;
    }
    if (!slug) continue;

    const enclosureMatch = block.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
    const coverUrl = enclosureMatch ? decodeXmlEntities(enclosureMatch[1]) : '';
    const pubDateRaw = extractTag(block, 'pubDate');
    const pubDate = pubDateRaw ? new Date(pubDateRaw) : null;

    items.push({
      slug,
      link,
      title: extractTag(block, 'title'),
      brief: extractTag(block, 'description'),
      pubDate: pubDate && !Number.isNaN(pubDate.getTime()) ? pubDate.toISOString() : '',
      coverUrl,
      tags: [...new Set(extractAllTags(block, 'category'))],
      contentHtml: extractTag(block, 'content:encoded'),
    });
  }
  return items;
}

function extFromContentTypeOrUrl(contentType, urlStr) {
  const ct = (contentType || '').split(';')[0].trim().toLowerCase();
  const byMime = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'image/avif': '.avif',
    'image/svg+xml': '.svg',
  };
  if (byMime[ct]) return byMime[ct];

  try {
    const pathname = new URL(urlStr).pathname;
    const ext = path.extname(pathname).toLowerCase();
    if (['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.svg'].includes(ext)) {
      return ext === '.jpeg' ? '.jpg' : ext;
    }
  } catch {
    // ignore URL parse failure
  }
  return '.png';
}

async function downloadImage(urlStr, destDir, baseName) {
  fs.mkdirSync(destDir, { recursive: true });
  const hash = crypto.createHash('sha1').update(urlStr).digest('hex').slice(0, 8);

  const prefix = `${baseName}-${hash}.`;
  const existing = fs.readdirSync(destDir).find((f) => f.startsWith(prefix));
  if (existing) {
    return existing;
  }

  const res = await fetch(urlStr, {
    headers: { 'User-Agent': 'mahbubbello-site-sync/1.0' },
  });
  if (!res.ok) {
    throw new Error(`Failed to download ${urlStr}: HTTP ${res.status}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  const ext = extFromContentTypeOrUrl(res.headers.get('content-type'), urlStr);
  const filename = `${baseName}-${hash}${ext}`;
  fs.writeFileSync(path.join(destDir, filename), buf);
  return filename;
}

async function localizeMarkdownImages(markdown, slug) {
  const destDir = path.join(BLOG_ASSETS_DIR, slug);
  let inFence = false;
  let fenceChar = '';
  let imgIndex = 0;

  const lines = String(markdown || '').split('\n');
  const out = [];

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      out.push(line);
      continue;
    }

    if (inFence) {
      out.push(line);
      continue;
    }

    const regex = /!\[([^\]]*)\]\((https?:\/\/[^\s)]+)(?:\s+align="[^"]*")?\)/g;
    let replaced = '';
    let lastIndex = 0;

    for (const match of line.matchAll(regex)) {
      const [full, alt, url] = match;
      const start = match.index ?? 0;
      replaced += line.slice(lastIndex, start);

      let localUrl = url;
      if (/cdn\.hashnode\.com|hashnode\.com/i.test(url)) {
        imgIndex += 1;
        try {
          const filename = await downloadImage(url, destDir, `img-${String(imgIndex).padStart(2, '0')}`);
          localUrl = `/assets/blog/${slug}/${filename}`;
        } catch (err) {
          console.warn(`  [warn] Could not download inline image for ${slug}: ${err.message}`);
        }
      }

      replaced += `![${alt}](${localUrl})`;
      lastIndex = start + full.length;
    }

    replaced += line.slice(lastIndex);
    out.push(replaced);
  }

  return { markdown: out.join('\n'), count: imgIndex };
}

async function localizeHtmlImages(html, slug) {
  const destDir = path.join(BLOG_ASSETS_DIR, slug);
  let imgIndex = 0;
  const regex = /<img([^>]+)src=["'](https?:\/\/[^"']+)["']([^>]*)>/gi;
  let replaced = '';
  let lastIndex = 0;

  for (const match of String(html || '').matchAll(regex)) {
    const [full, before, url, after] = match;
    const start = match.index ?? 0;
    replaced += html.slice(lastIndex, start);

    let localUrl = url;
    if (/cdn\.hashnode\.com|hashnode\.com/i.test(url)) {
      imgIndex += 1;
      try {
        const filename = await downloadImage(url, destDir, `img-${String(imgIndex).padStart(2, '0')}`);
        localUrl = `/assets/blog/${slug}/${filename}`;
      } catch (err) {
        console.warn(`  [warn] Could not download HTML image for ${slug}: ${err.message}`);
      }
    }

    replaced += `<img${before}src="${localUrl}"${after}>`;
    lastIndex = start + full.length;
  }

  replaced += html.slice(lastIndex);
  return { html: replaced, count: imgIndex };
}

async function main() {
  console.log(`Fetching Hashnode RSS feed (${RSS_URL})...`);
  const res = await fetch(RSS_URL, {
    headers: { 'User-Agent': 'mahbubbello-site-sync/1.0' },
  });
  if (!res.ok) {
    throw new Error(`Hashnode RSS returned HTTP ${res.status}`);
  }
  const xml = await res.text();
  const remoteItems = parseRssItems(xml);
  console.log(`Found ${remoteItems.length} post(s) in RSS feed.`);

  const existingData = fs.existsSync(ARTICLES_PATH)
    ? JSON.parse(fs.readFileSync(ARTICLES_PATH, 'utf8'))
    : { posts: [] };
  const existingBySlug = new Map((existingData.posts || []).map((p) => [p.slug, p]));

  const mergedBySlug = new Map(existingBySlug);
  let totalCovers = 0;
  let totalInline = 0;

  for (const item of remoteItems) {
    const prev = existingBySlug.get(item.slug) || {};
    const destDir = path.join(BLOG_ASSETS_DIR, item.slug);

    let coverImage = prev.coverImage || '';
    if (item.coverUrl) {
      try {
        const filename = await downloadImage(item.coverUrl, destDir, 'cover');
        coverImage = `/assets/blog/${item.slug}/${filename}`;
        totalCovers += 1;
      } catch (err) {
        console.warn(`  [warn] Could not download cover for ${item.slug}: ${err.message}`);
      }
    }

    let contentMarkdown = prev.contentMarkdown || prev.content || '';
    let inlineCount = 0;
    if (contentMarkdown) {
      const localized = await localizeMarkdownImages(contentMarkdown, item.slug);
      contentMarkdown = localized.markdown;
      inlineCount = localized.count;
    } else if (item.contentHtml) {
      const localized = await localizeHtmlImages(item.contentHtml, item.slug);
      contentMarkdown = localized.html;
      inlineCount = localized.count;
    }
    totalInline += inlineCount;

    const wordCount = contentMarkdown.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    const readTime = prev.readTime || String(Math.max(1, Math.round(wordCount / 200)));

    const record = {
      id: prev.id || prev._id || item.slug,
      _id: prev._id || prev.id || item.slug,
      cuid: prev.cuid || '',
      slug: item.slug,
      title: item.title || prev.title,
      brief: item.brief || prev.brief || '',
      contentMarkdown,
      ...(coverImage ? { coverImage } : {}),
      dateAdded: prev.dateAdded || item.pubDate,
      createdAt: prev.createdAt || item.pubDate,
      updatedAt: prev.updatedAt || item.pubDate,
      readTime: String(readTime),
      tags: item.tags.length > 0 ? item.tags : prev.tags || [],
      isFeatured: prev.isFeatured ?? 'False',
      isPinnedToBlog: prev.isPinnedToBlog ?? 'False',
    };

    mergedBySlug.set(item.slug, record);
    console.log(
      `  ✓ ${item.slug} (cover: ${coverImage ? 'yes' : 'no'}, inline imgs: ${inlineCount}, tags: ${item.tags.length})`
    );
  }

  const sortedPosts = [...mergedBySlug.values()].sort(
    (a, b) =>
      new Date(b.dateAdded || b.createdAt || 0).getTime() -
      new Date(a.dateAdded || a.createdAt || 0).getTime()
  );

  fs.writeFileSync(ARTICLES_PATH, `${JSON.stringify({ posts: sortedPosts }, null, 2)}\n`);
  console.log(
    `Synced ${sortedPosts.length} post(s) into articles.json (${totalCovers} cover(s), ${totalInline} inline image(s)).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
