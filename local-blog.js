// Full-featured Blog Index powered by articles.json
class LocalBlogSystem {
    constructor() {
        this.posts = [];
        this.filteredPosts = [];
        this.activeTag = 'all';
        this.searchQuery = '';
        this.pageSize = 6;
        this.visibleCount = this.pageSize;

        this.bindEvents();
        this.loadPosts();
    }

    bindEvents() {
        const searchInput = document.getElementById('blog-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value.trim().toLowerCase();
                this.visibleCount = this.pageSize;
                this.applyFilters();
            });
        }

        const retryBtn = document.getElementById('blog-retry');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => this.loadPosts());
        }

        const resetBtn = document.getElementById('blog-reset-filters');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                this.activeTag = 'all';
                this.searchQuery = '';
                if (searchInput) searchInput.value = '';
                this.visibleCount = this.pageSize;
                this.renderTagFilters();
                Array.from(container.querySelectorAll('.filter-pill')).find(button => button.dataset.tag === this.activeTag)?.focus();
                this.applyFilters();
            });
        }

        const loadMoreBtn = document.getElementById('blog-load-more');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                this.visibleCount += this.pageSize;
                this.renderPosts();
            });
        }
    }

    async loadPosts() {
        const loadingEl = document.getElementById('blog-loading');
        const errorEl = document.getElementById('blog-error');
        if (loadingEl) loadingEl.style.display = 'block';
        if (errorEl) errorEl.style.display = 'none';

        try {
            const response = await fetch('./articles.json');
            if (!response.ok) {
                throw new Error(`HTTP error ${response.status}`);
            }
            const data = await response.json();
            const rawPosts = Array.isArray(data.posts) ? data.posts : [];

            this.posts = rawPosts
                .map(post => this.normalizePost(post))
                .sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded));

            if (loadingEl) loadingEl.style.display = 'none';
            this.renderTagFilters();
            this.applyFilters();
        } catch (error) {
            console.error('Error loading blog posts:', error);
            if (loadingEl) loadingEl.style.display = 'none';
            if (errorEl) errorEl.style.display = 'block';
        }
    }

    normalizePost(post) {
        const content = post.contentMarkdown || post.content || '';
        const rawTags = Array.isArray(post.tags)
            ? post.tags.map(t => (typeof t === 'string' ? t : t.name)).filter(t => t && !/^[0-9a-f]{24}$/i.test(t))
            : [];
        const tags = rawTags.length > 0 ? rawTags : this.deriveTopicTags(post.title || '', content);
        const id = post._id || post.cuid || post.id;
        const slug = post.slug || '';
        return {
            id,
            slug,
            title: post.title || 'Untitled Post',
            brief: post.brief || this.extractBrief(content),
            dateAdded: post.dateAdded || post.createdAt || new Date().toISOString(),
            readTime: Number.isFinite(Number(post.readTime)) && Number(post.readTime) > 0 ? Math.ceil(Number(post.readTime)) : this.calculateReadTime(content),
            tags,
            isFeatured: Boolean(post.isPinnedToBlog || post.isFeatured),
            url: slug ? `post.html?slug=${encodeURIComponent(slug)}` : `post.html?id=${encodeURIComponent(id)}`
        };
    }

    deriveTopicTags(title, content) {
        const text = `${title} ${content.slice(0, 600)}`.toLowerCase();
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

    extractBrief(content) {
        if (!content) return 'Read the full article.';
        const plain = content.replace(/[#*`_~\[\]()]/g, '').replace(/\s+/g, ' ').trim();
        return plain.length > 155 ? plain.slice(0, 155) + '...' : plain;
    }

    calculateReadTime(content) {
        if (!content) return 2;
        const words = content.trim().split(/\s+/).length;
        return Math.max(1, Math.ceil(words / 200));
    }

    formatDate(dateString) {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    renderTagFilters() {
        const container = document.getElementById('blog-tag-filters');
        if (!container) return;

        const counts = new Map();
        this.posts.forEach(p => {
            p.tags.forEach(tag => counts.set(tag, (counts.get(tag) || 0) + 1));
        });

        const topTags = Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([tag]) => tag);

        const pills = ['all', ...topTags].map(tag => {
            const label = tag === 'all' ? `All (${this.posts.length})` : tag;
            const activeClass = this.activeTag === tag ? ' active' : '';
            return `<button type="button" class="filter-pill${activeClass}" data-tag="${this.escapeAttribute(tag)}" aria-pressed="${this.activeTag === tag}">${this.escapeHtml(label)}</button>`;
        });

        container.innerHTML = pills.join('');
        container.querySelectorAll('.filter-pill').forEach(btn => {
            btn.addEventListener('click', () => {
                this.activeTag = btn.dataset.tag;
                this.visibleCount = this.pageSize;
                this.renderTagFilters();
                Array.from(container.querySelectorAll('.filter-pill')).find(button => button.dataset.tag === this.activeTag)?.focus();
                this.applyFilters();
            });
        });
    }

    applyFilters() {
        this.filteredPosts = this.posts.filter(post => {
            const matchesTag = this.activeTag === 'all' || post.tags.includes(this.activeTag);
            const matchesSearch = !this.searchQuery ||
                post.title.toLowerCase().includes(this.searchQuery) ||
                post.brief.toLowerCase().includes(this.searchQuery) ||
                post.tags.some(t => t.toLowerCase().includes(this.searchQuery));
            return matchesTag && matchesSearch;
        });

        this.renderPosts();
    }

    renderPosts() {
        const featuredEl = document.getElementById('blog-featured');
        const gridEl = document.getElementById('blog-posts');
        const emptyEl = document.getElementById('blog-empty');
        const loadMoreWrap = document.getElementById('blog-load-more-wrap');

        if (!gridEl) return;

        if (this.filteredPosts.length === 0) {
            if (featuredEl) featuredEl.style.display = 'none';
            gridEl.style.display = 'none';
            if (loadMoreWrap) loadMoreWrap.style.display = 'none';
            if (emptyEl) emptyEl.style.display = 'block';
            return;
        }

        if (emptyEl) emptyEl.style.display = 'none';

        const showFeatured = this.activeTag === 'all' && !this.searchQuery;
        let listPosts = this.filteredPosts;

        if (showFeatured && featuredEl) {
            const featured = this.filteredPosts.find(p => p.isFeatured) || this.filteredPosts[0];
            listPosts = this.filteredPosts.filter(p => p.id !== featured.id);
            featuredEl.innerHTML = `
                <article class="featured-post-card">
                    <span class="featured-badge">Featured Article</span>
                    <h2><a href="${featured.url}">${this.escapeHtml(featured.title)}</a></h2>
                    <div class="blog-post-meta">
                        <span>${this.formatDate(featured.dateAdded)}</span>
                        <span>${featured.readTime} min read</span>
                    </div>
                    <p class="blog-post-excerpt">${this.escapeHtml(featured.brief)}</p>
                    <div class="blog-post-tags">
                        ${featured.tags.slice(0, 4).map(t => `<span class="tag-pill">${this.escapeHtml(t)}</span>`).join('')}
                    </div>
                </article>
            `;
            featuredEl.style.display = 'block';
        } else if (featuredEl) {
            featuredEl.style.display = 'none';
        }

        const slice = listPosts.slice(0, this.visibleCount);
        gridEl.innerHTML = slice.map(post => `
            <article class="blog-post-card">
                <div>
                    <h3><a href="${post.url}">${this.escapeHtml(post.title)}</a></h3>
                    <div class="blog-post-meta">
                        <span>${this.formatDate(post.dateAdded)}</span>
                        <span>${post.readTime} min read</span>
                    </div>
                    <p class="blog-post-excerpt">${this.escapeHtml(post.brief)}</p>
                </div>
                <div class="blog-post-tags">
                    ${post.tags.slice(0, 3).map(t => `<span class="tag-pill">${this.escapeHtml(t)}</span>`).join('')}
                </div>
            </article>
        `).join('');
        gridEl.style.display = slice.length > 0 ? 'grid' : 'none';

        if (loadMoreWrap) {
            loadMoreWrap.style.display = listPosts.length > this.visibleCount ? 'block' : 'none';
        }
    }

    escapeAttribute(str) {
        return this.escapeHtml(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str || '';
        return div.innerHTML;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.localBlogSystem = new LocalBlogSystem();
});

