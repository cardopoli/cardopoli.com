# Site Kit update log - cardopoli.com

## 2026.12.06.1 - 6 December 2026

Source: 6d52c78700d9520993fdddb7883be2786354d66b. Previous repository head: 4382ac936a25b735d3c966bce705c729d1d3a040.

Baseline recorded; shared files already aligned. Prior site-specific work: CMS edit routes (faf50d7), work disciplines, client project kinds and briefs (4382ac9).

Changed shared files: none; already aligned.

Preserved all site-specific settings, CMS collections, content, media, deployment and authentication. Existing optional modules remain site-specific. Build, deployment, authenticated editing, desktop/mobile and accessibility checks pending.

Future updates: follow https://github.com/cardopoli/hugo-site-kit/blob/main/docs/releases.md and append a dated section; update kit-version.json only for applied compatible files.

## 6 December 2026 - Back-end favicon

Added a site-specific pink/yellow dithered C SVG for Admin, Posts, Overview, Tools, and authenticated Clients and Contact sheet. Public favicon unchanged. Candidate optional Kit convention: separate back-end icon asset, scoped to management routes rather than public/client pages. Source only; live browser and cache verification pending.

## 6 December 2026 - Single project description

Removed automatically generated first-paragraph caption from the shared work template. The original linked body is the sole project description, displayed only on deliberate INFO activation, and hidden on close. Removed obsolete lede CSS and guarded optional header measurement. Titles, explicit subtitles, filters, gallery, video and All work navigation preserved. Embedded script syntax checked; live layout pending. Site-originated UX lesson: do not render derived summaries alongside the same full content unless explicitly intended.

## 6 December 2026 - Studio favicon coverage

Extended the existing backend favicon to all owner-viewed /studio/ HTML routes, not only links and sheet. Added the same icon directly to the shared client/project studio HTML renderer, including the project access screen and client-facing project pages. Authentication and public portfolio favicon unchanged. Cache-busting version 2 on studio routes. Source syntax checked; live deployment and browser tab display pending.

## 6 December 2026 - Studio project navigation and photo viewer

Added explicit All projects navigation, project brief, unconditional whole-project ZIP when files exist, and owner-only direct Dropbox deliverables/project/client folder links and Manage client. Client-facing views retain portal downloads without exposure of working folders. Viewer now sits above owner navigation, with visible Back to gallery, Download original, previous/next controls on all screen sizes, browser Back, Escape, keyboard focus restoration and focus containment. Existing deliverable access gate unchanged. Syntax checked; authenticated browser and real downloads still unverified.

## 6 December 2026 - Client dashboard destination hierarchy

Added Open all projects alongside Projects heading and primary Open project at the top of each project card, above Copy project number. Replaced redundant deliverables preview with direct Dropbox deliverables folder link. Kept sharing, brief, project number and existing access controls. Shortened helper text. Source committed; live visual verification pending.

## 7 December 2026 - Public portfolio panel and typography

Site-specific implementation: Helvetica public typography scoped to cp-public; operational backend fonts untouched. Fixed single information card, 320px desktop, responsive mobile, rotating plus/X, content-driven expansion with viewport-bounded scrolling, original description once, categories inside, explicit All work. Photo viewer gains visible close and mobile arrows, browser Back and focus restoration. Existing media and gallery retained. JavaScript syntax checked; actual Hugo build, desktop/mobile screenshots and accessibility testing pending.

Follow-up: visible fixed All work destination; remove repeated client suffix from the displayed title only when an exact case-insensitive match exists; embedded Dropbox gallery close is now a native button with the same X treatment. Existing content untouched. Visual testing pending.

## 7 December 2026 - Portfolio taxonomy navigation

Removed both All work links from project pages. Client names link to exact client-filtered portfolio grids, and existing project categories and disciplines link to the existing tag filter. Curated homepage filters remain unchanged. Grid shows active filter, result count, Clear filter and empty state. Filter URLs and history-entry scroll positions support browser Back/Forward; explicit category links land at the grid, not the opener. Existing chronological previous/next links retained at bottom as secondary navigation. No new recommendations, metadata migration or backend changes. Source script syntax checked; Hugo build, browser history and live visual verification pending.

## 7 December 2026 - Mobile portfolio refinement

At <=640px, project info starts as 44px arrow tab, expands to compact title/client and then full details via plus/X. Retract arrow and Escape reverse states; accessible controls and responsive breakpoint reset. Panel width 260px max, title 12px, client 10px, body 12px. Mobile grid captions visually hidden (accessible text retained), 10px gutters, wordmark 20px. Desktop and operational backend unchanged. Source JS syntax checked; live iOS and desktop visual testing pending.

## 7 December 2026 - Follow-up and dated handover

Claude Code commits f5c3366, 1c44180 and b1ae903 subsequently replaced the homepage GIF, hid unfiltered grid status and refined the project panel. See [dated handover](docs/handovers/2026-12-07.md) for current source state, superseded measurements and outstanding verification.

## 7 December 2026 (evening) - Claude

Panel solid white (see-through blur read grey over dark photos). Mobile panel now two stages like desktop (title +, then details); arrow tab hidden. Desktop-only drag: drag by title bar, position remembered (localStorage cp-panel-pos), double-click resets; phones never move it. Client line hidden when the title already starts with the client. Mobile audit at 390px on home, filtered grid, 4 post types, Info, Links, 404: no horizontal overflow, axe WCAG 2 A/AA clean, screenshots checked. Commits 5e4da09 and the one after.

## 7 December 2026 (late) - Claude

Post navigation without clutter: the logo returns to the grid at the tile you opened (same filter) when you came from the grid (sessionStorage cp-trail), otherwise the homepage. End of each post: one small 1-bit dithered square (canvas, Bayer 8x8, levels stretched) linking to the next project in the filter you came from; hover = Info/Links orange; title only as tooltip/aria-label. Switch: data/site.yml next_project: false. Old text pager hidden (arrow keys still use it). Panel fades out at the end. Focus ring only for keyboards. Note: class .cp-next belongs to the slideshow buttons - the new block uses .cp-steps/.cp-step. Tested desktop and 390px: axe clean, slideshow fine, no JS errors.

## 7 December 2026 (late, v5) - Claude

Enrico preferred the original text pager: restored (← previous title / next title →), text now black, each link with a small 28px square 1-bit icon of that project (before ← previous, after next →), orange on hover. Big next-project square and the next_project switch removed. Logo return, filter-following (pager titles, links and icons follow the filter you came from), panel fade and keyboard-only focus ring kept.

## 7 December 2026 (late) - Info and Links

Two columns from 900px: Info = picture left, text right; Links = text left, picture right (page class cp-page--<name>; picture sticky). Even spacing: gap under the Info intro, list rows on Links. Phones unchanged order (one column). axe clean, no overflow.

## 7 December 2026 (late) - focus rings

Rings show only while the keyboard is in use (html.kbd set on Tab/arrows/Enter/Space, removed on any pointer press; script in baseof.html head). No leftover rings on photos, X or links after clicks or when the viewer returns focus. No selection flash on double-clicked photos/controls. Pager: arrow, icon (44px), name; only the arrow moves.

## 7 December 2026 (night) - films

Film posts as one frame like a photo: still at full width, rounded, a quiet white play button (same family as the panel +/x); plays in place (own files show controls only once playing; YouTube from youtube-nocookie only on play). YouTube title bar gone - "Watch on YouTube" moves into the panel. The still is not repeated under the film. Also fixed: panel faded straight away on short posts (now only when the pager reaches it).

## 8 December 2026 - page notes

"Note" in the owner pill on every page: Enrico types a direction, Save writes it to Dropbox `/03_PROJECTS/ZZ_Websites/<site>/Back end/site-notes.json` (keyed by page address) through `/studio/notes` (src/notes.js, owner cookie only, 404 for anyone else). The button turns orange with a dot when the page has a note. No repo write, no rebuild. "Do the notes" = read that file, act (asking first), remove each note when done, log it here.

## 8 December 2026 - notes and picks moved

Page notes and contact-sheet picks now save to Dropbox `/03_PROJECTS/ZZ_Websites/Cardopoli.com/Site notes/` (not the COMMISSIONS photo folders, which can be shared with clients). Dropbox creates the folder on first save.

## 8 December 2026 - back-end files rule, notes on every site

**Rule:** website back-end files live in Dropbox `/03_PROJECTS/ZZ_Websites/<site folder>/Back end/` (Cardopoli, enricopolicardo.com, thiswastomorrow.co.uk) - never in photo or client folders, which get shared. Client material (briefs, deliverables, enquiries) stays in `/04_CLIENTS`.
- Page notes: `<site>/Back end/site-notes.json`, keys "site/page/". cardopoli saves in place; enricopolicardo.com and thiswastomorrow.co.uk show the same owner pill (kit partial `owner-pill.html`) and their Note opens `cardopoli.com/studio/note?u=<page>` in a small window (cardopoli's worker is the only one with Dropbox). Needs the cardopoli owner sign-in in that browser.
- Contact-sheet picks: `Cardopoli/Back end/portfolio-picks.json`.
- Every site's back end now marks the browser as the owner's (kit backend.js), and every site has the Terms page.


## 8 December 2026 - project footer baseline

Shared public project pager: previous/next titles bottom-aligned to existing dithered thumbnails, arrows vertically centred, central ALL WORK returns to the previous grid trail and scroll position when available, otherwise /#work. Mobile uses compact gaps and wrapping titles. No gallery or authentication changes.

## 8 December 2026 - privacy and forms

Privacy page (`content/privacy.md`, /privacy/), linked quietly at the end of Info and Links and under every form's Send ("How your details are used: Privacy"). Facts: Enrico Policardo responsible, info@cardopoli.com, Dropbox + Cloudflare, enquiries kept 12 months, browser storage explained, no analytics. Brief forms: Send is now always the form's own ink on its page colour, bigger (it could take a random palette colour equal to the page and vanish); palette.js never picks the page's own colour. Inter Tight self-hosted in /fonts (no Google requests).

## 8 December 2026 - Dalston Drinks gallery media

Pointed the Dalston gallery at 16 transparent WebPs in the website’s Dropbox photo library (`COMMISSIONS/2024/Dalston Drinks`). The build resolves the `dalston-` filenames through the existing photo fetcher. The corrected GIF remains the cover. The full-resolution PNG masters and archive stay in the original project’s deliverables.
## 8 December 2026 - footer

Footer on every public page (`layouts/partials/footer.html`): © year Enrico Policardo · London / Europe, info@cardopoli.com, Instagram, LinkedIn, Info, Privacy, Back to top. Desktop one line; phones centred in three groups (who / reach / back to top), tap areas 29px. Privacy page orange with section labels.

## 8 December 2026 - Dalston gallery restored

The 16 Dropbox WebPs (b5b6aa0) never reached the build: cardopoli has no PHOTOS_URL photo fetch, so the page showed bare file names. Restored the previous 9-photo gallery (files in the repo) with the new cover kept. The WebPs are in Dropbox `00_Images/00_Photos/COMMISSIONS/2024/Dalston Drinks`; to use them they must be uploaded into the post folder (Sveltia, or an assistant with Dropbox access).

## 8 December 2026 - Cardopoli.com folder and website photos

Enrico renamed the Dropbox folder to `ZZ_Websites/Cardopoli.com`: notes and picks now save to `Cardopoli.com/Back end/`. New website photo library: `ZZ_Websites/Cardopoli.com/Photos` (16 Dalston WebPs copied there; originals stay in COMMISSIONS). Its share link goes into Cloudflare as the build secret `PHOTOS_URL` (never the whole Cardopoli.com folder: 2 GB, and Back end must stay private).

## 8 December 2026 - Dalston WebPs live via PHOTOS_URL

Enrico added the Cloudflare build secret `PHOTOS_URL` = view-only link to Dropbox `ZZ_Websites/Cardopoli.com/Photos`. Dalston post points at the 16 WebPs again; the build fetches them (scripts/photos.sh).

## 8 December 2026 - Dalston live, panel fix

PHOTOS_URL had first been added as a Runtime variable; it must be a **Build** variable (Settings > Build > Variables and secrets). With it there, the Dalston post shows all 16 transparent WebPs in the slideshow (checked live). Fixed: the info panel stayed hidden on slideshow posts because it checked its position before the photos loaded; it now rechecks on load and on resize.

## 8 December 2026 - Hugo Dropbox Tasker pilot

Approved lightweight shared service, separate per-site views. Added src/tasker.js, owner-only /studio/tasks, Tasks link beside Note and in existing note popup, regenerable private page-notes-TODO.md per site, daily 08:00 UTC Worker reminder via existing email binding. No new token, public note content, automatic website edits or change to Opportunities. Note retrieval already verified via Dropbox connector; source syntax and Markdown fixture passed. Live authenticated save/index/cron/email/browser checks pending. See docs/tasker.md. Kit adoption deferred until pilot works.

## 8 December 2026 - Tasker controlled batch pilot

User rejected reminders; removed Tasker email and cron, retained unrelated email bindings. Per-site task selection, explicit batch submission with Dropbox revision guard, Draft/Submitted status and copyable AI handover. Submission does not send or approve work. Editing resets status. Completion remains manual and logged; no automatic AI status writeback. Source syntax and Markdown status fixture passed; authenticated browser/Dropbox/deploy checks pending. Existing note save/clear concurrency limitation documented. Kit adoption after pilot.

## 8 December 2026 - Tasker wording clarification

Enrico approved Prepare AI batch and Prepared for review labels to distinguish registration from AI delivery or approval. Existing batch schema and IDs unchanged; no note mutation. Real first batch retrieval and Markdown synchronisation verified earlier; updated source syntax and Markdown label fixture passed. Browser and deployment verification pending. Completion/history and gallery layouts remain separate outstanding work.

## 8 December 2026 - optional Overview and Masonry post layouts

Enrico approved implementing and deploying the two layouts discussed in the shared handover. Added Overview and Masonry to Sveltia Photos per row, using the existing c<value> gallery class. Overview is left-aligned flex wrapping with natural-aspect images at up to 200px desktop / 120px mobile; Masonry uses uncropped three-column desktop / two-column smaller-screen native multicolumn layout. Existing post values, content, cover, panel, pager and viewer unchanged. No posts switched automatically; choose the new modes per post in Sveltia. Source configuration/class contract checked; actual Hugo build, browser screenshot, axe and visual tests pending. Existing Automatic already uses multicolumn mosaics; explicit Masonry makes the choice persistent regardless of image count. Kit promotion deferred until visual acceptance.

## 9 December 2026 - unified Tasker registry pilot

Approved private per-site registry; notes and portfolio picks import by stable ID/revision, legacy batch migration, explicit review/approval/completion, exclusion/reopen and independent history. Manual media/development tasks, contact sheet link and save sync, conditional note and registry writes. No portfolio publication, source-file clearing, automated media discovery, notification or kit rollout. Source and inline browser syntax checks plus partial completion, stale revision and legacy migration fixtures passed using injected UUID. Live browser/Dropbox and deployment checks pending; contact sheet source overwrite and separate source/registry write limitations documented.

## 9 December 2026 - approved portfolio draft batch

Created 17 unpublished work drafts (draft: true) from selected JPEGs only; existing Lauwd updated with Sage Flowers note and supplied YouTube ID, Dora Atim kept separate with selected Dora frame. UNIT commissions separated under existing Unit London client; existing UNIT post unchanged. Copied 82 selected JPEGs into Dropbox Photos/Portfolio with unique names; original selections retained. Salida one draft with selected version-3 JPEGs; TIFF-only retouched selection held. Borut and Ebe excluded by owner, not deleted. Still Life x Robi one selected JPEG. Exact shoot dates not established for most drafts; January 1 is a provisional sorting date, not a claimed shoot date. All new drafts hidden from production. No unrelated batch changes. Source paths, media counts and draft flags checked; visual preview, duplicate-image inspection and live verification pending. Tasker closure requires owner verification, retain source records.

## 9 December 2026 - Workflow guide

Approved by Enrico: updated Overview Workflow with Tasker, source revision review, approval, draft/publication separation, gallery choices, verification and documentation links. Preserved client workflow and access rules. Prior portfolio batch commit 07aef2ffe passed Cloudflare Workers Builds and GitHub checks; visual, CMS and duplicate checks remain open. Source anchors checked; local Hugo and authenticated browser tests unavailable in this session. Verify deployment after push.

## 9 December 2026 - management navigation and layout

Enrico requested Posts layout across management. Added Tasker to authenticated owner navigation and CMS pill, connected Tasker to owner bar, aligned Tasker heading, tabs, cards and spacing, lightened Overview and aligned Terms, renamed Help to Workflow and linked Tasker from Overview. Existing access and registry actions unchanged. Source anchors checked; local browser and authenticated tests unavailable. No registry statuses changed. Native Sveltia and tool-specific controls retained.

## 9 December 2026 - simpler post editor and editorial text

Moved Draft and homepage visibility to the top of Sveltia Posts; prioritised title, cover, content and layouts, retained all existing field keys and optional metadata, shortened labels/hints and collapsed credits. Added optional text_layout (panel default, full below photos); Branded Trash uses full, original essay unchanged. Commercial posts retain current panel. Source anchors checked; local Hugo and browser tests unavailable, deployment verification pending.

## 9 December 2026 - link-in-bio

Updated Links to a mobile-first directory of current portfolio, project enquiry, artist site, This Was Tomorrow, tools, LinkedIn and contact destinations. Prior links and GIF reference retained in a hidden comment. Applied page-only near-black #090909 and Cardopoli orange #ff6b1a with two-layer text glow inspired by Enrico's supplied HTML; retained site typography and editable colour fields. Other public pages and backend unchanged. Source anchors checked; local Hugo, mobile rendering, live destinations and deployment remain to verify.

## 9 December 2026 - link-in-bio navigation

Enrico requested removing Links from the public top menu. Removed only its main menu entry; /links/ remains available and editable. No change to questionnaire or service structure. Source checked; live deployment pending.

## 9 December 2026 - Studio Index

Approved one-page terminal Index at /links/, VT323 self-hosted (Google Fonts OFL, exact blob verified), existing black/orange palette, desktop two columns/mobile one, live portfolio filters, selected work from published feature_on_links posts, Sveltia switch near Draft, existing enquiry and independent practice links. Initial selections Dalston Drinks, fabric Never Not Making Noise, Farfetch & Browns still life. Reused portfolio ordered-dither algorithm for cover thumbnails; original lightweight oscillating canvas with pause/reduced-motion (exact Oscillations Studio source not located). Prior Links page retained in Git history and local archive copy; GIF files unchanged, no autoplay GIF added. Source JavaScript syntax checked; Hugo build, mobile and live checks pending. Other pages and questionnaire unchanged.

## 9 December 2026 - Index refinement and optional Terminal mode

Enrico approved keeping Index dividers without text underlines and optional Terminal mode. Added restrained static footer signature and Info entry in default mode; opt-in local preference, dark VT323 UI, subtle glow, footer oscillator with pause/reduced-motion/visibility handling and exit. Existing photos, layouts, content, enquiry and client/admin systems preserved. Scope Hugo public homepage/work/info/privacy/go; Index permanent terminal identity, standalone brief unchanged. Added manual docs/studio-index.md, site guide update and Overview Workflow instructions. Original oscillator study, no exact Oscillations Studio integration. JS syntax checked; build/live/browser checks pending. Earlier Index source log incorrectly mentioned a local archive copy: previous page is preserved in Git history, GIF files retained.

## 9 December 2026 - Sodium-vapour glow refinement

Enrico requested a stronger glow closer to the reference. Added shared five-layer phosphor shadow with bright warm core and broad amber halo in Index and optional Terminal UI only; signal canvas receives soft glow. Original orange foreground, no double underlining, no glow on photography or long project text, high-contrast opt-out. Updated Index manual. Source checked; visual acceptance and deployment pending.

## 9 December 2026 - Terminal opener correction

User screenshot showed white GIF background against the dark terminal page. Scoped monochrome inversion and orange tint to the three known glasses opener assets, with matching dark container and visible scroll arrow. No media edits, no filters on portfolio photos or arbitrary future opener images. Updated manual. Source checked; live visual verification pending.

## 9 December 2026 - Processing Studio terminal opener

Enrico identified Processing Studio as the intended animation source and requested reuse in Terminal opener. Extracted actual Canvas 2D renderer from pinned tools commit 350c659e85d4a49438a595f5fe1a9feaa222b536, with local synthetic radial-wave luminance source and restrained 12-second density oscillator preset. Original glasses GIF stays normal mode and fallback. Canvas loads only as a visible replacement in terminal mode, pauses offscreen/hidden, reduced-motion and explicit pause supported. No changes to tools repo, photographs or CMS. JS syntax checked; visual, runtime, mobile and deployment verification pending. Manual and handover updated.

## 9 December 2026 - Restore Terminal glasses opener

Approved return to frameless glasses GIF on black after user screenshot showed framed generative canvas. Unmounted generative opener and script from homepage; renderer retained. Existing GIF mapped to orange on matching #090909 via local SVG luminance filter, scoped to terminal and known monochrome openers; no frame or shadow. Original GIF and normal mode unchanged. Uploaded orange GIF not transferred to GitHub; reused existing animation. Manual and handover updated. Source reviewed; deployment and visual verification pending.

## 9 December 2026 - Native Terminal glasses GIF

User reported solid orange opener on iOS. Source GIF actually uses black marks with transparent background in all 48 frames, not opaque white. Recoloured palette to #ff6b1a preserving transparency, compressed frames and timings; dedicated opener-glasses-terminal.gif on #090909 CSS background. Removed SVG filter from template, disabled previous blending and overlay. Normal GIF unchanged. Used existing repository animation rather than supplied attachment. GIF structure and frame transparency verified; live iOS rendering pending.

## 9 December 2026 - Portfolio organisation

Added client and discipline filters and bulk editing to the posts manager, with client counts and rename/merge. Retained tag and visibility tools. Added drag-and-drop to display order, with existing button controls for keyboard and touch. The grid reads order for the configured portfolio categories. Saves still batch changes, with a conflict check for concurrent order edits. Checked script syntax and additive bulk operations. Live signed-in verification pending.

## 9 December 2026 - Bulk tags and clearer navigation

Renamed the Tags and Organise tabs to Manage tags and Browse by group. Promoted bulk tagging in the selection bar and allowed several comma-separated tags to be staged in one action. Checked inline JavaScript syntax.

## 9 December 2026 - Shared admin workflow

Synced the Posts manager and improved responsive Overview and Posts styling. Posts tools follow site settings for tags, clients, browsing and order. Preserved each site's Overview links, theme and content configuration. Checked shared JavaScript syntax. Deployed browser verification pending.

## 9 December 2026 - Farfetch & Browns Art Direction slideshow

Set the existing Farfetch & Browns Art Direction post to Slideshow. Source check confirmed all eight existing images, their order, the cover and aliases were preserved. Production and desktop/mobile checks are pending at commit time.

## 9 December 2026 - Branded Trash book preview

Tasker batch 06c4adbe-c8fa-4fb5-9b01-0a0e918f7b19, Branded Trash note revision 62c667e15a394d96ed82f172949ad76c289c711bc9940fd71831192461a26a53. Added the supplied v11 book preview above the project text, with two text columns on wider screens and a direct PDF link. Adapted the This Was Tomorrow reader and routed the selected PDF through the site's existing PDF endpoint. No new photo files were added. Production verification found that the Worker has no Dropbox refresh token and the PDF endpoint returned HTTP 503. Restored the previous project page while retaining the reader files. Configure the Worker secret BRANDED_TRASH_PDF_URL with the approved Dropbox link, or connect its Dropbox API credentials, then verify PDF delivery and enable the reader with book_reader: readers/branded-trash.html.

## 9 December 2026 - Tasker workflow

Separated new tasks, work in progress and history. After preparation the new batch opens at its review brief. Each task shows its current next action and uses a labelled form for review, approval and verified completion. Retained secondary actions, exact revisions and the existing Dropbox registry lifecycle. Tested task rendering and the prepare, review, approve and complete sequence with synthetic fixtures. Owner-session verification pending.

## 9 December 2026 - This Was Tomorrow - Code 2 task

Tasker batch f25536db-babb-4a78-878d-7be80cb0f052, revision 27309b62085945bff28214ecacdff55e4a6b1fa2f875aadc72b1b02a9a0eec92. Capped project video frames to the available viewport while keeping their aspect ratio. Removed project pager bitmaps and the associated dithering, keeping text, arrows and filtered navigation. Reduced the Terminal floating title and client text on desktop and mobile. Source note matched the approved revision. Live checks follow deployment.

## 9 December 2026 - Mixed media in project galleries

Added an optional reorderable Media list in the project editor. Uploaded photos and videos, YouTube URLs and link cards share the selected project gallery layout. Videos wait for playback and slideshow navigation stops the outgoing player. Existing body media and custom embeds are kept in their existing positions. No published project was migrated to the new list.

Local Hugo fixtures verified Slideshow and Masonry rendering, order, link scheme filtering and legacy rendering. Inline scripts passed syntax checks. Signed-in CMS and phone playback checks pending.

## 9 December 2026 - Centre single project videos

Centred a lone video or YouTube player in the project content area, including when a mixed-media gallery uses a multi-column preset. Multiple media items keep their existing layout and player sizing rules.

## 10 December 2026 - Campaign videos in the gallery

Added a per-project option to interleave body videos and photos in source order. Enabled it on the ReThinkable Festival 2025 campaign, retaining its Masonry layout, video poster and existing copy. Other projects retain their current selection. Slideshow exits pause local videos and restore the YouTube poster.

Local Hugo fixture verified that photo, video, photo and YouTube appear in body order and the video poster is retained. Inline JavaScript syntax passed. Production verification follows deployment.

## 10 December 2026 - Published project video audit

Scanned all 66 published work pages. Tested the 10 video projects with live HTML and media in Chromium at 1440px and 390px, in Standard and Terminal mode. Fixed the Terminal title panel intercepting Black Texture Film’s Play button on mobile. All 40 checks passed after the fix: seven local files played in each test configuration, and four YouTube players opened their correct embeds. YouTube returned metadata for all four videos; third-party playback was not watched end to end.

## 10 December 2026 - Clear project media layouts

Replaced the Automatic and numbered choices in the editor with Single column, Slideshow, Carousel, Mosaic and Masonry. Single column centres media with a viewport height limit on photographs. Carousel uses horizontal scroll snapping, arrow buttons and keyboard navigation. Mosaic uses the existing equal-height Overview layout. Converted 55 unset or numbered project settings to explicit layouts: 12 Single column and 43 Masonry. McDonald's Bag is explicitly Single column. Other saved layout choices and media, copy and publication state are preserved. Existing automatic grids now use the named Masonry layout where applicable, which can show two columns on phones. Local Hugo build and Chromium carousel checks passed at 390px and 1440px, including the last item and keyboard navigation. Deployment verification follows.

## 10 December 2026 - Hugo 0.171.2 and Sveltia 5.7.0

Sveltia 0.249.0 to 5.7.0 (f534a1e). Hugo 0.160.1 to 0.171.2 (e8cf668), after a prep commit (856a6a7): 15 JPEGs in the two ReThinkable posts were named .png; Hugo 0.171 trusts the extension, cannot read their size and stops the build. Renamed to .jpg with references updated. languageCode renamed locale. Method: built every page on the old and new Hugo and compared visible text, image/link counts and accessibility attributes (alt, aria, role, lang, tabindex, title). Fixed each break so it works on both versions, deployed, then switched the version. Each step is its own commit and can be reverted alone. Live check: Hugo 0.171.2 in the generator tag, images and footer present on home, ReThinkable, Dalston, Lauwd, Info, Privacy. First build on the new version took 15 minutes (image cache rebuilt). Sveltia 5 needs Uint8Array Base64 support: Chrome 140+, Firefox, Safari 18.2+. Enrico's Chrome 138 shows "Your browser is not supported"; rollback is one line in static/admin/index.html. Other sites keep 0.249.0 until he confirms the editor works.

Confirmed 10 December: Enrico opened /admin/ in Chrome 150 and the editor loads. The "not supported" message came from the older Chrome Claude was driving. Rolled out to the other sites and the kit.

## 11 December 2026 - Tools section (drafts)

Seven tool posts as drafts in content/work/tool-*: Processing Studio, Positive Film, 1-bit reduction, Shredder (with the two Photoshop scripts), WordPress MCP Bridge, Writing desk, Music. Tagged `tools`, `home: false` (only under the Tools filter, not in All). Descriptions copied word for word from the tools directory (tools repo assets/js/directory.js): two copies now, so an edit in one place does not reach the other. Screenshots taken from the live tools with Enrico's Lauwd photo as the demo image; the Writing desk shot is cropped so none of his drafts show; Music shows his Dropbox library. New front matter `link` / `link_label` (editor: "Link button") renders an "Open the tool" button under the title, opens in a new tab, announced to screen readers. "tools" added to featured_tags; filter buttons now show only when at least one published post carries them, so Tools stays hidden until a tool post is published. Kit candidate if a second site wants it: the link button and the empty-filter guard.

## 14 Dec 2026 - Tools: PDF tab
- Tools page synced from hugo-site-kit (new Files › PDF tab: lighter PDFs in the browser, nothing uploaded; see kit docs/pdf.md). "pdf" added to studio.json tabs and to the Sveltia Tools tab list.

## 15 December 2026 - Dropbox media picker pilot

Added an owner-only read-only Dropbox browser linked from the existing admin owner navigation. Uses existing inbox authentication without modifying credentials, public Dropbox routes, Sveltia version/config, Tasker, notes, picks, client routes or build scripts. Browses website Photos and commission media, previews images, downloads explicitly selected supported files within the existing 25 MB CMS upload limit. TIFFs excluded. Normal Sveltia upload remains the insertion path; no automatic publication, share creation or durable streaming references in this pilot. Added mocked tests for ownership, path restrictions, types, download revision and listing. Tests supplied but not executed in connector environment; deployment and authenticated browser acceptance pending. No changes to Branded Trash or other posts. Wider Site Kit rollout deferred.

## 15 December 2026 - Full Dropbox browser

Expanded the owner-only read-only picker to the root of the existing Dropbox connection. Retained website media and commission shortcuts, added folder breadcrumbs, filename search across Dropbox with pagination, browser-local favourites and recent folders. No changes to credentials, public delivery, Sveltia configuration, Tasker, notes, picks, client routes, content or publication. Existing supported file and 25 MB download restrictions retained; TIFFs excluded. Search uses the existing token and may need files.metadata.read permission; browsing remains independent. Mock test fixtures updated for root listing and path validation. Tests not executed in connector environment; authenticated browsing/search and deployment acceptance outstanding.

## 15 December 2026 - Shared Dropbox access in contact sheet and CMS

Added full Dropbox navigation and search to the existing contact sheet using the private picker API. Existing commission cards and saved job keys remain; selections from other named folders are now recognised by Tasker, with the same owner review and publication rules. Root-level loose files are not treated as portfolio jobs. CMS owner navigation opens the existing picker in an in-editor modal, retaining the legacy URL for compatibility. Direct insertion and durable Dropbox references are not implemented; the current modal still uses the existing download/upload workflow. No changes to credentials, existing authentication, public delivery routes, content, notes or picks. No TIFF publication. Build and authenticated regression tests pending; do not roll out to other sites before acceptance.

## 15 December 2026 - Contact sheet pagination and clearer CMS picker

Replaced the ten-frame commission sample with sequential 50-image pages, an explicit Load next 50 control, counts and retry. Existing marked paths stay selected across pages; no saved picks changed. Shared Dropbox API now requests 50 entries per page for browsing and search. CMS owner navigation uses Choose from Dropbox and opens the existing modal; removed redundant standalone navigation from other owner pages, retaining the URL. Picker explicitly explains the current download/upload limitation. Existing credentials, auth, delivery, notes, Tasker states and posts unchanged. Fixed a stray escaped newline in the prior contact sheet script. No TIFF publication. Static review only; automated and authenticated live tests remain pending, so Site Kit promotion and other sites remain deferred.

## 15 December 2026 - Mobile owner navigation containment

Fixed mobile owner bar and Sveltia floating pill: bounded viewport width and height, safe-area bottom inset, compact wrapping links, hidden grouping labels on small screens, scrollable overflow and non-shrinking text. Desktop links, authentication and Dropbox connections unchanged. Applied to Worker-rendered navigation and shared backend stylesheet on Cardopoli. Static review only; live mobile visual acceptance pending. No Site Kit rollout in this commit.

## 15 December 2026 - Project-based Dropbox selection and Posts titles

Replaced default contact sheet with a named project basket spanning arbitrary Dropbox folders. Retained legacy view and existing picks, task IDs and revisions. Ordered selection, optional cover, local resume, pinned folders, 50-entry pagination, new/add destination and explicit Tasker submission. Separate private project-picks.json with conditional writes; retries use stable UUID and show sync errors. No source files copied or published; TIFF excluded. Fixed title clipping using wrapping editable textareas and a wider title column. Added validation test fixture; automated execution and live authenticated end-to-end tests pending. No credentials or other websites changed.

## 15 December 2026 - Project builder styling and paging

Restyled the Dropbox project builder to match Posts and Tasker typography, pale violet action colour, compact folder rows, consistent controls, image-only thumbnail grid, readable basket and responsive layout. Pagination retains thumbnail DOM nodes rather than recreating them, shows concise status, loading indicator and retry; 50-entry API unchanged. Existing selection storage, pins, submission, Tasker, credentials and content unchanged. Static source review only; live desktop/mobile visual verification pending.

## 15 December 2026 - Compact contact sheet grid

Removed the nested main element and expanded the project builder beyond the client-page width constraint. Reduced thumbnail minimum width to 100px, tightened spacing, retained a compact selection sidebar and stacked it below 900px. Three thumbnail columns on small phones. Selection, Dropbox, Tasker and publishing logic unchanged. Live visual verification pending.

## 15 December 2026 - Off Licence x Fabric draft

Tasker batch 79c63366-0c4f-4c00-8a1b-42cf94670885, revision 57f16a6b37658e04ab5b4152c2add8cfa29b7189f3e76ec6afa9b7bb0446c4d5. Owner clarified missing add destination should be a new draft, client fabric, commissions, tags fabric and off licence, discipline unspecified. Copied exactly 16 selected JPEGs into Photos/Portfolio, with ordered unique names and matching source byte sizes; no TIFFs or original modifications. Used first selected frame as provisional cover, overview layout and March 1 sorting date from source folder month (not confirmed shoot date). No copy invented. Original picks, notes and Tasker state retained; owner records approval and verified completion. Build, private CMS preview and public draft exclusion need verification.

## 15 December 2026 - Project builder classification

Added metadata fields for new posts: client, categories, disciplines, tags, date, homepage visibility and instructions. Server validates classifications and requires draft status. Existing add requests and historical project payloads remain unchanged; no registry writes or automatic publication. Task details display metadata. Categories and disciplines follow current Sveltia conventions. Manual existing-post slug remains; searchable draft-aware post list and tag autocomplete outstanding. Test fixtures extended; live acceptance pending. Site Kit rollout deferred until verified.

## 15 December 2026 - Searchable existing-post destination

Replaced manually typed slug with searchable current GitHub catalogue, using the existing Posts settings and Sveltia sign-in. Includes unpublished drafts, title, client, categories, tags and approximate photo count. Published local cover previews where available; draft/unavailable covers use placeholders. Requires selection of an actual catalogue entry before submission; title follows selected post and cover choice is disabled for additions. No new credentials, repository writes from browser, content edits or task migrations. Static source review only; authenticated selector and add-to-existing workflow still need live verification.

## 15 December 2026 - Intent-led request labels

Project builder primary action and confirmation now distinguish requesting a new post from requesting additions to an existing post. Tasker is explained as the review mechanism, not the action itself. Existing submission and approval semantics unchanged. Static source review; deployment and live acceptance pending.

## 15 December 2026 - Close historical Tasker work

Added owner-confirmed reconciliation for active tasks already approved in conversation and implemented. Requires matching revision, full commit URL, verified result and explicit confirmation; archives previous state and moves task to History. No notes or picks removed; unresolved tasks stay open. No registry mutation in this commit. Authenticated live verification pending.

## 15 December 2026 - Batch verified-results receipts

Added authenticated import of assistant-supplied verified result receipts, with one owner confirmation for multiple tasks. Exact active batch and revision, distinct task IDs, full commit URLs and per-task results required. All entries validated before conditional registry write; each task retains individual history. No registry changed here. No automatic verification claim, no notes/picks removed. Browser acceptance pending.

## 15 December 2026 - Preserve selection on request ID conflict

Fixed reused submission identity after successful requests. Same payload retries retain ID; editing a confirmed sent selection rotates ID without clearing photos, order, cover or classification. Confirmed submissions disable repeat send. Explicit conflict recovery retains the entire basket and only rotates ID after a definitive payload mismatch; network/sync failures retain ID. Existing source records and registry untouched. Equivalent pure identity fixture passed in connector JS; committed Node fixture not yet run, browser and deployment verification pending. Goldie selection stays in browser storage.

## 15 December 2026 - Fabric x Sennheiser at The Shard draft

Tasker batch ffd8470d-e608-4ace-b37b-7e54018d5142, revision b9743e718b1c543518a440e8cfa9ed1f7bb23fc118d7443e74c206e1735f89be. Owner approved 17 Goldie JPEGs only, excluding the unrelated Off Licence frame P1110706.jpg from the submitted basket. All 17 copies succeeded in Dropbox Photos/Portfolio with unique ordered names. No unselected media, TIFFs or original changes. Corrected Sennheiser spelling; retained submitted client, categories, discipline, tags, date and draft status. Overview layout, first selected frame as provisional cover. No descriptive copy invented. Original notes, picks and registry retained; separate Off Licence task unchanged. Build, draft exclusion and authenticated preview verification outstanding at commit time.

## 15 December 2026 - Cork Midsummer Festival film additions

Tasker batch cfc029c9-cd02-4c5c-b2bf-29dad751fe48, revision fe9e58686b40863926119e9c1e0bb91ee0f8dff968363ac4ac7fe20505bc3298. Owner explicitly approved adding 17 selected film JPEGs to the published post. All 17 copied successfully into Dropbox Photos/Portfolio with unique ordered names. Appended references after the two existing campaign images, before the more marker; 19 image references total. Existing cover, Masonry layout, credits, text, aliases and visibility preserved. No other batch, picks, notes or original media changed. Build and live gallery verification pending; close task only after verification.

## 15 December 2026 - Studio editor pilot

Owner approved Cardopoli-only pilot and staged rollout after acceptance. Added separate editor with conservative round-trip editing, ordered media, uploads and Dropbox browser, explicit commits and conflict guard. Shared media URL normalization, audio and PDF support. No existing post migration; Sveltia fallback retained. First-release limitations and tests in docs/studio-editor.md. Tests authored, not executed in this connector environment; build and authenticated browser verification pending. Other sites unchanged.

## 15 December 2026 - Studio visual refinement and theme switch

Owner requested clean editor aesthetic, previews and optional terminal style. Added thumbnail post grid/list, explicit status filter, enlarged media cards, read-only legacy photo previews and desktop/mobile composition dialog. Local persistent Clean/Terminal theme, existing fonts and lavender accent. No post content, storage, shared kit or other sites changed. Draft thumbnails and complex embeds still limited; browser and deployment verification pending.

## 15 December 2026 - Isolated Studio development workspace

Owner authorised branch-only iteration. Added unified navigation and persistent theme, isolated post catalogue/save target, and owner acceptance guide. Production client and Tasker writes are not integrated; do not deploy with production bindings. Source checks added, execution and browser acceptance pending. No changes to main or other sites.

## 15 December 2026 - Studio development: terminal identity

Owner corrected the terminal colour scheme. Reused exact public Cardopoli orange/black palette, VT323 font and phosphor glow in a shared Studio terminal stylesheet loaded by workspace and editor. Removed green palettes. Glow restricted to headings; photographs retain original colours. Source parity checks passed in connector execution; Node fixture and browser visual acceptance remain pending. Main and other sites untouched.

## Studio round 1 - isolated preview

Separate static-only Worker configuration, no production bindings, production host refusal and route restrictions. Five equivalent policy fixtures passed in JS isolate; actual Node suite pending. Preview URL deliberately not enabled; local/private testing only. Production Worker source retained for eventual integration.

## Studio round 2 - reversible editing

Added bounded undo/redo, revision-matched browser recovery for text/media references and explicit recover action. Local file binary recovery is not supported; refuses such recovery rather than saving broken references. Test fixtures authored; full browser verification pending. No production data changed.

## Studio round 3 - text formatting and layout previews

Source-preserving formatting toolbar, safe DOM text preview subset, layout-specific composition previews for existing layout choices. No HTML injection or automatic body migration. This remains Markdown with formatting controls, not full WYSIWYG or exact Hugo preview. Test fixtures authored; browser tests pending.

## Studio round 4 - source integrity and asynchronous safety

Fixed preview allowlist blocking the editor settings script. Hardened legacy image extraction against fenced code, comments and indented code; rejected encoded traversal and ambiguous media paths. Added stale post-load and Dropbox-import guards, deduplicated uploaded blob paths and rejected empty files. Regression fixture authored. No production mutations. Browser and Node execution remain pending.

## Studio round 5 - functional management sandbox

Replaced empty management panels with local-only fictional client/project, media selection, task approval, design and export workflows. State transitions validated; reversible archive and immutable reducer. No production services or records accessed. This is a test harness, not live management integration. Regression fixtures authored; execution pending.

## 15 December 2026 - Studio round 6: local demo, file recovery and CI

Added no-credential demo mode, IndexedDB recovery of unsaved local uploads, confirmed-commit refresh error handling and branch-only CI. Disabled legacy conversion pending build media compatibility. Demo is local only; actual client and Dropbox service integration remains outstanding. Tests authored, workflow results not yet verified. Production main untouched.

## 15 December 2026 - Studio round 7: interaction and visual refinement

Shared interaction layer with responsive canvas/inspector, sticky action bar, save status, native command dialog, keyboard shortcuts, restrained transitions and reduced-motion support. Retained exact orange VT323 terminal stylesheet, no production writes. Source structure checks passed; CI and browser acceptance pending.

## 15 December 2026 - Studio round 8: visual text editing

Verified previous round GitHub Actions test check successful. Added native visual text blocks with inline bold/italic, headings, paragraph insertion, Markdown source switch and protected unsupported source blocks. Preserves untouched Markdown bytes; no production content changes. Added regression fixture; new CI and browser acceptance pending. Live integration and exact Hugo preview remain open.

## Studio round 9 - functional Terminal motion

Reused public orange wave and radial pulse equations and phosphor styling in shared activity indicator. Actual editor status controls speed/amplitude; ready/error static, no invented progress. Clean mode uses quiet text/dot. Pause, reduced-motion, visibility and offscreen guards. Added signal fixture. No public site changes. CI/browser verification pending.

## Studio round 10 - existing video compatibility

Reviewed This Was Tomorrow Code 2 and Cork Midsummer source. Added conservative legacy video discovery, poster-aware preview and source replacement preserving existing shortcode position. New pasted media continues through shared normalisation. No existing post or production layout changed. Fixture added; CI/browser acceptance pending. Unified cross-format reordering and public player parity still outstanding.

## 16 December 2026 - Studio production beta

Owner explicitly authorised direct main integration and removed temporary preview Worker. Rollback baseline fa2fd4ea28eff379bb5d7952c0f240cafdb526fe. Integrated Studio UI and visual editor, retained main settings and production wrangler/worker configuration, routed saves to main with explicit publish confirmation; existing client, Tasker, Dropbox and Sveltia tools retained as separate live links. Sandbox remains local only. No content or storage changes. Branch regression checks passed; separate preview deployment check failed. Production deployment and browser acceptance pending.

## 16 December 2026 - Studio owner navigation repair

Owner requested retaining the navigation and matching both themes. Scoped workspace sidebar selectors to #nav, restored compact horizontal owner navigation with theme variables, marked Studio active, wrapped header controls and addressed grid and form overflow. No content, credentials or production deployment settings changed. Browser acceptance pending.

## 16 December 2026 - Live back-end consolidation

Owner approved live tools as default. Workspace now links directly to existing client, Tasker, project builder, Dropbox, Posts, Tools, Overview and Sveltia routes; removed sandbox and duplicate sidebar from normal navigation without deleting their source. Single owner top-bar theme control uses cp-studio-theme across pages; legacy Tools toggle removed, native Sveltia controls preserved. Owner-only CSS applies shared Clean chrome and orange Terminal palette. Static route and source regression tests added. Browser acceptance and authenticated action testing pending; no storage mutations.

## 16 December 2026 - Unified native video player

Both legacy shortcode and ordered project media now render one native video partial with metadata preload, explicit poster support and the same quiet play overlay. Ordered media without an explicit poster uses the project cover as a fallback (not an extracted video frame); Cork needs no content migration. Added optional poster to CMS and Studio, preserving it through media serialization. Existing Dropbox URL normalisation retained. Native playback only after user action; fallback link available on error. Browser playback and visual acceptance pending.

## 16 December 2026 - Media terminology and workflow navigation

Owner approved provider-neutral terminology: Media Library, Browse media and New post from Contact Sheet. Dropbox remains the current provider; existing routes, storage operations, saved picks and Tasker approval semantics are unchanged. Tasker now has a separate Workflow navigation group rather than Business. Restored Sveltia media modal binding to the new owner bar (previously only looked for the old floating bar). No new storage adapters implemented. Deployment and owner browser checks pending.

## 16 December 2026 - Complete remaining back-end theme surfaces

Owner reported white Posts table, editing tray, pending panel and chips in Terminal. Converted hardcoded surfaces to shared tokens and added explicit component-level theme rules for Posts, Clients, Overview, Tasker, project builder and Tools. Preserved actual media, ISBN and generated design output colours. Adjusted Posts action-column width and native selection controls. No content or backend state writes. Static regression checks added; browser acceptance still needed.

## 16 December 2026 - Sodium-vapour Terminal refinement

Owner approved near-black transparent surfaces, restrained phosphor glow and fine static scanlines. Shared owner CSS uses background-only scanlines, no animated flicker, opaque black floating editing panels, orange active states and contrast preference support. Clean mode untouched. No content or service changes. Visual browser acceptance pending.

## 16 December 2026 - Compact owner navigation

Reduced global bar typography and spacing, removed individual outlines, introduced active underline and compact secondary Studio/editor headers. Retained every destination and single theme toggle; narrow displays wrap, wider displays scroll horizontally if needed. No changes to content or data. Visual acceptance pending.

## 16 December 2026 - Simplify Sveltia post field order

Reordered existing post fields into publishing, identity, media/content, layout, organisation, credits and advanced settings. Clarified labels without changing field keys, widgets, defaults, storage, other collections or existing posts. Section comments document the order rather than introduce nested fields. Browser acceptance pending.

## 16 December 2026 - Native Sveltia appearance

Owner approved native CMS styling. Removed legacy backend CSS and navigation script from Sveltia shell; shared theme applies only to the injected owner bar on native CMS routes, never sets the document theme there. Preserved CMS version, field configuration, authentication and Media Library modal. Static regression test added. Browser acceptance pending.

## 2026-12-16 - Studio editor save

Owner saved branded-trash (published). Existing unknown metadata retained. Build verification pending.

## 16 December 2026 - Unified Studio media sequence and native CMS navigation

Owner approved Tumblr-inspired single media sequence. Recognised legacy photos and video shortcodes appear with ordered media; deliberate reorder asks before moving standalone legacy references into project_media. Existing files, text and covers are not bulk migrated. First item determines cover on reorder; video requires a poster reference for a still cover. Build fetcher now includes local ordered media paths. Native Sveltia owner bar moved to bottom to avoid Save overlap. Automated source tests added; live browser and media migration acceptance pending. Unsupported legacy embeds remain in content.

## 16 December 2026 - Correct media fetcher integration

Corrected a malformed string replacement in the previous commit's Python fetcher before deployment acceptance. Retained existing copy logic and added ordered media references with traversal rejection. Build verification pending.

## 16 December 2026 - Studio acceptance repairs

Fixed CMS order test splitting at nested fields. Added browser-side video still capture for supported sources, with explicit fallback for CORS or decoding failure; poster files included in save and recovery. Prevented deliberate first-video reorder without a poster and supported external image covers on public grid and catalogue. No existing post changes. Native CMS and live drag/drop browser checks still required. Obsolete Cloudflare preview integration must be disconnected in Cloudflare/GitHub settings; not accessible to this connector.

## 2026-12-16 - Studio editor save

Owner saved cork-midsummer-festival-2026 (published). Existing unknown metadata retained. Build verification pending.

## 16 December 2026 - Repair production Hugo build

Cloudflare log at 13:41 identified invalid `else with` after `if` in grid.html introduced by external cover support. Replaced with explicit nested `with` and matching ends; excluded external URL from legacy alt-text regex; ignored empty quoted media references. No content changes. Production build verification pending.

## 16 December 2026 - Cardopoli Studio pilot, local review only

Source baseline cca767cf681db21052f7bf5aec052d2f327f38c9. The GitHub connector supplied a partial snapshot pinned to main. Shell DNS failed, so there was no full Git pull. Kit reference e5b8794 and tools reference 59a31ac. No push, live save or deployment.

- One grouped navigation catalogue for Studio and the owner bar. Kept the native Sveltia media link and moved its bar into document flow. Clean and Terminal share controls. Font, accent, spacing and glow can use CSS variables.
- Five entry points open the same composition. Rich text stays first, with advanced source available. Tags participate in recovery and undo. Unrepresentable tag lists stay untouched. Settings collapse. Media can be dragged directly or reordered with buttons. Existing file storage, poster capture, concurrency checks and legacy conversion confirmation remain.
- Post Manager opens as a selectable grid with list and advanced tabs retained. Published covers use the existing catalogue resolver. Drafts and missing images get placeholders. Both views use the same selection, filters, operations and batch save.
- Contact Sheet retains saved selections and Tasker submission. Existing destination posts can open in Editor without transferring unapproved frames. Library links open separate workspaces. No automatic transfer or approval. Provider interface proposal in docs/media-library.md.
- The tools launcher listed 17 destinations, including Opportunities. Matched 16 local app paths and four script or plugin paths to the tools file index. Preserved the existing Studio utilities. Links suppress referrers. No external tool receives a selection or token.

Local checks passed on Node 22.21.0. All 21 Studio tests passed, including simulated DOM mixed-media ordering, undo, local draft recovery, legacy preservation, filtering, bulk operations and mocked poster capture. Checked JavaScript files and inline scripts, including the complete manager module after correcting an inline syntax error. Python 3.7 compiled scripts/fetch_photos.py. Checked catalogue paths against the saved index only.

Production build blocked at hugo --minify because Hugo is unavailable. Headless Chrome aborted in macOS application registration before loading a blank page. No real browser acceptance, 1440/390 screenshots, live tools checks, real video decoding, authenticated library, Sveltia Save or Tasker interaction tests. Before release, apply to a current complete checkout, rerun build and tests, and verify all requested journeys in both themes with fictional records. No existing content, Worker settings, storage, authentication, other sites or shared repositories changed.

Owner subsequently approved a main push with the local Hugo and browser checks outstanding. The patch applied cleanly against the pinned files, and all 21 tests passed again on the independent copy. Deployment and visual acceptance remain unverified.

## 16 December 2026 - Restore visible owner navigation, local review

Starting point b97d85e. The owner bar now renders Studio, all six groups and the theme switch directly from the shared catalogue. Desktop groups wrap and the mobile strip scrolls. The applications anchor follows hash changes. Native Sveltia receives the bar after the editor in normal flow with the theme scoped to the bar. No changes to editing, storage, publishing or authorisation.

The earlier partial test discovery omitted four Studio files. Searching by filename and fetching the missing template fixtures reproduced the stale owner-theme.css version 6 assertion against version 7. Checked the stylesheet URL and version format instead of pinning an obsolete cache key. Updated the pilot test to expect visible groups and added authenticated Worker fixtures with a simulated HTML rewriter and theme controls.

Local module syntax checks passed. On Node 22.21.0 and 24.14.0 all 72 tests passed, including 23 route variants in both themes and negative authorisation checks. These checks do not render pages. Local socket binding was denied, Safari WebDriver was unreachable and the Chrome process previously aborted at application registration. Authenticated desktop and mobile browser checks, including Sveltia control clearance, are outstanding. No commit or push.

## 16 December 2026 - Studio composition and browser review

Owner subsequently requested a main push for browser testing after the remaining local work. This includes the visible navigation repair above. The default editor now separates Save draft and Publish. A published post requires explicit confirmation before returning to drafts. Video drafts may be saved before a poster is chosen. Audio, link and text compositions work without a photograph. Existing metadata, media formats, approval and non-force save paths remain in place.

Post Manager groups grid results by month, keeps undated posts and preserves manual display order. Selecting a thumbnail updates bulk actions without rebuilding the archive. The list and advanced tools remain available. Studio Appearance stores font, accent, spacing, glow and scanline choices locally.

Contact Sheet offers a separate Compose in Editor action. Two same-origin tabs pair through a temporary random channel. The user confirms the selection and Editor asks before retrieving files in sequence through the existing owner-only picker. The existing 10 MB per-file Editor limit applies. A paired Contact Sheet can request previews, return a proposed order and wait for explicit application to the original composition. No Tasker request, approval, save or publication occurs during transfer. No third-party applications receive media.

Node 22.21.0 and 24.14.0 each passed 76 Studio tests, including the earlier navigation fixtures, no-photo compositions, video draft and poster checks, chronological sorting, cross-channel order, rejected file batches and stale or invalid order protection. JS module and inline script syntax, Python fetch_photos.py compilation and saved tools index checks passed. No Hugo binary or real browser available in this environment. Desktop and mobile usability, native Sveltia positioning, authenticated live media transfer, video decoding and production deployment remain to be confirmed. No public templates, content, secrets, authentication or infrastructure changed.

## 16 December 2026 · Studio interface

Shared the Tools visual language across Studio, retained grouped navigation and isolated native Sveltia. Added an explicit theme handoff to creative applications. See docs/studio-design.md.

All 76 Studio tests passed locally. Checked script syntax and 20 catalogue links. Chrome could not initialise locally. The browser harness and screenshots require a Chrome runner. Local Hugo and signed-in production testing remain outstanding.

### Chrome follow-up

The first hosted run found an Overview background override, transient white backgrounds and changing signal canvas filters. Applied the shared surface colours without transitions and removed the signal filter. All 76 local tests passed again. The browser assertions are unchanged.

## 16 December 2026 - Studio media insertion feedback

Owner approved a focused Editor drag-to-reorder fix. Added a shared slot calculation and accent-coloured four-pixel insertion line in the gap between previews (vertical in a grid, horizontal in a single column), including first/last positions. The same calculation controls the drop; no-op positions show no line. Cancellation, leaving the grid and redraw remove the indicator. Existing reorder, keyboard buttons, cover/poster rules, legacy confirmation, undo, file drops and save paths are preserved. No content or public template changes.

Before updating main: Node 22.16.0 syntax check and all four new Studio insertion tests passed. Chromium 144 fixture checks passed at 1440px and 390px in both Clean and Terminal using real pointer dragging, computed marker dimensions/colour, resulting sequence and native keyboard button activation. The fixture uses the real insertion module and CSS, not the authenticated application. Full repository checkout was unavailable because the container could not resolve GitHub; the full Studio suite and existing browser workflow run on main after the isolated pre-push tests. Updated the existing composition integration test to exercise the actual marker, drop and keyboard-accessible reorder path. No signed-in production interaction performed.

## 16 December 2026 - Studio Media Library batch selection

Owner approved multi-selection. Media thumbnails toggle selection with visible check marks and keyboard-accessible pressed states. Selection persists across folder/search/pagination changes; Select visible and Clear selection are explicit. Batch downloads preserve selection order, use existing local recovery and unsaved composition path, report progress and retain failed selections for retry. Unsupported/empty/over-10-MB files are labelled; existing size limit retained pending upload pipeline review. Save and navigation are blocked during transfer via existing transfer guard. No content, auth, Dropbox originals or public templates changed. Selection/validation smoke checks passed in connector execution; Node regression fixture added. Full Studio suite, authenticated browser and deployment verification pending.

## 16 December 2026 - Studio publishing interaction repair

Owner reported Publish changes did nothing and authorised repair. Replaced native browser save confirmation with explicit in-page dialog, surfaced guard and GitHub error messages beside publish control, added upload/commit progress and immediate recovery snapshot before save. Existing non-force update and content conflict checks remain; no post content changes. Pure guard/error smoke tests passed in connector execution; regression fixtures added. Root cause of owner browser failure not reproduced; full Studio suite, authenticated publishing and deployment verification pending.

## 2026-12-16 - Studio editor save

Owner saved cork-midsummer-festival-2026 (published). Existing unknown metadata retained. Build verification pending.

## 16 December 2026 - Immediate Studio media removal

Owner approved repair after Remove did nothing. Removed native confirmation dependency for both ordered and recognised legacy media; removal edits only the unsaved composition, with existing undo history and original upload references retained. Ordered removal uses object identity rather than a captured array position; removing the cover recomputes from remaining sequence, while removing unrelated items preserves the cover. Existing save/publish and original files unchanged. Removal identity smoke checks passed in connector execution; regression fixtures added. Full Studio tests and authenticated browser/deployment verification pending.

## 2026-12-16 - Studio editor save

Owner saved cork-midsummer-festival-2026 (published). Existing unknown metadata retained. Build verification pending.

## 16 December 2026 - Cardopoli Post Manager merge pilot

Owner approved Merge posts. Added contextual action for two or more selected Work posts, main-post choice and review dialog for title, combined text, media order and cover. Git blobs copied under source-specific paths; Dropbox references retained; unsupported relative embeds or special book posts rejected. Source posts kept in place as recoverable drafts (not moved to archive repo), aliases and Tumblr map transferred, display order updated; single non-force commit after explicit confirmation and unchanged-head check. Main metadata retained, tags/categories/disciplines combined; other metadata remains in source drafts. Review is in Posts rather than Studio; link opens resulting post in Studio. No actual posts merged in development. Asset collision smoke check passed in connector; Node fixtures added. Full tests, browser and live build verification pending. Dropbox build media not independently validated.

## 16 December 2026 - Desire Lines in Notes and Tasker

Owner approved extension of shared Notes and Tasker. Registered desirelineseditions.co.uk with its own private Back end folder, and made Notes use Tasker's existing site registry (localhost still supported for notes only). No client folders, customer data, authentication, or existing notes changed. Node syntax and registry checks passed locally; signed-in Dropbox save, task synchronisation and Cloudflare deployment still require live verification.

## 2026-12-17 - Post merge

Merged unit-london-21st-event, unit-london-instagram, unit-london-interiors, unit-london-portraits, unit-london-will-martyr, unit-london-july-event into unit-london. Source posts retained as drafts; aliases and legacy mapping updated. Build verification pending.

## 17 December 2026 - Owner-scoped Desire Lines Tasker bridge

Enrico explicitly approved native Desire Lines Tasker/Notes through his existing Sveltia login. Added two isolated server-to-server adapter routes; they require the exact verified GitHub owner ID and Desire Lines repository write permission, and fix the scope to Desire Lines even if another site is sent. No client or other website records are accessible; existing owner-cookie routes are unchanged. Same Dropbox registry and notes, no duplicate source. No tokens in query strings or logs. Auth/scope unit tests pass. Live authenticated verification still requires the owner. Roll back with revert; keep private records.

## 19 December 2026 - Desire Lines owner check: fixed the redirect setting

Enrico approved. `src/dle-bridge.mjs` called GitHub with `redirect:'error'`, which throws on this Worker's compatibility date (2026-11-10), so the owner check always failed and his real sign-in got "Owner sign-in required" on Desire Lines notes and Tasker. Now `redirect:'manual'`: a redirect is never followed and counts as not the owner. Added a test; all 95 Node tests pass. Same bug fixed on the Desire Lines side the same day (commit f4b4045). Live check: a fake key must still get 403; Enrico to save one real note. Undo: revert this commit. The shared services are moving to the private repo cardopoli/website-services (plan there).

## 19 December 2026 - Phase 2d: Cardopoli Notes and Tasker consumer

Enrico approved moving Cardopoli last after the other three sites were verified. Shared service commit 8e66277 supports Cardopoli's exact existing sources; its GitHub checks passed (run 50554883392), all 92 service tests and 55 live public denial/CORS checks passed. Read-only parity comparison against the four actual private source files reproduced all 24 tasks, including every revision, state, batch and history, without alteration. The inline public-page owner Note retains its existing appearance and uses the existing Sveltia login to reach the fixed shared service; Cardopoli Tasker opens at /manage/tasker/. No bearer in URLs, no redirect following, no uncertain-write retry. Existing Studio, clients, Contact Sheet and pick-write routes remain in place; only Tasker navigation changes. Explicit legacy Note and Tasker routes remain available; config rollback to legacy blocks shared requests and offers old links. No source data or media published. Local client and navigation regression tests passed; full build/deployment and real owner homepage note still to check. Undo: deliberate revert of this commit (no Dropbox rollback).

## 19 December 2026 - Phase 2d: Cardopoli owner verification

Enrico approved recording the final owner test. Homepage note saved at 23:53:33.615 UTC; corresponding prepared Tasker batch 83f2795e-b8ff-4c4c-b7fe-6885deaf8880 at 23:53:53.325 UTC. Private read-only source comparison and independently recomputed task ID and payload revision exactly match the active prepared batch item. Site 9e98c4a deployed with shared configuration; service 8e66277 checks passed (run 50554883392), 92 service tests and 55 live checks; site Studio run 50555171945 passed 89 tests and interface browser run 50555171941 passed. Authenticated request trace not independently observed; no other task completion asserted. Note and picks preserved, owner to import verified result through Tasker. Phase 2 verified across all four sites; Phase 3 remains held. Documentation only; undo by reverting this log commit.

Enrico prefers Cardopoli's compact inline Note panel to the separate note windows on the three other sites. Candidate for a later separately approved UI-only harmonisation, using Cardopoli's in-page interaction while preserving each site's visual identity and existing shared service transport. No UI changes in this commit.

## 20 December 2026 - Phase 3a public Dropbox boundary

Enrico approved securing public Dropbox access before shared media migration. Existing public folder gallery and playlist protocol stays in place; only explicit public downloadable folder shares may list supported media, with short-lived signed capabilities for file and continuation requests and membership/revision verification before temporary links. Raw account paths, arbitrary cursors, protected shares, TIFFs and provider redirects are refused. Existing private picker, Contact Sheet, Studio and client routes unchanged. No unpublished media tested or published. Five isolated Node tests passed; real public gallery compatibility and Cloudflare deployment still to verify. Rollback only to a reviewed safe implementation; do not restore unrestricted public account access. Shared owner picker is a separate service deployment. Phase 3b held.


## 20 December 2026 - Phase 3a opt-in Cardopoli Media Library pilot

Shared Media Library available at /admin/dropbox-media/?service=shared. Existing Media Library, Studio, Contact Sheet and client routes remain the default, and the pilot uses the same interface, existing Sveltia sign-in and direct bearer header with manual redirects, no token in URLs. Authenticated thumbnails load only near viewport with three concurrent requests and revoke object URLs. No uploads, publication, or Dropbox changes. Three isolated client tests and JavaScript syntax check passed. Live unsigned shared endpoint returned 403; full smoke and owner folder/preview/download verification pending. Revert this commit or use original Media Library to roll back; no records changed.


## 20 December 2026 - Phase 3a deployment verification

Public boundary f95fc93: Studio and Interface CI runs 50622320115/50622320118 passed; a deliberately fake raw file ID request returned 403 Public folder share required. No published folder share found in the first 40 public work pages, so actual gallery compatibility still requires a real public fixture. Pilot d51cf04: Studio and Interface CI runs 50622797474/50622797568 passed; the live pilot HTML and both updated JS assets returned 200 with the new shared implementation after Cloudflare deployment, around 12:08 UTC. Service a747ad86 passed 65 live security checks. Owner test remains: sign in normally, open the pilot, browse one Dropbox folder and preview/download an already approved JPEG. No upload or publication. Original picker remains default; no other consumers switched. Phase 3a not yet complete; Phase 3b held. Undo documentation by reverting log only.


## 20 December 2026 - Phase 3a Cardopoli owner acceptance and default Media Library

Enrico confirmed the pilot loads, thumbnails and download work, and approved rollout. Make shared Media Library the default, including Sveltia modal; keep original read-only route explicitly available at ?service=legacy, including an embedded fallback link. Existing Studio import, client routes, public gallery, notes and picks remain unchanged. JavaScript syntax checked; deployment checks pending. Actual owner confirmation is reported by Enrico, not independently traced. Undo: use ?service=legacy or revert this isolated consumer change; no data changes.


## 20 December 2026 - Phase 3a Cardopoli default switch live checks

Commit 0b8e198 deployed: Media Library HTML v4 and refreshed JS returned HTTP 200; JS defaults to shared unless service=legacy. Studio run 50623986425 and Interface run 50623986450 passed. Owner previously confirmed pilot preview/download. Separate public read-only folder fixture returned 503, consistent with missing DROPBOX_* runtime credentials; do not substitute INBOX. Public boundary remains fail-closed. No Dropbox data changed. Phase 3b not started. Documentation only; undo by reverting this log commit.


## 20 December 2026 - Phase 3b private shared lead alerts

Enrico approved shared transactional sender. Bind Cardopoli to website-services CardopoliMail named service entrypoint after shared service 68 live checks and Desire Lines consumer CI passed. Existing lead/brief/profile Dropbox write happens first. Shared alert uses fixed central owner destination, subject/text and validated Reply-To, stable idempotency key. Existing native/Brevo alert stays in place when central Cardopoli sender unavailable before attempting delivery; no fallback after a shared send attempt. Malformed needs field cannot abort a saved form; provider error details not logged. Three isolated tests and JS syntax passed. Full CI/live route and real owner notification pending. No actual brief filed, no mail or data changed. Undo: revert this commit; legacy notification configuration preserved. See website-services docs/mail.md.


## 20 December 2026 - Lead shared mail checks

Consumer 21d5c24 Studio 50625457414 and Interface 50625457397 checks passed. Live read-only GET /inbox returned expected 405 POST only; no real form submitted. New service-binding delivery not verified; existing local alerts preserved until central Cardopoli configuration. No lead or mail data created. Documentation only; undo by reverting this log commit.

## 20 December 2026 - Cardopoli inbox submission boundary

Enrico approved the email audit recommendations. Public /inbox always files to LEADS and never resolves a private client folder; legacy public campaign codes are labels only. Private profile/brief form JS posts to its existing Studio page with the scoped cookie; the Worker checks owner or matching client session, matches client/project/profile body to the authenticated route, rejects unsigned/mismatched requests and retains draft on session rejection. Require same-origin JSON and enforce streamed byte limit before Dropbox. Existing client paths, passcodes, folders, projects, notes and local EMAIL/Brevo fallback retained. Shared acceptance logged without personal information; no extra recipient, no retry after ambiguous delivery. Turnstile/rate controls on public enquiries require subsequent approved configuration; Origin is not bot authentication. Eight focused local tests passed (five boundary tests and three existing mail tests); JS syntax passed. Live denial/build checks and separately approved synthetic owner alert pending. Undo: revert this commit only if necessary, recognising that restores the insecure old private-write endpoint; prefer fixing forward or keeping private submissions disabled. No data removed.

## 20 December 2026 - Inbox boundary live verification and single owner alert test

Commit d65dc1b Studio run 50665916208 and Interface run 50665916177 passed. Cloudflare served updated brief HTML and JS; live signed-out private submission, public missing Origin and public private-profile request each returned 403. No actual client data used in denials. At 18:56 UTC, one owner-approved synthetic enquiry POST returned HTTP 200 and saved LEADS/_inbox/2026-12-20 18-56 TEST - shared email pilot 20 December (Internal test only) - start.md. No new client or project nor payment created. Do not submit again. Email receipt and central delivery path independently unverified; Enrico to confirm receipt; shared accepted marker is in Worker logs if needed. Keep local EMAIL fallback until confirmed. Turnstile and public abuse controls remain pending approved Cloudflare setup. Shared sign-in design recorded in website-services 3bc40bf, checks 50665663196 passed; implementation waits for Paid and approval. Documentation only.

## 20 December 2026 - Owner confirms lead alert receipt

Enrico confirmed the single synthetic lead alert from the prior logged test arrived successfully in Gmail. End-to-end filing and owner receipt confirmed; central versus local sender path remains independently unverified, so the original EMAIL fallback stays in place. No second test sent, no changes to mail or billing settings. Shared sign-in implementation remains gated on Workers Paid and approval. Documentation only.

## 21 December 2026 - Turnstile widget for enquiries (Cloudflare only, no code)

Approved by Enrico. Claude created the Turnstile widget "Cardopoli enquiries" (managed mode, hostnames cardopoli.com and www.cardopoli.com). Public site key: 0x4AAAAAAG5pdnJ09Bwmlxy7 (safe in page HTML). Its secret went straight into the cardopoli Worker as the secret TURNSTILE_SECRET (never shown in chat or repo); saving it redeployed the same code as version e6b70804 at 00:02 UTC; home, Info, Brief and Studio pages checked at 200. Nothing uses it yet: the enquiry-form prototype (ChatGPT, local, not committed) reads TURNSTILE_SECRET and the site key above. Undo: delete the widget in Cloudflare Turnstile and the TURNSTILE_SECRET secret. Note for the earlier entry: the 18:56 UTC test alert went through the shared path; the cardopoli Worker logged "lead alert accepted via website-services" at 18:56:05 UTC (checked by Claude in Workers Logs). The local EMAIL fallback stays until the 3 January review.

## 21 December 2026 - Public enquiry Turnstile protection, prepared switched off

Enrico approved preparing and pushing this isolated change for Claude to review, not activating it. Reuses Claude's existing managed Cardopoli enquiries widget and runtime TURNSTILE_SECRET, with its public site key in the Worker config. INBOX_TURNSTILE_ENABLED is deliberately unset by default; only the exact runtime value true enables protection. GET /inbox?security=1 reports readiness without the secret; ordinary GET /inbox remains 405. Public POST /inbox verifies the one-use token through Cloudflare Siteverify before Dropbox or mail, checks exact cardopoli.com hostname and enquiry action, refuses missing/invalid tokens and provider failures, and never follows redirects. Existing private Studio forms, authentication, filing, shared owner alerts and local EMAIL fallback unchanged. Public form loads the widget only when enabled; a failed security check preserves answers as a draft with a manual download option. A failed status read does not stop the old unprotected flow; enforcement always happens server-side. No new client email, rate-limiting binding, DNS, billing, secret or data changes. Privacy page notes the optional security check.

Tests: 102 local Node Studio, inbox and shared-mail tests passed, including five new security tests and verifying that failed challenges cannot reach storage or mail. Syntax checks passed. CI includes all inbox and mail tests. Local browser rehearsal could not run because Chromium's executable is missing; full Cloudflare build and production browser verification pending. No live enquiry or email sent.

Claude's next step: review this commit and the live deployment; GET /inbox?security=1 must return enabled:false while the current form and private routes work as before. After Enrico's separate yes, set only INBOX_TURNSTILE_ENABLED=true on the Cardopoli Worker (existing public key and secret already configured). Verify the status response has only enabled and the public site key, a missing/invalid challenge gets 403 without Dropbox/email, and mobile/desktop real challenge works. One synthetic owner-approved enquiry must save to LEADS and deliver through shared mail, without duplicates; private signed-in profile/brief forms remain unaffected. If anything fails, immediately set the runtime flag false and confirm the disabled status, preserving all existing data, credentials and legacy EMAIL. Source rollback: revert this isolated commit. Review rate controls separately after the live protection check.

## 21 December 2026 - Claude review of the Turnstile commit (58f3af0)

Reviewed, tested and checked live; nothing activated. Code: the check runs before Dropbox and mail; private signed-in forms skip it; token, hostname (cardopoli.com) and action (enquiry) are verified; redirect manual; 5-second timeout. 102/102 tests passed locally, syntax checks passed, Workers Build passed. Live at 00:2x UTC: GET /inbox?security=1 returned 200 {"enabled":false}; plain GET /inbox 405; a signed-out private profile POST 403; the brief page loads the new script, does not load Turnstile while off, and shows no console errors. No enquiry submitted, no email sent. Open: if Cloudflare cannot be reached the public form refuses the enquiry (503) but keeps the answers as a draft with a download option; Enrico to confirm that choice before activation. Not checked: whether www.cardopoli.com redirects to cardopoli.com (the server check accepts cardopoli.com only).

## 21 December 2026 - Turnstile on for public enquiries

Approved by Enrico (including: if Cloudflare cannot be reached the form refuses and keeps the answers as a draft). Claude set INBOX_TURNSTILE_ENABLED=true on the cardopoli Worker at 00:14 UTC, stored as a hidden runtime value (secret_text) so no other setting was touched; version a389822c. Live checks: GET /inbox?security=1 returns enabled true with the public site key only; a public POST with no pass and one with a fake pass both get 403 challenge-required (refused before Dropbox and mail); a real desktop Chrome got a pass silently, with no visible puzzle, after a few seconds. Not tested: a real phone, and a full real enquiry (none sent; a synthetic one needs a separate yes). www.cardopoli.com redirects to cardopoli.com (Enrico confirmed). Undo: set INBOX_TURNSTILE_ENABLED to false (or delete it) on the Worker; the form then works as before.

## 21 December 2026 - Client email sign-in Phase 2 (prepared switched off)

Enrico approved the one-page design and implementation with no activation. Bind CARDOPOLI_AUTH to CardopoliAuth in website-services (3cd9d19); use Claude's dedicated managed widget (email-login). CLIENT_SIGNIN_MODE absent/passcode keeps every existing client passcode and old cookie working, pilot applies email mode only to TEST, email switches all clients; invalid mode denies non-owner access. AUTH_CARDOPOLI_ENABLED remains off; no runtime settings changed. Owner cp_links, site media, notes, Tasker, public inquiry Turnstile and shared/legacy lead email path unchanged. Exact origin, server-verified six-digit code and 30-day host-only Secure HttpOnly SameSite=Strict opaque session. Only private /04_CLIENTS/<CLIENT>/access.json assignedEmails allow entry; check the current grant and session issue time on every protected request. No account enumeration in visible responses, no send to unassigned addresses, no token in URL, no data written by this deployment. Re-add needs a new session, removing an address denies all its devices for that client; other authorised clients remain available through the chooser. Deny ambiguous/case-variant paths and reserved routes. Always use the same authorised folder for pages, submissions and files; email-mode file downloads stream with range support rather than expose temporary Dropbox links, with no-store private responses. Old passcodes/download route retained for rollback. Existing personal email wording retained; email-mode manual preparation supplies links only, no new automatic templates. Privacy note added. Full procedure and acceptance/rollback in docs/client-email-signin.md.

Tests: all 108 local Studio, inbox, shared mail and client-access tests passed, including six new focused tests with simulated service and Dropbox. Existing shared core 119 tests passed. Browser executable unavailable locally; targeted mobile/desktop real email and file checks must occur in Phase 3. No client folder, assignment, live email, billing, DNS or secret change. CI and production denial checks pending at commit. Claude to verify both builds and keep AUTH_CARDOPOLI_ENABLED unset, CLIENT_SIGNIN_MODE absent/passcode. Phase 3 requires separate approval before creating the private TEST fixture, switching on either flag or sending real code emails. Phase 4 management UI and Phase 5 kit record held.

## 22 December 2026 - Client email sign-in pilot switched on (TEST only)

Approved by Enrico. Dropbox: /04_CLIENTS/TEST and its access.json (version 1, only cardopoli@gmail.com, assigned 13:17:03 UTC, not revoked) already existed from 13:16 UTC; Claude checked it is valid and that neither the folder nor the file has any shared link. Claude added a harmless fixture: TEST/code.txt (TEST) and project PRO-TEST-PH-SAMPLE_DEC26_01 with working/ and deliverables/sample.txt plus deliverables/Extras/second-sample.txt (text only, marked not client work). Pre-checks with sign-in off: /studio/test/_access 404, a stranger saw the passcode page on /studio/test, signed-out private POST 403, enquiry Turnstile on. Both Workers were running the 21 Dec sign-in code (cardopoli 566daca1, website-services a764899a) with nothing newer waiting. At 13:28 UTC Claude set CLIENT_SIGNIN_MODE=pilot on the cardopoli Worker (deployed as 9886ed70) and AUTH_CARDOPOLI_ENABLED=true on website-services (8448ebe8), both stored as hidden runtime values (secret_text) so no other setting changed; both Workers keep_vars. Live after: /studio/test shows "Sign in to your client page" with email field and the sign-in widget (HTTP 401 for a stranger); /studio/rosamond-martin and /studio/fabric-london still ask for the passcode; /studio/test/_access now 200; enquiry protection still on; owner /studio/links 200. No code requested and no email sent. Next: Phase 3 acceptance checks with real codes to Enrico only. Rollback: set CLIENT_SIGNIN_MODE=passcode and AUTH_CARDOPOLI_ENABLED=false (or delete both); keep all records.

## 22 December 2026 - Fix: client sign-in form refused by the Origin check

Enrico tested the TEST pilot in a private window and got "Private page not available." Workers Logs showed his two POST /studio/test/_access requests (13:46:06, 13:46:18 UTC) never reached CardopoliAuth, so the site refused them first. Cause: the sign-in pages were served with Referrer-Policy no-referrer, and browsers then send Origin: null on a form POST, which fails the exact-Origin check. Fix: Referrer-Policy same-origin on the private client responses in src/client-access.js, so the browser sends Origin https://cardopoli.com to cardopoli.com and still sends nothing to other sites. The exact-Origin check itself is unchanged. 108/108 tests pass; the tests use simulated requests, which is why this was missed. Approved by Enrico. Undo: revert this commit.

## 22 December 2026 - First real client sign-in passed (TEST pilot)

After fix 068df2f, Enrico requested a code in a private window at 13:53:31 UTC; "Your cardopoli code" from info@cardopoli.com reached cardopoli@gmail.com the same second; he entered it and reached the TEST client page (13:54, his confirmation). A second request 16 seconds later sent no email (60-second resend limit working). Found: his 13:51:47 request sent nothing because the form was submitted before the managed Turnstile check had finished (it takes a few seconds after load); the form posts silently without a pass. To fix next: keep Send disabled, or show a short "one moment" state, until the sign-in check returns. Remaining Phase 3 checks: wrong code, five guesses, reused and expired code, unassigned email, removed and re-added address, other client pages and files refused, file, ZIP and range download, phone, owner access, rollback. Pilot stays on.

## 22 December 2026 - Prevent sending client sign-in codes before Turnstile is ready

Approved by Enrico after the first real TEST sign-in and Claude's same-origin fix. The initial request and Request another code use the same form: Send starts disabled as One moment…, enables only after an explicit managed-widget pass, and disables as Sending… on submission. Expiry, timeout, error, unsupported browser and blocked/slow script clear the pass and offer Try again without losing the typed address. A returned page must obtain a new pass. Guard keyboard/programmatic requestSubmit and double submission; the server still independently requires the exact Origin, live assignment, Siteverify and rate limits. The existing client cookie, private access, passcode fallback, widget site key and email-login action are unchanged. Keep both pilot switches and the TEST Dropbox fixture as they are; no other tenant, secrets, billing or DNS change.

Verification before push: 112 local Studio, inbox, mail and client-access tests passed; new tests execute the shipped form script with simulated callbacks and verify fail-closed markup, fresh passes, duplicate prevention, retry, expiry and resend. Module and browser-test syntax checked. Local Chromium executable is unavailable, so CI includes a real browser check at 1440px and 390px using the actual rendered form with intercepted provider and POST (no live email). Check the build and browser workflow after push and the real widget readiness on the TEST page before claiming the fix live. No real code sent by these tests. Rollback: revert this isolated commit to restore the previous form without changing the runtime flags, client fixture or shared service.

## 23 December 2026 - Phase 3 acceptance checks for client email sign-in (TEST only, by Claude)

Run 15:30-15:53 UTC in a Chrome without the owner cookie (it saw Rosamond's page as private and /studio/links as signed out), so every check ran as a client. Codes were read from cardopoli@gmail.com. Only TEST was touched; no other client, tenant or setting changed except the brief rollback flip below.

| Check | Result |
| --- | --- |
| Send waits for the sign-in check (fix 01e799b) | Pass: button "One moment…" disabled, then "Send code" |
| Wrong code, five guesses | Pass: five wrong codes refused (401), then the correct code A also refused |
| Code from an earlier request | Pass: refused on the new request |
| Correct code | Pass: signed in (303); chooser lists TEST only; Sign out works |
| Reused code | Pass: the same code again refused |
| Expired code | Pass: correct code C entered 32 s after its 10-minute expiry refused |
| Hourly limit (3 per address per hour) | Pass: fourth request at 15:44 sent no email |
| Unassigned address (cardopoli+nobody@gmail.com) | Pass: no email; same neutral page as an assigned address (no enumeration) |
| Pages and files when signed in | Pass: client page, project page, file 200, range bytes=0-9 206 (10 bytes, content-range 0-9/384), whole ZIP and Extras ZIP valid; all private, no-store; streamed by the Worker, no Dropbox redirect |
| Other clients and private areas | Pass: Rosamond and Fabric still show the passcode page; /studio/TEST 404; working/ folder, encoded traversal and access.json give the Not found page; /studio/links asks for owner sign-in; /studio/leads 404; a form sent as Rosamond refused 403 |
| Address removed | Pass: within 4 s the signed-in browser lost the client page, project (401), file and ZIP (403) |
| Address re-added | Pass: the old sign-in stays refused; a fresh code signs in again |
| Rollback | Pass: CLIENT_SIGNIN_MODE=passcode at 15:51:08 brought back the passcode page for TEST and closed /studio/test/_access (404); pilot restored at 15:51:51, TEST back on email, Rosamond still passcode, enquiry protection still on |

Test fixture: a second test address cardopoli+pilot@gmail.com (Gmail delivers it to the same inbox; the site treats it as a separate person with its own limits) was assigned 15:34, removed 15:47, re-added 15:48 and removed again at 15:52. Final TEST/access.json: only cardopoli@gmail.com active, pilot entries kept as revoked records. Every earlier access.json is kept in TEST/_access-history/ (nothing deleted). Seven code emails were sent, all to Enrico's own inbox.

Not covered: a real phone (Chrome window could not go below 614 px; CI browser checks at 390 px passed); owner access while email mode is on (this browser has no owner cookie; the code lets the owner cookie through before the client check, worker.js lines 177-179). Minor: the Not found page for refused file paths returns status 200 instead of 404; nothing leaks, worth tidying. State left: pilot on (TEST email, other clients passcode). Switching all clients to email sign-in waits for Enrico's approval.

## 23 December 2026 - Clients page: questionnaire link always visible

Enrico could not find the link to the profile questionnaire once a profile was submitted: the button switched to View profile and the link sat inside the folded Share section or inside View. Now each document box (Client details, and each project Brief) always shows Open questionnaire / Open brief (opens in a new tab), next to View when there is a submission. Owner Clients page only (src/links.js); nothing changes for clients. 112/112 tests pass. Undo: revert this commit.

## 23 December 2026 - Clients document preview contrast

Enrico approved the isolated preview correction. Read-only owner browser check: View profile for Rosamond returned the complete 2,506-character Markdown document, not an empty response. Clean mode computed #111 text on #666 background because the new Studio surface assigns --soft to the quiet text colour. Use the paired owner panel, ink and line tokens for the document preview (Clean white/dark, Terminal dark/orange). The document endpoint, storage, history and access checks remain unchanged. Added a desktop/mobile Clean and Terminal browser fixture that consumes the actual preview CSS and checks both computed colours and sample text. Source syntax verified locally; CI and live owner verification after deployment outstanding. No client file modified. Undo by reverting this commit.

## 23 December 2026 - private form identity

Previous preview fix 3046148 passed all six GitHub and Cloudflare checks and was verified live in the owner browser: the same 2,506 characters were displayed on white (#111 on #fff) in Clean mode and orange on black in Terminal mode. Restored the original theme; no Dropbox write.

Enrico approved adding the client heading and project title to the existing private questionnaire and brief, not to public enquiries. The same-path GET ?saved=1 uses the same authorisation branch as submissions, then resolves the actual direct client folder and project metadata. This first increment returns identity only, with private no-store responses and no Dropbox links. An uncreated named project retains the existing slug-based title fallback. Signed-out and other-client cookies refused, owner and authorised client get the same heading. Loading and retry states prevent a blank form if identity cannot be established. Brief assets versioned 20261223-client-heading; the 23 Dec stale-page check (d05e244) remains in place. No pilot or fixture changes. All 24 focused authentication, inbox and mail tests passed locally; HTML/JS syntax checks passed. Live and full CI pending.

## 23 December 2026 - private forms open with the saved answers

Enrico approved (20:32). A client reopening their questionnaire or a project brief saw an empty form, although their answers were in the folder. The same-path GET ?saved=1 (same authorisation as sending, 1961019) now also returns `saved`: the newest answers of that form in the authorised folder (profile.md first, earlier profile-<date>.md copies only if there is none; for a brief the newest brief*.md in that project). Files over 64 KB are skipped. brief.js reads the Markdown back with the form's own questions (`**Label**` blocks, `_(no answer)_` stays empty) and fills the form, with a note naming the date; sending again keeps the earlier file as before. An unsent draft in the browser wins over the saved file, and the note says so. Public enquiry forms unchanged. readText now uses redirect:'manual' like every other Dropbox call. Brief assets 20261223-saved-answers.

Checks: 134/134 unit tests (new test: newest file picked, wrong form type and oversized files ignored, signed-out and other-client refused, nothing written). Browser check on a local copy with Rosamond's real answers: every answer type fills back (text, choices plus other, 10 colours, 11 ratings, links); sending unchanged reproduces her file's answers exactly; draft-wins and no-saved-file cases correct; no script errors. Live check on TEST pending: the TEST folder was found deleted from /04_CLIENTS this evening (not by Claude); restore or rebuild before the live check. Undo: revert this commit.

## 23 December 2026 - saved answers verified live; TEST fixture rebuilt

832f588 passed Studio checks and Interface browser checks; live assets 20261223-saved-answers. The TEST folder had been deleted from /04_CLIENTS (not by Claude, cause unknown); with Enrico's yes it was rebuilt at 20:33 UTC: code.txt "TEST", access.json with only cardopoli@gmail.com active, PRO-TEST-PH-SAMPLE_DEC26_01 with working/ and deliverables/sample.txt. The old _access-history copies went with the deleted folder; they can still be restored from Dropbox's Deleted files if wanted. Live check (owner browser): /studio/test/profile?saved=1 returned saved:null before sending; a dummy TEST questionnaire was sent (profile.md written to TEST); after reload the form opened filled in (name, business, email, ticked choice, 7 long answers) with the note "Your answers from 23 December 2026 are filled in...". No real client file touched. Not yet checked live: a project brief, and the client (not owner) session.

## 23 December 2026 - email sign-in on for all clients

Enrico approved (20:39): Rosamond (his beta client) is the only active client; the others are not active. Read-only check first: no Dropbox share links on /04_CLIENTS or Rosamond's folder, and her deliverables folder is empty. Added /04_CLIENTS/ROSAMOND MARTIN/access.json with the address from her own questionnaire answers, assignedAt 20:42 UTC. Fabric London has no access.json, so it stays closed until an address is added. Worker versions checked (newest = deployed, a6006215), then CLIENT_SIGNIN_MODE=email at 20:40:37 UTC. Live checks: owner Clients page and Rosamond's page open with the owner cookie; without cookies /studio/rosamond-martin, /studio/rosamond-martin/profile, /studio/fabric-london and /studio/test all show "Sign in to your client page" (401), no passcode form anywhere. Still to do: Enrico tells Rosamond (same link, email instead of passcode) and checks sign-in on his phone. Rollback: CLIENT_SIGNIN_MODE=passcode brings back the old passcodes at once (tested 15:51); nothing was removed.

## 23 December 2026 - Clients page: board view of answers (step 1 of the client lab)

Enrico asked to visualise, not edit, a client's replies, and for the client page to become a lab (board, sketches and notes, actions on their links), with the same engine for projects. Step 1, approved: View profile / View brief now opens a read-only Board by default, with a Text toggle for the plain file. New static/js/client-board.js reads the submitted .md with the form's own questions (same rule as brief.js) and draws cards per section: colours as swatches (colours to avoid small and struck through), font ratings set in the actual fonts grouped Love / Fine / No (the @font-face rules are taken from brief.css, one source), tone and choices as chips, references as link cards, long answers as paragraphs; empty sections skipped; labels not in the form (older files) under Other answers. Briefs use the same board with brief.json. Owner page only; nothing written. Owner Clean/Terminal tokens used. Local render of Rosamond's file checked at 1100 and 390 px, no script errors. Next steps held for Enrico: step 2 notes and sketches saved in the client's or project's working/ folder; step 3 actions on their links. Undo: revert this commit.

## 23 December 2026 - breadcrumb on private forms

Enrico found the questionnaire a dead end (only the Studio bar led back). Private questionnaire and brief pages now open with a location breadcrumb (NN/g pattern: each level a link, the current page last and not a link). Owner: ‹ Clients › <client> › [project ›] Questionnaire/Brief, back to the Clients page and that client's card. Client: ‹ Your projects › [project ›] Questionnaire/Brief, back to their own page and project. The same-path ?saved=1 response adds viewer (owner/client), client and project slugs; authorisation unchanged. Assets 20261223-crumbs. 134/134 tests; checked at 390 px. Undo: revert this commit.

## 23 December 2026 - Clients page: clear navigation and labels

Enrico: the client page was a mess to navigate, labels unclear, and the wording should be plain British English, no American corporate jargon. Read-only review first, then checked against how HoneyBook and Dubsado lay out a client project (overview first, one place per kind of thing, a preview of the client's view) and NN/g breadcrumb guidance. Changes, owner page only:
- Breadcrumb ‹ Clients › <client>, matching the forms.
- One rule for link words, so every link says where you land: Client view ↗ (their page as they see it), Questionnaire form / Brief form ↗ (what they fill in), ... in Dropbox ↗ (the folder), View answers (read-only board).
- Sticky jump bar: At a glance · Questionnaire · Projects · Share · Dropbox. In-page jumps keep the address (the address picks the client).
- At a glance: sign-in (assigned email addresses read from access.json, or a warning if none), questionnaire answered or not with date, and each project's brief and finished files. Each line jumps to its section.
- Each project card: Client view, project number with Copy, Brief (View answers / Brief form), Finished files (count; Finished files in Dropbox, Project in Dropbox). The orange Open project button went: it only previewed.
- All sharing in one Share section: Their page, Questionnaire form, each project's brief form and finished files, Write email. Passcode and message buttons only for passcode clients.
- List page: one help entry (How it works › More help); Dropbox buttons named Clients in Dropbox / Enquiries in Dropbox. How it works and Help text updated to the new names.
Wording: Deliverables shown as Finished files (the Dropbox folder keeps its name), Submitted / Not completed became Answered <date> / Not answered yet, Client portal became Their page. 134/134 tests; page script syntax-checked; rendered locally at 1100 and 390 px with no script errors. Undo: revert this commit.

## 23 December 2026 - client side: plain names, same way back, owner strip

Enrico: lab can wait, urgent UI first. Read-only walk through Rosamond's side (sign-in, her page, project page), then:
- Her page: "Client profile" became "About you (questionnaire)"; each project shows "brief to fill in" when no brief*.md is in its folder.
- Project page: breadcrumb ‹ Your projects › <project>, the same pattern as the forms; "Project brief" became "Brief for this project"; bottom link ‹ Your projects.
- Owner-only links moved off the client's buttons into one dashed strip marked "Only you see this:" (‹ Clients page, Client folder / Finished files / Project in Dropbox), so the preview stays the client's page.
- Forms: when Enrico opens a client's form the note says "<Client>'s answers…", not "Your answers"; the unsent-draft note no longer says "you". Assets 20261223-owner-note.
134/134 tests. Undo: revert this commit.

## 23 December 2026 - Clients page simplified around the steps; sign-in emails and enquiries on the page

Enrico: the whole journey from contact to finished files must be clear for him and the client, and the UX was still chaotic: simplify UI and UX as far as possible. Owner pages rebuilt around one idea: each thing has its steps and one Next button.
- List page: each client shows its state (No sign-in email / About them: not answered / N projects). Enquiries have Read (the enquiry as a board, same engine as View answers; server reads only LEADS/_inbox/*.md) and Make client. Dropbox links and Help moved to a quiet footer; search only appears past 8 clients.
- Make client asks for the email address (prefilled from the enquiry): that address is written to access.json, so new clients can sign in without touching Dropbox.
- Client page, top to bottom: Sign-in (who signs in; Change adds or removes an address; Copy page link), About them (Answered <date> with View answers, or Copy link as the primary action; Form), Projects. Each project: steps Brief › In progress › Finished files, then one Next button: Copy brief link (or fill it in yourself on a call) / Finished files in Dropbox / Copy files link; quiet links below (Brief answers, Brief form, Project in Dropbox). The At a glance block, jump bar and the separate Share section are gone: each link now sits next to its step, once. Write email stays at the top.
- Sign-in changes (POST do=access): add or remove one address; removing sets revokedAt (never deleted); before every change the previous access.json is copied to the client's _access-history/ folder.
- Help and How it works rewritten to the same steps and words.
134/134 tests; page script syntax-checked; rendered locally (three project states, sign-in panel, list) at 1000 and 390 px with no script errors. Undo: revert this commit.

## 23 December 2026 - client pages: the same steps as Enrico's

Her page: About you is a filled button "Fill in About you" until profile.md exists, then "About you ✓"; each project shows its step in the same words as the owner page (Brief to fill in / In progress / Finished files ready; her turn in bold). Project page: a steps row Brief › In progress › Finished files with ticks, and "Fill in the brief" as the filled button until a brief exists, then "Brief ✓" (opens it with the answers filled in). Owner strip unchanged. 134/134 tests. Undo: revert this commit.

## 23 December 2026 - live checks of the simplified client flow

Live (owner browser): TEST sign-in add, duplicate refused, bad address refused, remove; two dated copies written to TEST/_access-history/; TEST still signs in with cardopoli@gmail.com only (signed-out request gets the sign-in page, 401). Rosamond: Clients page shows Sign-in, About Rosamond ✓ Answered 23 Dec 2026, New classes at Brief with Next: Copy brief link; her page shows "About you ✓" and "New classes - Brief to fill in"; her project page shows the steps and "Fill in the brief". Fix: the About and project cards lost their outline (older answer-panel style); restored with .card.doc-panel.

## 23 December 2026 - top button renamed, then undone

a675637 renamed the client page's top button "All projects (client view) ↗"; faa59b4 added an All projects list across clients on the Clients list page and moved "Copy all-projects link" to the top of a client. Enrico: just use Client view, remove the rest. Both reverted (da038c7, f9aa0cf): the top button reads Client view ↗ again (it opens the client's list of all their projects, the page to send them), and Copy page link is back in the Sign-in box. Parked: All projects list across clients (hugo-site-kit options.md).

## 23 December 2026 - Past clients: a client database from past jobs

Enrico wanted a visual client database with emails and links, built from jobs already done, inside Clients. Agreed shape: in Clients, folded away; past clients live in one private Dropbox file, not in /04_CLIENTS (the 5 Dec fresh-start decision holds: old folders are only read, never moved).
- Clients list: a "Past clients ›" line under the current clients opens the database (loaded only then, so the daily page stays fast).
- Grid of cards: photo from the client's latest job (Contact Sheet thumbnails, loaded as they scroll into view), name, number of jobs and years, email; search; "Current" marks names that are also current clients.
- Profile: contact name, email, website, Instagram, notes (Save); Email / Website / Instagram buttons once filled; every job with six thumbnails, In Dropbox ↗, On the site ↗ where a portfolio post exists, and "Not theirs" to untag; Make client opens New client prefilled with name and email.
- Sort past jobs (N left): every untagged COMMISSIONS job with four thumbnails, a client name box (suggests names already used), Save (or Enter) and Private; shoots that look private (Contact Sheet's list) sit folded under "Looks private".
- Storage: /03_PROJECTS/ZZ_Websites/Cardopoli.com/Back end/client-archive.json ({version, jobs: {path: {client, private, tagged}}, clients: {name: {contact, email, website, instagram, notes, updated}}}), written with Dropbox revision checks (one retry). Never in the repository: it holds other people's emails. Contact Sheet's job listing moved into commissionJobs() in src/sheet.js and is shared.
134/134 tests; page script syntax-checked; grid, profile and sorting rendered locally with no script errors. Undo: revert this commit (the Dropbox file stays as data).

## 23 December 2026 - Past clients: live check

Live (owner browser): Past clients opens with 77 past jobs to sort (plus the folded "Looks private" ones); thumbnails load as they scroll into view. A tag saved to client-archive.json and was removed again (the file now exists with no tags); a path outside COMMISSIONS and a bad email address were refused. No client data entered by Claude.

## 23 December 2026 - Cancel project

Enrico asked whether a project can be cancelled from the admin; approved the design. Each project card gains a quiet "Cancel project" (with a check). It writes status.txt ("cancelled") into the project folder; nothing is moved or deleted and the project number stays used. On the Clients page cancelled projects fold into "Cancelled (n)" with Restore (status.txt then says "active"). For the client a cancelled project disappears from their list, and its page, files, ZIP, brief, saved answers and sending all answer Not found; Enrico still sees everything. The check runs only after sign-in (a signed-out request never reaches Dropbox); results are cached 60 s per worker instance and cleared when Enrico cancels or restores. New code: projectStatus / cancelledFor / forgetCancelled in src/projects.js; check in src/worker.js; her list in src/studio.js; POST do=status in src/links.js. New test for the closed project; 135/135 tests. Undo: revert this commit (status.txt files then do nothing).

## 23 December 2026 - Cancel project: live check

Live on TEST (owner browser): cancelling PRO-TEST-PH-SAMPLE_DEC26_01 wrote status.txt; the client's list showed no projects and the Clients page flagged it cancelled; Restore set it back to active and it reappeared ("Sample - Brief to fill in"). TEST is left active. Rosamond untouched.

## 23 December 2026 - project card: brief buttons say what they do

Enrico found "fill it in yourself" (a link inside the Next sentence) and "Brief form" unclear. Next at the Brief step now has two buttons: Copy brief link (primary) and Fill in the brief yourself ↗, with "Send <name> the link, or fill it in yourself on a call." Once a brief exists, the quiet links read Brief answers / Edit brief ↗ (opens the form with the answers filled in). Label only. Undo: revert this commit.

## 23 December 2026 - Rename project

Approved: "the name can wait" (Help) had no way to add a name later. Project cards show "Rename project" only while nothing has gone out: no brief and nothing in deliverables. It opens the New project panel prefilled (kind, name, month, year) with the new number previewed and the warning "If you have already sent its brief link, that link will stop working." The server (renameProject in src/projects.js, POST do=rename) re-checks the safe window, keeps the running number unless the month changes, and moves the folder with files/move_v2 (no autorename: a clash is refused). After a brief or finished files exist the way is Cancel project and a new one. 135/135 tests. Undo: revert this commit.

## 23 December 2026 - Rename project: live check

Live on TEST (owner browser): the sample project (has a finished file) shows no Rename, and the server refused a rename ("It already has finished files..."). A throwaway TEST project PRO-TEST-PH-RENAME-CHECK_DEC26_02 was made, renamed to PRO-TEST-PH-RENAMED-CHECK_DEC26_02 (number kept, address renamed-check), then cancelled (kept in Dropbox, hidden). Rosamond's New classes shows the new Next buttons (Copy brief link, Fill in the brief yourself) and Rename project; nothing of hers was changed.

## 24 December 2026 - Past clients: fix names

Enrico sorted all past jobs (90 tagged, 11 private, 38 clients) and needs to correct some. Profile: "Rename" changes the client name on all their jobs (an existing name merges the two; contact details combine, blanks filled from the old record). Each job carries its client name in a box: change it (Enter or leave the box) to move that job to another client; "Back to sorting" untags it. Grid: "Marked private (n)" lists private jobs with "Not private" (back to sorting). Server: POST do=past-rename. 135/135 tests. Undo: revert this commit.

## 24 December 2026 - Post Manager merge: media with the executable flag

Enrico's merge stopped at "Unsupported media file mode: 02.mp4". 38 media files in the repository (16 gif, 15 webp, 7 mp4) are stored as mode 100755 (an upload set the executable flag); the merge accepted only 100644. It now also accepts 100755 and copies merged media as 100644; anything else (links, folders) is still refused. The page imports the module with ?v=20261224 so browsers pick up the change. New test; 136/136. Not done: clearing the flag on the 38 originals (harmless for Hugo; a repository-wide metadata change, held for Enrico). Undo: revert this commit.

## 24 December 2026 - media files: executable flag cleared

Approved: the 38 media files stored as mode 100755 (16 gif, 15 webp, 7 mp4 under content/ and static/) set to 100644 with git update-index --chmod=-x. Mode only: no content change, nothing visible. Kit note: uploads from some machines set the flag; tools reading the repository tree should treat 100644 and 100755 alike. Undo: revert this commit.

## 2026-12-24 - Post merge

Merged black-texture-film, modular-film into modular-identity. Source posts retained as drafts; aliases and legacy mapping updated. Build verification pending.

## 2026-12-24 - Studio editor save

Owner saved re-thinkable-festival (published). Existing unknown metadata retained. Build verification pending.

## 24 December 2026 - Tasker batch e92b7d9c, task 1 of 3: 12 photos added to Unit London

Task portfolio:b753f1e1e0e3f0e760e48afae513eed073c1a585cfc30420dc6f9c9df3755923, revision 6fca29926e2191d1983833a3927a642b1626832252d1713cc4f4c5308131e379 (prepared, exact match). Approved by Enrico 06:56. The 12 selected JPEGs (COMMISSIONS/2018/UNIT: FINAL _DSC7922, _DSC7819, _DSC7964; UNIT_25_07_18/EVENT _DSC8759, _DSC8734, _DSC8655, _R022485, _R022244, _DSC8940; Unit Event Will Martyr _DSC0037, _R025688, _R025682) copied to Dropbox Cardopoli.com/Photos/Portfolio as unit-london-add-01..12-<original>.jpg (originals unchanged) and appended in that order to content/work/unit-london project_media. Post stays published; cover, text, credits and existing 11 photos unchanged; no captions written. No TIFF, no unselected photos. Build and live check: see next entry.

## 24 December 2026 - task 1 verified; task 2 of 3: 2 panoramas added to Unit London

Task 1 (commit bbe321efbd02cee70d13ff68a10a36b5b7712fc9) verified: Workers Build succeeded 07:00:44 UTC; the live /work/unit-london/ page lists all 12 added photos in order and the files answer 200.
Task 2: portfolio:4cf854795a13c4c6fcb724cdde9de5bef697525c6bdab002280266aa31d2e59f, revision c05ac31c0d63da0e89de034f4c1fb64413f25b037da48d95b4c733dfe4ebd0cc (prepared, exact match). COMMISSIONS/2018/UNIT INTERIORS/Selection/MAIN Untitled_Panorama3 and Untitled_Panorama2. At Enrico's request the panoramas were shrunk (originals 14051x6116 / 15616x7036, about 36 MB each) to 6000 px on the long side, JPEG quality 88, about 3 MB each, and uploaded to Photos/Portfolio as unit-london-add-13-Untitled_Panorama3.jpg and unit-london-add-14-Untitled_Panorama2.jpg; originals unchanged. Appended in that order to project_media. Build and live check: next entry.

## 24 December 2026 - task 2 verified; task 3 of 3: reception photo added to Unit London

Task 2 (commit 8a23ffeedb538a962dbac5e408f103683e6680c6) verified: Workers Build succeeded 07:03:50 UTC; the live page lists unit-london-add-13 and -14 after the 12 from task 1 and the panorama file answers 200.
Task 3: portfolio:6302a2db5e6243c110084aefd80e529ffb4d31805815c6d739fef1bf246d2daa, revision b1ed864d531453ce40d363c80180799e32fd23d85521be5b322a3009be2a482a (prepared, exact match). COMMISSIONS/2018/UNIT INTERIORS/Selection/RECEPTION "Unit Interiors + Exhibition0085.jpg" copied unchanged (10.4 MB) to Photos/Portfolio as unit-london-add-15-Unit-Interiors-Exhibition0085.jpg (spaces and + replaced; original unchanged) and appended last to project_media. Build and live check: next entry.

## 24 December 2026 - Tasker batch e92b7d9c: task 3 verified, batch complete

Task 3 (commit 69d31434dc085ab87ba079120c141580567ab030) verified: Workers Build succeeded 07:07:44 UTC; the live /work/unit-london/ page lists all 15 added photos in order (01-12, panoramas 13-14, reception 15). All three tasks verified; results receipt given to Enrico for Tasker Import verified results. Kit note: shrink very large originals (here 36 MB panoramas) before they go into Photos/Portfolio; 6000 px long side is plenty.

## 24 December 2026 - Tasker Apply documented; live state

docs/tasker.md describes Apply. Live: cardopoli build ce0e442 and website-services build 14d5ed0 succeeded (07:17 and 07:13 UTC). Not checked by Claude: the Apply button and dialog in a signed-in browser (this Chrome has no Sveltia sign-in and Claude does not type passwords). Safe first check for Enrico: on the Unit London batch, Apply should report all photos already on the post and add nothing.

## 24 December 2026 - one rules file: AGENTS.md

Enrico approved: AGENTS.md is the only rules file for assistants; CLAUDE.md is now the one line `@AGENTS.md`, which makes Claude Code read AGENTS.md (it reads CLAUDE.md, not AGENTS.md, when both exist; the import works on every version). Edit AGENTS.md only. Undo: revert this commit.

## 26 December 2026 - Clients page: Analysis beside Board and Text

Enrico asked for a client's analysis to sit with their board, and chose "Only me" (owner only, not on the client's pages). View answers and Brief answers gain a third button, Analysis. It shows analysis.md from the same private Dropbox folder as the answers (client folder for the questionnaire, project folder for a brief), read only, with the date it was saved and a warning if the client has answered again since. No file yet: it says so and links to the folder. GET do=analysis in src/links.js, behind the same owner check as do=document; drawn by ClientBoard.notes in static/js/client-board.js (headings, lists, bold and web links as text nodes, never as HTML; #a1b2c3 gets a small swatch). Name the file analysis.md, never profile-*.md or brief-*.md: those are read as the client's own answers. No analysis or client answers go in this public repository.
117/117 Studio, inbox, mail and client-access tests, including a new one: signed-out and signed-in client requests never read or show the file, and nothing is written. Browser check of the real worker against a pretend Dropbox at 1100 and 390 px, Clean and Terminal: no script errors, no overflow, HTML in the file shown as plain text. Undo: revert this commit (analysis.md files stay in Dropbox, unused).

## 26 December 2026 - Proposals page in every client project

Enrico chose "Add a proposals page". A project can now have a proposals/ folder in Dropbox (Clients page > project > Add proposals makes it). Each .md or .txt file in it is one proposal, in file-name order, "# title" on the first line. The client opens /studio/<client>/<project>/proposals, reads them side by side (stacked on a phone), chooses one or "None of these yet", and can comment. Each answer is a new file in the project folder, proposals-answer.md then proposals-answer-<date and time>.md; the newest counts and nothing is overwritten. Enrico gets the usual email alert. The project steps gain Proposals, on both the client's page and the Clients page, only when the folder is there; the Clients page shows the choice and comment, and warns if that proposal was edited afterwards.
Same sign-in, cancelled-project and same-site checks as the brief (src/worker.js); code in src/proposals.js. An answer is refused if the proposal changed while the client was reading. File text is never drawn as HTML. An answer sent from Enrico's own browser is marked as such. A project with proposals can no longer be renamed, as with a brief. A file shows as soon as it is in proposals/, so drafts stay in working/. Not built, by choice: terms, deposits and expiry dates. No proposal or client text goes in this public repository.
Tested with made-up proposals: a new client-access test plus the Studio, inbox and mail tests; browser check of the real worker with a pretend Dropbox at 1100 and 390 px, Clean and Terminal. Undo: revert this commit (proposals and answers stay in Dropbox, unused).

## 26 December 2026 - Clients page: Analysis in one click

Enrico said yes: an Analysis button sits beside View answers and opens the panel straight on analysis.md; pressed again, it closes. A project shows Brief analysis beside Brief answers only when its folder has an analysis.md. View answers now always opens on the board. Still owner only (src/links.js, same owner check). Undo: revert this commit.

## 26 December 2026 - Choose which proposals a client sees, and email them from the site

Enrico said yes to "the site sends it". Each proposal on the Clients page has a tick box. Only ticked ones show to the client or can be chosen; the list is proposals-offered.json in the project folder, saved at each tick. This replaces "a file shows as soon as it is in proposals/": with no list, nothing shows.
Email these opens an email (address, subject, message) and asks to confirm. It goes from ALERT_FROM (info@cardopoli.com) through this Worker's own EMAIL binding, only to addresses that can sign in to that client's page, with a blind copy to ALERT_TO. website-services and sign-in codes are not involved, but Cloudflare's daily sending limit is shared. Refused if the link is missing, the ticks changed, the client uses a passcode, the request comes from another site, or an email went out in the last minute. No automatic sending or resending. A copy with the date is kept as proposals-email-<date and time>.md. Wording: Admin > Settings > Client links > Messages > Proposals email (optional); empty means only the link.
Tested with a pretend Dropbox and mail binding, no real email sent: new client-access test, Studio, inbox and mail tests, browser check at 1100 and 390 px. Still to do: Enrico sends the first real one to their own address from the TEST client. Undo: revert this commit; every file in proposals/ then shows again, so check those folders first.

## 26 December 2026 - Enrico's own proposals page

Enrico asked three times for a page to read the proposals on; the tick list only showed titles. Approved in chat. One clear Proposals button on each project opens `/studio/links#<client>/<project>`: every proposal in full, a tick for each (saves at once), Edit opens the file in Dropbox, and See as client, Copy link and Email these at the bottom. The tick list, email buttons and small proposals links left the project card. Still owner only: the full texts travel only in the owner's `do=client` answer, and tests check that an unticked proposal's words reach no client address, signed in or not. No new files or settings.

## 26 December 2026 - Tidier project card

Enrico said yes to the sketch. Each project now has one row each for Brief, Proposals and Finished files: what it is, where it stands, one button (a second only when a brief analysis exists). The filled button is the next thing to do. The step pills that looked like buttons, the Next line and "In progress" are gone; Edit brief, Copy number, Rename and Cancel are under More. "Client view" is now "See as client" everywhere on the Clients page. Fixed the empty gap under each project (the public site's `.more` rule was reaching it) and the page width, which shrank to fit its contents. Addresses, files and client pages unchanged.

## 26 December 2026 - Introduction above the proposals, and price tables

Enrico asked for proposals to open with a recap of the questionnaire and the client's positioning. `introduction.md` in the proposals folder now shows full width above the choices: hidden until ticked like the rest, shown only with at least one ticked proposal, never something a client can choose. Plain Markdown tables are drawn as tables (built as page elements, never as HTML from the file). Long proposals stack in one readable column. Tests cover the hidden and not-a-choice cases.

## 26 December 2026 - Client system interface pass

Enrico asked for a decent interface everywhere in the client system. Three commits, each can be undone alone; addresses, saved answers and sign-in unchanged. Clients page: sign-in and About them use the same rows as the projects, one filled button on the front page, square corners and one typeface throughout, a readable project-number box (dark grey text on dark grey before), How it works moved into Help, Write email starts with the sign-in address. Client pages and sign-in: full width (they shrank to fit, and sat indented on a phone), steps shown as plain text instead of button-like pills, clearer titles, Back to top only where there are files. Forms: larger fields and choices on a phone, clearer remove buttons. Admin: Client links says which wording is used and which is not.
