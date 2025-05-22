#!/usr/bin/env python3
"""
Hashnode Blog Posts Generator
Fetches blog posts from Hashnode API and generates static HTML files.
"""

import requests
import json
import os
from datetime import datetime
from typing import List, Dict, Optional

class HashnodeBlogGenerator:
    def __init__(self, username: str = "mahbubbello"):
        self.username = username
        self.api_endpoint = "https://gql.hashnode.com"
        self.output_dir = "generated_posts"
        
    def get_posts_query(self, first: int = 10) -> str:
        """GraphQL query to fetch user's blog posts"""
        return """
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
                                content {
                                    markdown
                                    html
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
        """

    def fetch_posts(self, first: int = 10) -> List[Dict]:
        """Fetch posts from Hashnode API"""
        try:
            response = requests.post(
                self.api_endpoint,
                json={
                    "query": self.get_posts_query(first),
                    "variables": {
                        "username": self.username,
                        "first": first
                    }
                },
                headers={"Content-Type": "application/json"},
                timeout=30
            )
            
            response.raise_for_status()
            result = response.json()
            
            if "errors" in result:
                raise Exception(f"GraphQL error: {result['errors'][0]['message']}")
            
            posts = result.get("data", {}).get("user", {}).get("publication", {}).get("posts", {}).get("edges", [])
            return posts
            
        except Exception as e:
            print(f"Error fetching posts: {e}")
            return []

    def format_date(self, date_string: str) -> str:
        """Format date for display"""
        try:
            date = datetime.fromisoformat(date_string.replace('Z', '+00:00'))
            return date.strftime("%B %d, %Y")
        except:
            return date_string

    def generate_blog_html(self, posts: List[Dict]) -> str:
        """Generate HTML for blog posts"""
        if not posts:
            return self.get_fallback_html()
        
        posts_html = ""
        for post in posts:
            node = post["node"]
            posts_html += self.generate_post_html(node)
        
        return f"""
        <div class="blog-posts">
            {posts_html}
        </div>
        """

    def generate_post_html(self, post: Dict) -> str:
        """Generate HTML for a single post"""
        formatted_date = self.format_date(post["publishedAt"])
        read_time = post.get("readTimeInMinutes", "Quick read")
        
        tags_html = ""
        if post.get("tags"):
            tags = [f'<a href="https://hashnode.com/n/{tag["slug"]}" class="blog-tag" target="_blank" rel="noopener noreferrer">{tag["name"]}</a>' 
                   for tag in post["tags"]]
            tags_html = f'<div class="blog-post-tags">{"".join(tags)}</div>'
        
        stats_html = ""
        stats = []
        if post.get("views"):
            stats.append(f'<span class="blog-stat">👁️ {post["views"]}</span>')
        if post.get("reactionCount"):
            stats.append(f'<span class="blog-stat">❤️ {post["reactionCount"]}</span>')
        if post.get("responseCount"):
            stats.append(f'<span class="blog-stat">💬 {post["responseCount"]}</span>')
        
        if stats:
            stats_html = f'<div class="blog-post-stats">{"".join(stats)}</div>'
        
        return f"""
        <article class="blog-post-dynamic">
            <h2><a href="{post['url']}" target="_blank" rel="noopener noreferrer">{post['title']}</a></h2>
            
            <div class="blog-post-meta">
                <span class="blog-post-date">📅 {formatted_date}</span>
                <span class="blog-post-read-time">⏱️ {read_time} min read</span>
            </div>

            <p class="blog-post-brief">{post['brief']}</p>

            {tags_html}

            <div class="blog-post-actions">
                <a href="{post['url']}" class="blog-read-more" target="_blank" rel="noopener noreferrer">
                    Read full article →
                </a>
                {stats_html}
            </div>
        </article>
        """

    def get_fallback_html(self) -> str:
        """Fallback HTML when no posts are available"""
        return """
        <div class="blog-posts">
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
        </div>
        """

    def update_blog_page(self, posts_html: str) -> bool:
        """Update the blog.html file with new posts"""
        try:
            # Read the current blog.html
            with open("blog.html", "r", encoding="utf-8") as f:
                content = f.read()
            
            # Find the blog posts container and replace it
            start_marker = '<!-- Blog posts container -->'
            end_marker = '<!-- Fallback content -->'
            
            start_idx = content.find(start_marker)
            end_idx = content.find(end_marker)
            
            if start_idx == -1 or end_idx == -1:
                print("Could not find blog posts container markers in blog.html")
                return False
            
            # Replace the content between markers
            new_content = (
                content[:start_idx] + 
                f'{start_marker}\n                <div id="blog-posts" class="blog-posts">\n                    {posts_html}\n                </div>\n\n                {end_marker}' +
                content[end_idx:]
            )
            
            # Write back to file
            with open("blog.html", "w", encoding="utf-8") as f:
                f.write(new_content)
            
            print("✅ Successfully updated blog.html with latest posts")
            return True
            
        except Exception as e:
            print(f"Error updating blog.html: {e}")
            return False

    def generate_json_feed(self, posts: List[Dict]) -> bool:
        """Generate a JSON feed of blog posts"""
        try:
            os.makedirs(self.output_dir, exist_ok=True)
            
            feed_data = {
                "version": "https://jsonfeed.org/version/1.1",
                "title": "Mahbub Bello's Blog",
                "home_page_url": "https://mahbubbello.hashnode.dev/",
                "feed_url": "blog_feed.json",
                "description": "AI, Machine Learning, and Data Science insights",
                "author": {
                    "name": "Mahbub Oyekunle Bello",
                    "url": "https://mahbubbello.hashnode.dev/"
                },
                "items": []
            }
            
            for post in posts:
                node = post["node"]
                feed_data["items"].append({
                    "id": node["id"],
                    "url": node["url"],
                    "title": node["title"],
                    "content_text": node["brief"],
                    "date_published": node["publishedAt"],
                    "date_modified": node.get("updatedAt", node["publishedAt"]),
                    "tags": [tag["name"] for tag in node.get("tags", [])]
                })
            
            with open("blog_feed.json", "w", encoding="utf-8") as f:
                json.dump(feed_data, f, indent=2, ensure_ascii=False)
            
            print("✅ Generated blog_feed.json")
            return True
            
        except Exception as e:
            print(f"Error generating JSON feed: {e}")
            return False

def main():
    """Main function to run the blog generator"""
    print("🚀 Fetching blog posts from Hashnode...")
    
    generator = HashnodeBlogGenerator("mahbubbello")
    posts = generator.fetch_posts(10)
    
    if posts:
        print(f"📝 Found {len(posts)} blog posts")
        
        # Generate HTML
        posts_html = generator.generate_blog_html(posts)
        
        # Update blog page
        generator.update_blog_page(posts_html)
        
        # Generate JSON feed
        generator.generate_json_feed(posts)
        
        print("✅ Blog generation completed successfully!")
    else:
        print("❌ No posts found or error occurred")

if __name__ == "__main__":
    main()
