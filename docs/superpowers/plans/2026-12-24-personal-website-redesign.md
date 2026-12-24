# Personal Website Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign `personal-website` into a cohesive, modern static portfolio and full-blown blog balancing AI/ML engineering credibility with personal writing and reading.

**Architecture:** Pure static HTML, CSS, and vanilla JS with zero build step. A unified sticky top navbar, light/dark theme system (`[data-theme="dark"]` persisted in `localStorage`), and shared footer replace the old sidebar layout across all pages, while `articles.json` powers dynamic homepage highlights, a searchable/filterable blog index, and an enhanced article reader with reading progress, Table of Contents, copyable code blocks, and prev/next navigation.

**Tech Stack:** HTML5, CSS3 (Custom Properties, Grid/Flexbox), Vanilla ES6+, `marked` v4.3.0, `DOMPurify` v3.0.5, `Prism.js` v1.29.0.

**Spec:** `docs/superpowers/specs/2026-12-24-personal-website-redesign.md`

## Global Constraints
- Zero build step or npm/bundler dependencies; all assets must load directly over static HTTP.
- Location copy must say `United Kingdom` (no city name).
- Public navigation must include `Projects`, `Blog`, `Books`, `Quotes`, `Bio`, and theme toggle; `admin.html` and `blog-editor.html` must not be exposed in public UI.
- All pages must use `profile.webp` and `favicon.png`, and include the shared `© 2026 Mahbub Bello` footer with `horyekhunley` GitHub link.

## Review Focus
- `articles.json` fetch failure or offline viewing: `blog.html`, `post.html`, and `index.html` must render graceful fallback UI instead of hanging on a spinner.
- Posts with zero headings in `post.html`: Table of Contents panel must hide cleanly without leaving an empty column.
- Blog search/filter returning zero matches: `blog.html` must show a clear "No matching posts" state with a reset button.
- Dark mode persistence across page navigation: `script.js` must apply saved theme before/at paint without breaking contrast on code blocks or badges.
- Mobile viewport (`375px`): top navbar must collapse into a usable toggle menu with zero horizontal overflow.

---

### Task 1: Design System, Top Navigation & Theme Toggle

**Files:**
- Modify: `styles.css`
- Modify: `script.js`

**Interfaces:**
- Produces CSS classes: `.site-header`, `.nav-container`, `.nav-links`, `.nav-toggle`, `.theme-toggle`, `.site-footer`, `.hero`, `.card`, `.tag-pill`, `.btn-primary`, `.btn-secondary`
- Produces JS behavior in `script.js`: `initThemeToggle()`, `initMobileNav()`, `loadLatestPostsPreview()`

- [ ] **Step 1: Replace sidebar layout styles in `styles.css` with top-navbar, light/dark theme variables, hero, cards, and footer styles**
  Define `:root` light palette (`#fafaf9`, `#ffffff`, `#18181b`, `#52525b`, `#6344c6`, `#e4e4e7`) and `[data-theme="dark"]` palette (`#0f1117`, `#181b23`, `#f4f4f5`, `#a1a1aa`, `#9d86f2`, `#27272a`), sticky `.site-header`, `.page-container` (`max-width: 960px`), `.hero`, `.projects-grid`, `.writing-reading-grid`, `.site-footer`, and responsive `@media (max-width: 768px)` rules.
- [ ] **Step 2: Update `script.js` to implement `initThemeToggle()`, `initMobileNav()`, and `loadLatestPostsPreview()`**
  - `initThemeToggle()`: reads/writes `localStorage.getItem('theme')`, falls back to `prefers-color-scheme`, sets `document.documentElement.setAttribute('data-theme', theme)`, updates toggle button icon/aria-label.
  - `initMobileNav()`: toggles `.nav-links.open` when `.nav-toggle` is clicked.
  - `loadLatestPostsPreview()`: if `#latest-posts-preview` exists on `index.html`, fetches `./articles.json`, sorts by `dateAdded` desc, renders top 3 post links (`post.html?slug=...`) with date & readTime, or renders a fallback link to `blog.html` on error.
- [ ] **Step 3: Verify syntax**
  Run: `node --check script.js`
  Expected: exits 0 with no syntax errors.

---

### Task 2: Homepage Redesign (`index.html`)

**Files:**
- Modify: `index.html`

**Interfaces:**
- Consumes: `.site-header`, `.hero`, `.projects-grid`, `.writing-reading-grid`, `.site-footer` from `styles.css`; `#latest-posts-preview` hook in `script.js`.

- [ ] **Step 1: Rewrite `index.html` with the new balanced layout**
  - Sticky `.site-header` (`Mahbub Bello`, `Projects`, `Blog`, `Books`, `Quotes`, `Bio`, theme toggle, mobile menu button).
  - `.hero`: `profile.webp`, `<h1>Mahbub Oyekunle Bello</h1>`, subtitle `Data Scientist & AI Engineer · United Kingdom`, 2-sentence summary, CTAs (`View Projects`, `Read Blog`, GitHub `horyekhunley`, LinkedIn, Email).
  - **Featured Projects** section: 3 cards (`road-risk-explorer`, `building_llm_from_scratch`, `fast_blog`) + `View all projects →`.
  - **Writing & Reading** section: 2-column grid with `#latest-posts-preview` (Blog) on the left and curated Books & Quotes highlights on the right.
  - `.site-footer`: `© 2026 Mahbub Bello` + GitHub, Twitter, LinkedIn, Email.
- [ ] **Step 2: Verify no broken local links**
  Run: `python3 -c "import re,os; txt=open('index.html').read(); print([m for m in re.findall(r'(?:href|src)=\"([^\"]+)\"', txt) if not m.startswith(('http','mailto:','#')) and not os.path.exists(m.split('?')[0])])"`
  Expected: `[]`

---

### Task 3: Full-Blown Blog Index (`blog.html`, `local-blog.js`)

**Files:**
- Modify: `blog.html`
- Modify: `local-blog.js`
- Modify: `styles.css` (append blog index controls/card styles if needed)

**Interfaces:**
- Consumes: `articles.json` (`{ posts: [...] }`), shared header/footer classes.
- Produces: `LocalBlogSystem` in `local-blog.js` supporting search (`#blog-search`), tag filter pills (`#blog-tag-filters`), featured latest post (`#blog-featured`), grid (`#blog-posts`), and pagination (`#blog-load-more`).

- [ ] **Step 1: Update `blog.html` with top navbar, search bar, tag filter bar, featured post container, posts grid, empty-search state, and shared footer**
  Remove `blog-editor.html` references; load `script.js` and `local-blog.js`.
- [ ] **Step 2: Upgrade `local-blog.js` to support search, tag filtering, featured post, and load-more pagination**
  - Normalize posts from `articles.json` (`title`, `slug`, `brief`, `dateAdded`, `readTime`, `tags`, `coverImage`, `isPinnedToBlog`, `isFeatured`).
  - Render tag filter pills (`All` + top tags) and filter on click or search input.
  - Render featured post separately when unfiltered, and paginate remaining posts (e.g., 6 per page with `Load more`).
  - Show `#blog-empty` with a `Reset filters` button when search/tag yields 0 posts; show `#blog-error` if fetch fails.
- [ ] **Step 3: Verify JS syntax**
  Run: `node --check local-blog.js`
  Expected: exits 0.

---

### Task 4: Full-Blown Article Reader (`post.html`, `post-viewer.js`, `post.css`)

**Files:**
- Modify: `post.html`
- Modify: `post-viewer.js`
- Modify: `post.css`

**Interfaces:**
- Consumes: `?slug=<slug>` URL param, `articles.json`, `marked`, `DOMPurify`, `Prism`.
- Produces: Reading progress bar (`#reading-progress`), Table of Contents (`#post-toc`), copy-code buttons on `<pre><code>`, Previous/Next post links (`#post-prev-next`), and related posts (`#related-posts`).

- [ ] **Step 1: Update `post.html` with top navbar, `#reading-progress` bar, two-column reader layout (`#post-toc` + `#post-content`), `#post-prev-next`, `#related-posts`, and shared footer**
  Remove the public `Edit Post` button (`#edit-post`).
- [ ] **Step 2: Upgrade `post-viewer.js` & `post.css`**
  - Add scroll listener updating `#reading-progress` width (`0%`–`100%`).
  - Generate `#post-toc` from `h2, h3` headings inside `#post-body` with smooth anchor links; hide `#post-toc` if fewer than 2 headings.
  - Inject a `Copy` button into every `<pre>` code block after `Prism.highlightAllUnder(...)`.
  - Render Previous/Next post links and up to 2 related posts sharing tags from `articles.json`.
- [ ] **Step 3: Verify JS syntax**
  Run: `node --check post-viewer.js`
  Expected: exits 0.

---

### Task 5: Subpages & Location Alignment (`projects.html`, `bio.html`, `books.html`, `quotes.html`, `404.html`)

**Files:**
- Modify: `projects.html`
- Modify: `bio.html`
- Modify: `books.html`
- Modify: `quotes.html`
- Modify: `404.html`

- [ ] **Step 1: Update `projects.html`, `bio.html`, `books.html`, `quotes.html`, and `404.html` to use the shared `.site-header` and `.site-footer`**
- [ ] **Step 2: Update `bio.html` location copy from `Coventry, United Kingdom` to `United Kingdom`**
- [ ] **Step 3: Verify all local links across all HTML pages**
  Run: `python3 -c "import os,re; pages=['index.html','projects.html','blog.html','books.html','quotes.html','bio.html','post.html','404.html']; print([(p,m) for p in pages for m in re.findall(r'(?:href|src)=\"([^\"]+)\"',open(p).read()) if not m.startswith(('http','mailto:','#','data:','javascript:')) and not os.path.exists(m.split('#')[0].split('?')[0])])"`
  Expected: `[]`

---

### Task 6: End-to-End Browser Verification

- [ ] **Step 1: Verify redesigned site in the browser at `http://localhost:8765`**
  - Check `index.html`, `blog.html` (search & tag filter), `post.html?slug=<first-post>` (reading progress, TOC, code copy, prev/next), `projects.html`, and `bio.html` (`United Kingdom`).
  - Toggle Dark Mode and verify persistence across navigation.
  - Check mobile viewport (`375×812`) for mobile nav toggle and zero horizontal overflow.
- [ ] **Step 2: Check `git status` and `git diff --stat`**
