# Moving a site off Tumblr

How enricopolicardo.com came off Tumblr (Nov 2026). Reusable for any Tumblr blog.

## What Tumblr can and can't do

- **It can't redirect.** A "Link" page deletes the address, `<script>` is refused on save, and
  `<meta http-equiv="refresh">` makes the save fail. While the domain is still on Tumblr, a page you want to move
  can only become a landing page that links to the new place.
- Scripted visits get a "Checking your browser..." wall. A real browser (Claude in Chrome) passes.
- The legacy read API still works: `https://BLOG/api/read/json?num=50&start=0`. Text posts made in the new editor
  come back with an empty body: read those from the post page or the export.
- The theme's menu items are a mix of "Link" pages (Pages list) and theme "Custom Link" fields (Appearance).

## The export

Tumblr › Settings › Export. The zip holds `posts/` (`posts_index.html` + `html/<id>.html`), `media/` (named
`<postid>_<n>.<ext>`), `comments.csv` and `conversations/`. **`conversations/` is private messages: never read or
publish it, and switch off any share link to the export once you're done.** The export also includes drafts and
pre-conversion leftovers: decide which posts are live (enricopolicardo had 102 in the export, 67 live).

## The import

`site/tools/import_tumblr.py` in the enricopolicardo.com repo turns the export into page bundles
(`content/work/<slug>/index.md`). It maps Tumblr tags to projects (a `PROJECTS` table, matched ignoring case and
punctuation), keeps the rest as tags, stores `tumblr_id` for redirects, and with `--library` writes photos as file
names for the Dropbox photos folder (docs/photos-from-dropbox.md) instead of copying them. Missing media files are
skipped and reported. Copy it and change the `PROJECTS` table for another blog.

## Old addresses

Two layers, both work on GitHub Pages:

1. `aliases:` in a post's front matter for exact old addresses (a tiny redirect page each, no script needed).
2. The 404 page's script for the patterns: `/post/<id>/<anything>` (by `tumblr_id`), `/tagged/<tag>` and
   `/tagged/<tag>/page/N` (to the project or tag page), `/page/N` (home). See enricopolicardo.com's
   `site/layouts/404.html`.

Before moving the domain, list the old addresses (the API, the export, the sitemap) and test each one.

## Clean-ups worth doing on the way

Tumblr hides typos in tags (they quietly split projects): normalise tags in the import. Old posts are often
backdated, so date order is the intended order, not the upload order.
