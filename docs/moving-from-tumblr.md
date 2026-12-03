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

## The import tool (`scripts/import_tumblr.py`)

Turns the export into posts in `content/work/<slug>/index.md`, one folder per post with its photos beside it.
Kept in the kit since Dec 2026 (it was first written for enricopolicardo.com). Tested on Tumblr's zip layout.

**Before you run it**
1. Unzip the export somewhere outside the site repo. Don't open `conversations/` (private messages).
2. Open the script and fill in the `PROJECTS` table: Tumblr tag -> project slug, written as lowercase letters and
   digits only (`'stilllife': 'still-life'`). Tags not in the table stay as tags.
3. Decide which posts are live. The export also holds drafts and old leftovers: put the live post ids in a text
   file, one per line, and pass it with `--only`.

**Run it** from the site folder:

```sh
python3 scripts/import_tumblr.py ~/tumblr-export . --only live-ids.txt
```

| Option | What it does |
| --- | --- |
| `--only ids.txt` | import only these post ids |
| `--library` | don't copy photos; write them as `tumblr/<file>` for the Dropbox photos folder (docs/photos-from-dropbox.md) |
| `--resize 2400` | shrink copied photos to this longest side (needs Pillow) |
| `--link` | hard-link photos instead of copying (quick local previews) |

**What each post gets**
- `title` (first line of the first heading) and `subtitle` (the rest of it), the Tumblr date, `projects`, `tags`,
  `cover` (first photo), `tumblr_id`.
- `aliases: ["/post/<id>/"]` and `outputs: ["html"]` (a page only, no PDF reader page).
- Photos as `![](01.jpg)`; photos in one Tumblr row stay together as one strip. Videos become
  `{{</* video src="..." */>}}`, YouTube embeds `{{</* youtube-lite id="..." */>}}` (both shortcodes are in the kit).
- Tumblr's link wrappers (`t.umblr.com/redirect`) are replaced by the real links; "Read more" becomes `<!--more-->`.

It prints one line per post and lists any missing media, then writes `data/legacy_posts.json` (Tumblr id -> slug).
Run `npm run build` and look through `/work/` before committing.

## Old addresses

Two layers, both work on Cloudflare and GitHub Pages:

1. `aliases:` in each imported post: `/post/<id>/` gets a tiny redirect page.
2. `layouts/404.html` catches the patterns: `/post/<id>/<anything>` (via `data/legacy_posts.json`),
   `/tagged/<tag>` and `/tagged/<tag>/page/N` (via `data/legacy_tags.json`, which you fill in by hand:
   `{"stilllife": "work/still-life/"}`, tag as lowercase letters and digits, path from the home page),
   `/page/N` and `/archive` (home), `/rss` (the feed). Unknown posts and tags land on `/work/`.

Before moving the domain, list the old addresses (the API, the export, the sitemap) and test each one.

## Clean-ups worth doing on the way

Tumblr hides typos in tags (they quietly split projects): normalise tags in the import. Old posts are often
backdated, so date order is the intended order, not the upload order.
