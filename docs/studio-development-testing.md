# Studio production beta - acceptance

Studio is now intended for /admin/workspace/ on cardopoli.com. /admin/editor/ saves to main after explicit confirmation. /admin/editor/?demo=1 is local fictional testing only. Retain Sveltia /admin/ and existing clients, Tasker and contact sheet tools. Rollback baseline: fa2fd4ea28eff379bb5d7952c0f240cafdb526fe.

## Test before regular use

1. Sign into Sveltia and Clients as usual. Open Studio, toggle Terminal, confirm orange and black, wave status and keyboard shortcuts.
2. Test a fictional demo post first: visual text, Markdown source, preview, undo and recovery. Demo does not commit.
3. Create a harmless real draft, save, confirm main commit and draft unpublished. Open an existing post without saving. Verify media, layout and original metadata.
4. Test Dropbox picker, local JPEG, Dropbox MP4 link and existing video shortcode. Do not migrate existing legacy media; cross-format reorder is unfinished.
5. Verify mobile widths, accessibility, published portfolio and client access. Live management links point to existing tools, sandbox is not live integration.

Production Worker config retained. Automated tests and deployment verification required; no claim of full browser acceptance.
