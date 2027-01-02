import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

// 1. Validate JS syntax across browser scripts and Cloudflare Worker.
const browserScripts = ['script.js', 'local-blog.js', 'post-viewer.js', 'cms.js', 'cms-visual.js', 'cms-config.js'];
for (const file of browserScripts) {
    execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
const workerSrc = fs.readFileSync('cms-worker/src/index.js', 'utf8');
execFileSync(process.execPath, ['--input-type=module', '--check'], {
    input: workerSrc,
    stdio: ['pipe', 'inherit', 'inherit']
});

// 2. Validate JSON data files.
const articles = JSON.parse(fs.readFileSync('articles.json', 'utf8'));
assert.ok(Array.isArray(articles.posts) && articles.posts.length > 0, 'articles.json must contain posts');
for (const post of articles.posts) {
    assert.ok((post.id || post._id || post.cuid) && post.slug && post.title, `Invalid post entry: ${JSON.stringify(post.slug)}`);
    assert.ok(post.contentMarkdown || post.content, `Post missing content: ${post.slug}`);
}

const projects = JSON.parse(fs.readFileSync('projects.json', 'utf8'));
assert.ok(Array.isArray(projects.projects) && projects.projects.length > 0, 'projects.json must contain projects');
for (const project of projects.projects) {
    for (const key of ['name', 'url', 'language', 'thumbnail', 'description']) {
        assert.ok(project[key], `Project missing ${key}: ${project.name}`);
    }
    assert.ok(fs.existsSync(project.thumbnail), `Missing project thumbnail: ${project.thumbnail}`);
}

const books = JSON.parse(fs.readFileSync('books.json', 'utf8'));
assert.ok(Array.isArray(books.categories) && books.categories.length > 0, 'books.json must contain categories');
for (const category of books.categories) {
    assert.ok(category.name && Array.isArray(category.books), `Invalid book category: ${category.name}`);
    for (const book of category.books) {
        for (const key of ['title', 'author', 'url', 'cover', 'summary']) {
            assert.ok(book[key], `Book missing ${key}: ${book.title}`);
        }
        assert.ok(fs.existsSync(book.cover), `Missing book cover: ${book.cover}`);
    }
}

JSON.parse(fs.readFileSync('site.webmanifest', 'utf8'));

// 3. Validate relative HTML links and assets.
const htmlFiles = fs.readdirSync('.').filter((file) => file.endsWith('.html'));
const missingRefs = [];
for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
        const ref = match[1];
        if (/^(https?:|mailto:|#|data:|tel:|javascript:)/.test(ref)) continue;
        const clean = ref.split('?')[0].split('#')[0];
        if (!clean) continue;
        if (!fs.existsSync(clean)) missingRefs.push({ file, ref });
    }
}
assert.deepStrictEqual(missingRefs, [], `Missing local HTML references: ${JSON.stringify(missingRefs)}`);

// 4. Verify sitemap.xml uses the custom domain and is well-formed XML tags.
const sitemap = fs.readFileSync('sitemap.xml', 'utf8');
assert.ok(sitemap.includes('https://mahbubbello.com/'), 'sitemap.xml must use https://mahbubbello.com/');
assert.ok(!sitemap.includes('horyekhunley.github.io/personal-website'), 'sitemap.xml contains stale GitHub Pages URL');
assert.ok(sitemap.includes('<urlset') && sitemap.includes('</urlset>'), 'sitemap.xml missing <urlset>');

// 5. Verify primary nav links stay consistent across public pages.
const publicPages = ['index.html', 'projects.html', 'blog.html', 'post.html', 'books.html', 'quotes.html', 'bio.html', '404.html'];
let baselineNav = null;
for (const page of publicPages) {
    const html = fs.readFileSync(page, 'utf8');
    const navMatch = html.match(/<ul id="nav-links"[^>]*>([\s\S]*?)<\/ul>/);
    assert.ok(navMatch, `${page} missing #nav-links`);
    const hrefs = [...navMatch[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    if (!baselineNav) baselineNav = hrefs;
    else assert.deepStrictEqual(hrefs, baselineNav, `${page} nav links drifted from index.html`);
}

console.log(`Site checks passed (${htmlFiles.length} HTML files, ${articles.posts.length} posts, ${projects.projects.length} projects).`);
