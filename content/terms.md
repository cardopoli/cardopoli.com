---
title: Terms
layout: terms
url: /manage/terms/
sitemap:
  disable: true
build:
  list: never
---
Plain names for the parts of Enrico's sites, so requests and docs use the same words. Site-specific names in brackets.

## Page parts
- **Header** - the strip at the top: logo + navigation (`.cp-head`). **Logo / wordmark** - "cardopoli." (`.cp-logo`).
- **Navigation (nav) / menu** - the links INFO, LINKS (`.cp-nav`).
- **Grid** - the homepage wall of projects; each picture is a **tile** or **card** (`.cp-grid li`). Text under a tile = **caption**.
- **Filters** - ALL / STILL LIFE / PEOPLE... above the grid (`.cp-tags`). The "People · 17 projects · Clear filter" line = **filter status** with a **result count** and a **reset**.
- **Opener / hero** - the big picture at the top of the homepage (the gif).
- **Post / project page / detail page** - one project. Its pictures = **gallery**; one picture = **plate**.
- **Mosaic / masonry** - pictures in columns of different heights. **Slideshow / carousel** - one picture at a time with arrows; "1 / 16" = **counter**.
- **Lightbox / viewer / modal** - the full-screen photo view (`.cp-view`). A modal sits over the page and must be closed.
- **Panel / overlay / info card** - the white box with the title and +/x (`.cp-project-panel`). Its parts: **title**, **subtitle** (client line), **body** (text), **disclosure / toggle** (+/x button), **expanded / collapsed** states.
- **Pager / prev-next navigation** - the links at the bottom of a post (`.cp-pager`); the little pictures = **thumbnails / icons**.
- **Footer** - the strip at the very bottom (not used on cardopoli).
- **Pill / chip** - a small rounded label button ("Edit this page" bar).
- **Breakpoint** - the screen width where the layout changes (cardopoli: 640px phones, 900px for two-column Info/Links).
- **Viewport** - the visible part of the screen. **Above the fold** - what shows before scrolling.
- **Sticky** - stays in place while you scroll (the Info/Links picture). **Fixed** - glued to the screen (the panel).

## States and behaviour
- **Hover** - mouse over. **Active / pressed** - being clicked. **Focus** - the element that the keyboard is on.
- **Focus ring / focus indicator / focus outline** - the frame drawn around the focused element (the black frame on the Isabell Giardini photo). `:focus-visible` = only when the browser thinks you're using the keyboard.
- **Focus restoration** - after closing a lightbox, focus goes back to the photo you opened (good for keyboard users; we hide the ring for mouse users with `html.kbd`).
- **FOUC / flash of unstyled (or wrong) content** - a glimpse of the wrong state while the page loads (the panel showing open for a split second).
- **Transition / animation / easing** - smooth change between states; easing = the speed curve. **Micro-interaction** - a tiny one (the arrow nudging on hover).
- **Reduced motion** - a device setting; we switch movement off for those users.
- **Lazy loading** - pictures load only when close to the screen.
- **Tap target** - the touchable area of a link/button (aim for 44 x 44px).
- **Dither / 1-bit / halftone** - turning an image into black-and-white dots (the pager icons; Bayer = ordered dot pattern).

## Code
- **HTML** - the content and structure. **Element / tag** - one piece (`<a>`, `<img>`, `<button>`). **Attribute** - a setting on it (`href`, `alt`).
- **CSS** - the look. **Selector** - which elements a rule hits (`.cp-pager a`). **Class** - a name on elements (`class="cp-pager"`). **Property / value** - `color: black`. **Media query** - rules for a screen size or setting (`@media (max-width:640px)`).
- **JavaScript (JS) / script** - behaviour. **Event / listener** - "when clicked, do this". **DOM** - the page as the browser holds it, which scripts change.
- **localStorage** - small memory kept in the visitor's browser (panel position). **sessionStorage** - same, but only for this tab (the grid trail).
- **Template / layout / partial** (Hugo) - page blueprints in `layouts/`; a partial is a reusable piece (`grid.html`, `cover.html`). **Front matter** - the settings at the top of a post file. **Shortcode** - a snippet usable inside post text.
- **Build** - Hugo turning content + templates into the finished site. **Deploy** - putting the build online (Cloudflare, on push to `main`). **Commit / push / branch** - Git: save a change / send it to GitHub / a separate line of work.
- **Worker** - Cloudflare's small server program (cardopoli's back end: clients, contact sheet). **CMS** - the editor (Sveltia).
- **Accessibility (a11y) / WCAG / axe** - making the site usable for everyone; WCAG = the standard; axe = the checker we run.
- **SEO / meta description / schema.org** - how search engines read the pages.
