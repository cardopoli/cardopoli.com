# Tools - how it works

Repo `cardopoli/tools` (public), plain HTML, no build, GitHub Pages: https://cardopoli.github.io/tools/
Each tool sits at the root: `cardopoli.github.io/tools/<tool>`. Moved out of the enricopolicardo.com repo on
29 Nov 2026; the old addresses are forwarded by enricopolicardo.com's 404 page.

- **Universal things only.** Nothing project-specific (ReThinkable, etc.). No ChatGPT references in public copy.
- Homepage: `index.html` + `assets/js/directory.js` (lists files; titles and descriptions in its `known` map;
  `group()` decides the section; a `hidden` set keeps files off the list - still public by direct link).
- Editor: Sveltia at `/tools/admin/`. Needs `cardopoli.github.io` in the sign-in worker's `ALLOWED_DOMAINS`.
- **Links inside tools must be relative** (`./`, `../`), never `/...`: on github.io a leading `/` goes to
  `cardopoli.github.io`, which is a 404.
- Favicon (black square, white "EP", orange full stop): `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`.
- Music (`music.html`) signs in to Dropbox with PKCE: its Dropbox app needs the redirect URI
  `https://cardopoli.github.io/tools/music.html` (and the same pattern for any tool that uses Dropbox sign-in).
- Daily job `.github/workflows/tender-updates.yml` (07:23 UTC) refreshes the Opportunities source checks.
- Tests: `node --test tests/*.test.mjs` (Node 22 won't take the bare folder).
- After a deploy, check in a private window: favicons and service workers (Positive Film is a PWA) cache hard.
- Public picks shown on enricopolicardo.com/tools/: Positive Film, 1-bit reduction, Shredder (browser and InDesign),
  InDesign relinker, Writing desk, Music.
