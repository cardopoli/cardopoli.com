# enricopolicardo.com - how it works

Enrico's art site, moved off Tumblr in Nov 2026. Repo `cardopoli/enricopolicardo.com` (**private**, on GitHub Pro since 1 Dec 2026), Hugo in `site/`,
Cloudflare Workers static assets, built by GitHub Actions. Live at https://enricopolicardo.com/. User confirmed Cloudflare registrar transfer and functional domain on 1 Dec 2026; independent custom-domain routing check remains outstanding. Previously GitHub Pages and GoDaddy. The domain is disconnected from Tumblr. See [migration guide](../cloudflare-media-migration.md).

Direction (Enrico): an artist portfolio, "simple but a bit weird". Elegant and modern, the technology underneath
never shows off. Tumblr was the content source, not the blueprint.

## Where things are

| Thing | Where |
| --- | --- |
| Posts | `site/content/work/<project>/<slug>/index.md`, photos beside it in `media/<slug>-01.jpg` etc. The project folder is only for tidiness: the address is `/work/<slug>/`, so every slug must be unique across all folders. Membership of a project page comes from `projects:` in the front matter, not the folder |
| Projects | `site/content/projects/<slug>/_index.md`; address `/<slug>/` |
| Tags | front matter `tags:`; address `/tagged/<tag>/` (Tumblr-style grouping) |
| Menu | `site/data/nav.yml` (editable in the editor: Pages › Menu) |
| Bio, Tools page | `site/content/bio.md`, `site/content/tools.md` (picks only; the tools live in `cardopoli/tools`) |
| Landing pages | `type: landing` (e.g. `site/content/thiswastomorrow.md`): pictures, text, link out, funder credit |
| Funder credit | `site/data/funder.yml`: which projects show the National Lottery / Arts Council England logo and line |
| Photos | 397 verified originals now in Dropbox, restored into existing post bundles from the permanent manifest and CI cache; new local uploads and PHOTOS_URL fallback still supported |
| Editor | `/admin/`, Sveltia 0.249.0 (pinned), `site/static/admin/config.yml`, nested folders (`nested: depth 3`). Needs a current browser: works in Firefox; Chrome 138 says "not supported" |
| Build | `.github/workflows/site.yml`: restore verified originals, resolve fallback media, reuse resource cache, Hugo build, incremental Cloudflare deployment; Pages fallback controlled by CLOUDFLARE_ONLY |
| Old addresses | `site/layouts/404.html` (script) reading `site/data/legacy_posts.json` (old Tumblr id > slug), + `aliases` in posts |
| Media check | `site/tools/fetch_photos.py <library> <site> [--check-only] [--include-drafts]`: finds each post's media, fills gaps from Dropbox, writes the Post manager's `missing.json` |
| Backups | `backup/pre-dropbox-media-cleanup` preserves all 397 originals; earlier photo/import backup branches remain. Git history untouched |

Current media and hosting migration: [cloudflare-media-migration.md](../cloudflare-media-migration.md). The earlier import into Git was superseded by the verified Dropbox cleanup.

## Post pages ("layout C")

- A post with photos: the photos take the stage in one horizontal strip; title, date and text sit fixed in the
  left margin on desktop. The menu hides on photo posts and comes back when you point at the name.
- Videos (`{{< video src="file.mp4" poster="still.jpg" >}}`) and YouTube (`{{< youtube-lite id="VIDEO_ID" title="..." >}}`) are pulled
  out of the text onto the main stage.
- Full-screen viewer (a `<dialog>`), lazy loading with a fade, view transitions, prerender on hover. Esc goes back
  to the project. A project with a single post links straight to it.
- Tags are not shown on posts. No post counts, no bottom pager. Links underline only on hover.
- Measurements came from the Tumblr theme: menu 10px/18px, name 12px capitals, titles 12px, columns 315px with
  30px gutters, post column 800px. Ink `#1d1c1a`, paper `#fdfdfb`, letter-spacing .012em. System fonts.

## Photos in posts

Existing verified media is restored at build time, so its old relative paths still work. New uploads in the editor remain local until verified. Use `![](media/<slug>-01.jpg)` for a file in the post's folder. Still works, see
docs/photos-from-dropbox.md: `![](name.jpg)` (found in the post folder, else anywhere in the Dropbox photos folder),
`![](<name with spaces.jpg>)`, pasted Dropbox file links, `{{% folder "folder link" %}}`. Covers likewise.
Photos written one after another form one strip; the post template pulls every photo into a single strip.

## PDFs, downloads, embeds, editor buttons

`{{< pdf >}}`, `{{< file >}}`, `{{< embed >}}` and the Rich text + menu in the editor: docs/editor-buttons.md.
Editor uploads go in the post's folder (in GitHub), capped at 15 MB; big things stay in Dropbox.
Favicon: a dot drifting slowly dusty pink > red > forest green (`site/assets/js/favicon.js`; static in Safari).

## Old addresses

The 404 page forwards: Tumblr `/post/<id>/...` (via `data/legacy_posts.json`; the `tumblr_id` field is gone), `/tagged/<tag>` (to the project
page), `/page/N` (home), the This Was Tomorrow landing slugs, and the old tool paths (to
`https://cardopoli.github.io/tools/`). All 67 old post addresses tested on the live domain, 30 Nov 2026.

## This Was Tomorrow, two different things

- "This Was Tomorrow" (project `this-was-tomorrow`): the earlier council-estates work and the book.
- "Is This the Future We Were Dreaming Of?" (project `is-this-the-future`, tag `ittfwwdo`): the Arts Council
  England DYCP project. Visits, On Subtraction, one post per install (tag `installs`), the reel. These carry the
  National Lottery credit. The `/thiswastomorrow/` landing page links to thiswastomorrow.co.uk.

## Editor and folders (tested 1 Dec 2026)

- A new post made in the editor inside a project folder lands there (`work/is-this-the-future/test/index.md`),
  and an uploaded image goes next to `index.md`, not into `media/`. Both work.
- The folder doesn't fill in `projects:`. Pick the project in the post's Projects field too, or it won't show on
  the project page.
- If a new post still gets a `tumblr_id:` line, the browser has the old editor settings cached: reload `/admin/`
  with the cache cleared. The line is harmless.

## Working on it

- The editor and a bot also commit to `main`: always rebase on `origin/main` before pushing.
- After a push, the build log's "Check local media first" step says `0 photos copied, 0 missing`. If it isn't 0,
  the build fetches the Dropbox library (slow) and the Post manager's Check tab lists what was missing.
- The latest media-specific cache key avoids cache churn from ordinary prose and CSS changes. Performance has not yet been benchmarked after the optimisation. Cold builds still need originals and Hugo resources.
- A commit made by a GitHub Actions job (with `GITHUB_TOKEN`) does not start a new build: such a job has to build
  and deploy itself, or be followed by a manual "Run workflow".
- Hugo warns `.Site.Data was deprecated`: `site.Data.legacy_posts` in `404.html` should become `hugo.Data.legacy_posts`.
- The `relativeURLs` setting stays off (it broke the CSS path under `/enricopolicardo.com/`); use `relURL`.
- The logo links to `site.Home.RelPermalink`, so it goes to the right place before and after the domain move.


## Nested CMS folders and project membership

Sveltia's nested collection sidebar follows repository paths, not taxonomy fields. A post can be assigned to multiple projects but can occupy only one physical bundle directory. Do not move a bundle automatically merely because a secondary project is added. Provide a separate, explicit **Move folder to project** action. It adds the destination membership if needed and retains other memberships. For flat collections (the kit's default publishing catalogue), leave the current schema unchanged.

For a nested photography site, retain the final bundle slug and use stable public permalinks (e.g. /work/:contentbasename/). Move the entire bundle, including tracked resources, by reusing Git blob SHAs, and update any Dropbox restoration manifest destination paths in the same atomic commit. Keep source candidates, sizes and verified blob hashes unchanged. Reject existing destinations, truncated trees and stale paths; use the latest branch head and a non-force update. Check for other path-dependent configuration and absolute references. Rebuild media caches as required, verify the generated project links and media, and refresh the CMS. A successful Git commit does not prove deployment; check the actual production workflow and custom domain. Do not re-enable GitHub Pages to fix a Cloudflare deployment.

Reference implementation: cardopoli/enricopolicardo.com commit 9f65642f4e38406c6b9306d0a28a9a64039f425f, site/static/admin/manage/index.html. The move of three Mitteleuropa bundles from unpublishables to mitteleuropa changed 51 manifest destinations; all 397 original identities were preserved. JavaScript syntax and resulting repository tree were checked; browser interaction and production deployment were not yet verified.

Cloudflare cutover: production apex and www custom domains were configured after removing the obsolete GitHub Pages A/CNAME records. Preserve email DNS. GitHub Pages is no longer the production host; workflow run 46785166012 confirmed Cloudflare deployment with Pages steps skipped. The user reported unpublishing Pages; the unpublish operation itself was not independently checked.


## Optional photography editorial UX

See [Editorial UX](../editorial-ux.md) for cover and preview settings, legacy compatibility, and purpose-specific editing recipes. Do not apply the photography schema to the default flat catalogue.
