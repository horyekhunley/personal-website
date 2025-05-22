// Local Blog System - Uses articles.json instead of Hashnode API
class LocalBlogSystem {
    constructor() {
        this.posts = [];
        this.isLoading = false;
        this.error = null;
        this.init();
    }

    async init() {
        await this.loadPosts();
        this.renderBlogPosts();
    }

    async loadPosts() {
        try {
            this.isLoading = true;
            this.showLoadingState();
            
            // Fetch the local JSON file
            const response = await fetch('./articles.json');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            this.posts = this.transformHashnodePosts(data.posts);
            this.error = null;
            
        } catch (error) {
            console.error('Error loading blog posts:', error);
            this.error = error.message;
            this.showErrorState();
        } finally {
            this.isLoading = false;
        }
    }

    transformHashnodePosts(hashnodePosts) {
        return hashnodePosts.map(post => ({
            id: post._id || post.cuid,
            title: post.title,
            brief: post.brief || this.extractBrief(post.contentMarkdown),
            content: post.contentMarkdown || post.content,
            coverImage: post.coverImage,
            dateAdded: post.dateAdded || post.createdAt,
            readTime: post.readTime || this.calculateReadTime(post.contentMarkdown || post.content),
            slug: post.slug,
            tags: post.tags || [],
            views: post.views || 0,
            url: `post.html?id=${post._id || post.cuid}`,
            isExternal: true,
            source: 'hashnode'
        }));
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

    calculateReadTime(content) {
        if (!content) return 1;
        
        const wordsPerMinute = 200;
        const wordCount = content.split(/\s+/).length;
        const readTime = Math.ceil(wordCount / wordsPerMinute);
        
        return Math.max(1, readTime);
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    showLoadingState() {
        const blogContainer = document.getElementById('blog-posts');
        if (blogContainer) {
            blogContainer.innerHTML = `
                <div class="loading-state">
                    <div class="loading-spinner"></div>
                    <p>Loading blog posts...</p>
                </div>
            `;
        }
    }

    showErrorState() {
        const blogContainer = document.getElementById('blog-posts');
        if (blogContainer) {
            blogContainer.innerHTML = `
                <div class="error-state">
                    <h3>Unable to load blog posts</h3>
                    <p>There was an error loading the blog posts: ${this.error}</p>
                    <button onclick="localBlogSystem.loadPosts()" class="btn btn-primary">Try Again</button>
                </div>
            `;
        }
    }

    renderBlogPosts() {
        const blogContainer = document.getElementById('blog-posts');
        if (!blogContainer) return;

        // Check for native posts first
        const blogManager = new BlogManager();
        const nativePosts = blogManager.posts || [];

        let allPosts = [...nativePosts];

        // Add external posts if no native posts exist
        if (nativePosts.length === 0) {
            allPosts = [...this.posts];
        }

        if (allPosts.length === 0) {
            blogContainer.innerHTML = `
                <div class="empty-state">
                    <h3>No blog posts yet</h3>
                    <p>Check back soon for new content, or <a href="blog-editor.html">write your first post</a>!</p>
                </div>
            `;
            return;
        }

        // Sort posts by date (newest first)
        allPosts.sort((a, b) => new Date(b.dateAdded || b.created) - new Date(a.dateAdded || a.created));

        const postsHTML = allPosts.map(post => this.createPostHTML(post)).join('');
        
        blogContainer.innerHTML = `
            <div class="blog-header">
                <h2>Latest Posts</h2>
                <div class="blog-stats">
                    <span>${allPosts.length} post${allPosts.length !== 1 ? 's' : ''}</span>
                    ${nativePosts.length > 0 ? `<span>${nativePosts.length} native</span>` : ''}
                    ${this.posts.length > 0 ? `<span>${this.posts.length} from Hashnode</span>` : ''}
                </div>
            </div>
            <div class="posts-grid">
                ${postsHTML}
            </div>
        `;
    }

    createPostHTML(post) {
        const isNative = !post.isExternal;
        const sourceLabel = isNative ? 'Native' : 'Hashnode';
        const sourceClass = isNative ? 'source-native' : 'source-external';
        
        return `
            <article class="blog-post-card">
                ${post.coverImage ? `
                    <div class="post-image">
                        <img src="${post.coverImage}" alt="${post.title}" loading="lazy">
                    </div>
                ` : ''}
                
                <div class="post-content">
                    <div class="post-meta">
                        <span class="post-date">${this.formatDate(post.dateAdded || post.created)}</span>
                        <span class="post-source ${sourceClass}">${sourceLabel}</span>
                        <span class="post-read-time">${post.readTime} min read</span>
                    </div>
                    
                    <h3 class="post-title">
                        <a href="${post.url || `post.html?id=${post.id}`}">${post.title}</a>
                    </h3>
                    
                    <p class="post-excerpt">${post.brief || post.excerpt || 'No description available.'}</p>
                    
                    ${post.tags && post.tags.length > 0 ? `
                        <div class="post-tags">
                            ${post.tags.slice(0, 3).map(tag => 
                                `<span class="tag">${typeof tag === 'string' ? tag : tag.name || 'Tag'}</span>`
                            ).join('')}
                        </div>
                    ` : ''}
                    
                    <div class="post-actions">
                        <a href="${post.url || `post.html?id=${post.id}`}" class="read-more-btn">
                            Read More →
                        </a>
                        ${post.views ? `<span class="post-views">${post.views} views</span>` : ''}
                    </div>
                </div>
            </article>
        `;
    }

    // Method to get a specific post by ID
    getPostById(id) {
        return this.posts.find(post => post.id === id || post.cuid === id);
    }

    // Method to search posts
    searchPosts(query) {
        if (!query) return this.posts;
        
        const searchTerm = query.toLowerCase();
        return this.posts.filter(post => 
            post.title.toLowerCase().includes(searchTerm) ||
            post.brief.toLowerCase().includes(searchTerm) ||
            (post.tags && post.tags.some(tag => 
                (typeof tag === 'string' ? tag : tag.name || '').toLowerCase().includes(searchTerm)
            ))
        );
    }

    // Method to get posts by tag
    getPostsByTag(tagName) {
        return this.posts.filter(post => 
            post.tags && post.tags.some(tag => 
                (typeof tag === 'string' ? tag : tag.name || '').toLowerCase() === tagName.toLowerCase()
            )
        );
    }

    // Method to refresh posts
    async refresh() {
        await this.loadPosts();
        this.renderBlogPosts();
    }
}

// Initialize the local blog system when the page loads
let localBlogSystem;

document.addEventListener('DOMContentLoaded', function() {
    // Only initialize on blog page
    if (window.location.pathname.includes('blog.html') || 
        window.location.pathname.endsWith('/blog') ||
        document.getElementById('blog-posts')) {
        localBlogSystem = new LocalBlogSystem();
    }
});

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = LocalBlogSystem;
}
