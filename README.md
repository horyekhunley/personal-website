# Mahbub Bello — Personal Website & Blog

Personal portfolio and blog for **Mahbub Oyekunle Bello**, Data Scientist & AI Engineer based in the United Kingdom.

Built with **Astro** as a minimal static site (monospaced typography, monochrome light/dark themes, zero client-side frameworks) and deployed to **GitHub Pages** at `https://mahbubbello.com`.

## Features

- **Minimal Static Architecture:** Built with Astro using `build.format: 'file'` so clean URLs (`/projects`, `/blog`, `/blog/<slug>`) and legacy `.html` URLs both resolve on GitHub Pages.
- **Self-Hosted Typography & Theme:** Uses `@fontsource/share-tech-mono` with persistent light/dark mode (`localStorage` + `prefers-color-scheme`) applied before first paint.
- **Build-Time Blog Pipeline:** Posts are read from `articles.json` at the repo root, rendered to static HTML with `marked`, and syntax-highlighted at build time with dual-theme `shiki` (`github-light` / `github-dark`). Author-controlled content comes through the password-protected CMS, so no runtime DOMPurify is needed.
- **Legacy Post Redirects:** `/post.html?slug=<slug>` redirects seamlessly to `/blog/<slug>`.
- **SEO & Feeds:** Generates `sitemap.xml`, `rss.xml`, canonical URLs, Open Graph tags, and JSON-LD structured data at build time.
- **Blog CMS (`public/blog-editor.html`):** Authenticated post management backed by a Cloudflare Worker. Drafts stay in D1; publishing commits directly to `articles.json` on `main`, which triggers GitHub Actions to rebuild and redeploy the site.

## Project Structure

```text
├── articles.json              # Blog posts dataset (written by CMS Worker)
├── astro.config.mjs           # Astro config (site URL, build.format: 'file')
├── cms-worker/                # Cloudflare Worker API, D1 migration & R2 uploads
├── public/                    # Static files & legacy CMS assets copied verbatim
│   ├── assets/                # Images, thumbnails, icons, OG image
│   ├── blog-editor.html       # CMS UI (+ cms.js, cms-visual.js, blog-editor.css)
│   ├── styles.css, post.css   # Legacy stylesheets kept for CMS preview
│   ├── CNAME, robots.txt      # Domain & crawler config
│   └── profile.webp, favicon.png
├── src/
│   ├── components/            # Header, Footer, AsciiName, ThemeToggle, PostRow, ProjectRow
│   ├── data/                  # projects.json, books.json, quotes.json, profile.ts
│   ├── layouts/               # BaseLayout.astro
│   ├── lib/                   # posts.ts (normalization/sorting), markdown.ts (marked + shiki)
│   ├── pages/                 # index, projects, blog/[slug], books, quotes, bio, 404, post, sitemap.xml, rss.xml
│   └── styles/                # global.css (tokens, layout, prose, print)
├── tools/
│   ├── check-site.mjs         # Post-build validator run in CI
│   └── generate-thumbnails.py # SVG generator for project & book illustrations
└── CMS_SETUP.md               # Cloudflare Worker & secret setup guide
```

## Development

```bash
npm install
npm run dev            # Local dev server on http://localhost:8765
npm run build          # Static build to dist/
npm run preview        # Preview dist/ on http://localhost:8765
npm run check          # Validate JS syntax, data files, dist/ links, sitemap & nav
npm run sync:hashnode  # Pull latest posts, tags, covers & inline images from Hashnode RSS
```

Port `8765` matches the allowed local origin configured in `cms-worker/wrangler.toml`.

## Publishing Flow

1. Open `/blog-editor.html`, sign in, and edit or draft posts (stored in Cloudflare D1).
2. Click **Publish** to commit the updated `articles.json` to `main`.
3. GitHub Actions runs `npm ci`, `npm run build`, `npm run check`, and deploys `dist/` to GitHub Pages.

For Cloudflare Worker setup, see [CMS_SETUP.md](CMS_SETUP.md).
