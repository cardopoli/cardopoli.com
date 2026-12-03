# Photos from Dropbox (nothing heavy in the repo)

For a photo-led site: the photos stay in Dropbox and the repository holds only text. Every build pulls in just the
photos the pages use, makes sized copies (small for phones, large for the full-screen view) and publishes them.
Works on GitHub Pages and on Cloudflare. Built and proven on enricopolicardo.com, which has since moved to the
verified Dropbox restoration and Cloudflare deployment described in [the migration guide](cloudflare-media-migration.md).

There are three ways to put a photo on a page. Mix them freely.

| You write in the page text | What happens |
| --- | --- |
| `![](IMG_5871.jpg)` | The photo with that file name, found **anywhere** in the site's Dropbox photos folder (subfolders included). Move or sort photos in Dropbox as you like; only the file name matters. |
| `![](<TWT INSTALL_hastings-IMG_5871.jpg>)` | Same, for a name with spaces: wrap it in `< >`. |
| `![](https://www.dropbox.com/scl/fi/...)` | A single shared Dropbox file (or any image address), downloaded once at build time and kept. |
| `{{% folder "https://www.dropbox.com/scl/fo/..." %}}` | Every photo in a shared Dropbox **folder**, sorted by name. Add photos to the folder and they appear on the next build. Note the `%` signs. |

Photos written one after another (no empty line between) sit side by side in one strip that scrolls sideways.
An empty line starts a new strip. A `cover:` in the front matter can also be a file name from the photos folder.

`{{< gallery url="..." >}}` (docs/dropbox.md) is the other way to show a folder: it's listed live in the visitor's
browser instead of at build time, and needs the Cloudflare worker. `folder` needs neither and makes faster pages.

## Set it up (10 minutes, once per site)

1. **Make the photos folder.** In Dropbox make a folder for the site, e.g. `Websites/my-site/photos`.
2. **Share it**: Share › Copy link (anyone with the link can view). Change the end of the link from `dl=0` to `dl=1`.
3. **Give the link to the build as a secret** called `PHOTOS_URL`:
   - GitHub Pages: repository › Settings › Secrets and variables › Actions › New repository secret.
   - Cloudflare: Workers & Pages › your site › Settings › Variables and Secrets (as a Secret, for the **build**).
4. **The folder lister** for `{{% folder %}}`: `dropbox_proxy` in `hugo.toml` (under `[params.kit]`).
   - The shared one (`https://dropbox-proxy.cardopoli.workers.dev`) already works for any folder in Enrico's Dropbox.
   - For someone else's Dropbox, use their own site worker after docs/dropbox.md (`https://their-site/dropbox-api`)
     or make them a proxy the same way.
   - Not using folders? Leave it; it's only asked for when a page uses `folder`.

That's all: `scripts/photos.sh` runs before every build (it does nothing when `PHOTOS_URL` isn't set), and
`docs/hugo.yml` already has the step for GitHub Pages.

## Pages that use it

The photos are copied next to each page, so a page that uses them must be a folder with an `index.md` inside
(`content/work/my-entry/index.md`), not a single `my-entry.md`. In Sveltia that's `path: "{{slug}}/index"` on the
collection. Pages that only use links (`https://...`) or `folder` can be either.

## Grouping posts the Tumblr way (optional)

enricopolicardo.com groups posts by **project** and by **tag**, like Tumblr: tag a post and it joins every other
post with that tag, at `/tagged/<tag>/`; projects get their own address (`/<project>/`). It's two Hugo taxonomies:

```toml
[taxonomies]
  project = "projects"
  tag = "tags"
[permalinks]
  projects = "/:slug/"
  tags = "/tagged/:slug/"
```

Remove `"term"` from `disableKinds` so the group pages exist, and add a `term.html` layout. In Sveltia the projects
field is a relation to a projects collection (`value_field: slug`) and tags a plain list. Copy the templates from
the enricopolicardo.com repo (`site/layouts/projects`, `site/layouts/tags`, `site/static/admin/config.yml`).

## Historical hybrid: photos in the repo, Dropbox as fallback

This was an intermediate approach, superseded on enricopolicardo.com by verified Dropbox restoration on 1 Dec 2026. For the current workflow see [the migration guide](cloudflare-media-migration.md).

Downloading the whole Dropbox library on every build got slow. The fix: keep the photos a site actually uses in each
post's folder in the repo, and only go to Dropbox when a page names a file the repo doesn't have.

- Worth it when the published photos fit comfortably under GitHub Pages' 1 GB site limit (enricopolicardo.com:
  about 478 MB published from 1.3 GB of originals). A private repo needs a paid plan to publish to Pages.
- The build first runs the fetcher with `--check-only` against an empty library. Exit 0 means everything is in the
  repo, so Dropbox is skipped; exit 2 means something is missing, so it restores or downloads the library and fills
  the gaps. A manual run with `refresh_photos` forces the download.
- Copy `site/tools/fetch_photos.py` and `.github/workflows/site.yml` from the enricopolicardo.com repo.
- `{{% folder %}}`, pasted Dropbox links and big video stay in Dropbox as before.

## If something doesn't show

- The build log's **Photos from Dropbox** step ends with `N photos copied, M missing` and names each missing one
  (`MISSING work/my-entry: IMG_1.jpg`): check the spelling and that the file is somewhere inside the photos folder.
- `photo link failed: ...` in the build log: that link isn't shared publicly, or isn't an image.
- The photos folder link was made from a parent folder? Fine: the fetcher looks one level in too.
- Never paste a share link for a folder that holds anything private: the photos folder link can download all of it.
