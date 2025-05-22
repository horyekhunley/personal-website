// Hashnode Blog Integration
class HashnodeBlogFetcher {
    constructor(username = 'mahbubbello') {
        this.username = username;
        this.apiEndpoint = 'https://gql.hashnode.com';
        this.cache = new Map();
        this.cacheExpiry = 5 * 60 * 1000; // 5 minutes
    }

    // GraphQL query to fetch user's blog posts
    getPostsQuery(first = 10) {
        return `
            query GetUserPosts($username: String!, $first: Int!) {
                user(username: $username) {
                    id
                    name
                    username
                    profilePicture
                    publication {
                        id
                        title
                        displayTitle
                        descriptionSEO
                        url
                        posts(first: $first) {
                            edges {
                                node {
                                    id
                                    title
                                    brief
                                    slug
                                    url
                                    publishedAt
                                    updatedAt
                                    readTimeInMinutes
                                    views
                                    reactionCount
                                    responseCount
                                    coverImage {
                                        url
                                    }
                                    tags {
                                        id
                                        name
                                        slug
                                    }
                                    author {
                                        name
                                        username
                                        profilePicture
                                    }
                                }
                            }
                            pageInfo {
                                hasNextPage
                                endCursor
                            }
                        }
                    }
                }
            }
        `;
    }

    // Fetch posts from Hashnode API
    async fetchPosts(first = 10) {
        const cacheKey = `posts_${this.username}_${first}`;
        
        // Check cache first
        if (this.cache.has(cacheKey)) {
            const cached = this.cache.get(cacheKey);
            if (Date.now() - cached.timestamp < this.cacheExpiry) {
                return cached.data;
            }
        }

        try {
            const response = await fetch(this.apiEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    query: this.getPostsQuery(first),
                    variables: {
                        username: this.username,
                        first: first
                    }
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const result = await response.json();
            
            if (result.errors) {
                throw new Error(result.errors[0].message);
            }

            const posts = result.data?.user?.publication?.posts?.edges || [];
            
            // Cache the result
            this.cache.set(cacheKey, {
                data: posts,
                timestamp: Date.now()
            });

            return posts;
        } catch (error) {
            console.error('Error fetching Hashnode posts:', error);
            throw error;
        }
    }

    // Format date for display
    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    // Create HTML for a single blog post
    createPostHTML(post) {
        const { node } = post;
        const formattedDate = this.formatDate(node.publishedAt);
        const readTime = node.readTimeInMinutes || 'Quick read';
        
        const tagsHTML = node.tags.map(tag => 
            `<a href="https://hashnode.com/n/${tag.slug}" class="blog-tag" target="_blank" rel="noopener noreferrer">${tag.name}</a>`
        ).join('');

        return `
            <article class="blog-post-dynamic">
                <h2><a href="${node.url}" target="_blank" rel="noopener noreferrer">${node.title}</a></h2>
                
                <div class="blog-post-meta">
                    <span class="blog-post-date">
                        📅 ${formattedDate}
                    </span>
                    <span class="blog-post-read-time">
                        ⏱️ ${readTime} min read
                    </span>
                </div>

                <p class="blog-post-brief">${node.brief}</p>

                ${node.tags.length > 0 ? `<div class="blog-post-tags">${tagsHTML}</div>` : ''}

                <div class="blog-post-actions">
                    <a href="${node.url}" class="blog-read-more" target="_blank" rel="noopener noreferrer">
                        Read full article →
                    </a>
                    <div class="blog-post-stats">
                        ${node.views ? `<span class="blog-stat">👁️ ${node.views}</span>` : ''}
                        ${node.reactionCount ? `<span class="blog-stat">❤️ ${node.reactionCount}</span>` : ''}
                        ${node.responseCount ? `<span class="blog-stat">💬 ${node.responseCount}</span>` : ''}
                    </div>
                </div>
            </article>
        `;
    }

    // Render posts to the DOM
    async renderPosts(containerId = 'blog-posts', loadingId = 'blog-loading', errorId = 'blog-error', fallbackId = 'blog-fallback') {
        const container = document.getElementById(containerId);
        const loading = document.getElementById(loadingId);
        const error = document.getElementById(errorId);
        const fallback = document.getElementById(fallbackId);

        if (!container) {
            console.error('Blog posts container not found');
            return;
        }

        try {
            // Show loading state
            if (loading) loading.style.display = 'block';
            if (error) error.style.display = 'none';
            if (fallback) fallback.style.display = 'none';
            container.style.display = 'none';

            const posts = await this.fetchPosts(6); // Fetch 6 most recent posts

            if (posts.length === 0) {
                throw new Error('No posts found');
            }

            // Generate HTML for all posts
            const postsHTML = posts.map(post => this.createPostHTML(post)).join('');
            container.innerHTML = postsHTML;

            // Show posts, hide loading
            if (loading) loading.style.display = 'none';
            container.style.display = 'block';

            console.log(`✅ Successfully loaded ${posts.length} blog posts from Hashnode`);

        } catch (err) {
            console.error('Failed to load blog posts:', err);
            
            // Show error state
            if (loading) loading.style.display = 'none';
            if (error) error.style.display = 'block';
            
            // Fallback to static content after a delay
            setTimeout(() => {
                if (error) error.style.display = 'none';
                if (fallback) fallback.style.display = 'block';
            }, 3000);
        }
    }
}

// Initialize and load blog posts when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    // Only run on blog page
    if (window.location.pathname.includes('blog.html') || document.getElementById('blog-posts')) {
        const blogFetcher = new HashnodeBlogFetcher('mahbubbello');
        blogFetcher.renderPosts();
    }
});

// Export for potential use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HashnodeBlogFetcher;
}
