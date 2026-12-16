# Studio interface

The Tools directory supplies Clean typography, rules, numbering and checkerboards. The website supplies Terminal colours and VT323. Keep static/css/studio-identity.css byte-identical to assets/css/studio-identity.css in cardopoli/tools. Each site serves its own copy and font. Set --studio-font, --studio-accent, --studio-gap, --studio-glow or --studio-scanline on the root to customise the defaults. Use none for glow or transparent for scanlines to disable them.

The data-studio-ui attribute selects clean or terminal. Keep route layout in studio-surfaces.css and workspace rows in studio-workspace.css. Native Sveltia receives only the owner navigation. Never apply colour filters to artwork or its ancestors.

Only marked links under https://cardopoli.github.io/tools/ receive a theme fragment. The receiving application consumes exactly #studio-theme=clean or #studio-theme=terminal. Other fragments are ignored. No account state or media is transferred. Each origin stores its own preference.

Run node tests/identity-browser.cjs with playwright-core and Chrome installed from the repository root. The harness serves local fixtures, blocks external providers and saves screenshots in ui-screens at 1440 and 390 pixels. Check the real signed-in routes and native Sveltia separately.
