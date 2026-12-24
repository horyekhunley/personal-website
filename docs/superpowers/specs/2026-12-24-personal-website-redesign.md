# Personal Website Redesign — Design Spec

**Date:** 2026-12-24
**Repository:** `horyekhunley/personal-website`
**Approach:** Approach 1 — Modern Static HTML/CSS/JS Redesign (Zero-Build)

## 1. Intent & Why
Balance two equal goals on one cohesive static site:
1. **AI/ML Engineering Portfolio:** Present projects, technical depth, and resume background clearly to engineering teams and collaborators.
2. **Personal Writing & Reading Space:** Preserve a calm, editorial home for blog posts, book notes, and quotes.

## 2. Goals, Non-Goals, and Anti-Goals
- **Goals:**
  - Replace the dated left-sidebar layout with a sticky, responsive top navigation bar and mobile menu.
  - Give the homepage a balanced hierarchy: Hero → Featured AI/ML Projects → Writing & Reading highlights → Contact/Footer.
  - Add a clean Light/Dark theme toggle persisted in `localStorage`.
  - Unify navigation, metadata, and footers across all public pages (`index.html`, `projects.html`, `blog.html`, `post.html`, `books.html`, `quotes.html`, `bio.html`, `404.html`).
  - Keep `bio.html` aligned with `resume.md` (Education, Experience, Skills).
- **Non-Goals:**
  - Migrating to a build framework (Astro/Next.js) or adding npm/bundler dependencies.
  - Building a backend CMS or server-side auth.
- **Anti-Goals:**
  - Hiding above-the-fold content with `opacity: 0` scroll-reveal delays.
  - Exposing `admin.html` or `blog-editor.html` in public navigation.
  - Leaving broken placeholder assets or `yourdomain.com` links unflagged.

## 3. Constraints
- Pure static HTML, CSS, and vanilla JavaScript (deploys directly to GitHub Pages, Vercel, or Netlify).
- Preserve existing Hashnode + `articles.json` blog rendering (`blog.html`, `post.html`, `blog-manager.js`, `post-viewer.js`, `hashnode-blog.js`).
- Use optimized `profile.webp` and `favicon.png`.

## 4. Approaches Considered
- **Approach 1 (Selected): Modern Static HTML/CSS/JS Redesign** — Redesigns `styles.css`, `script.js`, and the existing HTML pages in place. Zero build step, immediate deployability, and preserves existing blog scripts.
- **Approach 2 (Rejected): Astro Rebuild** — Would eliminate duplicated header/footer markup and enable native Markdown blog posts, but introduces Node/npm build tooling and restructures the repo.

## 5. Visual & Structural Design
- **Navigation:** Sticky top bar (`max-width: 960px` inner container) with `Mahbub Bello` home link on the left, `Projects`, `Blog`, `Books`, `Quotes`, `Bio` + theme toggle button on the right, and a collapsible mobile menu under `768px`.
- **Design System (`styles.css`):**
  - Light mode: `#fafaf9` background, `#ffffff` cards, `#18181b` primary text, `#52525b` secondary text, `#6344c6` accent, `#e4e4e7` subtle borders.
  - Dark mode (`[data-theme="dark"]`): `#0f1117` background, `#181b23` cards, `#f4f4f5` primary text, `#a1a1aa` secondary text, `#9d86f2` accent, `#27272a` borders.
  - Typography: `Inter` for UI/body, crisp scale (`2.25rem` hero `h1`, `1.05rem` lead), generous line-height (`1.65`).
- **Homepage (`index.html`) Layout:**
  1. **Hero:** Compact horizontal/responsive block with `profile.webp`, name, title (`Data Scientist & AI Engineer · United Kingdom`), 2-sentence summary, and action links (`View Projects`, `Read Blog`, `GitHub`, `LinkedIn`, `Email`).
  2. **Featured Projects:** 3-card grid (`road-risk-explorer`, `building_llm_from_scratch`, `fast_blog`) with language/tech tags and `View all projects →` link.
  3. **Writing & Reading:** Two-column card row highlighting the latest 3 posts dynamically loaded from `articles.json` (`blog.html`) alongside Books (`books.html`) and Quotes (`quotes.html`).
  4. **Footer:** Shared across all pages (`© 2026 Mahbub Bello` + GitHub `horyekhunley`, Twitter, LinkedIn, Email).

## 6. Full-Blown Blog Experience
- **Blog Index (`blog.html`):**
  - Live search input (title, excerpt, tags) and category/tag filter pills.
  - Featured latest post card + responsive grid/list of all posts from `articles.json` (with reading time, date, category badge, and tags).
  - Clean pagination or "Show more" control for large archives.
- **Article Reader (`post.html`):**
  - Reading progress indicator bar at the top of the viewport.
  - Auto-generated Table of Contents (collapsible on mobile, sticky on desktop when headings exist).
  - Clean Markdown rendering (`marked` + `DOMPurify`) with `Prism.js` syntax highlighting and copy-code buttons.
  - Previous / Next post navigation, related posts by category/tag, and social share / copy-link actions (without exposing `Edit Post` in public UI).
