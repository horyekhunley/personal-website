// Theme toggle, mobile navigation, and homepage latest posts preview
function applyThemeColorMeta(theme) {
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.appendChild(meta);
    }
    meta.content = theme === 'dark' ? '#0f1117' : '#fafaf9';
}

(function () {
    let savedTheme;
    try { savedTheme = localStorage.getItem('theme'); } catch (_) {}
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', initialTheme);
    applyThemeColorMeta(initialTheme);
})();

document.addEventListener('DOMContentLoaded', function () {
    initThemeToggle();
    initMobileNav();
    initCopyButtons();
    loadLatestPostsPreview();
    loadProjects();
    loadBooks();
    initQuotes();
});

function initThemeToggle() {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;

    const updateButton = (theme) => {
        btn.textContent = theme === 'dark' ? '☀️' : '🌙';
        btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
        btn.setAttribute('title', theme === 'dark' ? 'Light mode' : 'Dark mode');
    };

    const current = document.documentElement.getAttribute('data-theme') || 'light';
    updateButton(current);

    btn.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        applyThemeColorMeta(next);
        try { localStorage.setItem('theme', next); } catch (_) {}
        updateButton(next);
    });
}

function initMobileNav() {
    const toggle = document.getElementById('nav-toggle');
    const links = document.getElementById('nav-links');
    if (!toggle || !links) return;

    const closeMenu = () => {
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
    };

    toggle.addEventListener('click', () => {
        const isOpen = links.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(isOpen));
    });

    links.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && links.classList.contains('open')) {
            closeMenu();
            toggle.focus();
        }
    });

    document.addEventListener('click', (event) => {
        if (!links.classList.contains('open')) return;
        const header = toggle.closest('.site-header');
        if (header && !header.contains(event.target)) {
            closeMenu();
        }
    });
}

function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
}

function formatDate(dateString, options = { year: 'numeric', month: 'short', day: 'numeric' }) {
    if (!dateString) return 'Unknown date';
    const parsed = new Date(dateString);
    if (Number.isNaN(parsed.getTime())) return 'Unknown date';
    return parsed.toLocaleDateString('en-US', options);
}

function deriveTopicTags(title, content) {
    const text = `${title || ''} ${String(content || '').slice(0, 600)}`.toLowerCase();
    const rules = [
        ['AI & LLMs', /\b(rag|llm|ai|gpt|transformer|langchain|embedding|machine learning)\b/],
        ['Python', /\b(python|django|flask|fastapi|pandas|pytorch)\b/],
        ['Node.js & APIs', /\b(node\.?js|express|mongodb|jwt|api|rest|javascript)\b/],
        ['Linux & DevOps', /\b(linux|ubuntu|bash|docker|terminal|git)\b/],
        ['Data Science', /\b(data science|analytics|dataset|visualization)\b/]
    ];
    const matched = rules.filter(([, re]) => re.test(text)).map(([label]) => label);
    return matched.length > 0 ? matched : ['Engineering'];
}

function extractBrief(content) {
    if (!content) return 'Read the full article.';
    const plain = String(content).replace(/[#*`_~\[\]()]/g, '').replace(/\s+/g, ' ').trim();
    return plain.length > 155 ? plain.slice(0, 155) + '...' : plain;
}

function calculateReadTime(content) {
    const trimmed = String(content || '').trim();
    if (!trimmed) return 1;
    return Math.max(1, Math.ceil(trimmed.split(/\s+/).length / 200));
}

function normalizePost(post) {
    const content = post.contentMarkdown || post.content || '';
    const rawTags = Array.isArray(post.tags)
        ? post.tags.map((t) => (typeof t === 'string' ? t : t?.name)).filter((t) => t && !/^[0-9a-f]{24}$/i.test(t))
        : [];
    const tags = rawTags.length > 0 ? rawTags : deriveTopicTags(post.title || '', content);
    const id = post._id || post.cuid || post.id;
    const slug = post.slug || '';
    return {
        id,
        slug,
        title: post.title || 'Untitled Post',
        content,
        brief: post.brief || extractBrief(content),
        dateAdded: post.dateAdded || post.createdAt || '',
        readTime: Number.isFinite(Number(post.readTime)) && Number(post.readTime) > 0 ? Math.ceil(Number(post.readTime)) : calculateReadTime(content),
        tags,
        isFeatured: Boolean(post.isPinnedToBlog || post.isFeatured),
        url: slug ? `post.html?slug=${encodeURIComponent(slug)}` : `post.html?id=${encodeURIComponent(id)}`
    };
}

window.SiteUtils = { escapeHtml, formatDate, deriveTopicTags, extractBrief, calculateReadTime, normalizePost };

async function loadLatestPostsPreview() {
    const container = document.getElementById('latest-posts-preview');
    if (!container) return;

    try {
        const response = await fetch('./articles.json');
        if (!response.ok) throw new Error('Failed to load articles');
        const data = await response.json();
        const posts = (data.posts || [])
            .map((post) => normalizePost(post))
            .sort((a, b) => (new Date(b.dateAdded).getTime() || 0) - (new Date(a.dateAdded).getTime() || 0))
            .slice(0, 3);

        if (posts.length === 0) {
            container.innerHTML = '<li class="post-preview-item"><a href="blog.html">Visit the blog →</a></li>';
            return;
        }

        container.innerHTML = posts.map((post) => `
                <li class="post-preview-item">
                    <a href="${escapeHtml(post.url)}">${escapeHtml(post.title)}</a>
                    <span class="post-preview-meta">${escapeHtml(formatDate(post.dateAdded))} · ${post.readTime} min read</span>
                </li>
            `).join('');
    } catch (err) {
        container.innerHTML = '<li class="post-preview-item"><a href="blog.html">Explore articles on the blog →</a></li>';
    }
}

function initCopyButtons() {
    document.querySelectorAll('[data-copy-text]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const value = btn.dataset.copyText;
            const original = btn.dataset.originalLabel || btn.textContent;
            btn.dataset.originalLabel = original;
            try {
                await navigator.clipboard.writeText(value);
                btn.textContent = 'Copied!';
                setTimeout(() => { btn.textContent = original; }, 1800);
            } catch {
                btn.textContent = value;
                setTimeout(() => { btn.textContent = original; }, 2500);
            }
        });
    });
}

function renderProjectCard(project, headingTag, showExtras) {
    const topics = Array.isArray(project.topics) ? project.topics : [];
    const topicsHtml = showExtras && topics.length
        ? `<div class="project-topics">${topics.map((t) => `<span class="project-topic-pill">${escapeHtml(t)}</span>`).join('')}</div>`
        : '';
    const highlightHtml = showExtras && project.highlight
        ? `<p class="project-highlight">${escapeHtml(project.highlight)}</p>`
        : '';
    const linksHtml = showExtras
        ? `<div class="project-card-links">
                <a href="${escapeHtml(project.url)}" target="_blank" rel="noopener noreferrer">GitHub →</a>
                ${project.demoUrl ? `<a href="${escapeHtml(project.demoUrl)}" target="_blank" rel="noopener noreferrer">Live demo →</a>` : ''}
           </div>`
        : '';
    return `
        <article class="project-card">
            <img class="project-thumbnail" src="${escapeHtml(project.thumbnail)}" alt="" width="320" height="160" loading="lazy">
            <div class="project-header">
                <${headingTag}><a href="${escapeHtml(project.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(project.name)}</a></${headingTag}>
                <span class="project-lang">${escapeHtml(project.language)}</span>
            </div>
            <p>${escapeHtml(project.description)}</p>
            ${highlightHtml}
            ${topicsHtml}
            ${linksHtml}
        </article>
    `;
}

async function loadProjects() {
    const grids = Array.from(document.querySelectorAll('.projects-grid[data-projects-source], .projects-grid-full[data-projects-source]'));
    if (!grids.length) return;

    try {
        const response = await fetch('./projects.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const allProjects = Array.isArray(data.projects) ? data.projects : [];

        grids.forEach((grid) => {
            const mode = grid.dataset.projectsSource;
            const headingTag = grid.dataset.headingLevel === 'h2' ? 'h2' : 'h3';
            const isFullGrid = grid.classList.contains('projects-grid-full');
            const filterBar = document.getElementById(grid.dataset.filtersId || '');
            const countEl = document.getElementById(grid.dataset.countId || '');

            const baseProjects = mode === 'featured'
                ? allProjects
                    .filter((project) => project.featured)
                    .sort((a, b) => (a.featuredOrder || 999) - (b.featuredOrder || 999))
                : allProjects;

            const renderFiltered = (activeFilter) => {
                const visible = activeFilter === 'all'
                    ? baseProjects
                    : baseProjects.filter((project) =>
                        project.language === activeFilter ||
                        (Array.isArray(project.topics) && project.topics.includes(activeFilter))
                    );

                if (countEl) {
                    countEl.textContent = activeFilter === 'all'
                        ? `Showing all ${visible.length} projects`
                        : `Showing ${visible.length} of ${baseProjects.length} projects matching "${activeFilter}"`;
                }

                if (!visible.length) {
                    grid.innerHTML = '<article class="project-card"><p>No matching projects. Browse all repositories on <a href="https://github.com/horyekhunley" target="_blank" rel="noopener noreferrer">GitHub</a>.</p></article>';
                } else {
                    grid.innerHTML = visible.map((project) => renderProjectCard(project, headingTag, isFullGrid)).join('');
                }
                grid.dispatchEvent(new Event('projects:rendered'));
            };

            if (filterBar && baseProjects.length) {
                const topicSet = new Set();
                const langSet = new Set();
                baseProjects.forEach((project) => {
                    if (project.language) langSet.add(project.language);
                    if (Array.isArray(project.topics)) project.topics.forEach((t) => topicSet.add(t));
                });
                const filterValues = ['all', ...topicSet, ...langSet];
                let activeFilter = 'all';

                const renderPills = () => {
                    filterBar.innerHTML = filterValues.map((value) => {
                        const label = value === 'all' ? `All (${baseProjects.length})` : value;
                        const active = activeFilter === value;
                        return `<button type="button" class="filter-pill${active ? ' active' : ''}" data-filter="${escapeHtml(value)}" aria-pressed="${active}">${escapeHtml(label)}</button>`;
                    }).join('');

                    filterBar.querySelectorAll('.filter-pill').forEach((pill) => {
                        pill.addEventListener('click', () => {
                            activeFilter = pill.dataset.filter;
                            renderPills();
                            Array.from(filterBar.querySelectorAll('.filter-pill')).find((el) => el.dataset.filter === activeFilter)?.focus();
                            renderFiltered(activeFilter);
                        });
                    });
                };

                renderPills();
            }

            renderFiltered('all');
        });
    } catch (err) {
        console.error('Failed to load projects.json:', err);
        grids.forEach((grid) => {
            grid.innerHTML = '<article class="project-card"><p>Unable to load projects right now. Browse all repositories on <a href="https://github.com/horyekhunley" target="_blank" rel="noopener noreferrer">GitHub</a>.</p></article>';
            grid.dispatchEvent(new Event('projects:rendered'));
        });
    }
}

async function loadBooks() {
    const container = document.getElementById('books-content');
    if (!container) return;

    const filterBar = document.getElementById('books-filters');
    try {
        const response = await fetch('./books.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const categories = Array.isArray(data.categories) ? data.categories : [];
        const totalBooks = categories.reduce((sum, cat) => sum + (cat.books?.length || 0), 0);

        container.innerHTML = categories.map((cat) => `
            <section class="book-category" data-category="${escapeHtml(cat.name)}">
                <h2>${escapeHtml(cat.name)}</h2>
                ${(cat.books || []).map((book) => `
                    <div class="book-item">
                        <img class="book-thumbnail" src="${escapeHtml(book.cover)}" alt="" width="144" height="220" loading="lazy">
                        <div class="book-details">
                            <h3><a href="${escapeHtml(book.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(book.title)}</a></h3>
                            <p class="book-author">by ${escapeHtml(book.author)}</p>
                            <p>${escapeHtml(book.summary)}</p>
                        </div>
                    </div>
                `).join('')}
            </section>
        `).join('');

        if (filterBar && categories.length) {
            const values = ['all', ...categories.map((cat) => cat.name)];
            let active = 'all';
            const applyFilter = () => {
                container.querySelectorAll('.book-category').forEach((section) => {
                    section.hidden = active !== 'all' && section.dataset.category !== active;
                });
            };
            const renderPills = () => {
                filterBar.innerHTML = values.map((val) => {
                    const label = val === 'all' ? `All (${totalBooks})` : val;
                    const isActive = active === val;
                    return `<button type="button" class="filter-pill${isActive ? ' active' : ''}" data-category="${escapeHtml(val)}" aria-pressed="${isActive}">${escapeHtml(label)}</button>`;
                }).join('');
                filterBar.querySelectorAll('.filter-pill').forEach((btn) => {
                    btn.addEventListener('click', () => {
                        active = btn.dataset.category;
                        renderPills();
                        Array.from(filterBar.querySelectorAll('.filter-pill')).find((el) => el.dataset.category === active)?.focus();
                        applyFilter();
                    });
                });
            };
            renderPills();
        }
    } catch (err) {
        console.error('Failed to load books.json:', err);
        container.innerHTML = '<div class="book-category"><p>Unable to load books right now. Please refresh to try again.</p></div>';
    }
}

function initQuotes() {
    const container = document.querySelector('.quotes-content');
    if (!container) return;

    const filterBar = document.getElementById('quotes-filters');
    const sections = Array.from(container.querySelectorAll('.quote-category'));

    sections.forEach((section) => {
        const heading = section.querySelector('h2');
        if (heading) section.dataset.category = heading.textContent.trim();

        section.querySelectorAll('.quote-item').forEach((item) => {
            const quote = item.querySelector('blockquote')?.textContent.trim() || '';
            const author = item.querySelector('.quote-author');
            if (!quote || !author || item.querySelector('.quote-copy-btn')) return;

            const footer = document.createElement('div');
            footer.className = 'quote-footer';
            author.parentNode.insertBefore(footer, author);
            footer.appendChild(author);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'quote-copy-btn';
            btn.textContent = 'Copy';
            btn.setAttribute('aria-label', `Copy quote by ${author.textContent.replace(/^—\s*/, '')}`);
            btn.addEventListener('click', async () => {
                const payload = `${quote} ${author.textContent.trim()}`;
                try {
                    await navigator.clipboard.writeText(payload);
                    btn.textContent = 'Copied!';
                    setTimeout(() => { btn.textContent = 'Copy'; }, 1600);
                } catch {
                    btn.textContent = 'Failed';
                    setTimeout(() => { btn.textContent = 'Copy'; }, 1600);
                }
            });
            footer.appendChild(btn);
        });
    });

    if (filterBar && sections.length) {
        const values = ['all', ...sections.map((s) => s.dataset.category).filter(Boolean)];
        let active = 'all';
        const applyFilter = () => {
            sections.forEach((section) => {
                section.hidden = active !== 'all' && section.dataset.category !== active;
            });
        };
        const renderPills = () => {
            filterBar.innerHTML = values.map((val) => {
                const label = val === 'all' ? 'All' : val;
                const isActive = active === val;
                return `<button type="button" class="filter-pill${isActive ? ' active' : ''}" data-category="${escapeHtml(val)}" aria-pressed="${isActive}">${escapeHtml(label)}</button>`;
            }).join('');
            filterBar.querySelectorAll('.filter-pill').forEach((btn) => {
                btn.addEventListener('click', () => {
                    active = btn.dataset.category;
                    renderPills();
                    filterBar.querySelector(`[data-category="${active.replace(/"/g, '\\"')}"]`)?.focus();
                    applyFilter();
                });
            });
        };
        renderPills();
    }
}

// Native scrolling keeps touch, trackpad and keyboard navigation available.
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-project-carousel]').forEach(carousel => {
        const track = carousel.querySelector('.projects-grid');
        const controls = carousel.querySelector('.carousel-controls');
        const previous = carousel.querySelector('.carousel-prev');
        const next = carousel.querySelector('.carousel-next');
        if (!track || !controls || !previous || !next) return;

        const update = () => {
            const max = track.scrollWidth - track.clientWidth;
            controls.hidden = max <= 1;
            previous.disabled = track.scrollLeft <= 1;
            next.disabled = track.scrollLeft >= max - 1;
        };
        const move = direction => {
            const card = track.querySelector('.project-card');
            if (!card) return;
            const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
            const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            track.scrollBy({ left: direction * (card.getBoundingClientRect().width + gap), behavior: reducedMotion ? 'auto' : 'smooth' });
        };
        previous.addEventListener('click', () => move(-1));
        next.addEventListener('click', () => move(1));
        track.addEventListener('scroll', update, { passive: true });
        track.addEventListener('projects:rendered', update);
        window.addEventListener('resize', update);
        window.addEventListener('load', update);
        if (typeof ResizeObserver !== 'undefined') {
            new ResizeObserver(update).observe(track);
        }
        update();
    });
});

