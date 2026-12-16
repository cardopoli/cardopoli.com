# Studio editor pilot - 15 December 2026

Cardopoli only. Open /admin/editor/ after signing into Sveltia; Dropbox browsing additionally uses the existing owner cookie. Same main branch and post files. Sveltia remains the default and fallback. No other site or existing post migrated.

First release: searchable post list, draft creation, title/client/layout/draft/cover, draggable media cards, local uploads (10 MB per file), paste media links, direct Dropbox browsing/import within the same limit, original Markdown text, composition preview, explicit save, non-force atomic commit with original post blob conflict check. Unknown YAML fields preserved; complex media YAML refused. Existing standalone Markdown photographs can be explicitly converted into media cards; complex embeds stay in the original body. Existing media order across body and front matter otherwise unchanged. Removing a reference never deletes the asset. Large files use public URLs; private Dropbox links are not automatically made public. Uploads saved to the private GitHub repo; published posts serve their assets publicly. Draft uploads require verification that the build excludes them. No permanent browser autosave, true WYSIWYG rich text, private large-file import or R2 upload yet. Preview is a composition preview, not full site rendering. No migration or rollout before browser/build/round-trip tests and owner acceptance. The user approved Cardopoli, then Hugo Site Kit, enricopolicardo.com, desirelineseditions.co.uk, thiswastomorrow.co.uk last.

Renderer: shared exact-host Dropbox URL normalisation for photo/video/media cards, audio and PDF links. Existing rendering paths maintained. Test fixtures: node tests/studio-editor.test.mjs. No claim of live acceptance until checked.

## Visual refinement

Clean theme uses existing local Inter Tight and IBM Plex Mono fonts, Posts lavender accent, white background and restrained controls. Terminal theme is dark green, monospace, saved locally per browser. Both use the same editing functions. Thumbnail catalogue with explicit All/Published/Drafts filter and grid/list. Published local cover previews are best effort; missing/draft images have placeholders. Existing simple Markdown images shown without migration; enlarged media cards and desktop/mobile composition dialog include recognised legacy images. Preview is approximate, not Hugo-rendered; complex shortcodes remain source text. No save or media pipeline changes. Browser testing pending.

## Isolated development

Owner authorised branch-only development. See docs/studio-development-testing.md. Workspace shell and branch-only post save implemented; live client and Tasker writes intentionally not connected.

## Media insertion indicator - 16 December 2026

Drag a media preview to show an accent-coloured insertion line before dropping. A vertical line marks a slot in a multi-column grid; a horizontal line marks a slot in a single column. Moving across gaps or rows uses the same slot calculation as the eventual drop. No-op positions, leaving the sequence, cancellation and redraw clear the marker. Move earlier/later/first buttons, legacy conversion confirmation, first-item cover rules, poster validation and undo/redo still use the existing reorder operation. The indicator is transient and does not save or publish anything.
