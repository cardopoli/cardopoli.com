# Migrating an existing photo-led Hugo site to Cloudflare and Dropbox

Reference implementation: [enricopolicardo.com](https://github.com/cardopoli/enricopolicardo.com), 1 December 2026. The kit's own default remains the native Cloudflare build described in the README. This is an alternative for an established site with large media, a GitHub Actions build and a need for persistent CI caches. The reference site has Hugo under `site/`; the kit has Hugo at the root. Adapt paths and configuration rather than copying the workflow blindly.

## Architecture

- GitHub private repository: Markdown, Hugo layouts, CSS/JS, Sveltia configuration, media manifest, interface assets and new local uploads.
- Dropbox: original media library, with separate photos and files folders. Only explicitly public website media belongs in a shared folder.
- GitHub Actions: restore verified originals into the original Hugo page-bundle paths, resolve new relative media, reuse Hugo resource cache, build HTML and responsive WebP images.
- Cloudflare Worker: publish changed static assets only, serve selected oversized PDFs from Dropbox with range requests. Cloudflare also manages the domain and DNS.
- Sveltia continues to edit GitHub; no new CMS, database or frontend architecture is needed.

This is **not** a fully dynamic Dropbox image CDN: images still become Hugo-generated static assets; originals are cached in CI, and ordinary builds still restore the originals and run Hugo. A dedicated media processing service is a future option, not a delivered feature.

## 1. Parallel deployment

1. Keep the existing site running. Create a Cloudflare API token scoped to the correct account with Workers deployment permission (Edit Cloudflare Workers template), and locate the account ID.
2. In GitHub Settings > Secrets and variables > Actions, create `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Do not paste token values into chat or commit them. Put Dropbox folder download URLs in repository secrets as well; `PHOTOS_URL` is the legacy photos-only fallback. For new implementations use a separate `MEDIA_FOLDER_URL` secret for the complete library. The reference workflow currently has its public complete-library share URL inline; do not copy that URL into another site.
3. Use the reference `.github/workflows/site.yml`, `wrangler.jsonc` and `src/worker.js` as examples. Configure your own Worker name, Hugo output directory, asset binding, routing, Hugo version and base URL. For the reference site, assets directory is `./site/public`, Worker name is `enricopolicardo`, Hugo 0.170.1. The kit's root layout and native build differ.
4. Build in Actions, preflight asset sizes/count, then run `npx --yes wrangler@4 deploy --config wrangler.jsonc`. Check the actual deployment URL in logs. A green build is not proof of Cloudflare success if the script catches failures.
5. For the reference workflow, automatic Cloudflare publishing is enabled unless `CLOUDFLARE_PUBLISH=false`; manual dispatch accepts `cloudflare_preview=true` and `refresh_photos=true`. Keep GitHub Pages publishing for the transition.

## 2. Oversized assets

The reference deployment found one 56,155,323-byte PDF beyond the 25 MiB static asset limit. It is excluded only during the Cloudflare upload and restored afterwards for Pages fallback. The Worker serves the same generated PDF URL, streams the original Dropbox public share link, forwards Range and conditional request headers, supports GET/HEAD and preserves the existing reader. This is a specific route for Branded Trash, not a generalised media proxy. It still downloads the PDF during Hugo's build. For new kit sites prefer the existing clean /pdf/ mapping and R2/Dropbox proxy described in storage.md and dropbox.md. Check current Cloudflare limits before deployment; the reference preflight conservatively allows 20,000 files and 25 MiB per asset.

## 3. Remove verified duplicates, never guess

1. List the complete Dropbox folder recursively. A shared folder's metadata resolves its real path. Inventory tracked media from Git's tree API, including blob SHA and byte size.
2. File-size matching only identifies candidates. Download the shared-folder ZIP in CI and verify each candidate using Git's blob SHA-1: hash the bytes of `blob <decimal size>\0` followed by the complete file contents. Do not use Dropbox content_hash as if it were a Git blob SHA.
3. Preserve a mapping of original Git paths, blob hashes, byte sizes and candidate Dropbox paths. The reference manifest is `site/tools/media-audit.json`. The audit workflow compared all 397 files successfully (run 46747835826); four entries had more than one byte-identical candidate. Zero unmatched. Total 680,106,668 bytes.
4. Test a disposable build checkout with identical tracked originals temporarily removed. Restore into exactly the previous bundle paths using `site/tools/restore_originals.py`, verifying each hash; cache originals by blob identity. Preserve newer local uploads. Fail closed if any required original cannot be restored. This preserves existing Markdown references, covers and responsive image rendering without changing hundreds of posts.
5. Inspect a preview, galleries, covers, reader and download links. The reference test run 46748626218 restored all 397 and published to Cloudflare; its Pages fallback failed because the uploaded artifact could not subsequently be found. The user confirmed the Cloudflare preview worked.
6. Create a recovery branch before removing anything; reference `backup/pre-dropbox-media-cleanup` at ae7d96becc1c7ab3e10f340972d3c4476e5968d0. Re-fetch main and compare every blob SHA before removing tracked files. Never overwrite concurrent Sveltia/AI edits or force-push.
7. Remove only verified duplicates; retain the manifest, restoration script and cache steps permanently. Remove temporary audit workflow and script. Reference cleanup commit e95c65921cd3cbc30837d9e29b45686d104a6057; successful rebuild run 46756398445 restored all 397 and deployed. No Git history was rewritten. Backup is in the reference repo, not copied to the separate archive repo.

## 4. Domain migration and cutover

- Import and compare DNS records, including email MX/TXT, before changing nameservers. Registrar transfer, DNS activation and Worker custom domain routing are distinct operations. The registrar can remain separate; transferring it is optional.
- After Cloudflare zone is active, Worker Settings > Domains & Routes > Add > Custom Domain. Add apex and www as appropriate, verify HTTPS and canonical redirects. Preserve old DNS details for recovery.
- Verify the actual custom domain in a browser; test home, project, photo, PDF reader, old Tumblr URLs and CMS sign-in. Update auth Worker's ALLOWED_DOMAINS if needed. Do not disable the old publishing target before cutover.
- In reference GitHub Actions repository variables set `CLOUDFLARE_ONLY=true` after confirmation. It skips Pages artifact upload and deployment only when Cloudflare succeeds. This is a publishing fallback, not automatic DNS failover; it does not disable the Pages service itself. Keep existing site live if build fails.
- User confirmed domain registered and functional and variable set. Independent live routing and first post-variable deployment still need verification in logs.

## 5. Performance and maintenance

The previous workflow cached a whole photo library on fallback and used a cache key that changed on prose edits. The reference now:
- caches the verified original library keyed by manifest hash;
- checks local/restored media first; only fetches fallback Dropbox media for unresolved references or explicit refresh;
- caches resolved fallback subset by unresolved-reference signature, including misses;
- uses `site/tools/media_revision.py` to key Hugo resources by tracked media, Markdown media references/shortcodes/URLs, rendering templates, configuration, restoration scripts/manifest and Hugo version. Ordinary prose or CSS-only changes with unchanged media references reuse the same key. Template changes conservatively invalidate it. Hugo still resolves images.
- keeps responsive sizes 480/960/1600 WebP and up to 2048 for viewer (reference site, not mandatory kit defaults);
- deploys only changed Cloudflare static assets and avoids the redundant ~506 MB Pages upload after successful Cloudflare deployment.

Reference optimisation commit 5a712892e256644b673c9d862367a2b1c0a05165. Not yet benchmarked. Before this change the 46756398445 build logged 45.5 seconds for Hugo, 1,448 processed images (not necessarily newly resized), cache restores around 639 MiB originals and 489 MiB resources, and no updated Cloudflare assets. Do not promise instant builds or zero processing. Cache eviction, new media, remote URL changes and fresh runners can still add time.

## 6. Troubleshooting and recovery

- Cloudflare preflight says oversized asset: stream it or use R2; never silently discard a referenced PDF.
- Pages says no artifact named github-pages despite successful upload: check actual upload and artifact metadata in the logs. Node/punycode warnings alone are not the cause. Reference run 46748626218 had successful Cloudflare publishing, and Pages could not retrieve its 506 MB artifact. Do not mistake Pages failure for a media failure.
- Missing originals: restore the source from Dropbox or recovery branch. Do not change the expected hash to hide mismatches. New files can still be uploaded locally and need a separate verification before removal.
- Cache cold or expired: rehydrate from original folder ZIP. Preserve verified Dropbox files, share permissions and manifest. Don't rename/move originals casually (matching by bytes may recover a rename but not an edited original).
- Rollback: use the backup branch as recovery source; restore files selectively in a new commit, preserving subsequent text/design edits. Re-enable Pages publishing by unsetting CLOUDFLARE_ONLY if needed; restore prior DNS only if appropriate.
- Do not rewrite Git history simply to reduce active checkout size. The 680 MB reduction refers to the current branch, not all Git objects or history.

## References

- [Reference repository](https://github.com/cardopoli/enricopolicardo.com)
- [Verification](https://github.com/cardopoli/enricopolicardo.com/actions/runs/46747835826)
- [Restoration test](https://github.com/cardopoli/enricopolicardo.com/actions/runs/46748626218)
- [Cleanup build](https://github.com/cardopoli/enricopolicardo.com/actions/runs/46756398445)
- [Site-specific notes](sites/enricopolicardo.md)


## Nested photography collections

See [Nested collections](nested-collections.md) for the explicit folder-move policy, manifest migration and Mitteleuropa regression. The existing flat kit catalogue is not converted to nested mode by default.
