# Studio development - owner acceptance guide

Branch studio-development. Never merge until owner approval. No deployment of this branch to the production Worker. Use a local Hugo server or a separate authenticated preview Worker with separate storage and secrets. Existing /studio and /admin/manage routes are production-capable legacy tools; do not use them on a preview bound to production data. Workspace intentionally does not link those mutation interfaces. Existing Dropbox read-only picker requires owner authentication and is optional for local testing.

## Run

Clone private repo, checkout studio-development, npm ci, npm run dev. Open localhost:1313/admin/workspace/. GitHub authentication on localhost requires an approved OAuth callback; without it use source tests and UI shell only. Do not copy tokens or secrets into source. Run node tests/studio-editor.test.mjs and node tests/studio-branch.test.mjs. Run npm run build with approved test media only. Never deploy using the production wrangler config from this branch.

## Manual acceptance

1. Desktop 1440px, mobile 390px, keyboard-only Tab/Enter/Escape; check no clipping, focus visible, headings and labels. Toggle Clean/Terminal and reload. Check all sections.
2. Sign in in an isolated approved environment. Search and filter Posts; open existing post, compare title, credits, body and image order. Save a harmless test draft, verify commit is on studio-development, not main. Test conflict from two tabs. Test preview controls and unsaved warning.
3. Add JPEG, GIF, MP4, MP3, PDF, Dropbox public video link; check playback, ordering, cover and preservation of original media. Verify no TIFF. Check link errors. Upload limit 10 MB. Test Dropbox import only with chosen non-sensitive test media.
4. Test client, contact sheet and Tasker write actions only after fixture storage exists. Verify no production records changed. These modules are not yet implemented in the new workspace.
5. Verify main commit unchanged; compare public pages with baseline. Check build and regression tests. Do not mark checkboxes as passed without actual verification.

## Pending gates

Rich text, automatic migration-free unified legacy ordering, recovery, actual site preview, isolated client/Tasker/contact sheet fixture workflows, global design, settings, browser and accessibility tests, deployment isolation. No claim of release readiness. The current workspace is a first development integration, not a finished replacement.

## Terminal identity

Run `node tests/studio-terminal.test.mjs`. Compare Studio Terminal against the public site's black/orange VT323 mode. Confirm the shared glow is restricted to headings, controls are readable, photographs remain unfiltered, Clean mode is unaffected, and high-contrast preference disables glow. The shared Studio stylesheet derives tokens from public CSS without changing public pages. Future palette edits must keep both in sync.

## Sandbox management

Open Clients, Media, Tasker, Design and Settings in the workspace. Use fictional names only. Create a client/project, archive/restore it, select test filenames and create a test task, review/approve/complete it, save colours and export records. Reload to verify persistence. Local storage is isolated from production; this does not validate live Dropbox or client integration. Run `node --test tests/studio-sandbox.test.mjs`.

## Local demo and CI

Use `/admin/editor/?demo=1` on localhost or an isolated preview. Demo saves text and external media references in local storage only; local binary previews and recovery are supported, but binary saves require authenticated branch mode. Use fictional media only. Legacy Markdown-to-card conversion disabled until build-media compatibility is proven. Test recovery by adding a small non-sensitive local JPEG, reloading, selecting the same draft and clicking Recover. CI runs syntax checks and all Studio tests on branch pushes. No deployment job.

## Interaction refinement

Test the split canvas / inspector at 1440px, 900px and 390px. Command/Ctrl+K opens Quick actions; Escape closes; Enter executes first matching action. Command/Ctrl+S saves only when editing; native text undo remains available in inputs. Check dirty status, transitions, navigation history, reduced-motion preference, and orange/black Terminal contrast. Actual browser acceptance pending.

## Visual text editor

Open a demo post. Visual mode is default for supported paragraph blocks. Edit text directly, select words and apply bold or italic, toggle a heading, press Enter to add a block. Switch to Markdown source and verify protected images, shortcodes, HTML and unsupported blocks survive unchanged. Undo/redo and recovery must refresh visual mode. This intentionally conservative visual editor does not yet provide arbitrary rich HTML, visual tables or fully mixed-media document editing. Browser acceptance required.

## Functional Terminal signal

Borrowed the public terminal-mode.js wave and Links studio-index.js radial pulsation. Ready/error are static; unsaved edits produce slow motion; loading/saving accelerate only during actual activity. Text labels remain visible in Clean mode. Test pause/play, reduced motion, hidden-tab suspension, narrow screens and no false progress claims. Browser acceptance pending.

## Existing video compatibility

Use This Was Tomorrow Code 2 as a legacy shortcode fixture (local MP4, cover poster) and Cork Midsummer Festival as a project_media Dropbox fixture. Studio now exposes recognised standalone legacy videos in media previews and supports replacing their source without migrating their body position or poster. New files and links use project_media. Test original posts unchanged on open/save, replace on a fictional draft, paste Dropbox video links with dl=0 and dl=1, and compare playback and layout. Legacy and new cards are still separate groups; unified ordering and consistent public video presentation remain pending. No automatic conversion.
