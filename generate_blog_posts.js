#!/usr/bin/env node
/**
 * Hashnode Blog Posts Generator (Node.js)
 * Fetches blog posts from Hashnode API and generates static HTML files.
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

class HashnodeBlogGenerator {
    constructor(username = 'mahbubbello') {
        this.username = username;
        this.apiEndpoint = 'https://gql.hashnode.com';
        this.outputDir = 'generated_posts';
    }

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

    async fetchPosts(first = 10) {
        return new Promise((resolve, reject) => {
            const postData = JSON.stringify({
                query: this.getPostsQuery(first),
                variables: {
                    username: this.username,
                    first: first
                }
            });

            const options = {
                hostname: 'gql.hashnode.com',
                port: 443,
                path: '/',
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(postData)
                }
            };

            const req = https.request(options, (res) => {
                let data = '';

                res.on('data', (chunk) => {
                    data += chunk;
                });

                res.on('end', () => {
                    try {
                        const result = JSON.parse(data);
                        
                        if (result.errors) {
                            reject(new Error(result.errors[0].message));
                            return;
                        }

                        const posts = result.data?.user?.publication?.posts?.edges || [];
                        resolve(posts);
                    } catch (error) {
                        reject(error);
                    }
                });
            });

            req.on('error', (error) => {
                reject(error);
            });

            req.write(postData);
            req.end();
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

    generatePostHTML(post) {
        const formattedDate = this.formatDate(post.publishedAt);
        const readTime = post.readTimeInMinutes || 'Quick read';
        
        const tagsHTML = post.tags.map(tag => 
            `<a href="https://hashnode.com/n/${tag.slug}" class="blog-tag" target="_blank" rel="noopener noreferrer">${tag.name}</a>`
        ).join('');

        const stats = [];
        if (post.views) stats.push(`<span class="blog-stat">👁️ ${post.views}</span>`);
        if (post.reactionCount) stats.push(`<span class="blog-stat">❤️ ${post.reactionCount}</span>`);
        if (post.responseCount) stats.push(`<span class="blog-stat">💬 ${post.responseCount}</span>`);
        
        const statsHTML = stats.length > 0 ? `<div class="blog-post-stats">${stats.join('')}</div>` : '';

        return `
        <article class="blog-post-dynamic">
            <h2><a href="${post.url}" target="_blank" rel="noopener noreferrer">${post.title}</a></h2>
            
            <div class="blog-post-meta">
                <span class="blog-post-date">📅 ${formattedDate}</span>
                <span class="blog-post-read-time">⏱️ ${readTime} min read</span>
            </div>

            <p class="blog-post-brief">${post.brief}</p>

            ${post.tags.length > 0 ? `<div class="blog-post-tags">${tagsHTML}</div>` : ''}

            <div class="blog-post-actions">
                <a href="${post.url}" class="blog-read-more" target="_blank" rel="noopener noreferrer">
                    Read full article →
                </a>
                ${statsHTML}
            </div>
        </article>
        `;
    }

    generateBlogHTML(posts) {
        if (!posts || posts.length === 0) {
            return this.getFallbackHTML();
        }

        const postsHTML = posts.map(post => this.generatePostHTML(post.node)).join('');
        return postsHTML;
    }

    getFallbackHTML() {
        return `
        <article class="blog-post">
            <h2>Coming Soon: My First Post</h2>
            <p class="post-meta">Stay tuned for insights on LLM applications and AI platform development.</p>
            <p>I'm currently working on some exciting content about my journey in AI/ML engineering, lessons learned from building data platforms, and practical insights from working with large language models.</p>
        </article>
        
        <div class="blog-placeholder">
            <h3>What to Expect</h3>
            <ul>
                <li>Technical deep-dives into AI/ML projects</li>
                <li>Lessons from building scalable data platforms</li>
                <li>Insights on LLM applications and fine-tuning</li>
                <li>Career reflections and industry observations</li>
                <li>Book reviews and learning resources</li>
            </ul>
        </div>
        `;
    }

    async updateBlogPage(postsHTML) {
        try {
            const blogPath = path.join(__dirname, 'blog.html');
            const content = fs.readFileSync(blogPath, 'utf8');
            
            // Find and replace the blog posts section
            const startMarker = '<!-- Blog posts container -->';
            const endMarker = '<!-- Fallback content -->';
            
            const startIdx = content.indexOf(startMarker);
            const endIdx = content.indexOf(endMarker);
            
            if (startIdx === -1 || endIdx === -1) {
                throw new Error('Could not find blog posts container markers in blog.html');
            }
            
            const newContent = 
                content.substring(0, startIdx) + 
                `${startMarker}\n                <div id="blog-posts" class="blog-posts">\n                    ${postsHTML}\n                </div>\n\n                ${endMarker}` +
                content.substring(endIdx);
            
            fs.writeFileSync(blogPath, newContent, 'utf8');
            console.log('✅ Successfully updated blog.html with latest posts');
            return true;
        } catch (error) {
            console.error('Error updating blog.html:', error.message);
            return false;
        }
    }

    async generateJSONFeed(posts) {
        try {
            if (!fs.existsSync(this.outputDir)) {
                fs.mkdirSync(this.outputDir, { recursive: true });
            }

            const feedData = {
                version: "https://jsonfeed.org/version/1.1",
                title: "Mahbub Bello's Blog",
                home_page_url: "https://mahbubbello.hashnode.dev/",
                feed_url: "blog_feed.json",
                description: "AI, Machine Learning, and Data Science insights",
                author: {
                    name: "Mahbub Oyekunle Bello",
                    url: "https://mahbubbello.hashnode.dev/"
                },
                items: posts.map(post => ({
                    id: post.node.id,
                    url: post.node.url,
                    title: post.node.title,
                    content_text: post.node.brief,
                    date_published: post.node.publishedAt,
                    date_modified: post.node.updatedAt || post.node.publishedAt,
                    tags: post.node.tags.map(tag => tag.name)
                }))
            };

            fs.writeFileSync('blog_feed.json', JSON.stringify(feedData, null, 2), 'utf8');
            console.log('✅ Generated blog_feed.json');
            return true;
        } catch (error) {
            console.error('Error generating JSON feed:', error.message);
            return false;
        }
    }
}

async function main() {
    console.log('🚀 Fetching blog posts from Hashnode...');
    
    const generator = new HashnodeBlogGenerator('mahbubbello');
    
    try {
        const posts = await generator.fetchPosts(10);
        
        if (posts && posts.length > 0) {
            console.log(`📝 Found ${posts.length} blog posts`);
            
            // Generate HTML
            const postsHTML = generator.generateBlogHTML(posts);
            
            // Update blog page
            await generator.updateBlogPage(postsHTML);
            
            // Generate JSON feed
            await generator.generateJSONFeed(posts);
            
            console.log('✅ Blog generation completed successfully!');
        } else {
            console.log('❌ No posts found');
        }
    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

// Run if called directly
if (require.main === module) {
    main();
}

module.exports = HashnodeBlogGenerator;
