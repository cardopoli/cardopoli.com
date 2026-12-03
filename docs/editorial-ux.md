# Editorial UX for photography sites

Optional module, not a new default for the publishing catalogue. Reference site: cardopoli/enricopolicardo.com, commits ce7a1fa6008eaa3578f8d30c1b00f16d5c79a2d9 and c4bbd80cfe66c8d9781268a3248641021a73235a.

## Data contract

Keep existing Markdown, project arrays, post slugs, cover field and more markers intact. Add optional top-level fields:
- cover_mode: legacy (default when missing), auto, custom, none. Existing image overrides auto; none suppresses images. Legacy retains previous explicit cover or text-only behaviour, except YouTube thumbnails may be added when no custom cover exists.
- preview_mode: legacy (default when missing), auto, custom, none.
- preview_text: plain short grid caption when custom is selected.

Automatic cover: manually selected image first; then a YouTube thumbnail fetched at build time through the existing resource resolver; then first rendered photo, video poster or PDF first page in auto mode only. PDF covers use the existing lazy reader script. No automatic cover for arbitrary Vimeo, Bandcamp or SoundCloud links unless an image is supplied. Preview auto extracts opening text from rendered content; legacy uses Hugo Summary and existing separators. Full post body unchanged.

## Interface

Reorder Sveltia fields: title/subtitle/projects, full content, cover settings, preview settings, date/visibility, tags/internal name. Use plain language. Keep top-level fields so existing managers can continue patching individual front matter fields. Do not move existing data into nested objects merely for visual grouping. Keep media shortcode identifiers stable; change labels only.

Optional /admin/start/ editorial dashboard links to the existing CMS, Organise work and Site design. Recipes for photography, moving image, publications, sound, writing and mixed media use Sveltia's documented /#/collections/work/new?cover_mode=auto&preview_mode=custom syntax; confirm query prefill in the pinned CMS version and nested folder creation before relying on it. No additional authentication or database. The dashboard is not a replacement for the native editor.

## Integration and verification

Use the reference site's layouts/partials/cover.html, card.html, pager-item.html and existing responsive image and PDF helpers; adapt paths and CSS to each site. Verify build and actual Cloudflare deployment, old cover appearance, old more summaries, YouTube fallback, explicit none/custom, missing thumbnail behaviour, PDF canvas sizing, mobile and CMS editing. Check that the manager preserves new fields. Do not blindly copy photography configuration into a publication or audio-focused site. Production and browser checks for the reference implementation were still in progress at the time of writing.

## Native rich-text toolbar customisation

Verified against Sveltia v0.249.0 source: the field-based editor component API supports `trigger: 'button'` for direct toolbar placement; native image uses this same mechanism. Reference artist-site commit 9bc5d99a31287167743d7db33a290730320f5b11 adds direct controls for Dropbox gallery, video/audio embed and PDF. Keep uploaded video/audio, download and compatibility components in Insert to reduce crowding. Preserve component IDs and shortcode serializers. Check desktop/mobile toolbar layout and insertion/save/reopen before adopting on other sites. No fork, global CSS overrides or DOM interception required. JavaScript syntax checked; live browser verification outstanding.

## Compound controls and live preview (artist site)

Reference commits `ba3a2b628b9b8ff3b703d51a773dbfd319486fe1` and `042ed00c62a08480db6fc8387abb5d5eecd436a6` add admin/editor.js and editor.css. Sveltia v0.249.0 supports registerFieldType, pickFile, getAsset, preSave and registerPreviewTemplate. The custom ep-cover and ep-caption controls are scoped to work; they use transient objects and a preSave handler to flatten values back into cover_mode/cover and preview_mode/preview_text. The old fields remain configured as hidden. Existing legacy values are preserved until migration. Validate asset upload and save/reopen in the browser before wider adoption; syntax and first build succeeded but runtime behaviour is not yet independently tested. The custom work preview includes a grid card and full post using the Hugo-generated admin/preview.css (combined site and design CSS). Automatic caption extraction is approximate and PDF/gallery assets may need the build. No other collection preview is overridden. Do not copy these controls to other sites until runtime verification.

## Archive caption migration completed

Artist site commit `90c17a8403281a2e40e4b897395eb79d450ab4ec`: applied the previously Hugo-verified patch to 72 unchanged posts, verifying all resulting Git blob hash prefixes against that patch. Preserved the separately edited Absences #1 (already preview_mode: none). All 73 posts now use explicit caption settings. Retired the more editor component and the legacy caption choice. New entries use automatic captions when no explicit choice is saved. Legacy server-side fallback remains for old imports, and existing cover behaviour remains independent. The user confirmed the compound controls and preview work before this migration. Final post-migration deployment and browser checks are still required. Do not automatically migrate other sites' archives without independently auditing their rendered captions.
