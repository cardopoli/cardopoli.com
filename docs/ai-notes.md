# Notes for AI sessions (Claude) working on these sites

Read this, docs/shared.md and the site's page in docs/sites/ before changing anything. For media/hosting changes also read docs/cloudflare-media-migration.md.

## Enrico's rules

- Ask a yes/no before writing or changing anything; reading and looking things up is fine without asking.
- British English. Never em dashes: use hyphens. No art-speak.
- Push him to write his own raw text (project intros, bio) and refine it; don't generate copy from scratch.
- Check facts (DNS records, addresses, funder wording) against the real source before using them.
- Never commit secrets or private share links; never read or publish Tumblr `conversations/`.
- Never delete work: superseded things go to `cardopoli/archive`.
- Photos live in Dropbox, including the 397 verified originals on enricopolicardo.com. Never delete a photo to silence a warning. Retain the permanent restoration manifest; use the recovery branch if an original is missing. New uploads may still be local.
- He edits in Firefox.

## How the session environment behaves (learned the hard way)

- **The workspace can't reach `*.github.io`, `*.workers.dev` or Dropbox file links** through its proxy. So:
  - test builds that need Dropbox or the proxy by pushing and reading the GitHub Actions log
    (`gh run view <id> --log | grep -E "MISSING|photo link failed|WARN"`);
  - check a live page with Claude in Chrome (a quick `document.querySelectorAll('.plate').length`), not WebFetch:
    WebFetch caches pages for about 15 minutes and missed fresh changes.
- `hugo` is installed locally; build the kit or a site locally for anything that doesn't need the network.
- **Dropbox connector:** it can list, search, copy and make share links, but it can't upload a file you made
  (an image, say). Send the file to Enrico and ask him to drop it into the folder.
- A shared folder link's `get_shared_link_metadata` gives its real path: use that to list the folder.
- `rm -rf` on content can be refused: move things aside instead.
- `gh` calls that use GraphQL (`gh workflow run`, `gh pr create`) are refused here. Use REST: e.g.
  `gh api -X POST repos/OWNER/REPO/actions/workflows/site.yml/dispatches -f ref=main`. `gh cache list` is refused too.
- Read build timings with `gh run view <id> --json jobs`; a step stuck in "Build" for minutes is image resizing.
- `gh pr create` may be blocked: use `gh api repos/OWNER/REPO/pulls -X POST`. The session can't delete branches:
  ask Enrico to do it on GitHub.
- Pushing: Sveltia and bots commit to `main` too. `git pull --rebase origin main` first, then
  `git -c push.negotiate=true push origin HEAD:main`.
- Fetching files from Dropbox into a repo when the shell can't: a GitHub Actions job in the private
  `cardopoli/archive` repo can download and commit them to a scratch branch.
- Hugo templates: a map key with a dot (Dropbox's `.tag`) can't be used with `where`; use `index . ".tag"`.
  `resources.GetRemote` can POST (`method`, `headers`, `body`) and takes a `key` to cache by something stable
  (a Dropbox `content_hash`) when the address changes every build.

## Where to look first when something breaks

| Symptom | Look at |
| --- | --- |
| Photo missing | build log "Check local media first" line; Post manager › Check; file name spelling; spaces need `![](<...>)` |
| Build takes 10+ minutes | check original cache, media revision key, remote fetches and Hugo resource cache; do not assume all processed images were newly resized |
| Post not on its project page | `projects:` empty; the folder doesn't set it |
| Editor says "browser not supported" | Sveltia 0.249 needs a current browser; update it or use Firefox |
| Folder shows nothing | `dropbox_proxy` in `hugo.toml`; the folder must be shared and in Enrico's Dropbox |
| Editor won't sign in | `ALLOWED_DOMAINS` on the sign-in worker (docs/shared.md) |
| Editor "New" greyed out | `create: true` on that collection |
| CSS or links broken online only | `baseURL`, `relativeURLs` off, `relURL` in templates |
| Menu all underlined in Safari | `text-decoration` shorthand: docs/tips.md |
| Editor buttons missing | they only show in Rich text mode; `admin/components.js` loaded after Sveltia; console errors in /admin/ |
| Pages deploy fails but Cloudflare succeeds | check artifact upload and Cloudflare logs separately; see migration guide |
| Old address 404s | the site's 404 page script and `aliases` |


## Nested photography collections

See [Nested collections](nested-collections.md) for the explicit folder-move policy, manifest migration and Mitteleuropa regression. The existing flat kit catalogue is not converted to nested mode by default.


## Optional photography editorial UX

See [Editorial UX](editorial-ux.md) for cover and preview settings, legacy compatibility, and purpose-specific editing recipes. Do not apply the photography schema to the default flat catalogue.
