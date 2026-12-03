# Hosting on GitHub Pages instead of Cloudflare

Fine for a simple or photo-led site. enricopolicardo.com previously ran this way; it now uses Cloudflare with GitHub Actions as builder (see [migration guide](cloudflare-media-migration.md)). What you lose: clean `/pdf/` addresses,
Dropbox PDFs in the reader, big files in R2 and live `{{< gallery >}}` folders (all of these need the Cloudflare
worker). Uploaded PDFs still work, and Dropbox photos and `{{% folder %}}` work fully
(docs/photos-from-dropbox.md).

1. In `hugo.toml`, set `worker = false` (under `[params.kit]`).
2. Move `docs/hugo.yml` to `.github/workflows/hugo.yml`. Commit and push.
3. GitHub › your repository › **Settings › Pages** › Source: **GitHub Actions**.
4. Until the domain moves the site lives at `https://NAME.github.io/REPO/`: put that in the workflow's build line
   (`hugo --gc --minify --baseURL "https://NAME.github.io/REPO/"`) so it's one line to change later.
5. Custom domain: docs/handover.md, section 4 (DNS records, sign-in worker, baseURL).

Without the worker, `/_pdf-map.json` is a plain public file listing where each PDF lives. Harmless for uploads,
but don't put private links in the PDF field on a GitHub Pages site.
