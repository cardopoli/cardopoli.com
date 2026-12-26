# cardopoli.com

Enrico's commercial site (photography, art direction, visual marketing). Rebuilt from hugo-site-kit in Dec 2026 (on `main` since 3 Dec), ready to replace the Tumblr site when the export and theme arrive. The earlier static JSON version is kept on branch `archive/old-static` and in `cardopoli/archive/cardopoli-com/`.

## What's here
- The kit as it stands on 2 Dec 2026, set up for cardopoli.com (`npm run setup`, name "Cardopoli", section "Work"). Name, email and design are placeholders until Enrico decides.
- `/brief/` - the client brief page (`static/brief/`, see its README). Standalone: plain HTML and JS, uses the site's `/fonts/`.
- `scripts/import_tumblr.py` - turns the Tumblr export into `content/work/<slug>/index.md`, from the enricopolicardo.com move. Fill in its `PROJECTS` table from cardopoli's tags first. It writes `data/legacy_posts.json`.
- `layouts/404.html` - forwards old Tumblr addresses: `/post/<id>/...` (via `data/legacy_posts.json`), `/tagged/<tag>` (via `data/legacy_tags.json`), `/page/N`, `/archive`, `/rss`.

## Still to come
- Tumblr export and theme from Enrico (theme HTML/CSS, `posts/`, `media/`; never `conversations/`).
- Look and layouts from the Tumblr theme (projects/tags pages can follow enricopolicardo.com's).
- Client pages `/work/<client>/` and the brief inbox worker (see the handover in the project notes).

## Cut-over checklist (in order)
1. **Cloudflare build.** Workers & Pages › Create application › GitHub › `cardopoli/cardopoli.com`. Production branch `main`. Build `npm run build`, deploy `npx wrangler deploy`. A `workers.dev` address appears.
2. **Editor sign-in.** Add `cardopoli.com` (and the `workers.dev` address while testing) to `ALLOWED_DOMAINS` on `sveltia-cms-auth` (docs/sign-in.md).
3. **Old addresses.** Import, then list the Tumblr addresses (API, export, sitemap) and test each against the new site.
4. **Domain to Cloudflare DNS** (registration can stay at GoDaddy):
   - First note down every record in GoDaddy's DNS for cardopoli.com (screenshot), above all MX and email records.
   - Cloudflare › Domains › Onboard a domain › `cardopoli.com` › Free plan. Cloudflare scans the records; it can miss some, so check them against the screenshot.
   - Set every record to DNS only (grey cloud) at first, so Tumblr and email keep working unchanged.
   - If DNSSEC is on at GoDaddy, turn it off first.
   - GoDaddy › the domain › DNS › Nameservers › Change › enter my own nameservers › the two Cloudflare gives. Wait for Cloudflare to say Active.
5. **Switch.** Worker › Settings › Domains & Routes › Add › Custom domain › `cardopoli.com` (and `www`). Cloudflare replaces the Tumblr record for that name. Keep Tumblr as a backup.

## Look (3 Dec 2026)
- One style everywhere: Inter Tight, 14px, the same spacing. Photos sit on white by default.
- Any page or post can pick a **Page colour** and **Text colour** in the editor, from the cardopoli palette (White, Orange, Rust, Lavender, Lilac, Violet, Rose; text Black or White). The list is in `static/admin/config.yml`, mirrored in `data/palette.yml`.
- Info and Links use `layout: page` on Orange with black text. The orange cursor after the name takes the text colour on coloured pages.
- The old Tumblr theme is kept for reference only, in `docs/tumblr-theme/`.

## Forms and funnels (3 Dec 2026)
- **Forms:** `/brief/?f=<form>&c=<code>`; one file per form in `static/brief/forms/`, edited in Sveltia › Forms. `brief.json` is the client brief (default). A form can have a Next step link shown after Send.
- **Funnels:** campaign pages at `/go/<name>/` (`content/go/<name>/index.md`, Sveltia › Funnels), modular: the page (text, photos, palette colour), then optionally a form (opened with the campaign name as its code), then optionally a booking link (after the form, or straight from the button). Kept out of search engines and the sitemap. `hello` ("Hello there!", form `hello`, Enrico's own intro) and `start` are the live funnels; duplicate either to make a new one.
- **Not built yet:** follow-up emails (Brevo, needs a worker) and answers saved into Dropbox (inbox worker). Answers currently download as a .md file on the visitor's side.

## Next: client projects in Dropbox (agreed 3 Dec 2026, not built yet)
Dropbox is the system; the site is a window onto it. Enrico keeps working in Dropbox as usual.

- **Project number** (also used on the invoice): `PRO-<CLIENT>-<NAME>_<MON><YY>_<NN>`, e.g. `PRO-3B1-MCWILLIAMS_JUN26_01`.
  Client code = the client's Dropbox folder; NAME = given by Enrico; month and year = when the project starts;
  NN = running number within that client and month. (Enrico's earlier invoices: `PRO-3B103`.)
- **Dropbox:** `Clients/<CLIENT>/` is created by Enrico when he takes a client on (the folder is the invitation).
  Each project: `Clients/<CLIENT>/<project number>/` with `brief.md`, `deliverables/` (what the client gets) and
  `working/` (never shown).
- **Flow:** brief sent → a small worker (own Dropbox app, write access) saves `brief.md` into the client's folder,
  to be filed under a project once Enrico names it. Enrico finishes files into `deliverables/`.
- **Client page:** `cardopoli.com/c/<client>` lists their projects (number, name, brief, deliverables gallery,
  downloads), read live from Dropbox. Access: Dropbox email-specific sharing of each `deliverables/` folder;
  the page links through Dropbox. To check before building: whether gallery previews need a separate link.
- **Enrico's one-off set-up:** a Dropbox app with write access (walk-through next session).
- **Login (agreed):** client pages behind an email code (Cloudflare Access, one-time PIN), once the domain is on
  Cloudflare; files also shared by email in Dropbox. Full plan: hugo-site-kit docs/client-projects.md.

## Inbox (live 3 Dec 2026, tested: a brief landed in /04_CLIENTS/TEST/_inbox/)
- `src/inbox.js`, route `/inbox` (POST): a form sent with a client code (`?c=`) is saved as
  `<CLIENTS_ROOT>/<CODE>/_inbox/<form>-<date-time>.md`, only if that client folder already exists.
- Secrets on the `cardopoli` worker: `INBOX_APP_KEY`, `INBOX_APP_SECRET`, `INBOX_REFRESH_TOKEN` (own Dropbox app:
  Scoped, Full Dropbox; files.metadata.read, files.content.read, files.content.write, sharing.read, sharing.write).
  Optional variable `CLIENTS_ROOT` (`/04_CLIENTS`, set in `wrangler.jsonc`).
- No code, or a client folder that does not exist: saved to `/04_CLIENTS/LEADS/_inbox/` instead. Only if Dropbox itself fails does the visitor get the .md to email.

## Studio addresses (live 3 Dec 2026, tested)
Mirrors Dropbox. Prefix `/studio/` (chosen by Enrico; client names can't sit at the top level).
- `/studio/<client>/<project>/brief` - the brief. Enrico names the project by typing the link. On Send, the worker
  makes `/04_CLIENTS/<CLIENT>/PRO-<CLIENT>-<PROJECT>_<MON><YY>_<NN>/` with `brief.md`, `deliverables/`, `working/`
  (NN counts that client's projects started that month; CLIENT = folder name without spaces or hyphens). A later brief for the same project joins it as
  `brief-<date-time>.md`. The client folder must exist. Test: `/04_CLIENTS/TEST/PRO-TEST-COLOURS_DEC26_01/`.
- Next: `/studio/<client>/<project>` = that project's deliverables page; `/studio/<client>` = the client's projects.
  Login by email code once the domain is on Cloudflare. Invoices section: later.

## Start a project (live 3 Dec 2026)
- `/go/start/`: Enrico's own funnel. The nine services (Photos, Video, Art direction, Website design, Website
  management, Graphic design, Marketing strategy, Digital marketing, Consultation) as buttons; each opens the
  `start` form with that service ticked. The form's sections follow the choice (`selector: needs`, sections with
  `when`). Answers go to `/04_CLIENTS/LEADS/_inbox/` (funnel setting `client: leads`).
- Question wording is a stand-in (Claude's, from Enrico's list of services) - Enrico to rewrite in his words.
- Proposals: optional `proposals/` folder per project, one `.md` or `.txt` file each (`# title` first). `introduction.md`
  shows above them, to read and not to choose. Plain Markdown tables work. Shown at
  `/studio/<client>/<project>/proposals`; answers are saved as `proposals-answer*.md` beside `brief.md`, newest counts.
  Enrico's own page, `/studio/links#<client>/<project>`, shows every proposal in full with a tick and an Edit link to
  Dropbox. Only ticked files show to the client (`proposals-offered.json`). Email these sends the link from this Worker's
  EMAIL binding when Enrico confirms; a copy is kept as `proposals-email-*.md`.
- Deliverables stay generic: one `deliverables/` folder per project; Enrico adds subfolders (Photos, Design,
  Files...) when a job needs them, and the deliverables page will show each as a section.

## Client profile + project brief (live 3 Dec 2026, tested)
Two levels, kept simple: taste lives with the client, job details with the project.
- `/studio/<client>/profile` - form `profile` (Lilac): you, tone, colours, type, references, what you have.
  Saved as `/04_CLIENTS/<CLIENT>/profile.md`; an earlier one is renamed `profile-<date>.md`.
- `/studio/<client>/<project>/brief` - form `brief` (Orange), short: the service choice steers the questions,
  then project details and references for this job. Saved in the numbered project folder.
- `/go/start/` (form `start`) stays the first contact for new people, filed in `LEADS/_inbox/`.
- Wording of all three forms is a stand-in; Enrico to rewrite in /admin/ › Forms.

## Alert email (built 3 Dec 2026, waiting on the Brevo key)
Every saved form sends an email to `ALERT_TO` (info@cardopoli.com): who, business, what they need, their email
(reply goes straight to them), where it's saved and a Dropbox link. Brevo transactional API from `src/inbox.js`.
Needs the secret `BREVO_API_KEY` on the cardopoli worker and `ALERT_FROM` verified as a sender in Brevo.
- Client folders may have spaces: a hyphen in the link matches a space (`/studio/rosamond-martin/...` finds
  `/04_CLIENTS/ROSAMOND MARTIN`); the number then reads `PRO-ROSAMONDMARTIN-<PROJECT>_<MON><YY>_<NN>`.
- Lead files are named after the person: `LEADS/_inbox/<date> <time> <Name> (<Business>) - <form>.md`.

## 9 December 2026 - Studio Index and optional Terminal mode

See [Index and Terminal manual](../studio-index.md) for current public design, Sveltia curation and scope. Index replaces the old Links appearance, remains off the top menu; Info retains its original palette in normal mode. Terminal is optional and browser-local; does not change the client system. Earlier Look section is historical.
