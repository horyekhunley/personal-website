// Theme toggle, mobile navigation, and homepage latest posts preview
(function () {
    const savedTheme = localStorage.getItem('theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', initialTheme);
})();

document.addEventListener('DOMContentLoaded', function () {
    initThemeToggle();
    initMobileNav();
    loadLatestPostsPreview();
});

function initThemeToggle() {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;

    const updateButton = (theme) => {
        btn.textContent = theme === 'dark' ? '☀️' : '🌙';
        btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
        btn.setAttribute('title', theme === 'dark' ? 'Light mode' : 'Dark mode');
    };

    const current = document.documentElement.getAttribute('data-theme') || 'light';
    updateButton(current);

    btn.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('theme', next);
        updateButton(next);
    });
}

function initMobileNav() {
    const toggle = document.getElementById('nav-toggle');
    const links = document.getElementById('nav-links');
    if (!toggle || !links) return;

    toggle.addEventListener('click', () => {
        const isOpen = links.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(isOpen));
    });
}

async function loadLatestPostsPreview() {
    const container = document.getElementById('latest-posts-preview');
    if (!container) return;

    try {
        const response = await fetch('./articles.json');
        if (!response.ok) throw new Error('Failed to load articles');
        const data = await response.json();
        const posts = (data.posts || [])
            .slice()
            .sort((a, b) => new Date(b.dateAdded || b.createdAt) - new Date(a.dateAdded || a.createdAt))
            .slice(0, 3);

        if (posts.length === 0) {
            container.innerHTML = '<li class="post-preview-item"><a href="blog.html">Visit the blog →</a></li>';
            return;
        }

        container.innerHTML = posts.map(post => {
            const date = new Date(post.dateAdded || post.createdAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
            const readTime = post.readTime || 3;
            const target = post.slug
                ? `post.html?slug=${encodeURIComponent(post.slug)}`
                : `post.html?id=${encodeURIComponent(post._id || post.cuid)}`;
            return `
                <li class="post-preview-item">
                    <a href="${target}">${escapeHtml(post.title)}</a>
                    <span class="post-preview-meta">${date} · ${readTime} min read</span>
                </li>
            `;
        }).join('');
    } catch (err) {
        container.innerHTML = '<li class="post-preview-item"><a href="blog.html">Explore articles on the blog →</a></li>';
    }
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
}

// Native scrolling keeps touch, trackpad and keyboard navigation available.
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-project-carousel]').forEach(carousel => {
        const track = carousel.querySelector('.projects-grid');
        const controls = carousel.querySelector('.carousel-controls');
        const previous = carousel.querySelector('.carousel-prev');
        const next = carousel.querySelector('.carousel-next');
        if (!track || !controls || !previous || !next) return;

        const update = () => {
            const max = track.scrollWidth - track.clientWidth;
            controls.hidden = max <= 1;
            previous.disabled = track.scrollLeft <= 1;
            next.disabled = track.scrollLeft >= max - 1;
        };
        const move = direction => {
            const card = track.querySelector('.project-card');
            if (!card) return;
            const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
            const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            track.scrollBy({ left: direction * (card.getBoundingClientRect().width + gap), behavior: reducedMotion ? 'auto' : 'smooth' });
        };
        previous.addEventListener('click', () => move(-1));
        next.addEventListener('click', () => move(1));
        track.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        update();
    });
});

// Reveal sections as they enter the viewport. Keep content visible when
// observation is unavailable or the visitor requests reduced motion.
document.addEventListener('DOMContentLoaded', () => {
    if (!('IntersectionObserver' in window) || !window.matchMedia) return;

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sections = [...document.querySelectorAll(
        '.section-block, .book-category, .quote-category, .bio-section'
    )];
    if (!sections.length) return;

    const reveal = element => {
        element.removeAttribute('data-motion-pending');
        observer.unobserve(element);
    };
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) reveal(entry.target);
        });
    }, { rootMargin: '0px 0px -24px 0px', threshold: 0 });

    const observeBelowFold = () => {
        if (motionPreference.matches) return;
        sections.forEach(section => {
            // Leave initially visible sections and keyboard focus untouched.
            if (section.getBoundingClientRect().top < window.innerHeight + 24 ||
                section.contains(document.activeElement)) return;
            section.classList.add('motion-reveal');
            section.setAttribute('data-motion-pending', '');
            observer.observe(section);
        });
    };

    document.addEventListener('focusin', event => {
        const section = event.target.closest('[data-motion-pending]');
        if (section) reveal(section);
    });

    const handleMotionChange = () => {
        if (motionPreference.matches) {
            sections.forEach(section => {
                section.removeAttribute('data-motion-pending');
                section.classList.remove('motion-reveal');
            });
            observer.disconnect();
        } else {
            observeBelowFold();
        }
    };
    if (motionPreference.addEventListener) {
        motionPreference.addEventListener('change', handleMotionChange);
    } else if (motionPreference.addListener) {
        motionPreference.addListener(handleMotionChange);
    }
    observeBelowFold();
});
