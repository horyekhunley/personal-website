// Enhanced Article Reader: slug/id routing, reading progress, TOC, code copy, prev/next, related posts
class PostViewer {
    constructor() {
        this.allPosts = [];
        this.currentPost = null;
        this.loadError = false;
        this.init();
    }

    async init() {
        this.setupReadingProgress();
        const retryBtn = document.getElementById('post-retry');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => this.loadAndRender());
        }
        await this.loadAndRender();
    }

    async loadAndRender() {
        const loadingEl = document.getElementById('post-loading');
        const errorEl = document.getElementById('post-error');
        if (loadingEl) loadingEl.style.display = 'block';
        if (errorEl) errorEl.style.display = 'none';
        await this.loadAllPosts();
        this.resolveAndRenderPost();
    }

    setupReadingProgress() {
        const bar = document.getElementById('reading-progress');
        if (!bar) return;
        window.addEventListener('scroll', () => {
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            const progress = docHeight > 0 ? Math.min(100, (window.scrollY / docHeight) * 100) : 0;
            bar.style.width = `${progress}%`;
        }, { passive: true });
    }

    async loadAllPosts() {
        this.loadError = false;
        try {
            const response = await fetch('./articles.json');
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            this.allPosts = (data.posts || [])
                .map(p => window.SiteUtils.normalizePost(p))
                .sort((a, b) => (new Date(b.dateAdded).getTime() || 0) - (new Date(a.dateAdded).getTime() || 0));
        } catch (err) {
            console.error('Failed to load articles.json:', err);
            this.allPosts = [];
            this.loadError = true;
        }
    }

    showError(title, message, showRetry = false) {
        const loadingEl = document.getElementById('post-loading');
        const errorEl = document.getElementById('post-error');
        const headingEl = document.getElementById('post-error-title');
        const msgEl = document.getElementById('post-error-message');
        const retryBtn = document.getElementById('post-retry');
        if (loadingEl) loadingEl.style.display = 'none';
        if (headingEl) headingEl.textContent = title;
        if (msgEl) msgEl.textContent = message;
        if (retryBtn) retryBtn.style.display = showRetry ? 'inline-flex' : 'none';
        if (errorEl) errorEl.style.display = 'block';
    }

    stripHashnodeImageAlign(markdown) {
        let inFence = false;
        let fenceChar = '';
        return String(markdown || '').split('\n').map((line) => {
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
                return line;
            }
            if (inFence) return line;
            return line.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\s+align="[^"]*"\)/g, '![$1]($2)');
        }).join('\n');
    }

    resolveAndRenderPost() {
        const loadingEl = document.getElementById('post-loading');
        const layoutEl = document.getElementById('post-layout');

        const params = new URLSearchParams(window.location.search);
        const slug = params.get('slug');
        const id = params.get('id');

        if (!slug && !id) {
            window.location.replace('blog.html');
            return;
        }

        if (this.loadError) {
            this.showError(
                'Unable to Load Article',
                'A network error prevented loading this article. Please check your connection and try again.',
                true
            );
            return;
        }

        if (this.allPosts.length === 0) {
            this.showError('Post Not Found', "The article you're looking for doesn't exist or could not be loaded.");
            return;
        }

        if (slug) {
            this.currentPost = this.allPosts.find(p => p.slug === slug);
        } else {
            this.currentPost = this.allPosts.find(p => p.id === id);
        }

        if (!this.currentPost) {
            this.showError('Post Not Found', "The article you're looking for doesn't exist or has been moved.");
            return;
        }

        this.renderPost();
        if (loadingEl) loadingEl.style.display = 'none';
        if (layoutEl) layoutEl.style.display = 'grid';
    }

    updateMetaTags(post) {
        const fullTitle = `${post.title} - Mahbub Bello`;
        const description = post.brief || `Read "${post.title}" on Mahbub Bello's blog.`;
        const canonicalUrl = `https://mahbubbello.com/${post.url}`;

        document.title = fullTitle;
        const setMeta = (id, content) => {
            const el = document.getElementById(id);
            if (el) el.setAttribute('content', content);
        };
        setMeta('post-description', description);
        setMeta('og-title', fullTitle);
        setMeta('og-description', description);
        setMeta('twitter-title', fullTitle);
        setMeta('twitter-description', description);

        const canonical = document.getElementById('canonical-url');
        if (canonical) canonical.setAttribute('href', canonicalUrl);
    }

    renderPost() {
        const post = this.currentPost;
        this.updateMetaTags(post);

        const titleEl = document.getElementById('article-title');
        const dateEl = document.getElementById('post-date');
        const readTimeEl = document.getElementById('post-read-time');
        const excerptEl = document.getElementById('post-excerpt');
        const tagsEl = document.getElementById('post-tags');
        const bodyEl = document.getElementById('post-body');

        if (titleEl) titleEl.textContent = post.title;
        if (dateEl) {
            dateEl.textContent = window.SiteUtils.formatDate(post.dateAdded, {
                year: 'numeric', month: 'long', day: 'numeric'
            });
        }
        if (readTimeEl) readTimeEl.textContent = `${post.readTime} min read`;
        if (excerptEl) {
            excerptEl.textContent = post.brief;
            excerptEl.style.display = post.brief ? 'block' : 'none';
        }
        if (tagsEl) {
            tagsEl.innerHTML = post.tags.map(t => `<span class="tag-pill">${this.escapeHtml(t)}</span>`).join('');
        }

        if (bodyEl) {
            const cleanMarkdown = this.stripHashnodeImageAlign(post.content || '');
            if (typeof marked !== 'undefined' && typeof DOMPurify !== 'undefined') {
                const rawHtml = marked.parse(cleanMarkdown);
                bodyEl.innerHTML = DOMPurify.sanitize(rawHtml);
            } else {
                const fallback = document.createElement('pre');
                fallback.className = 'post-plain-fallback';
                fallback.textContent = cleanMarkdown;
                bodyEl.innerHTML = '';
                bodyEl.appendChild(fallback);
            }

            if (typeof Prism !== 'undefined') {
                Prism.highlightAllUnder(bodyEl);
            }
            this.enhanceCodeBlocks(bodyEl);
            this.buildTOC(bodyEl);
        }

        this.setupShareLinks(post);
        this.renderPrevNextAndRelated(post);
    }

    enhanceCodeBlocks(container) {
        container.querySelectorAll('pre').forEach(pre => {
            if (pre.parentElement && pre.parentElement.classList.contains('code-block-wrap')) return;
            const wrapper = document.createElement('div');
            wrapper.className = 'code-block-wrap';
            pre.parentNode.insertBefore(wrapper, pre);
            wrapper.appendChild(pre);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'copy-code-btn';
            btn.textContent = 'Copy';
            btn.addEventListener('click', async () => {
                const text = pre.innerText;
                try {
                    await navigator.clipboard.writeText(text);
                    btn.textContent = 'Copied!';
                    setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
                } catch {
                    btn.textContent = 'Failed';
                }
            });
            wrapper.appendChild(btn);
        });
    }

    buildTOC(container) {
        const tocEl = document.getElementById('post-toc');
        const tocList = document.getElementById('toc-list');
        const layoutEl = document.getElementById('post-layout');
        if (!tocEl || !tocList || !layoutEl) return;

        const headings = Array.from(container.querySelectorAll('h2, h3'));
        if (headings.length < 2) {
            tocEl.style.display = 'none';
            layoutEl.classList.remove('has-toc');
            return;
        }

        tocList.innerHTML = '';
        headings.forEach((h, idx) => {
            if (!h.id) {
                h.id = `section-${idx}-${h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;
            }
            const li = document.createElement('li');
            li.className = h.tagName === 'H3' ? 'toc-h3' : 'toc-h2';
            const a = document.createElement('a');
            a.href = `#${h.id}`;
            a.textContent = h.textContent;
            li.appendChild(a);
            tocList.appendChild(li);
        });

        tocEl.style.display = 'block';
        layoutEl.classList.add('has-toc');
    }

    setupShareLinks(post) {
        const url = window.location.href;
        const tw = document.getElementById('share-twitter');
        const li = document.getElementById('share-linkedin');
        const copyBtn = document.getElementById('copy-link');

        if (tw) {
            tw.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(url)}`;
        }
        if (li) {
            li.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
        }
        if (copyBtn) {
            copyBtn.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(url);
                    copyBtn.textContent = 'Copied!';
                    setTimeout(() => { copyBtn.textContent = 'Copy Link'; }, 1500);
                } catch {
                    copyBtn.textContent = 'Copy Link';
                }
            });
        }
    }

    renderPrevNextAndRelated(post) {
        const idx = this.allPosts.findIndex(p => p.id === post.id);
        const prevNextEl = document.getElementById('post-prev-next');
        if (prevNextEl && idx !== -1) {
            const newer = idx > 0 ? this.allPosts[idx - 1] : null;
            const older = idx < this.allPosts.length - 1 ? this.allPosts[idx + 1] : null;
            let html = '';
            if (newer) {
                html += `<a class="prev-next-card" href="${newer.url}"><span class="prev-next-label">← Newer Article</span><span class="prev-next-title">${this.escapeHtml(newer.title)}</span></a>`;
            }
            if (older) {
                html += `<a class="prev-next-card" href="${older.url}"><span class="prev-next-label">Older Article →</span><span class="prev-next-title">${this.escapeHtml(older.title)}</span></a>`;
            }
            prevNextEl.innerHTML = html;
        }

        const relatedEl = document.getElementById('related-posts');
        if (relatedEl) {
            const related = this.allPosts
                .filter(p => p.id !== post.id && p.tags.some(t => post.tags.includes(t)))
                .slice(0, 2);
            if (related.length > 0) {
                relatedEl.innerHTML = `
                    <h3>Related Articles</h3>
                    <div class="related-grid">
                        ${related.map(r => `
                            <a class="prev-next-card" href="${r.url}">
                                <span class="prev-next-label">${r.readTime} min read</span>
                                <span class="prev-next-title">${this.escapeHtml(r.title)}</span>
                            </a>
                        `).join('')}
                    </div>
                `;
                relatedEl.style.display = 'block';
            }
        }
    }

    escapeHtml(str) {
        return window.SiteUtils.escapeHtml(str);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.postViewer = new PostViewer();
});

