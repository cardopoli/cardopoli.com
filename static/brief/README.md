# Forms (the brief page)

One page, many questionnaires. `/brief/` shows the client brief; `/brief/?f=<form>` shows any other form.
Add `&c=<client-code>` to label the answers (e.g. `/brief/?c=fabric`).

- `forms/<name>.json` - one file per form: title, intro, thank-you line, Page colour and Text colour (from the
  cardopoli palette), and the sections and questions. Edit them in Sveltia under **Forms**; duplicate one to start
  a new form. `forms/brief.json` is the client brief.
- `index.html`, `brief.js`, `brief.css` - the page. Plain HTML and JavaScript, no build. Uses the site's `/fonts/`
  for the type samples (SIL Open Font Licence) and Inter Tight like the rest of the site.

Answers are kept in the visitor's browser as they go. **Now:** "Send" saves `<form>-<code>-<date>.md`
with the main answers as properties at the top (Obsidian-friendly). **Next:** a small Cloudflare worker writes the
same file into `Clients/<code>/` in Dropbox, only if that folder already exists.

Kinds of question: short text, email, date, long text, pick one, pick several (most / Other box), colours (picker),
rate love/fine/no (fonts or pictures; items without a font or picture are hidden), links with a why, upload
(Dropbox file request link; hidden when the form has none). Pictures: Enrico's own photos only.
