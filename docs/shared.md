# Shared pieces (made once, used by every site)

Things that already exist and are reused. A new site doesn't remake them; it only adds itself where the
"Each new site" column says.

| Piece | Where | What it does | Each new site |
| --- | --- | --- | --- |
| **Sign-in worker** | `https://sveltia-cms-auth.cardopoli.workers.dev` (repo `cardopoli/sveltia-cms-auth`) | Lets `/admin/` sign in with GitHub | Add the site's address (and `www.`) to `ALLOWED_DOMAINS` in the worker's Cloudflare settings. Also the `github.io` address while testing. See docs/sign-in.md |
| **Dropbox proxy** | `https://dropbox-proxy.cardopoli.workers.dev` | Lists Enrico's shared Dropbox folders and hands out file links. Used by the Studio's Gallery/Playlist and by `{{% folder %}}` | Nothing. Set `dropbox_proxy` in `hugo.toml` (already the default) |
| **Studio** | `/tools/studio.html` in each kit site (live one: https://thiswastomorrow.co.uk/tools/studio.html) | Embeds (image, layout, audio, playlist, video, Dropbox gallery, iframe), QR, ISBN, colour, type, snippets | Tabs and colours in `static/tools/studio.json` (or Settings › Studio in the editor) |
| **Tools** | https://cardopoli.github.io/tools/ (repo `cardopoli/tools`, public) | Enrico's browser tools (Positive Film, 1-bit, Shredder, InDesign scripts, Writing desk, Music...) | Link to them; don't copy them into a site repo. A site can list its picks on a Tools page |
| **Archive** | repo `cardopoli/archive` (private) | Superseded versions of anything. Nothing gets deleted, it moves here | Old files you're replacing go here |
| **This kit** | repo `cardopoli/hugo-site-kit` (private, template) | The starting point | Use this template › Create a new repository |

## The sites

| Site | Repo | Host | Built like |
| --- | --- | --- | --- |
| thiswastomorrow.co.uk | `cardopoli/this-was-tomorrow` | Cloudflare | The original: Studio, Dropbox galleries, map |
| Desire Lines Editions | `cardopoli/desire-lines-editions` | Cloudflare | The kit's base: catalogue, PDF reader, R2 storage |
| enricopolicardo.com | `cardopoli/enricopolicardo.com` (private, Hugo in `site/`) | Cloudflare Workers, GitHub Actions build; domain moved to Cloudflare (user confirmed 1 Dec 2026) | Verified Dropbox originals, cached Hugo media, projects/tags, old Tumblr redirects |
| cardopoli.com | `cardopoli/cardopoli.com` | | Commercial portfolio |

How each one works: docs/sites/. When a site is set up or moves, update this table and its page there.

## Rules that hold everywhere

- **Never commit secrets or private links.** Share links, tokens and keys go in the host's secrets, never in a file:
  a hidden file in a public repo is still public. The Tumblr backup links (they include private messages) stay
  switched off.
- **Photos live in Dropbox by default** (docs/photos-from-dropbox.md), which keeps repos small. Existing enricopolicardo.com media is hash-verified and restored from Dropbox; new uploads can still be local. See [migration guide](cloudflare-media-migration.md).
- **Nothing is deleted.** Replaced work goes to `cardopoli/archive`.
- **Ask before changing** anything that's live, and check facts (addresses, DNS records, wording on funder logos)
  against the real source before using them.
