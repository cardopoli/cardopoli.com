/* Posts (/admin/manage/) for cardopoli.com. The Posts page is the same on every site (hugo-site-kit);
   only this file differs. 'Filters' are cardopoli's seven (data/site.yml). See hugo-site-kit docs/backend.md. */
window.POSTS = {
  repo: 'cardopoli/cardopoli.com', branch: 'studio-development',
  sections: [{ label: 'Work', path: 'content/work', collection: 'work', url: '/work/{slug}/' }],
  groups: { word: 'category', words: 'categories', list: ['commissions', 'personal', 'ecom', 'still-life', 'people', 'creative-direction', 'motion'], none: 'They only show under All on the home page.' },
  clients: true,
  tags: true,
  order: 'data/order.yml', orderPages: 'all', homeLabel: 'Home page grid',
  homeSwitch: true,
  dates: false,
  // Organise tab: discipline > genre > client > project (organising only, not shown on the site)
  organise: { levels: [
    { field: 'discipline', names: {"photography":"Photography","motion":"Motion / video","creative-direction":"Creative / art direction","graphic-design":"Graphic design","brand-strategy":"Brand strategy","marketing-strategy":"Marketing strategy","digital-marketing":"Digital marketing","web-design":"Website design","website-management":"Website management","consultation":"Consultation"}, only: ["photography","motion","creative-direction","graphic-design","brand-strategy","marketing-strategy","digital-marketing","web-design","website-management","consultation"] },
    { field: 'projects', names: { 'still-life': 'Still life', people: 'People', ecom: 'E-com' }, only: ['still-life', 'people', 'ecom'] },
    { field: 'client' },
  { field: 'project' },
  ] },                     // a portfolio, not an archive: no Date column, posts A-Z                 // Off / On the homepage: off-homepage posts show only under a filter
};
