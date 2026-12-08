> **AI or person working here:** read [hugo-site-kit START-HERE](https://github.com/cardopoli/hugo-site-kit/blob/main/START-HERE.md) first, and log every change (commit to main + SITE-KIT-LOG.md).

# hugo-site-kit

A starting point for a quiet, fast website you can edit in the browser. It brings together what was built for
This Was Tomorrow and Desire Lines Editions, so a new site starts with all of it already working:

- **An editor at `/admin/`** (Sveltia CMS): text, images, PDFs, colours and fonts, no code needed.
- **Design settings in the editor**: background and text colour, three fonts (from a list of free fonts kept in the
  site, or any Google font by name), title size, capitals on or off.
- **A section for your work** (`/work/`, call it what you like): a cover, details, a page per entry, sorting, and
  "More" suggestions underneath.
- **A full-screen PDF reader** for each entry: single page or spreads, zoom, keyboard and swipe, scanned spreads
  handled automatically. PDFs can be uploaded, linked from Dropbox, or kept in Cloudflare storage, and always
  appear at a clean address (`/pdf/<entry>.pdf`) with the real source hidden.
- **`/manage/`**: a dashboard of every page and file, with links to edit each one.
- **The Studio** (`/tools/studio.html`): embeds (image, audio, video, Dropbox galleries and playlists), QR codes,
  ISBN barcodes, colour contrast and type tests. Which tabs show is a setting.
- Hosting on **Cloudflare** (free plan is plenty), with a small worker for the PDF and Dropbox parts.

Nothing here needs a server of your own, a database or a monthly fee.

---

## Start a new site (about 30 minutes, once)

### 1. Make your copy

On GitHub, open this repository and press **Use this template › Create a new repository**.
Give it a name (e.g. `my-site`), keep it **Public** or **Private** as you like, and create it.

### 2. Fill in the name and address

You need [Node.js](https://nodejs.org) on your computer (the LTS version).

```sh
git clone https://github.com/YOUR-NAME/my-site.git
cd my-site
npm install
npm run setup
```

The setup asks six short questions (name, web address, repository, sign-in address, what to call the main section,
email) and fills in every settings file. Then save it to GitHub:

```sh
git add -A && git commit -m "Set up my site" && git push
```

No terminal? You can skip setup and change the same lines by hand on GitHub: they are marked in `hugo.toml`
(top), `static/admin/config.yml` (top), `wrangler.jsonc` and `static/tools/studio.json`.

### 3. Put it online (Cloudflare)

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com).
2. **Workers & Pages › Create application › GitHub**, sign in to GitHub if asked, and pick your repository.
3. Check the settings: build command `npm run build`, deploy command `npx wrangler deploy`. Press **Save and Deploy**.
   (Cloudflare reads the rest from `wrangler.jsonc`.)
4. When it's built, open the worker's **Settings › Domains & Routes › Add › Custom domain** and type your address.
   If the domain is already on Cloudflare this takes a minute; otherwise Cloudflare tells you which records to add.

Every push to `main` from now on rebuilds the site in about a minute.

### 4. Let the editor sign in

The editor signs in with GitHub through a tiny worker of your own. You make it once and every site you build uses it.
Step by step: [docs/sign-in.md](docs/sign-in.md).

### 5. Start editing

Open `https://your-address/admin/`, sign in, and:

- **Pages › Homepage**: your heading and statement.
- **Settings › Design**: colours and fonts.
- **Work**: delete *An Example Entry* and add your own.
- **Settings › Studio**: choose which Studio tabs you need.

---

## Optional extras

| Extra | What it gives you | How |
| --- | --- | --- |
| Big PDFs | PDFs over 25 MB, stored on Cloudflare | [docs/storage.md](docs/storage.md) |
| Dropbox folders | Photo galleries and audio playlists from a shared Dropbox folder | [docs/dropbox.md](docs/dropbox.md) |
| Photos from Dropbox | Photos stay in Dropbox, not the repo; `![](name.jpg)` finds them anywhere in the folder; `{{% folder %}}` shows a whole folder | [docs/photos-from-dropbox.md](docs/photos-from-dropbox.md) |
| Editor buttons | PDF (with the reader), download, video/sound and Dropbox-folder buttons in the editor, for ordinary posts | [docs/editor-buttons.md](docs/editor-buttons.md) |
| Existing large-site migration | Verified Dropbox originals, CI caches, incremental Cloudflare publishing, safe cutover | [docs/cloudflare-media-migration.md](docs/cloudflare-media-migration.md) |
| GitHub Pages | Host on GitHub instead of Cloudflare (no PDF/live-gallery worker) | [docs/github-pages.md](docs/github-pages.md) |

Single Dropbox *files* (one PDF, one image, one audio file) work without any extra setup.

## Where things are

| You want to change... | Where |
| --- | --- |
| Words on a page | `/admin/` › Pages |
| Colours, fonts, sizes | `/admin/` › Settings › Design (saved in `data/design.yml`) |
| Footer email | `/admin/` › Settings › Contact |
| The menu at the top | `hugo.toml`, the `[[menus.main]]` blocks |
| What the main section is called | `hugo.toml`, `section_label`, and the menu name |
| Studio tabs and colours | `/admin/` › Settings › Studio (saved in `static/tools/studio.json`) |
| Page templates | `layouts/` |
| Styles | `static/css/site.css` |

## Look at it on your computer first

```sh
npm run dev
```

Then open http://localhost:1313. Changes show as you save.

## Every site, every time

- [docs/handover.md](docs/handover.md): the checklist for a first deploy, a domain move or a handover.
- [docs/shared.md](docs/shared.md): what's already built and shared (sign-in, Dropbox proxy, Studio, tools,
  archive), the list of sites, and the rules that hold everywhere.
- [docs/sites/](docs/sites/): how each existing site works - [enricopolicardo.com](docs/sites/enricopolicardo.md),
  [thiswastomorrow.co.uk](docs/sites/this-was-tomorrow.md), [tools](docs/sites/tools.md).
- [docs/moving-from-tumblr.md](docs/moving-from-tumblr.md): export, the import tool (`scripts/import_tumblr.py`), redirects, what Tumblr can't do.
- [docs/ai-notes.md](docs/ai-notes.md): for Claude sessions - Enrico's rules, how the environment behaves, where
  to look when something breaks.

## Before you get stuck

[docs/tips.md](docs/tips.md) lists every problem we've already hit and its fix. Worth a skim before you start.


## Nested photo collections

For physical bundle moves, taxonomy membership, media manifest safety and the reference manager, see [Nested collections](docs/nested-collections.md). The default flat publishing catalogue is unchanged.


## Optional photography editorial UX

See [Editorial UX](docs/editorial-ux.md) for cover and preview settings, legacy compatibility, and purpose-specific editing recipes. Do not apply the photography schema to the default flat catalogue.
