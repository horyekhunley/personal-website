(() => {
    const apiBase = (window.CMS_API_BASE || '').replace(/\/$/, '');
    const state = { token: '', posts: [], selectedId: null, originalPost: null, isBusy: false, baseline: '' };
    const byId = (id) => document.getElementById(id);

    const elements = {
        login: byId('cms-login'),
        app: byId('cms-app'),
        loginForm: byId('cms-login-form'),
        password: byId('cms-password'),
        loginMessage: byId('cms-login-message'),
        status: byId('cms-status'),
        list: byId('cms-post-list'),
        search: byId('cms-search'),
        form: byId('cms-post-form'),
        title: byId('cms-title'),
        slug: byId('cms-slug'),
        tags: byId('cms-tags'),
        brief: byId('cms-brief'),
        content: byId('cms-content'),
        featured: byId('cms-featured'),
        editorHeading: byId('cms-editor-heading'),
        postState: byId('cms-post-state'),
        deleteButton: byId('cms-delete'),
        saveDraftButton: byId('cms-save-draft'),
        publishButton: byId('cms-publish'),
        newButton: byId('cms-new'),
        refreshButton: byId('cms-refresh'),
        logoutButton: byId('cms-logout')
    };

    function setBusy(busy) {
        state.isBusy = busy;
        const controls = [
            elements.publishButton,
            elements.saveDraftButton,
            elements.deleteButton,
            elements.newButton,
            elements.refreshButton,
            elements.logoutButton
        ];
        controls.forEach((button) => { if (button) button.disabled = busy; });
    }

    function isDirty() {
        return Boolean(state.token) && snapshot() !== state.baseline;
    }

    function confirmDiscardChanges(actionLabel = 'leave this post') {
        if (state.isBusy) return false;
        if (!isDirty()) return true;
        return window.confirm(`You have unsaved changes. Discard them and ${actionLabel}?`);
    }

    function formatPostDate(value) {
        if (!value) return 'New';
        const parsed = new Date(value);
        if (Number.isNaN(parsed.getTime())) return 'Unknown date';
        return parsed.toLocaleDateString();
    }

    function setStatus(message, isError = false) {
        elements.status.textContent = message;
        elements.status.classList.toggle('error', isError);
    }

    if (window.CMSVisual?.setAuthHandler) {
        window.CMSVisual.setAuthHandler({
            getToken: () => state.token,
            onAuthExpired: (message) => clearSession(message, true),
            onStatus: (message, isError = false) => setStatus(message, isError)
        });
    }

    function setLoginMessage(message, isError = false) {
        elements.loginMessage.textContent = message;
        elements.loginMessage.classList.toggle('error', isError);
    }

    function postId(post) {
        return String(post?._id || post?.cuid || post?.id || '');
    }

    function humanTags(tags) {
        if (!Array.isArray(tags)) return [];
        return tags
            .map((tag) => typeof tag === 'string' ? tag : tag?.name)
            .filter((tag) => tag && !/^[0-9a-f]{24}$/i.test(tag));
    }

    function escapeHtml(value) {
        return String(value || '').replace(/[&<>"']/g, (character) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[character]);
    }

    async function api(path, options = {}) {
        if (!apiBase) throw new Error('CMS_API_BASE is not configured. See CMS_SETUP.md.');
        const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
        if (state.token && !options.skipAuth) headers.Authorization = `Bearer ${state.token}`;
        const response = await fetch(`${apiBase}${path}`, { ...options, headers });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            if (response.status === 401 && !options.skipAuth && state.token) {
                clearSession(data.error || 'Your CMS session expired. Sign in again.', true);
            }
            throw new Error(data.error || `CMS request failed (${response.status}).`);
        }
        return data;
    }

    function openApp() {
        elements.login.hidden = true;
        elements.app.hidden = false;
    }

    function clearSession(message = 'You are signed out.', isError = false) {
        state.token = '';
        state.posts = [];
        state.selectedId = null;
        state.originalPost = null;
        state.baseline = '';
        setBusy(false);
        elements.app.hidden = true;
        elements.login.hidden = false;
        elements.password.value = '';
        setLoginMessage(message, isError);
    }

    function sortPosts(posts) {
        return [...posts].sort((a, b) => {
            const left = new Date(a.dateAdded || a.createdAt || 0).getTime() || 0;
            const right = new Date(b.dateAdded || b.createdAt || 0).getTime() || 0;
            return right - left;
        });
    }

    function upsertLocalPost(post) {
        const id = postId(post);
        if (!id) return;
        const next = state.posts.filter((item) => postId(item) !== id);
        next.push(post);
        state.posts = sortPosts(next);
    }

    async function loadPosts(selectId = state.selectedId) {
        setBusy(true);
        setStatus('Loading posts…');
        try {
            const result = await api('/api/posts');
            state.posts = sortPosts(Array.isArray(result.posts) ? result.posts : []);
            renderPostList();
            if (selectId && state.posts.some((post) => postId(post) === selectId)) {
                selectPost(selectId, true);
            } else if (state.posts.length) {
                selectPost(postId(state.posts[0]), true);
            } else {
                startNewPost(true);
            }
            setStatus(`${state.posts.length} post${state.posts.length === 1 ? '' : 's'} loaded.`);
        } finally {
            setBusy(false);
        }
    }

    function renderPostList() {
        const query = elements.search.value.trim().toLowerCase();
        const visible = state.posts.filter((post) => {
            const haystack = `${post.title || ''} ${post.slug || ''}`.toLowerCase();
            return haystack.includes(query);
        });

        if (!visible.length) {
            elements.list.innerHTML = `<p class="cms-post-empty">${state.posts.length ? 'No matching posts.' : 'No posts yet. Create a new post to get started.'}</p>`;
            return;
        }

        elements.list.innerHTML = visible.map((post) => {
            const id = postId(post);
            const status = post._hasDraft ? (post._cmsStatus === 'published' ? 'Published · draft revision' : 'Draft') : (post._cmsStatus === 'draft' ? 'Draft' : 'Published');
            const date = formatPostDate(post.dateAdded || post.createdAt);
            return `<button class="cms-post-item${id === state.selectedId ? ' active' : ''}" type="button" data-post-id="${escapeHtml(id)}">
                <span class="cms-post-item-title">${escapeHtml(post.title || 'Untitled post')}</span>
                <span class="cms-post-item-meta">${status} · ${escapeHtml(date)}</span>
            </button>`;
        }).join('');

        elements.list.querySelectorAll('[data-post-id]').forEach((button) => {
            button.addEventListener('click', () => {
                if (button.dataset.postId === state.selectedId || confirmDiscardChanges('open another post')) {
                    selectPost(button.dataset.postId, true);
                }
            });
        });
    }

    function selectPost(id, force = false) {
        if (!force && id !== state.selectedId && !confirmDiscardChanges('open another post')) return;
        const post = state.posts.find((item) => postId(item) === id);
        if (!post) return;
        state.selectedId = id;
        state.originalPost = { ...post };
        elements.editorHeading.textContent = post.title || 'Edit post';
        elements.postState.textContent = post._hasDraft ? 'Draft revision saved privately' : post._cmsStatus === 'draft' ? 'Draft · saved in the CMS database' : 'Published · changes publish to the live site';
        elements.title.value = post.title || '';
        elements.slug.value = post.slug || '';
        elements.slug.dataset.edited = post.slug ? 'true' : '';
        elements.tags.value = humanTags(post.tags).join(', ');
        elements.brief.value = post.brief || '';
        window.CMSVisual.setContent(post.contentMarkdown || post.content || '');
        elements.featured.checked = Boolean(post.isPinnedToBlog || post.isFeatured);
        elements.deleteButton.hidden = false;
        elements.publishButton.textContent = post._cmsStatus === 'published' ? 'Publish changes' : 'Publish';
        state.baseline = snapshot();
        renderPostList();
    }

    function startNewPost(force = false) {
        if (!force && !confirmDiscardChanges('start a new post')) return;
        state.selectedId = null;
        state.originalPost = null;
        elements.form.reset();
        window.CMSVisual.setContent('');
        elements.slug.dataset.edited = '';
        elements.editorHeading.textContent = 'Create a post';
        elements.postState.textContent = 'New posts start as drafts.';
        elements.deleteButton.hidden = true;
        elements.publishButton.textContent = 'Publish';
        state.baseline = snapshot();
        renderPostList();
    }

    function makeSlug(title) {
        return title.toLowerCase().trim()
            .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }

    function snapshot() {
        return JSON.stringify([elements.title.value, elements.slug.value, elements.tags.value,
            elements.brief.value, window.CMSVisual.getContent(), elements.featured.checked]);
    }

    function collectPost() {
        const title = elements.title.value.trim();
        const id = state.selectedId || `cms-${crypto.randomUUID()}`;
        const content = window.CMSVisual.getContent().trim();
        const tags = elements.tags.value.split(',').map((tag) => tag.trim()).filter(Boolean);
        const now = new Date().toISOString();
        const base = state.originalPost || {};
        const wordCount = content.split(/\s+/).filter(Boolean).length;
        return {
            ...base,
            _id: base._id || id,
            id: base.id || id,
            title,
            slug: elements.slug.value.trim() || makeSlug(title),
            brief: elements.brief.value.trim(),
            contentMarkdown: content,
            tags,
            dateAdded: base.dateAdded || now,
            createdAt: base.createdAt || base.dateAdded || now,
            updatedAt: now,
            readTime: Math.max(1, Math.ceil(wordCount / 200)),
            isPinnedToBlog: elements.featured.checked,
            isFeatured: elements.featured.checked
        };
    }

    async function savePost(status) {
        if (state.isBusy || !elements.form.reportValidity() || !window.CMSVisual.hasContent()) return;
        const post = collectPost();
        const route = state.selectedId ? `/api/posts/${encodeURIComponent(state.selectedId)}` : '/api/posts';
        const method = state.selectedId ? 'PUT' : 'POST';
        setBusy(true);
        setStatus(status === 'published' ? 'Publishing post…' : 'Saving draft…');
        try {
            const result = await api(route, { method, body: JSON.stringify({ post, status }) });
            const savedPost = result.post || { ...post, _cmsStatus: status };
            const id = postId(savedPost);
            upsertLocalPost(savedPost);
            selectPost(id, true);
            if (status === 'published' && result.commitUrl) {
                setStatus('Published. GitHub Pages is deploying the update.');
            } else {
                setStatus(status === 'published' ? 'Post published.' : 'Draft saved.');
            }
        } finally {
            setBusy(false);
        }
    }

    async function deletePost() {
        if (state.isBusy || !state.selectedId || !window.confirm('Delete this post? Published posts will be removed from the live site.')) return;
        const targetId = state.selectedId;
        setBusy(true);
        setStatus('Deleting post…');
        try {
            await api(`/api/posts/${encodeURIComponent(targetId)}`, { method: 'DELETE' });
            state.posts = state.posts.filter((item) => postId(item) !== targetId);
            if (state.posts.length) {
                selectPost(postId(state.posts[0]), true);
            } else {
                startNewPost(true);
            }
            setStatus('Post deleted.');
        } finally {
            setBusy(false);
        }
    }

    elements.loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (state.isBusy) return;
        const submitButton = elements.loginForm.querySelector('button[type="submit"]');
        if (submitButton) submitButton.disabled = true;
        setLoginMessage('Signing in…');
        try {
            const result = await api('/api/session', {
                method: 'POST',
                skipAuth: true,
                body: JSON.stringify({ password: elements.password.value })
            });
            state.token = result.token;
            elements.password.value = '';
            openApp();
            await loadPosts();
        } catch (error) {
            if (!elements.login.hidden) setLoginMessage(error.message, true);
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    });

    elements.form.addEventListener('submit', async (event) => {
        event.preventDefault();
        try { await savePost('published'); }
        catch (error) { setStatus(error.message, true); }
    });

    elements.saveDraftButton.addEventListener('click', async () => {
        try { await savePost('draft'); }
        catch (error) { setStatus(error.message, true); }
    });

    elements.newButton.addEventListener('click', () => startNewPost());
    elements.refreshButton.addEventListener('click', () => {
        if (!confirmDiscardChanges('refresh posts')) return;
        loadPosts().catch((error) => setStatus(error.message, true));
    });
    elements.logoutButton.addEventListener('click', () => {
        if (!confirmDiscardChanges('sign out')) return;
        clearSession();
    });
    elements.deleteButton.addEventListener('click', () => deletePost().catch((error) => setStatus(error.message, true)));
    elements.search.addEventListener('input', renderPostList);
    elements.title.addEventListener('input', () => {
        if (!elements.slug.dataset.edited) elements.slug.value = makeSlug(elements.title.value);
    });
    elements.slug.addEventListener('input', () => { elements.slug.dataset.edited = elements.slug.value ? 'true' : ''; });
    window.addEventListener('beforeunload', (event) => {
        if (!isDirty()) return;
        event.preventDefault();
        event.returnValue = '';
    });

    if (!apiBase) {
        elements.password.disabled = true;
        elements.loginForm.querySelector('button[type="submit"]').disabled = true;
        setLoginMessage('The CMS API needs its Worker URL. Follow CMS_SETUP.md to configure it.');
    }
})();

