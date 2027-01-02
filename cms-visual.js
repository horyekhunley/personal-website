(() => {
    const byId = id => document.getElementById(id);
    const source = byId('cms-content');
    const host = byId('cms-visual-editor');
    const error = byId('cms-editor-error');
    const dialog = byId('cms-preview-dialog');
    const frame = byId('cms-preview-frame');
    let editor = null;
    let original = '';
    let baseline = '';
    let authHandler = { getToken: () => '', onAuthExpired: () => {}, onStatus: () => {} };
    const MAX_IMAGE_BYTES = 5_000_000;
    const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
    const isHtml = text => /^\s*<(?:p|div|h[1-6]|article|pre|blockquote|ul|ol|table|img)\b/i.test(text);
    const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function showError(message) {
        error.textContent = message;
        error.hidden = !message;
    }
    function setAuthHandler(handler) {
        if (handler && typeof handler === 'object') {
            authHandler = { ...authHandler, ...handler };
        }
    }
    async function uploadImageBlob(blob, callback) {
        const apiBase = (window.CMS_API_BASE || '').replace(/\/$/, '');
        const token = authHandler.getToken();
        if (!apiBase) {
            showError('CMS API URL is not configured.');
            return;
        }
        if (!token) {
            showError('Sign in before uploading images.');
            return;
        }
        const type = (blob?.type || '').toLowerCase();
        if (!ALLOWED_IMAGE_TYPES.has(type)) {
            showError('Only PNG, JPEG, WebP, and GIF images can be uploaded.');
            return;
        }
        if (blob.size > MAX_IMAGE_BYTES) {
            showError('Images must be 5 MB or smaller.');
            return;
        }
        const defaultAlt = (blob.name || '').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'Image';
        showError('');
        authHandler.onStatus('Uploading image…');
        try {
            const response = await fetch(`${apiBase}/api/images`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': type
                },
                body: blob
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                if (response.status === 401) {
                    authHandler.onAuthExpired(data.error || 'Your CMS session expired. Sign in again.');
                }
                throw new Error(data.error || `Image upload failed (${response.status}).`);
            }
            if (!data.url) throw new Error('Image upload did not return a URL.');
            const altInput = window.prompt('Alt text for this image (optional):', defaultAlt);
            const altText = (altInput === null ? defaultAlt : altInput).trim() || 'Image';
            callback(data.url, altText);
            authHandler.onStatus('Image uploaded.');
        } catch (err) {
            showError(err.message || 'Image upload failed.');
            authHandler.onStatus(err.message || 'Image upload failed.', true);
        }
    }
    try {
        if (!window.toastui?.Editor) throw new Error('Editor unavailable');
        editor = new toastui.Editor({
            el: host, height: '440px', initialEditType: 'wysiwyg',
            previewStyle: 'vertical', usageStatistics: false,
            placeholder: 'Start writing your article…',
            hooks: {
                addImageBlobHook: (blob, callback) => {
                    uploadImageBlob(blob, callback);
                    return false;
                }
            }
        });
        source.hidden = true;
        host.hidden = false;
    } catch (_) {
        host.hidden = true;
        showError('Visual editor could not load. You can still write in Markdown below.');
    }
    function setContent(value) {
        original = value || '';
        source.value = original;
        showError(editor ? '' : 'Visual editor could not load. You can still write in Markdown below.');
        if (editor) {
            if (isHtml(original)) editor.setHTML(original);
            else editor.setMarkdown(original);
            baseline = editor.getMarkdown();
        }
    }
    function getContent() {
        if (!editor) return source.value;
        const markdown = editor.getMarkdown();
        if (markdown === baseline) return original;
        if (isHtml(original)) return editor.getHTML();
        return markdown;
    }
    function hasContent() {
        const value = getContent().trim();
        const plain = value.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, '').trim();
        if (plain || /<img\b|!\[/i.test(value)) {
            showError(editor ? '' : 'Visual editor could not load. You can still write in Markdown below.');
            return true;
        }
        showError('Write some article content before saving.');
        host.scrollIntoView({ block: 'center' });
        return false;
    }
    function preview() {
        if (!window.DOMPurify) {
            showError('Preview could not load safely. Check your connection and reload.');
            return;
        }
        const content = getContent();
        let html;
        if (window.marked) html = marked.parse(content);
        else if (editor) html = editor.getHTML();
        else html = '<pre>' + escape(content) + '</pre>';
        const clean = DOMPurify.sanitize(html);
        const base = new URL('.', location.href).href;
        const title = byId('cms-title').value.trim() || 'Untitled post';
        const summary = byId('cms-brief').value.trim();
        const tags = byId('cms-tags').value.split(',').map(t => t.trim()).filter(Boolean);
        const theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        frame.srcdoc = `<!doctype html><html lang="en" data-theme="${theme}"><head>
          <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
          <link rel="stylesheet" href="${escape(base)}styles.css"><link rel="stylesheet" href="${escape(base)}post.css">
          <style>body{padding:1.5rem}.post-article{max-width:780px;margin:auto}a{pointer-events:none}</style></head>
          <body><article class="post-article"><header class="post-header"><h1 class="post-title">${escape(title)}</h1>
          <p class="post-excerpt">${escape(summary)}</p><div class="blog-post-tags">${tags.map(t => '<span class="tag">' + escape(t) + '</span>').join(' ')}</div>
          </header><div class="post-body">${clean}</div></article></body></html>`;
        dialog.showModal();
    }
    byId('cms-preview').addEventListener('click', preview);
    byId('cms-preview-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { frame.srcdoc = ''; });
    window.CMSVisual = { setContent, getContent, hasContent, setAuthHandler };
})();
