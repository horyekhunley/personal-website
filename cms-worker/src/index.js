const API_VERSION = '2026-03-10';
const SESSION_SECONDS = 8 * 60 * 60;
const MAX_BODY_BYTES = 1_500_000;
const MAX_IMAGE_BYTES = 5_000_000;
const IMAGE_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp|gif)$/;
const ALLOWED_IMAGE_TYPES = new Map([
    ['image/png', 'png'],
    ['image/jpeg', 'jpg'],
    ['image/webp', 'webp'],
    ['image/gif', 'gif']
]);
const EXT_TO_CONTENT_TYPE = new Map([
    ['png', 'image/png'],
    ['jpg', 'image/jpeg'],
    ['webp', 'image/webp'],
    ['gif', 'image/gif']
]);

export default {
    async fetch(request, env) {
        const origin = request.headers.get('Origin') || '';
        const allowedOrigins = (env.CMS_ALLOWED_ORIGINS || '').split(',').map((item) => item.trim().replace(/\/+$/, '')).filter(Boolean);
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

            const imageMatch = url.pathname.match(/^\/api\/images\/([^/]+)$/);
            if (imageMatch && (request.method === 'GET' || request.method === 'HEAD')) {
                return await serveImage(request, env, imageMatch[1], corsHeaders);
            }

            if (url.pathname === '/api/session' && request.method === 'POST') {
                const body = await readBody(request);
                const clientKey = request.headers.get('CF-Connecting-IP') || 'unknown-client';
                if (!env.CMS_PASSWORD) throw new Error('CMS_PASSWORD is not configured.');
                if (!env.CMS_SESSION_SECRET) throw new Error('CMS_SESSION_SECRET is not configured.');
                if (await loginBlockedUntil(env, clientKey) > Date.now()) {
                    return json({ error: 'Too many failed sign-in attempts. Try again in 15 minutes.' }, 429, corsHeaders);
                }
                if (typeof body.password !== 'string' || !body.password || !await constantTimeEqual(body.password, env.CMS_PASSWORD)) {
                    await recordLoginFailure(env, clientKey);
                    return json({ error: 'Incorrect password.' }, 401, corsHeaders);
                }
                const now = Date.now();
                await env.CMS_DB.prepare('DELETE FROM cms_login_attempts WHERE client_key = ? OR (blocked_until > 0 AND blocked_until <= ?) OR (blocked_until = 0 AND window_started_at <= ?)')
                    .bind(clientKey, now, now - LOGIN_WINDOW_MS).run();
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
                const id = decodePostId(postMatch[1]);
                const body = await readBody(request);
                const post = validatePost(body.post);
                const previous = postId(post) || id;
                if (previous !== id) return json({ error: 'Post ID does not match the requested post.' }, 400, corsHeaders);
                post.id = id;
                post._id = post._id || id;
                const saved = await savePost(env, post, body.status);
                return json(saved, 200, corsHeaders);
            }

            if (postMatch && request.method === 'DELETE') {
                const id = decodePostId(postMatch[1]);
                const deleted = await deletePost(env, id);
                return json(deleted, 200, corsHeaders);
            }

            if (url.pathname === '/api/images' && request.method === 'POST') {
                const uploaded = await uploadImage(request, env, url.origin);
                return json(uploaded, 201, corsHeaders);
            }

            if (imageMatch && request.method === 'DELETE') {
                const deleted = await deleteImage(env, imageMatch[1]);
                return json(deleted, 200, corsHeaders);
            }

            return json({ error: 'Not found.' }, 404, corsHeaders);
        } catch (error) {
            const status = error.status || 500;
            return json({ error: status === 500 ? 'The CMS could not complete that request.' : error.message }, status, corsHeaders);
        }
    }
};

function decodePostId(raw) {
    try {
        const id = decodeURIComponent(raw).trim();
        if (!id) throw httpError(400, 'Post ID is required.');
        return id;
    } catch (error) {
        if (error.status) throw error;
        throw httpError(400, 'Invalid post ID.');
    }
}

async function readBody(request) {
    const contentLength = request.headers.get('Content-Length');
    if (contentLength !== null && Number(contentLength) > MAX_BODY_BYTES) {
        throw httpError(413, 'The request is too large.');
    }

    const bytes = await readRequestBytesWithLimit(request, MAX_BODY_BYTES);
    let parsed;
    try {
        parsed = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
        throw httpError(400, 'Request body must be valid JSON.');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw httpError(400, 'Request body must be a JSON object.');
    }
    return parsed;
}

async function readRequestBytesWithLimit(request, maxBytes) {
    if (!request.body) return new Uint8Array(0);
    const reader = request.body.getReader();
    const chunks = [];
    let total = 0;

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
            await reader.cancel();
            throw httpError(413, 'The request is too large.');
        }
        chunks.push(value);
    }

    const result = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        result.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return result;
}

function json(value, status, headers = {}) {
    return new Response(JSON.stringify(value), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
            ...headers
        }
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

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;

async function recordLoginFailure(env, clientKey) {
    const now = Date.now();
    const windowCutoff = now - LOGIN_WINDOW_MS;
    const blockUntil = now + LOGIN_WINDOW_MS;
    await env.CMS_DB.prepare(`
        INSERT INTO cms_login_attempts (client_key, failures, window_started_at, blocked_until)
        VALUES (?, 1, ?, 0)
        ON CONFLICT(client_key) DO UPDATE SET
            failures = CASE
                WHEN cms_login_attempts.window_started_at <= ? THEN 1
                ELSE cms_login_attempts.failures + 1
            END,
            window_started_at = CASE
                WHEN cms_login_attempts.window_started_at <= ? THEN ?
                ELSE cms_login_attempts.window_started_at
            END,
            blocked_until = CASE
                WHEN cms_login_attempts.window_started_at <= ? THEN 0
                WHEN cms_login_attempts.failures + 1 >= ? THEN ?
                ELSE cms_login_attempts.blocked_until
            END
    `).bind(clientKey, now, windowCutoff, windowCutoff, now, windowCutoff, LOGIN_MAX_FAILURES, blockUntil).run();
}

async function constantTimeEqual(left, right) {
    const encoder = new TextEncoder();
    const [a, b] = await Promise.all([
        crypto.subtle.digest('SHA-256', encoder.encode(String(left))),
        crypto.subtle.digest('SHA-256', encoder.encode(String(right)))
    ]);
    const viewA = new Uint8Array(a);
    const viewB = new Uint8Array(b);
    let difference = 0;
    for (let i = 0; i < viewA.length; i += 1) {
        difference |= viewA[i] ^ viewB[i];
    }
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
        if (!await constantTimeEqual(expected, signature)) return false;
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
        'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
        'X-GitHub-Api-Version': API_VERSION,
        'User-Agent': 'mahbub-blog-cms',
        'Content-Type': 'application/json'
    };
}

function sanitizeCommitMessage(message) {
    return String(message || 'cms: update blog post').replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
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
    if (!file.content) throw new Error('articles.json returned empty content (it may exceed the GitHub Contents API 1 MB inline limit).');
    const data = JSON.parse(decodeGithubFile(file.content));
    if (!Array.isArray(data.posts)) throw new Error('articles.json does not contain a posts array.');
    return { fileSha: file.sha, data };
}

async function writePublished(env, fileSha, data, message) {
    const text = `${JSON.stringify(data, null, 2)}\n`;
    const response = await fetch(githubPath(env), {
        method: 'PUT',
        headers: githubHeaders(env),
        body: JSON.stringify({
            message: sanitizeCommitMessage(message),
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
    delete post.content;
    post.brief = String(post.brief || '').trim();
    if (!post.title || post.title.length > 180) throw httpError(400, 'Title is required and must be 180 characters or fewer.');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug)) throw httpError(400, 'Use a URL slug with lowercase letters, numbers, and hyphens.');
    if (!post.contentMarkdown) throw httpError(400, 'Article content is required.');
    if (post.brief.length > 500) throw httpError(400, 'Summary must be 500 characters or fewer.');
    post.tags = Array.isArray(post.tags)
        ? [...new Set(post.tags.map((tag) => String(tag).trim()).filter(Boolean))].map((tag) => tag.slice(0, 60)).slice(0, 20)
        : [];
    const now = new Date().toISOString();
    if (!post.dateAdded || Number.isNaN(new Date(post.dateAdded).getTime())) post.dateAdded = now;
    if (!post.createdAt || Number.isNaN(new Date(post.createdAt).getTime())) post.createdAt = post.dateAdded;
    post.updatedAt = now;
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

function validateImageKey(raw) {
    let key;
    try {
        key = decodeURIComponent(raw);
    } catch {
        throw httpError(400, 'Invalid image key.');
    }
    if (!IMAGE_KEY_PATTERN.test(key)) throw httpError(400, 'Invalid image key.');
    return key;
}

function detectImageType(bytes) {
    if (bytes.length >= 8 &&
        bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47 &&
        bytes[4] === 0x0D && bytes[5] === 0x0A && bytes[6] === 0x1A && bytes[7] === 0x0A) {
        return 'image/png';
    }
    if (bytes.length >= 3 && bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
        return 'image/jpeg';
    }
    if (bytes.length >= 6 &&
        bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 &&
        (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) {
        return 'image/gif';
    }
    if (bytes.length >= 12 &&
        bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
        bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
        return 'image/webp';
    }
    return null;
}

async function uploadImage(request, env, origin) {
    if (!env.CMS_IMAGES) throw new Error('CMS_IMAGES R2 bucket is not configured.');
    const declaredType = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.has(declaredType)) {
        throw httpError(415, 'Only PNG, JPEG, WebP, and GIF images are supported.');
    }

    const contentLength = request.headers.get('Content-Length');
    if (contentLength !== null && Number(contentLength) > MAX_IMAGE_BYTES) {
        throw httpError(413, 'Images must be 5 MB or smaller.');
    }

    const bytes = await readRequestBytesWithLimit(request, MAX_IMAGE_BYTES);
    if (!bytes.byteLength) throw httpError(400, 'Image file is empty.');

    const detectedType = detectImageType(bytes);
    if (!detectedType || detectedType !== declaredType) {
        throw httpError(415, 'The uploaded file does not match the declared image format.');
    }

    const ext = ALLOWED_IMAGE_TYPES.get(detectedType);
    const key = `${crypto.randomUUID()}.${ext}`;
    await env.CMS_IMAGES.put(key, bytes, {
        httpMetadata: {
            contentType: detectedType,
            cacheControl: 'public, max-age=31536000, immutable'
        }
    });

    const mediaBase = (env.CMS_MEDIA_BASE_URL || '').trim().replace(/\/+$/, '');
    const publicUrl = mediaBase ? `${mediaBase}/${key}` : `${origin}/api/images/${key}`;
    return { key, url: publicUrl, contentType: detectedType, size: bytes.byteLength };
}

async function serveImage(request, env, rawKey, corsHeaders) {
    if (!env.CMS_IMAGES) throw new Error('CMS_IMAGES R2 bucket is not configured.');
    const key = validateImageKey(rawKey);
    const object = await env.CMS_IMAGES.get(key);
    if (!object) return json({ error: 'Image not found.' }, 404, corsHeaders);

    const ext = key.split('.').pop();
    const headers = {
        ...corsHeaders,
        'Content-Type': object.httpMetadata?.contentType || EXT_TO_CONTENT_TYPE.get(ext) || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff'
    };
    if (object.httpEtag) headers.ETag = object.httpEtag;

    if (object.httpEtag && request.headers.get('If-None-Match') === object.httpEtag) {
        return new Response(null, { status: 304, headers });
    }
    return new Response(request.method === 'HEAD' ? null : object.body, { status: 200, headers });
}

async function deleteImage(env, rawKey) {
    if (!env.CMS_IMAGES) throw new Error('CMS_IMAGES R2 bucket is not configured.');
    const key = validateImageKey(rawKey);
    await env.CMS_IMAGES.delete(key);
    return { deleted: true, key };
}

