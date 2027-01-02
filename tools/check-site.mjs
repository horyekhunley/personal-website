import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// 1. Validate JS syntax across CMS browser scripts and Cloudflare Worker.
const browserScripts = ['public/script.js', 'public/cms.js', 'public/cms-visual.js', 'public/cms-config.js', 'tools/sync-hashnode.mjs'];
for (const file of browserScripts) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
const workerSrc = fs.readFileSync('cms-worker/src/index.js', 'utf8');
execFileSync(process.execPath, ['--input-type=module', '--check'], {
  input: workerSrc,
  stdio: ['pipe', 'inherit', 'inherit'],
});

// 2. Validate JSON data files.
const articles = JSON.parse(fs.readFileSync('articles.json', 'utf8'));
assert.ok(Array.isArray(articles.posts) && articles.posts.length > 0, 'articles.json must contain posts');
for (const post of articles.posts) {
  assert.ok(
    (post.id || post._id || post.cuid) && post.slug && post.title,
    `Invalid post entry: ${JSON.stringify(post.slug)}`
  );
  assert.ok(post.contentMarkdown || post.content, `Post missing content: ${post.slug}`);
  if (post.coverImage && post.coverImage.startsWith('/')) {
    const coverPath = path.join('public', post.coverImage.replace(/^\//, ''));
    assert.ok(fs.existsSync(coverPath), `Missing post cover image: ${coverPath}`);
  }
}

const projects = JSON.parse(fs.readFileSync('src/data/projects.json', 'utf8'));
assert.ok(Array.isArray(projects.projects) && projects.projects.length > 0, 'src/data/projects.json must contain projects');
for (const project of projects.projects) {
  for (const key of ['name', 'url', 'language', 'thumbnail', 'description']) {
    assert.ok(project[key], `Project missing ${key}: ${project.name}`);
  }
  const thumbPath = path.join('public', project.thumbnail.replace(/^\//, ''));
  assert.ok(fs.existsSync(thumbPath), `Missing project thumbnail: ${thumbPath}`);
}

const books = JSON.parse(fs.readFileSync('src/data/books.json', 'utf8'));
assert.ok(Array.isArray(books.categories) && books.categories.length > 0, 'src/data/books.json must contain categories');
for (const category of books.categories) {
  assert.ok(category.name && Array.isArray(category.books), `Invalid book category: ${category.name}`);
  for (const book of category.books) {
    for (const key of ['title', 'author', 'url', 'cover', 'summary']) {
      assert.ok(book[key], `Book missing ${key}: ${book.title}`);
    }
    const coverPath = path.join('public', book.cover.replace(/^\//, ''));
    assert.ok(fs.existsSync(coverPath), `Missing book cover: ${coverPath}`);
  }
}

const quotes = JSON.parse(fs.readFileSync('src/data/quotes.json', 'utf8'));
assert.ok(Array.isArray(quotes) && quotes.length > 0, 'src/data/quotes.json must be non-empty');
for (const group of quotes) {
  assert.ok(group.category && Array.isArray(group.quotes) && group.quotes.length > 0, `Invalid quote category: ${group.category}`);
}

JSON.parse(fs.readFileSync('public/site.webmanifest', 'utf8'));

// 3. Verify built dist/ output exists and contains required files.
const distDir = 'dist';
assert.ok(fs.existsSync(distDir), 'dist/ directory missing — run npm run build first');

const requiredDistFiles = [
  'index.html',
  'projects.html',
  'blog.html',
  'books.html',
  'quotes.html',
  'bio.html',
  '404.html',
  'post.html',
  'sitemap.xml',
  'rss.xml',
  'CNAME',
  'blog-editor.html',
];
for (const file of requiredDistFiles) {
  assert.ok(fs.existsSync(path.join(distDir, file)), `Missing built file: dist/${file}`);
}

for (const post of articles.posts) {
  const postFile = path.join(distDir, 'blog', `${post.slug}.html`);
  assert.ok(fs.existsSync(postFile), `Missing built blog post: ${postFile}`);
}

// 4. Validate internal /... href/src references in dist/**/*.html.
function walkHtml(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkHtml(full));
    } else if (entry.name.endsWith('.html')) {
      results.push(full);
    }
  }
  return results;
}

function resolvesInDist(ref) {
  const clean = ref.split('?')[0].split('#')[0];
  if (!clean || clean === '/') {
    return fs.existsSync(path.join(distDir, 'index.html'));
  }
  const rel = clean.replace(/^\/+/, '');
  const candidates = [
    path.join(distDir, rel),
    path.join(distDir, `${rel}.html`),
    path.join(distDir, rel, 'index.html'),
  ];
  return candidates.some((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
}

const distHtmlFiles = walkHtml(distDir);
const missingRefs = [];
for (const file of distHtmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  for (const match of html.matchAll(/(?:src|href)=["'](\/[^"']*)["']/g)) {
    const ref = match[1];
    if (ref.startsWith('//')) continue;
    if (!resolvesInDist(ref)) {
      missingRefs.push({ file, ref });
    }
  }
}
assert.deepStrictEqual(missingRefs, [], `Missing local dist references: ${JSON.stringify(missingRefs)}`);

// 5. Verify sitemap.xml uses the custom domain and is well-formed XML tags.
const sitemap = fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8');
assert.ok(sitemap.includes('https://mahbubbello.com/'), 'sitemap.xml must use https://mahbubbello.com/');
assert.ok(!sitemap.includes('github.io'), 'sitemap.xml contains stale GitHub Pages URL');
assert.ok(sitemap.includes('<urlset') && sitemap.includes('</urlset>'), 'sitemap.xml missing <urlset>');

// 6. Verify primary nav links stay consistent across Astro-built public pages.
const navPages = [
  'index.html',
  'projects.html',
  'blog.html',
  'books.html',
  'quotes.html',
  'bio.html',
  '404.html',
  'post.html',
  ...articles.posts.map((p) => path.join('blog', `${p.slug}.html`)),
];
let baselineNav = null;
for (const page of navPages) {
  const html = fs.readFileSync(path.join(distDir, page), 'utf8');
  const navMatch = html.match(/<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(navMatch, `${page} missing <nav class="site-nav">`);
  const hrefs = [...navMatch[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(hrefs.length > 0, `${page} has empty nav links`);
  if (!baselineNav) baselineNav = hrefs;
  else assert.deepStrictEqual(hrefs, baselineNav, `${page} nav links drifted from index.html`);
}

console.log(
  `Site checks passed (${distHtmlFiles.length} HTML files, ${articles.posts.length} posts, ${projects.projects.length} projects, ${quotes.length} quote categories).`
);
