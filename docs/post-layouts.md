# Optional gallery layouts

Choose Photos per row in Sveltia for a work post. Automatic, 1, 2, 3 and Slideshow retain existing behaviour. Overview (`overview`) uses left-aligned small same-height photos with natural proportions and generous gaps. Masonry (`masonry`) uses uncropped columns, three desktop and two on smaller screens. Existing viewer links, film handling, info panel and pager remain untouched. No content migration or default change.

The Hugo template already generates c<value> classes; CSS provides coverview and cmasonry. Native multicolumn layout has column-major reading order, matching the existing viewer order. On exceptionally wide images Overview caps width and uses contain, avoiding cropping; their visible height can be smaller. Use a post with mixed orientations for acceptance testing. Check desktop 1440 and phone 390, keyboard viewer, no overflow, no broken images and axe. No visual acceptance claimed until checked. Optional Site Kit candidate after review.
