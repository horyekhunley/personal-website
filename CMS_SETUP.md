# Blog CMS setup

The CMS is a static browser interface backed by a Cloudflare Worker. Drafts are stored in Cloudflare D1. Publishing updates `articles.json` on the repository's `main` branch, which starts the existing GitHub Pages deployment.

## Cloudflare resources

The `mahbub-blog-cms` D1 database already exists, its migration has been applied, and the Worker is deployed at:

`https://mahbub-blog-cms.mahbubbello.workers.dev`

`cms-config.js` is configured to use this URL.

## 1. Create the GitHub token

Create a fine-grained personal access token for `horyekhunley/personal-website` with **Contents: Read and write** permission. The Worker keeps this token as a secret; it is never sent to the browser. GitHub's [create or update file contents API](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents) requires Contents write permission for this operation.

## 2. Set Worker secrets and redeploy

From `cms-worker/`, set all three secrets. Wrangler prompts for each value so none needs to go into source control or chat. Use a long, unique CMS password and a separate random session-signing secret. For the session secret, generate one locally with `openssl rand -base64 32` and paste it into Wrangler's prompt.

```bash
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put CMS_PASSWORD
npx wrangler secret put CMS_SESSION_SECRET
```

Then deploy again so Wrangler can confirm every required secret is configured:

```bash
npx wrangler deploy
```

Wrangler will print the deployed `workers.dev` URL. Cloudflare documents Worker secrets in its [secrets guide](https://developers.cloudflare.com/workers/configuration/secrets/).

## 3. Create the R2 bucket for blog images

The Worker stores uploaded PNG, JPEG, WebP, and GIF images (up to 5 MB each) in Cloudflare R2 via the `CMS_IMAGES` binding in `cms-worker/wrangler.toml`:

```bash
npx wrangler r2 bucket create mahbub-blog-images
```

By default, uploaded images are served directly from the Worker's public `GET /api/images/<key>` route with immutable caching, so they work immediately in both draft previews and published posts with no extra DNS setup.

*(Optional)* If you later attach a custom domain (such as `https://media.mahbubbello.com`) to the R2 bucket, set `CMS_MEDIA_BASE_URL` under `[vars]` in `cms-worker/wrangler.toml` and redeploy.

## 4. Connect the website

Set `window.CMS_API_BASE` in `cms-config.js` to the deployed Worker URL, without a trailing slash. For example:

```js
window.CMS_API_BASE = 'https://mahbub-blog-cms.mahbubbello.workers.dev';
```

The CMS stays disabled while this value is empty, so it cannot send credentials to an unconfigured endpoint.

The Worker allows the production site origin and `localhost:8765`. Run `npm run dev` (or `npm run preview`) to serve the site locally on port `8765`. If you use a different local port or custom website domain, update `CMS_ALLOWED_ORIGINS` in `wrangler.toml` and redeploy.

## Use the CMS

Open `blog-editor.html`, sign in with the CMS password, and create or edit posts. **Save draft** stores the draft in D1 without exposing it through `articles.json`. **Publish** writes the post to `articles.json` on the GitHub repository's `main` branch, which triggers GitHub Actions to run `npm run build` and deploy `dist/` to GitHub Pages. The CMS sign-in token stays in memory and expires after eight hours.

The first setup requires a Cloudflare account and a GitHub token with repository Contents write permission. The current GitHub Pages site remains the public website; Cloudflare only hosts the CMS API.
