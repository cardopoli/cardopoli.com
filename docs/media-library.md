# Media Library

The Media Library browses connected storage; the Contact Sheet assembles selected media into portfolio requests; the Editor composes and publishes posts. Tasker reviews operational requests, independently of Clients.

Current provider: Dropbox. Local uploads use the Editor. Keep existing `/admin/dropbox-media/` and `/admin/dropbox-picker-api` routes for compatibility. Provider-neutral labels do not imply support for additional storage providers. A future provider adapter should expose list, search, thumbnail and download operations with owner authentication, stable file identity, revision checks and existing file limits. No migration or new provider is enabled.
