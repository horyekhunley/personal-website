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
    const isHtml = text => /^\s*<(?:p|div|h[1-6]|article|pre|blockquote|ul|ol|table|img)\b/i.test(text);
    const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function showError(message) {
        error.textContent = message;
        error.hidden = !message;
    }
    try {
        if (!window.toastui?.Editor) throw new Error('Editor unavailable');
        editor = new toastui.Editor({
            el: host, height: '440px', initialEditType: 'wysiwyg',
            previewStyle: 'vertical', usageStatistics: false,
            placeholder: 'Start writing your article…',
            hooks: {
                addImageBlobHook: (_blob, callback) => {
                    const url = window.prompt('Enter a public HTTPS image URL');
                    if (url && /^https:\/\//i.test(url)) callback(url, 'Image');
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
        return markdown === baseline ? original : markdown;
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
        if (editor && content === original && isHtml(original)) html = original;
        else if (editor) html = editor.getHTML();
        else if (window.marked) html = marked.parse(content);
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
    window.CMSVisual = { setContent, getContent, hasContent };
})();
