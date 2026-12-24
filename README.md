# Mahbub Bello — Personal Website & Blog

Personal portfolio and blog for **Mahbub Oyekunle Bello**, Data Scientist & AI Engineer based in the United Kingdom.

Built with pure static HTML, CSS, and vanilla JavaScript (zero build step) to balance AI/ML engineering project showcases with a full-featured technical blog and reading list.

## Features

- **Responsive Top Navigation & Light/Dark Theme:** Sticky navigation bar with mobile menu support and persistent Light/Dark mode (`localStorage` + `prefers-color-scheme`).
- **Balanced Homepage (`index.html`):** Hero introduction, Featured AI/ML Projects, dynamically loaded Latest Articles from `articles.json`, and links to Books, Quotes, and Bio.
- **Projects Showcase (`projects.html`):** Highlights open-source work in AI/ML, LLMs, Python, JavaScript, and Rust.
- **Full-Featured Blog (`blog.html`):** Live search by title/topic/tag, topic filter pills, featured article highlight, and paginated article grid powered by `articles.json`.
- **Enhanced Article Reader (`post.html`):** Reading progress bar, auto-generated Table of Contents, sanitized Markdown rendering (`marked` + `DOMPurify`), `Prism.js` syntax highlighting with copy-code buttons, Previous/Next navigation, related articles, and share links.
- **Books, Quotes & Bio (`books.html`, `quotes.html`, `bio.html`):** Curated reading recommendations, quotes, and full education/experience overview.
- **Blog CMS (`blog-editor.html`):** Authenticated post management backed by a Cloudflare Worker. Drafts stay in D1; publishing commits to `articles.json` and triggers GitHub Pages.

## Project Structure

```text
├── index.html          # Homepage (Hero, Featured Projects, Latest Articles)
├── projects.html       # Open-source projects showcase
├── blog.html           # Searchable & filterable blog index
├── post.html           # Article reader with progress bar, TOC & code copy
├── books.html          # Curated reading list
├── quotes.html         # Collected quotes
├── bio.html            # Biography, education & experience
├── 404.html            # Custom 404 page
├── styles.css          # Design system, Light/Dark themes & layout styles
├── post.css            # Article reader, TOC & code block styles
├── script.js           # Theme toggle, mobile nav & homepage article preview
├── local-blog.js       # Blog index search, topic filters & pagination
├── post-viewer.js      # Article rendering, TOC, progress bar & navigation
├── articles.json       # Exported Hashnode blog posts dataset
├── cms.js              # Blog CMS interface
├── cms-worker/         # Cloudflare Worker API and D1 migration
├── CMS_SETUP.md        # CMS deployment and secret setup
├── profile.webp        # Optimized portrait image
├── favicon.png         # Optimized favicon
├── sitemap.xml         # SEO sitemap
└── robots.txt          # Search engine directives
```

## Local Preview

Serve the directory with any static HTTP server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

To configure the blog CMS API, follow [CMS_SETUP.md](CMS_SETUP.md). The CMS requires a Cloudflare Worker, a D1 database, and a GitHub fine-grained token with Contents read/write permission.
