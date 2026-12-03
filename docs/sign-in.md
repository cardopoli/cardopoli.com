# Letting the editor sign in (once, for all your sites)

`/admin/` signs in with your GitHub account. GitHub needs a small go-between for that: a free Cloudflare worker
called **sveltia-cms-auth**. You make it once; every site made with this kit can use the same one.

Already have one (e.g. `https://sveltia-cms-auth.YOUR-NAME.workers.dev`)? Skip to step 4.

## 1. Make the worker

Open https://github.com/sveltia/sveltia-cms-auth and press the **Deploy to Cloudflare Workers** button.
When it's done, Cloudflare shows its address: `https://sveltia-cms-auth.<something>.workers.dev`. Copy it.

## 2. Tell GitHub about it

Open https://github.com/settings/applications/new and fill in:

- Application name: `Site editor` (anything)
- Homepage URL: your site's address
- Authorization callback URL: the worker address from step 1 **followed by `/callback`**

Press **Register application**, then **Generate a new client secret**. Keep this page open.

## 3. Give the worker the two keys

Cloudflare › Workers & Pages › `sveltia-cms-auth` › **Settings › Variables and Secrets** › Add:

- `GITHUB_CLIENT_ID` = the Client ID from step 2
- `GITHUB_CLIENT_SECRET` = the secret from step 2 (choose **Secret**, not Text)
- `ALLOWED_DOMAINS` = your site's address without `https://`, e.g. `mysite.co.uk, www.mysite.co.uk`

Deploy.

## 4. Each new site

- Add the new address to `ALLOWED_DOMAINS` (comma-separated list).
- Make sure `base_url` in `static/admin/config.yml` is the worker address (`npm run setup` asks for it).

If you redeploy the worker from its own code with Wrangler, keep `keep_vars = true` in its `wrangler.toml`,
or Wrangler wipes the variables you set in the dashboard and sign-in stops working.
