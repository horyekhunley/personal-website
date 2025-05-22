// Blog Management System
class BlogManager {
    constructor() {
        this.posts = [];
        this.currentPost = null;
        this.editor = null;
        this.storageKey = 'mahbub-blog-posts';
        this.currentView = 'manager';

        this.init();
    }

    init() {
        this.loadPosts();
        this.setupEventListeners();
        this.setupMarkdownEditor();
        this.checkForEditMode();
        this.renderPostsList();
        this.updateStats();
    }

    checkForEditMode() {
        const urlParams = new URLSearchParams(window.location.search);
        const editId = urlParams.get('edit');

        if (editId) {
            const post = this.posts.find(p => p.id === editId);
            if (post) {
                this.currentPost = post;
                this.populateForm(post);
                this.showEditor();
            } else {
                alert('Post not found for editing');
                this.showManager();
            }
        }
    }

    // Local Storage Management
    loadPosts() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            this.posts = stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.error('Error loading posts:', error);
            this.posts = [];
        }
    }

    savePosts() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.posts));
            console.log('✅ Posts saved successfully');
        } catch (error) {
            console.error('Error saving posts:', error);
            alert('Error saving posts. Please try again.');
        }
    }

    // Event Listeners
    setupEventListeners() {
        // Navigation buttons
        document.getElementById('new-post-btn').addEventListener('click', () => this.showNewPost());
        document.getElementById('manage-posts-btn').addEventListener('click', () => this.showManager());
        document.getElementById('preview-btn').addEventListener('click', () => this.showPreview());
        document.getElementById('close-preview-btn').addEventListener('click', () => this.hidePreview());

        // Form buttons
        document.getElementById('save-draft-btn').addEventListener('click', () => this.savePost('draft'));
        document.getElementById('publish-btn').addEventListener('click', () => this.savePost('published'));

        // Form auto-generation
        document.getElementById('post-title').addEventListener('input', (e) => this.generateSlug(e.target.value));

        // Form submission
        document.getElementById('post-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.savePost();
        });
    }

    setupMarkdownEditor() {
        const textarea = document.getElementById('post-content');
        this.editor = new EasyMDE({
            element: textarea,
            spellChecker: false,
            autosave: {
                enabled: true,
                uniqueId: 'blog-post-content',
                delay: 1000,
            },
            toolbar: [
                'bold', 'italic', 'heading', '|',
                'quote', 'unordered-list', 'ordered-list', '|',
                'link', 'image', 'code', 'table', '|',
                'preview', 'side-by-side', 'fullscreen', '|',
                'guide'
            ],
            placeholder: 'Write your post content in Markdown...',
            renderingConfig: {
                singleLineBreaks: false,
                codeSyntaxHighlighting: true,
            }
        });
    }

    // View Management
    showManager() {
        this.currentView = 'manager';
        document.getElementById('post-manager').style.display = 'block';
        document.getElementById('editor-view').style.display = 'none';
        document.getElementById('preview-view').style.display = 'none';

        // Update button visibility
        document.getElementById('preview-btn').style.display = 'none';
        document.getElementById('save-draft-btn').style.display = 'none';
        document.getElementById('publish-btn').style.display = 'none';

        this.renderPostsList();
        this.updateStats();
    }

    showEditor() {
        this.currentView = 'editor';
        document.getElementById('post-manager').style.display = 'none';
        document.getElementById('editor-view').style.display = 'block';
        document.getElementById('preview-view').style.display = 'none';

        // Update button visibility
        document.getElementById('preview-btn').style.display = 'inline-flex';
        document.getElementById('save-draft-btn').style.display = 'inline-flex';
        document.getElementById('publish-btn').style.display = 'inline-flex';
    }

    showPreview() {
        const formData = this.getFormData();
        const previewContent = this.generatePreviewHTML(formData);

        document.getElementById('preview-content').innerHTML = previewContent;
        document.getElementById('preview-view').style.display = 'block';
        document.getElementById('editor-view').style.display = 'none';
    }

    hidePreview() {
        document.getElementById('preview-view').style.display = 'none';
        document.getElementById('editor-view').style.display = 'block';
    }

    showNewPost() {
        this.currentPost = null;
        this.clearForm();
        this.showEditor();
    }

    // Post Management
    createPost(data) {
        const post = {
            id: this.generateId(),
            title: data.title,
            slug: data.slug || this.generateSlug(data.title),
            content: data.content,
            excerpt: data.excerpt,
            tags: data.tags ? data.tags.split(',').map(tag => tag.trim()) : [],
            category: data.category,
            status: data.status || 'draft',
            featured: data.featured || false,
            created: new Date().toISOString(),
            updated: new Date().toISOString(),
            readTime: this.calculateReadTime(data.content)
        };

        this.posts.unshift(post);
        this.savePosts();
        return post;
    }

    updatePost(id, data) {
        const index = this.posts.findIndex(post => post.id === id);
        if (index === -1) return null;

        const post = this.posts[index];
        post.title = data.title;
        post.slug = data.slug || this.generateSlug(data.title);
        post.content = data.content;
        post.excerpt = data.excerpt;
        post.tags = data.tags ? data.tags.split(',').map(tag => tag.trim()) : [];
        post.category = data.category;
        post.status = data.status;
        post.featured = data.featured;
        post.updated = new Date().toISOString();
        post.readTime = this.calculateReadTime(data.content);

        this.savePosts();
        return post;
    }

    deletePost(id) {
        if (!confirm('Are you sure you want to delete this post?')) return false;

        this.posts = this.posts.filter(post => post.id !== id);
        this.savePosts();
        this.renderPostsList();
        this.updateStats();
        return true;
    }

    savePost(status = null) {
        const formData = this.getFormData();

        if (!formData.title.trim()) {
            alert('Please enter a title for your post.');
            return;
        }

        if (!formData.content.trim()) {
            alert('Please enter content for your post.');
            return;
        }

        if (status) {
            formData.status = status;
        }

        let post;
        if (this.currentPost) {
            post = this.updatePost(this.currentPost.id, formData);
        } else {
            post = this.createPost(formData);
        }

        if (post) {
            alert(`Post ${this.currentPost ? 'updated' : 'created'} successfully!`);
            this.showManager();
        }
    }

    editPost(id) {
        const post = this.posts.find(p => p.id === id);
        if (!post) return;

        this.currentPost = post;
        this.populateForm(post);
        this.showEditor();
    }

    // Utility Functions
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    generateSlug(title) {
        return title
            .toLowerCase()
            .replace(/[^a-z0-9 -]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .trim('-');
    }

    calculateReadTime(content) {
        const wordsPerMinute = 200;
        const words = content.trim().split(/\s+/).length;
        return Math.ceil(words / wordsPerMinute);
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    getFormData() {
        return {
            title: document.getElementById('post-title').value,
            slug: document.getElementById('post-slug').value,
            content: this.editor.value(),
            excerpt: document.getElementById('post-excerpt').value,
            tags: document.getElementById('post-tags').value,
            category: document.getElementById('post-category').value,
            status: document.getElementById('post-status').value,
            featured: document.getElementById('post-featured').checked
        };
    }

    clearForm() {
        document.getElementById('post-form').reset();
        this.editor.value('');
        document.getElementById('post-id').value = '';
        document.getElementById('post-created').value = '';
    }

    populateForm(post) {
        document.getElementById('post-title').value = post.title;
        document.getElementById('post-slug').value = post.slug;
        document.getElementById('post-excerpt').value = post.excerpt;
        document.getElementById('post-tags').value = post.tags.join(', ');
        document.getElementById('post-category').value = post.category;
        document.getElementById('post-status').value = post.status;
        document.getElementById('post-featured').checked = post.featured;
        document.getElementById('post-id').value = post.id;
        document.getElementById('post-created').value = post.created;
        this.editor.value(post.content);
    }

    generatePreviewHTML(data) {
        const html = marked.parse(data.content);
        const cleanHTML = DOMPurify.sanitize(html);

        return `
            <article class="blog-post-preview">
                <h1>${data.title}</h1>
                <div class="post-meta">
                    <span>📅 ${this.formatDate(new Date().toISOString())}</span>
                    <span>⏱️ ${this.calculateReadTime(data.content)} min read</span>
                    <span>📂 ${data.category}</span>
                </div>
                ${data.excerpt ? `<p class="post-excerpt"><em>${data.excerpt}</em></p>` : ''}
                <div class="post-content">${cleanHTML}</div>
                ${data.tags ? `<div class="post-tags">${data.tags.split(',').map(tag => `<span class="tag">${tag.trim()}</span>`).join('')}</div>` : ''}
            </article>
        `;
    }

    renderPostsList() {
        const container = document.getElementById('posts-list');

        if (this.posts.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>No posts yet</h3>
                    <p>Create your first blog post to get started!</p>
                    <button class="btn btn-primary" onclick="blogManager.showNewPost()">Create First Post</button>
                </div>
            `;
            return;
        }

        container.innerHTML = this.posts.map(post => this.renderPostItem(post)).join('');
    }

    renderPostItem(post) {
        return `
            <div class="post-item">
                <div class="post-item-header">
                    <h3 class="post-item-title">${post.title}</h3>
                    <span class="post-item-status status-${post.status}">${post.status}</span>
                </div>
                <div class="post-item-meta">
                    <span>📅 ${this.formatDate(post.created)}</span>
                    <span>⏱️ ${post.readTime} min read</span>
                    <span>📂 ${post.category}</span>
                    ${post.tags.length > 0 ? `<span>🏷️ ${post.tags.join(', ')}</span>` : ''}
                </div>
                <p class="post-item-excerpt">${post.excerpt || 'No excerpt available.'}</p>
                <div class="post-item-actions">
                    <button class="btn btn-secondary btn-small" onclick="blogManager.editPost('${post.id}')">Edit</button>
                    <button class="btn btn-danger btn-small" onclick="blogManager.deletePost('${post.id}')">Delete</button>
                    ${post.status === 'published' ? `<button class="btn btn-primary btn-small" onclick="blogManager.viewPost('${post.id}')">View</button>` : ''}
                </div>
            </div>
        `;
    }

    updateStats() {
        const totalPosts = this.posts.length;
        const draftCount = this.posts.filter(post => post.status === 'draft').length;

        document.getElementById('total-posts').textContent = `${totalPosts} post${totalPosts !== 1 ? 's' : ''}`;
        document.getElementById('draft-count').textContent = `${draftCount} draft${draftCount !== 1 ? 's' : ''}`;
    }

    // Export functionality
    exportPosts() {
        const dataStr = JSON.stringify(this.posts, null, 2);
        const dataBlob = new Blob([dataStr], {type: 'application/json'});
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'blog-posts-export.json';
        link.click();
        URL.revokeObjectURL(url);
    }

    // Generate static files
    generateStaticFiles() {
        // This would generate HTML files for each post
        // Implementation depends on your deployment setup
        console.log('Static file generation would happen here');
        alert('Static file generation feature coming soon!');
    }

    // Get published posts for display
    getPublishedPosts() {
        return this.posts
            .filter(post => post.status === 'published')
            .sort((a, b) => new Date(b.created) - new Date(a.created));
    }

    // Generate HTML for blog display
    generateBlogHTML() {
        const publishedPosts = this.getPublishedPosts();

        if (publishedPosts.length === 0) {
            return this.getFallbackHTML();
        }

        return publishedPosts.map(post => this.generatePostHTML(post)).join('');
    }

    generatePostHTML(post) {
        const formattedDate = this.formatDate(post.created);
        const tagsHTML = post.tags.map(tag =>
            `<span class="blog-tag">${tag}</span>`
        ).join('');

        return `
            <article class="blog-post-dynamic">
                <h2><a href="post.html?id=${post.id}">${post.title}</a></h2>

                <div class="blog-post-meta">
                    <span class="blog-post-date">📅 ${formattedDate}</span>
                    <span class="blog-post-read-time">⏱️ ${post.readTime} min read</span>
                    <span class="blog-post-category">📂 ${post.category}</span>
                </div>

                <p class="blog-post-brief">${post.excerpt}</p>

                ${post.tags.length > 0 ? `<div class="blog-post-tags">${tagsHTML}</div>` : ''}

                <div class="blog-post-actions">
                    <a href="post.html?id=${post.id}" class="blog-read-more">
                        Read full article →
                    </a>
                </div>
            </article>
        `;
    }

    getFallbackHTML() {
        return `
            <article class="blog-post">
                <h2>Welcome to My Blog!</h2>
                <p class="post-meta">Start writing your first post using the blog editor.</p>
                <p>I'm excited to share my thoughts on AI, machine learning, data science, and technology. Check back soon for new content!</p>
                <div class="blog-actions">
                    <a href="blog-editor.html" class="blog-read-more">Create Your First Post →</a>
                </div>
            </article>
        `;
    }
}

// Native Blog Display System
class NativeBlogDisplay {
    constructor() {
        this.storageKey = 'mahbub-blog-posts';
        this.posts = [];
        this.loadPosts();
    }

    loadPosts() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            this.posts = stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.error('Error loading posts:', error);
            this.posts = [];
        }
    }

    getPublishedPosts() {
        return this.posts
            .filter(post => post.status === 'published')
            .sort((a, b) => new Date(b.created) - new Date(a.created));
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    generatePostHTML(post) {
        const formattedDate = this.formatDate(post.created);
        const tagsHTML = post.tags.map(tag =>
            `<span class="blog-tag">${tag}</span>`
        ).join('');

        return `
            <article class="blog-post-dynamic">
                <h2><a href="post.html?id=${post.id}">${post.title}</a></h2>

                <div class="blog-post-meta">
                    <span class="blog-post-date">📅 ${formattedDate}</span>
                    <span class="blog-post-read-time">⏱️ ${post.readTime} min read</span>
                    <span class="blog-post-category">📂 ${post.category}</span>
                </div>

                <p class="blog-post-brief">${post.excerpt}</p>

                ${post.tags.length > 0 ? `<div class="blog-post-tags">${tagsHTML}</div>` : ''}

                <div class="blog-post-actions">
                    <a href="post.html?id=${post.id}" class="blog-read-more">
                        Read full article →
                    </a>
                </div>
            </article>
        `;
    }

    renderNativePosts() {
        const container = document.getElementById('blog-posts');
        const loading = document.getElementById('blog-loading');
        const error = document.getElementById('blog-error');
        const fallback = document.getElementById('blog-fallback');

        if (!container) return;

        const publishedPosts = this.getPublishedPosts();

        // Hide loading and error states
        if (loading) loading.style.display = 'none';
        if (error) error.style.display = 'none';

        if (publishedPosts.length === 0) {
            // Show fallback content
            if (fallback) {
                fallback.innerHTML = `
                    <article class="blog-post">
                        <h2>Welcome to My Blog!</h2>
                        <p class="post-meta">Start writing your first post using the blog editor.</p>
                        <p>I'm excited to share my thoughts on AI, machine learning, data science, and technology. Check back soon for new content!</p>
                        <div class="blog-actions" style="margin-top: 1rem;">
                            <a href="blog-editor.html" class="blog-read-more">Create Your First Post →</a>
                        </div>
                    </article>
                `;
                fallback.style.display = 'block';
            }
            container.style.display = 'none';
        } else {
            // Show native posts
            const postsHTML = publishedPosts.map(post => this.generatePostHTML(post)).join('');
            container.innerHTML = postsHTML;
            container.style.display = 'block';
            if (fallback) fallback.style.display = 'none';
        }

        console.log(`✅ Loaded ${publishedPosts.length} native blog posts`);
    }
}

// Initialize the blog manager when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    if (window.location.pathname.includes('blog-editor.html')) {
        window.blogManager = new BlogManager();
    } else if (window.location.pathname.includes('blog.html') || document.getElementById('blog-posts')) {
        // Initialize native blog display
        const nativeBlog = new NativeBlogDisplay();

        // Check if we should show native posts or Hashnode posts
        const showNative = localStorage.getItem('mahbub-blog-posts') &&
                          JSON.parse(localStorage.getItem('mahbub-blog-posts')).some(post => post.status === 'published');

        if (showNative) {
            nativeBlog.renderNativePosts();
        }
        // If no native posts, the existing Hashnode integration will handle it
    }
});
