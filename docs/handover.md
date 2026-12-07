# Handover and deploy checklist

Run through this whenever a site is set up, handed to someone, or moved to its real address. Each line is
something that has gone wrong before. Tick it on the site's own repo (an issue, or a note in its README).

## 1. Choose the route

| | Cloudflare (the kit's default) | GitHub Pages |
| --- | --- | --- |
| Good for | PDFs, clean `/pdf/` addresses, big files, live Dropbox galleries | Simple and photo-led sites |
| Build | `npm run build` on Cloudflare | `docs/hugo.yml` moved to `.github/workflows/` |
| Photos from Dropbox | yes | yes |
| `{{% folder %}}` | yes | yes |
| `{{< gallery >}}`, Dropbox PDFs, R2 | yes | no (needs the worker) |
| Guide | README steps 1-5 | docs/github-pages.md |

Both can use docs/photos-from-dropbox.md. For large existing sites, the tested GitHub Actions to Cloudflare route with verified Dropbox restoration is documented in [cloudflare-media-migration.md](cloudflare-media-migration.md). Do not remove the previous publishing target until the new custom domain is verified.

## 2. Before the first deploy

- [ ] `npm run setup` done (or the marked lines in `hugo.toml`, `static/admin/config.yml`, `wrangler.jsonc`,
      `static/tools/studio.json` changed by hand).
- [ ] `baseURL` in `hugo.toml` is the address the site is **served at right now**. On GitHub Pages before the
      domain moves that includes the repo name (`https://NAME.github.io/REPO/`): set it in the build command
      (`hugo --baseURL ...`) so it's one line to change later.
- [ ] Links in templates use `relURL`/`RelPermalink`, never a bare `/path`, or they break under `/REPO/`.
- [ ] Photos: `PHOTOS_URL` secret added if the site uses Dropbox photos.
- [ ] No secrets, tokens or private share links anywhere in the repo (search for `dropbox.com/scl/fo`, `token`, `key`).
- [ ] GitHub Pages only: Settings › Pages › Source: **GitHub Actions**.

## 3. After the first deploy

- [ ] The build log ends without `MISSING` or `photo link failed` lines.
- [ ] Open the site on a phone and in Safari (Safari has caught us out on underlines and WebP).
- [ ] Sign-in: the site's address is in the sign-in worker's `ALLOWED_DOMAINS` (docs/shared.md); `/admin/` opens
      and saves a test change.
- [ ] Every collection in the editor can **create** as well as edit (`create: true`), or the editor greys out "New".
- [ ] `/manage/` lists the pages.
- [ ] The site is added to the sites table in docs/shared.md.

## 4. Moving to the real domain

1. Point the domain at the host.
   - **Cloudflare:** the worker › Settings › Domains & Routes › Add › Custom domain.
   - **GitHub Pages:** at the registrar (e.g. GoDaddy), for the bare domain add four **A** records, `@` pointing at
     185.199.108.153, 185.199.109.153, 185.199.110.153 and 185.199.111.153. Optionally add four **AAAA** records
     to 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153 and 2606:50c0:8003::153. Add a **CNAME**
     `www` pointing to `NAME.github.io` (no repo name). Remove any old A/CNAME records for `@` and `www` first.
     Then repo › Settings › Pages › Custom domain, and tick **Enforce HTTPS** once it's offered. DNS can take up
     to a day.
   - Check these against GitHub's page before using them:
     https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
2. Change `baseURL` (and the `--baseURL` in the build command) to the real address. Redeploy.
3. Add the real address (and `www.`) to `ALLOWED_DOMAINS` on the sign-in worker.
4. If the site replaces an old one (Tumblr, Squarespace...), test a handful of old addresses: they should land on
   the new pages (the 404 page forwards known patterns; see enricopolicardo.com's `site/layouts/404.html`).
5. Update docs/shared.md.

## 5. For a media migration

- [ ] Inventory Dropbox and Git files, verify bytes against Git blob hashes; file-size matches alone are insufficient.
- [ ] Test restoration in a disposable build, preview and confirm media functionality.
- [ ] Create recovery branch and remove only unchanged verified duplicates; preserve manifest and restore script.
- [ ] Verify custom domain and email DNS before disabling old publishing. Use CLOUDFLARE_ONLY=true on the reference workflow only after cutover.
- [ ] Record successful runs and remaining untested steps in site-specific docs.

## 6. Handing it to someone else

- [ ] They have a GitHub account with write access to the repo (Settings › Collaborators).
- [ ] They can sign in at `/admin/` (their GitHub account, same sign-in worker).
- [ ] They know the photos folder in Dropbox (shared with them), and that file names are what matter.
- [ ] They have the Studio address and the tools address.
- [ ] They've read docs/tips.md.


## Nested photography collections

See [Nested collections](nested-collections.md) for the explicit folder-move policy, manifest migration and Mitteleuropa regression. The existing flat kit catalogue is not converted to nested mode by default.


## Optional photography editorial UX

See [Editorial UX](editorial-ux.md) for cover and preview settings, legacy compatibility, and purpose-specific editing recipes. Do not apply the photography schema to the default flat catalogue.

## Cardopoli dated handovers

- [7 December 2026 - portfolio, mobile, Studio and GIF](handovers/2026-12-07.md)
