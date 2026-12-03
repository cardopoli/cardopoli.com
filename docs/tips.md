# Tips, and every problem we've already hit

## The editor (/admin/)

- **Changed `static/admin/config.yml` and nothing happened?** Close the /admin/ tab completely and open it again.
  It keeps the old settings until you do.
- **Don't switch on image conversion to WebP** (`transformations` in config.yml). Safari can't make WebP, so
  uploads from Safari were silently lost.
- **Keep one upload folder.** Giving a single field its own `media_folder` made PDF uploads fail with
  "Failed to fetch" in Chrome. Everything goes to `static/images`, and that's fine.
- **Sveltia is pinned to version 0.182.0** in `static/admin/index.html`. A newer version broke in Safari once.
  Before moving up, copy `static/admin` to `static/admin-test`, change the version there, and try it in every
  browser you use.
- **A collection whose "New" is greyed out** is missing `create: true` in `config.yml`, even for an admin.
- **Name files in lowercase with hyphens** (`my-book-cover.jpg`). Spaces and capitals cause broken links on some hosts.
- Uploads go into the GitHub repository: keep each under 25 MB. Bigger PDFs: a Dropbox link or [storage.md](storage.md).

## Signing in

- "Sign-in failed" or a blank pop-up: the site's address is missing from `ALLOWED_DOMAINS` on the sign-in worker,
  or the GitHub callback URL doesn't end in `/callback`. See [sign-in.md](sign-in.md).
- Redeploying the sign-in worker with Wrangler wiped its variables until `keep_vars = true` went into its `wrangler.toml`.

## PDFs and the reader

- **Dropbox links must be shared as "anyone with the link"**, or the reader shows an error.
- **Even page count** = the cover and back cover sit alone and the pages between pair up as spreads.
- **Scanned spreads** (each PDF page is already two pages side by side): leave the entry's *Page layout* on
  Automatic. It spots landscape pages and shows them one at a time.
- In the preview on your computer (`npm run dev`) uploaded PDFs show, but Dropbox and `/files/` PDFs only work
  once the site is on Cloudflare.
- *Allow download* off hides the download link. The PDF can still be read in the reader.

## Photos and links

- **Photos with spaces in the name**: write `![](<my photo.jpg>)`. Without the `< >` the photo is skipped.
- **A Dropbox folder link is not a picture.** `![](…/scl/fo/…)` shows nothing: use `{{% folder "…" %}}`
  (docs/photos-from-dropbox.md). Only file links (`/scl/fi/`) work as `![]()`.
- **The photos folder share link must end `dl=1`** for the build to download it.
- **Links that look right locally but break online** on GitHub Pages: the site lives under `/REPO/` until the
  domain moves. Use `relURL` or `.RelPermalink` in templates, never a bare `/path`, and keep `relativeURLs` off.
- **A file in `data/` that isn't YAML/JSON/TOML** (a `.txt` list, say) stops Hugo loading data. Keep such files
  elsewhere (`scripts/`).
- **Safari**: the `text-decoration` shorthand with `transparent` doesn't hide underlines there. Use
  `text-decoration: none`, and `underline` on hover.
- **`backdrop-filter` on a bar traps anything `position: fixed` inside it** (a phone menu ends up the bar's size).
  Put the blur on `.bar::before` instead.
- **Long numbers in a script break silently.** Tumblr post ids (18 digits) are too big for JavaScript numbers,
  and the minifier unquotes object keys, so ids got rounded and old links fell back to the home page. Pass such a
  map as a string: `JSON.parse({{ $map | jsonify }})`.
- **GoDaddy zone import adds, it doesn't replace**: after importing, check the old `Parked` A records (they show as
  GoDaddy's own addresses) are gone, and edit any changed CNAME by hand. Keep the email records (MX, SPF, DKIM, DMARC).
- **A body class called `page`** clashes with any `.page` style. Prefix body classes (`is-page`).

## Building

- Cloudflare builds with the Hugo version in `package.json` (`hugo-extended`). To move Hugo up, change it there
  and in `docs/hugo.yml` together.
- `type` and `layout` are words Hugo keeps for itself in front matter: an entry with `type: Booklet` lost its page
  design. So the editor's *Type* field is saved as `genre` (`kind` is taken too), and the reader setting as `page_layout`. Don't add
  fields called `type`, `kind`, `layout`, `url`, `slug`, `weight` or `aliases` unless you mean Hugo's meaning.
- In templates, `$` inside a `range` means the page, not the item. Save the item in a variable first
  (`{{ range $p := ... }}`) if you need both.
- A build step that unzips a Dropbox folder may "fail" on harmless zip warnings: add `|| true` after `unzip`.
- Something pushed by the editor (Sveltia) or a bot while you were working? Pull/rebase before pushing.
- Template file names in lowercase (`single.html`, not `Single.html`).

## Looking after it

- `/manage/` shows which version is live and links straight to every page and file.
- Every change is saved in GitHub's history, so nothing is ever really lost: GitHub › Commits › pick one › Browse files.
- Want to try something big? Make a branch on GitHub, change things there, and merge when you're happy.
  Cloudflare can show a preview for each branch.
