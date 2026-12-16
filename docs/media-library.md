# Media Library

The Media Library browses connected storage; the Contact Sheet assembles selected media into portfolio requests; the Editor composes and publishes posts. Tasker reviews operational requests, independently of Clients.

Current provider: Dropbox. Local uploads use the Editor. Keep existing `/admin/dropbox-media/` and `/admin/dropbox-picker-api` routes for compatibility. Provider-neutral labels do not imply support for additional storage providers. A future provider adapter should expose list, search, thumbnail and download operations with owner authentication, stable file identity, revision checks and existing file limits. No migration or new provider is enabled.

## Cardopoli pilot - proposed media interface

The launcher opens independent applications with fixed links and suppresses the referrer. No asset or sign-in data travels with those links. Contact Sheet selections stay in their existing workflow. Open an existing post in Editor to see the saved version only. Submit changes to the selection through Tasker.

Future adapters can expose the following operations inside Studio.

- list(query, cursor, signal) returns a page of references and a continuation cursor.
- A reference contains an opaque session ID, a display name, MIME type, byte count and optional dimensions. Only the adapter knows the provider path.
- read(id, signal) returns a File after a permission check. Keep credentials, temporary links and file paths inside the adapter. Revoke local preview URLs on close.
- A tool can offer a new File for review. Require an explicit user choice of destination and keep the original. An Editor import changes an unsaved composition. A Contact Sheet import changes an unsubmitted selection. Neither can approve or publish.
- External applications stay link-only until there is an approved opt-in transfer mechanism. Never include media references, tokens or private URLs in query parameters, fragments or window messages.

No new provider, permissions or transfer service is enabled by this proposal.
