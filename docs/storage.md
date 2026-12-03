# Big PDFs: Cloudflare storage (R2)

Uploads through `/admin/` are kept in the GitHub repository, so keep them under 25 MB. For bigger files, either
paste a Dropbox share link into the PDF field (works with no setup), or keep them in Cloudflare's own storage:

1. Cloudflare › **R2 Object Storage**. The first time, it asks you to turn R2 on (the free allowance is 10 GB).
2. **Create bucket**, name it exactly as in `wrangler.jsonc` (e.g. `my-site-files`).
3. In `wrangler.jsonc`, remove the `//` in front of the `"r2_buckets"` line. Commit and push.
4. Upload a PDF to the bucket (drag it into the bucket page). Name it in lowercase with hyphens.
5. In `/admin/`, put `/files/the-file-name.pdf` in the entry's PDF field.

Visitors only ever see `/pdf/<entry>.pdf`, wherever the file really lives.
