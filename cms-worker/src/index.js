const API_VERSION = '2026-03-10';
const SESSION_SECONDS = 8 * 60 * 60;
const MAX_BODY_BYTES = 1_500_000;

export default {
    async fetch(request, env) {
        const origin = request.headers.get('Origin') || '';
        const allowedOrigins = (env.CMS_ALLOWED_ORIGINS || '').split(',').map((item) => item.trim()).filter(Boolean);
        const corsHeaders = {
            'Vary': 'Origin',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Authorization, Content-Type',
            'Access-Control-Max-Age': '600'
        };

        if (origin && allowedOrigins.includes(origin)) corsHeaders['Access-Control-Allow-Origin'] = origin;
        if (request.method === 'OPTIONS') {
            if (!origin || !allowedOrigins.includes(origin)) return new Response(null, { status: 403 });
            return new Response(null, { status: 204, headers: corsHeaders });
        }

        try {
            const url = new URL(request.url);
            if (url.pathname === '/api/health' && request.method === 'GET') {
                return json({ ok: true, service: 'blog-cms-api' }, 200, corsHeaders);
            }

            if (url.pathname === '/api/session' && request.method === 'POST') {
                const body = await readBody(request);
                const clientKey = request.headers.get('CF-Connecting-IP') || 'unknown-client';
                if (await loginBlockedUntil(env, clientKey) > Date.now()) {
                    return json({ error: 'Too many failed sign-in attempts. Try again in 15 minutes.' }, 429, corsHeaders);
                }
                if (!body.password || !constantTimeEqual(body.password, env.CMS_PASSWORD || '')) {
                    await recordLoginFailure(env, clientKey);
                    return json({ error: 'Incorrect password.' }, 401, corsHeaders);
                }
                await env.CMS_DB.prepare('DELETE FROM cms_login_attempts WHERE client_key = ?').bind(clientKey).run();
                if (!env.CMS_SESSION_SECRET) throw new Error('CMS_SESSION_SECRET is not configured.');
                return json({ token: await createToken(env.CMS_SESSION_SECRET) }, 200, corsHeaders);
            }

            if (!url.pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404, corsHeaders);
            if (!await hasValidSession(request, env.CMS_SESSION_SECRET || '')) {
                return json({ error: 'Your CMS session expired. Sign in again.' }, 401, corsHeaders);
            }

            if (url.pathname === '/api/posts' && request.method === 'GET') {
                const posts = await readAllPosts(env);
                return json({ posts }, 200, corsHeaders);
            }

            if (url.pathname === '/api/posts' && request.method === 'POST') {
                const body = await readBody(request);
                const post = validatePost(body.post);
                if (postId(post) === '') {
                    const id = `cms-${crypto.randomUUID()}`;
                    post.id = id;
                    post._id = id;
                }
                const saved = await savePost(env, post, body.status);
                return json(saved, 201, corsHeaders);
            }

            const postMatch = url.pathname.match(/^\/api\/posts\/([^/]+)$/);
            if (postMatch && request.method === 'PUT') {
                const id = decodeURIComponent(postMatch[1]);
                const body = await readBody(request);
                const post = validatePost(body.post);
                const previous = post.id || post._id || id;
                if (String(previous) !== id) return json({ error: 'Post ID does not match the requested post.' }, 400, corsHeaders);
                post.id = id;
                post._id = post._id || id;
                const saved = await savePost(env, post, body.status);
                return json(saved, 200, corsHeaders);
            }

            if (postMatch && request.method === 'DELETE') {
                const id = decodeURIComponent(postMatch[1]);
                const deleted = await deletePost(env, id);
                return json(deleted, 200, corsHeaders);
            }

            return json({ error: 'Not found.' }, 404, corsHeaders);
        } catch (error) {
            const status = error.status || 500;
            return json({ error: status === 500 ? 'The CMS could not complete that request.' : error.message }, status, corsHeaders);
        }
    }
};

async function readBody(request) {
    const length = Number(request.headers.get('Content-Length') || 0);
    if (length > MAX_BODY_BYTES) throw httpError(413, 'The request is too large.');
    const reader = request.body?.getReader();
    if (!reader) throw httpError(400, 'Request body is required.');
    const chunks = [];
    let size = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BODY_BYTES) {
            await reader.cancel();
            throw httpError(413, 'The request is too large.');
        }
        chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    try { return JSON.parse(new TextDecoder().decode(bytes)); }
    catch { throw httpError(400, 'Request body must be valid JSON.'); }
}

function json(value, status, headers = {}) {
    return new Response(JSON.stringify(value), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }
    });
}

function httpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

async function loginBlockedUntil(env, clientKey) {
    const row = await env.CMS_DB.prepare('SELECT blocked_until FROM cms_login_attempts WHERE client_key = ?').bind(clientKey).first();
    return Number(row?.blocked_until || 0);
}

async function recordLoginFailure(env, clientKey) {
    const now = Date.now();
    const row = await env.CMS_DB.prepare('SELECT failures, window_started_at FROM cms_login_attempts WHERE client_key = ?').bind(clientKey).first();
    const withinWindow = row && now - Number(row.window_started_at) < 15 * 60 * 1000;
    const failures = withinWindow ? Number(row.failures) + 1 : 1;
    const windowStartedAt = withinWindow ? Number(row.window_started_at) : now;
    const blockedUntil = failures >= 5 ? now + 15 * 60 * 1000 : 0;
    await env.CMS_DB.prepare('INSERT INTO cms_login_attempts (client_key, failures, window_started_at, blocked_until) VALUES (?, ?, ?, ?) ON CONFLICT(client_key) DO UPDATE SET failures = excluded.failures, window_started_at = excluded.window_started_at, blocked_until = excluded.blocked_until')
        .bind(clientKey, failures, windowStartedAt, blockedUntil).run();
}

function constantTimeEqual(left, right) {
    const a = new TextEncoder().encode(String(left));
    const b = new TextEncoder().encode(String(right));
    let difference = a.length ^ b.length;
    const length = Math.max(a.length, b.length);
    for (let i = 0; i < length; i += 1) difference |= (a[i % (a.length || 1)] || 0) ^ (b[i % (b.length || 1)] || 0);
    return difference === 0;
}

function encodeBase64Url(bytes) {
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(value) {
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
    return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

async function hmac(secret, value) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value)));
}

async function createToken(secret) {
    const payload = encodeBase64Url(new TextEncoder().encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })));
    return `${payload}.${encodeBase64Url(await hmac(secret, payload))}`;
}

async function hasValidSession(request, secret) {
    if (!secret) return false;
    const header = request.headers.get('Authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return false;
    try {
        const expected = encodeBase64Url(await hmac(secret, payload));
        if (!constantTimeEqual(expected, signature)) return false;
        const decoded = new TextDecoder().decode(decodeBase64Url(payload));
        return JSON.parse(decoded).exp > Math.floor(Date.now() / 1000);
    } catch {
        return false;
    }
}

function githubHeaders(env) {
    if (!env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN is not configured.');
    return {
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'mahbub-blog-cms',
        'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
        'X-GitHub-Api-Version': API_VERSION,
        'Content-Type': 'application/json'
    };
}

function githubPath(env) {
    if (!env.CMS_REPO_OWNER || !env.CMS_REPO_NAME || !env.CMS_BRANCH) throw new Error('GitHub repository settings are missing.');
    return `https://api.github.com/repos/${encodeURIComponent(env.CMS_REPO_OWNER)}/${encodeURIComponent(env.CMS_REPO_NAME)}/contents/articles.json`;
}

function decodeGithubFile(content) {
    const bytes = Uint8Array.from(atob(content.replace(/\s/g, '')), (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

function encodeGithubFile(content) {
    const base64 = encodeBase64Url(new TextEncoder().encode(content)).replace(/-/g, '+').replace(/_/g, '/');
    return base64 + '='.repeat((4 - (base64.length % 4)) % 4);
}

async function readPublished(env) {
    const response = await fetch(`${githubPath(env)}?ref=${encodeURIComponent(env.CMS_BRANCH)}`, { headers: githubHeaders(env) });
    if (!response.ok) throw await githubError(response);
    const file = await response.json();
    const data = JSON.parse(decodeGithubFile(file.content || ''));
    if (!Array.isArray(data.posts)) throw new Error('articles.json does not contain a posts array.');
    return { fileSha: file.sha, data };
}

async function writePublished(env, fileSha, data, message) {
    const text = `${JSON.stringify(data, null, 2)}\n`;
    const response = await fetch(githubPath(env), {
        method: 'PUT',
        headers: githubHeaders(env),
        body: JSON.stringify({
            message,
            content: encodeGithubFile(text),
            sha: fileSha,
            branch: env.CMS_BRANCH
        })
    });
    if (!response.ok) throw await githubError(response);
    const result = await response.json();
    return result.commit?.html_url || '';
}

async function githubError(response) {
    const text = await response.text();
    if (response.status === 409 || response.status === 422) return httpError(409, 'The article file changed elsewhere. Refresh the CMS and try again.');
    if (response.status === 401 || response.status === 403) return httpError(502, 'GitHub rejected the CMS token. Check its repository and Contents write permission.');
    const error = httpError(502, `GitHub API request failed (${response.status}).`);
    error.detail = text.slice(0, 300);
    return error;
}

function postId(post) {
    return String(post?._id || post?.cuid || post?.id || '');
}

function publicPost(post) {
    const { _cmsStatus, _hasDraft, status, ...clean } = post;
    return clean;
}

function validatePost(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw httpError(400, 'A post object is required.');
    const post = publicPost(value);
    post.title = String(post.title || '').trim();
    post.slug = String(post.slug || '').trim().toLowerCase();
    post.contentMarkdown = String(post.contentMarkdown || post.content || '').trim();
    post.content = post.contentMarkdown;
    post.brief = String(post.brief || '').trim();
    if (!post.title || post.title.length > 180) throw httpError(400, 'Title is required and must be 180 characters or fewer.');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug)) throw httpError(400, 'Use a URL slug with lowercase letters, numbers, and hyphens.');
    if (!post.contentMarkdown) throw httpError(400, 'Article content is required.');
    if (post.brief.length > 500) throw httpError(400, 'Summary must be 500 characters or fewer.');
    post.tags = Array.isArray(post.tags) ? post.tags.map((tag) => String(tag).trim()).filter(Boolean).slice(0, 20) : [];
    return post;
}

function ensureUniqueSlug(posts, post) {
    const duplicate = posts.find((item) => item.slug === post.slug && postId(item) !== postId(post));
    if (duplicate) throw httpError(409, 'That URL slug is already in use.');
}

async function readDrafts(env) {
    const result = await env.CMS_DB.prepare('SELECT post_json FROM cms_drafts ORDER BY updated_at DESC').all();
    return (result.results || []).map((row) => JSON.parse(row.post_json));
}

async function readAllPosts(env) {
    const { data } = await readPublished(env);
    const map = new Map();
    for (const post of data.posts) map.set(postId(post), { ...post, _cmsStatus: 'published' });
    for (const post of await readDrafts(env)) {
        const published = map.has(postId(post));
        map.set(postId(post), { ...post, _cmsStatus: published ? 'published' : 'draft', _hasDraft: true });
    }
    return [...map.values()].sort((a, b) => new Date(b.dateAdded || b.createdAt || 0) - new Date(a.dateAdded || a.createdAt || 0));
}

async function savePost(env, post, status) {
    if (!['draft', 'published'].includes(status)) throw httpError(400, 'Status must be draft or published.');
    if (!postId(post)) throw httpError(400, 'Post ID is missing.');
    const postKey = postId(post);
    const { data, fileSha } = await readPublished(env);
    ensureUniqueSlug([...data.posts, ...(await readDrafts(env))], post);

    if (status === 'draft') {
        await env.CMS_DB.prepare('INSERT INTO cms_drafts (post_id, slug, post_json, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(post_id) DO UPDATE SET slug = excluded.slug, post_json = excluded.post_json, updated_at = excluded.updated_at')
            .bind(postKey, post.slug, JSON.stringify(post), new Date().toISOString()).run();
        const published = data.posts.some(item => postId(item) === postKey);
        return { post: { ...post, _cmsStatus: published ? 'published' : 'draft', _hasDraft: true } };

    }

    const index = data.posts.findIndex((item) => postId(item) === postKey);
    if (index < 0) data.posts.unshift(post);
    else data.posts[index] = { ...data.posts[index], ...post };
    const commitUrl = await writePublished(env, fileSha, data, `cms: publish ${post.title}`);
    await env.CMS_DB.prepare('DELETE FROM cms_drafts WHERE post_id = ?').bind(postKey).run();
    const saved = data.posts.find((item) => postId(item) === postKey);
    return { post: { ...saved, _cmsStatus: 'published' }, commitUrl };
}

async function deletePost(env, id) {
    const { data, fileSha } = await readPublished(env);
    const filtered = data.posts.filter((post) => postId(post) !== id);
    let commitUrl = '';
    if (filtered.length !== data.posts.length) {
        data.posts = filtered;
        commitUrl = await writePublished(env, fileSha, data, 'cms: delete blog post');
    }
    await env.CMS_DB.prepare('DELETE FROM cms_drafts WHERE post_id = ?').bind(id).run();
    return { deleted: true, commitUrl };
}

