// Post Viewer System
class PostViewer {
    constructor() {
        this.storageKey = 'mahbub-blog-posts';
        this.posts = [];
        this.currentPost = null;
        this.postId = this.getPostIdFromURL();

        this.init();
    }

    init() {
        this.loadPosts();
        this.loadPost();
        this.setupEventListeners();
    }

    getPostIdFromURL() {
        const urlParams = new URLSearchParams(window.location.search);
        return urlParams.get('id');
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

    async loadPost() {
        if (!this.postId) {
            this.showError('No post ID provided');
            return;
        }

        // First try to find in native posts
        const post = this.posts.find(p => p.id === this.postId);

        if (post) {
            if (post.status !== 'published') {
                this.showError('Post is not published');
                return;
            }
            this.currentPost = post;
            this.renderPost();
            return;
        }

        // If not found in native posts, try loading from local JSON
        await this.loadFromLocalJSON();
    }

    async loadFromLocalJSON() {
        try {
            // Show loading state
            document.getElementById('post-loading').style.display = 'block';
            document.getElementById('post-error').style.display = 'none';
            document.getElementById('post-content').style.display = 'none';

            // Fetch the local JSON file
            const response = await fetch('./articles.json');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            const hashnodePost = data.posts.find(post =>
                post._id === this.postId ||
                post.cuid === this.postId ||
                post.id === this.postId
            );

            if (hashnodePost) {
                // Transform Hashnode post to our format
                this.currentPost = {
                    id: hashnodePost._id || hashnodePost.cuid,
                    title: hashnodePost.title,
                    content: hashnodePost.contentMarkdown || hashnodePost.content,
                    excerpt: hashnodePost.brief || this.extractBrief(hashnodePost.contentMarkdown),
                    created: hashnodePost.dateAdded || hashnodePost.createdAt,
                    readTime: hashnodePost.readTime || this.calculateReadTime(hashnodePost.contentMarkdown),
                    coverImage: hashnodePost.coverImage,
                    tags: this.extractTags(hashnodePost.tags),
                    views: hashnodePost.views || 0,
                    isExternal: true,
                    source: 'hashnode',
                    slug: hashnodePost.slug,
                    category: 'Technology', // Default category for external posts
                    status: 'published'
                };

                this.renderPost();
            } else {
                this.showError('Post not found');
            }

        } catch (error) {
            console.error('Error loading from local JSON:', error);
            this.showError('Failed to load post');
        }
    }

    extractBrief(content) {
        if (!content) return 'No description available.';

        // Remove markdown formatting and get first 150 characters
        const plainText = content
            .replace(/[#*`_~\[\]()]/g, '') // Remove markdown symbols
            .replace(/\n+/g, ' ') // Replace newlines with spaces
            .trim();

        return plainText.length > 150
            ? plainText.substring(0, 150) + '...'
            : plainText;
    }

    extractTags(tags) {
        if (!tags || !Array.isArray(tags)) return [];

        // Handle both string tags and object tags
        return tags.map(tag => {
            if (typeof tag === 'string') return tag;
            if (tag && tag.name) return tag.name;
            return 'Tag';
        }).slice(0, 5); // Limit to 5 tags
    }

    calculateReadTime(content) {
        if (!content) return 1;

        const wordsPerMinute = 200;
        const wordCount = content.split(/\s+/).length;
        const readTime = Math.ceil(wordCount / wordsPerMinute);

        return Math.max(1, readTime);
    }

    showError(message) {
        document.getElementById('post-loading').style.display = 'none';
        document.getElementById('post-error').style.display = 'block';
        document.getElementById('post-content').style.display = 'none';

        // Update error message if needed
        const errorDiv = document.getElementById('post-error');
        if (message !== 'Post not found') {
            errorDiv.querySelector('h2').textContent = 'Error';
            errorDiv.querySelector('p').textContent = message;
        }
    }

    renderPost() {
        const post = this.currentPost;

        // Hide loading, show content
        document.getElementById('post-loading').style.display = 'none';
        document.getElementById('post-error').style.display = 'none';
        document.getElementById('post-content').style.display = 'block';

        // Update page title and meta tags
        this.updatePageMeta(post);

        // Render post content
        document.getElementById('article-title').textContent = post.title;
        document.getElementById('post-date').textContent = this.formatDate(post.created);
        document.getElementById('post-read-time').textContent = `${post.readTime} min read`;
        document.getElementById('post-category').textContent = post.category;

        // Render excerpt if available
        const excerptElement = document.getElementById('post-excerpt');
        if (post.excerpt) {
            excerptElement.textContent = post.excerpt;
            excerptElement.style.display = 'block';
        } else {
            excerptElement.style.display = 'none';
        }

        // Render markdown content
        this.renderMarkdown(post.content);

        // Render tags
        this.renderTags(post.tags);

        // Setup sharing
        this.setupSharing(post);

        // Setup edit link
        this.setupEditLink(post);

        console.log('✅ Post rendered successfully:', post.title);
    }

    updatePageMeta(post) {
        // Update title
        document.title = `${post.title} - Mahbub Bello`;
        document.getElementById('post-title').setAttribute('content', `${post.title} - Mahbub Bello`);

        // Update description
        const description = post.excerpt || `Blog post: ${post.title}`;
        document.getElementById('post-description').setAttribute('content', description);

        // Update keywords
        const keywords = ['Blog', 'Mahbub Bello', ...post.tags].join(', ');
        document.getElementById('post-keywords').setAttribute('content', keywords);

        // Update Open Graph tags
        const currentURL = window.location.href;
        document.getElementById('og-url').setAttribute('content', currentURL);
        document.getElementById('og-title').setAttribute('content', post.title);
        document.getElementById('og-description').setAttribute('content', description);

        // Update Twitter tags
        document.getElementById('twitter-url').setAttribute('content', currentURL);
        document.getElementById('twitter-title').setAttribute('content', post.title);
        document.getElementById('twitter-description').setAttribute('content', description);
    }

    renderMarkdown(content) {
        try {
            // Configure marked for better rendering
            marked.setOptions({
                breaks: true,
                gfm: true,
                highlight: function(code, lang) {
                    if (lang && Prism.languages[lang]) {
                        return Prism.highlight(code, Prism.languages[lang], lang);
                    }
                    return code;
                }
            });

            const html = marked.parse(content);
            const cleanHTML = DOMPurify.sanitize(html);
            document.getElementById('post-body').innerHTML = cleanHTML;

            // Highlight code blocks
            if (typeof Prism !== 'undefined') {
                Prism.highlightAll();
            }

        } catch (error) {
            console.error('Error rendering markdown:', error);
            document.getElementById('post-body').innerHTML = '<p>Error rendering post content.</p>';
        }
    }

    renderTags(tags) {
        const tagsContainer = document.getElementById('post-tags');

        if (!tags || tags.length === 0) {
            tagsContainer.style.display = 'none';
            return;
        }

        const tagsHTML = tags.map(tag =>
            `<span class="blog-tag">${tag}</span>`
        ).join('');

        tagsContainer.innerHTML = tagsHTML;
        tagsContainer.style.display = 'block';
    }

    setupSharing(post) {
        const currentURL = window.location.href;
        const title = encodeURIComponent(post.title);
        const text = encodeURIComponent(`Check out this blog post: ${post.title}`);

        // Twitter share
        const twitterURL = `https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(currentURL)}`;
        document.getElementById('share-twitter').href = twitterURL;

        // LinkedIn share
        const linkedinURL = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(currentURL)}`;
        document.getElementById('share-linkedin').href = linkedinURL;

        // Copy link functionality
        document.getElementById('copy-link').addEventListener('click', () => {
            navigator.clipboard.writeText(currentURL).then(() => {
                const btn = document.getElementById('copy-link');
                const originalText = btn.textContent;
                btn.textContent = 'Copied!';
                setTimeout(() => {
                    btn.textContent = originalText;
                }, 2000);
            }).catch(err => {
                console.error('Failed to copy link:', err);
                alert('Failed to copy link to clipboard');
            });
        });
    }

    setupEditLink(post) {
        const editLink = document.getElementById('edit-post');
        editLink.href = `blog-editor.html?edit=${post.id}`;
    }

    setupEventListeners() {
        // Handle browser back/forward
        window.addEventListener('popstate', () => {
            this.postId = this.getPostIdFromURL();
            this.loadPost();
        });

        // Handle keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            // Esc key to go back to blog
            if (e.key === 'Escape') {
                window.location.href = 'blog.html';
            }

            // Ctrl/Cmd + E to edit post
            if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
                e.preventDefault();
                if (this.currentPost) {
                    window.location.href = `blog-editor.html?edit=${this.currentPost.id}`;
                }
            }
        });
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }
}

// Initialize post viewer when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    if (window.location.pathname.includes('post.html')) {
        new PostViewer();
    }
});
