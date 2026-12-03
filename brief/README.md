# Brief page

A client questionnaire, standalone. It lives on the `brief` branch of this repo until cardopoli.com is rebuilt, then merges in as `/brief/`.

- `questions.json` - all the wording and the questions. Edit this; nothing else needs touching. Bracketed text is a placeholder for Enrico's own words.
- `index.html`, `brief.js`, `brief.css` - the page. Plain HTML and JavaScript, no build.
- `fonts/` - copies from `hugo-site-kit/static/fonts` (SIL Open Font Licence).

Send a client `.../brief/?c=<client-code>`. Their answers are saved as a draft in their browser as they go.

**Now (step 1):** "Send" downloads `brief-<code>-<date>.md` with the answers, colours (hex), fonts rated and tone words as properties at the top (Obsidian-friendly).
**Next (step 2):** a small Cloudflare worker writes the same file into `Clients/<code>/` in Dropbox, only if that folder already exists.

Question types: `text`, `email`, `date`, `long`, `one`, `many` (`max`, `other`), `colours` (`max`), `rate` (love/fine/no; items with `font` or `image`), `links` (link + why), `upload` (uses `upload_link`; leave empty to hide). Style images: Enrico's own photos only.
