/* hugo-site-kit back end: the black bar on every back-end page, and the small pill inside Sveltia (/admin/).
   Same names, same order, same look on every site. Which tools a site has comes from /backend.json:
     { "site": "This Was Tomorrow", "tools": ["posts", "design", "overview", "tools"], "clients": false }
   ("bar": "worker" leaves the bar to the site's worker, which shows it to the owner only - cardopoli.com.)
   Load it on a back-end page with <script src="/js/backend.js" defer></script> and give the page its tool:
   <body data-tool="posts">  (clients · posts · design · overview · tools · admin). The colours are in /css/backend.css.
   If the site's own worker has already put a bar on the page (cardopoli.com, owner-only), this one stays out. */
(function () {
  var ALL = [
    ['clients', '/studio/links', 'Clients'],
    ['posts', '/admin/manage/', 'Posts'],
    ['design', '/admin/design/', 'Design'],
    ['overview', '/manage/', 'Overview'],
    ['tools', '/tools/studio.html', 'Tools'],
  ];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pick(cfg) {
    var on = cfg.tools || ['posts', 'overview', 'tools'];
    return ALL.filter(function (t) { return t[0] === 'clients' ? cfg.clients : on.indexOf(t[0]) >= 0; });
  }
  function here(path) {
    if (/^\/studio\/links/.test(path)) return 'clients';
    if (/^\/admin\/manage/.test(path)) return 'posts';
    if (/^\/admin\/design/.test(path)) return 'design';
    if (/^\/manage/.test(path)) return 'overview';
    if (/^\/tools\//.test(path)) return 'tools';
    if (/^\/admin\/?(index\.html)?$/.test(path)) return 'admin';
    return '';
  }
  function bar(cfg) {
    var now = here(location.pathname), b = document.body;
    if (!b.getAttribute('data-tool') && now && now !== 'admin') b.setAttribute('data-tool', now);
    if (cfg.bar === 'worker') return; // the worker supplies both authenticated navigation variants
    if (now === 'admin') return pill(cfg);
    if (document.getElementById('cp-owner')) return;   // a server-side bar is already there
    if (cfg.bar === 'worker') return;                      // the site's worker draws it, for the owner only (cardopoli.com)
    var a = function (href, label, on) { return '<a href="' + href + '"' + (on ? ' class="here"' : '') + '>' + esc(label) + '</a>'; };
    var html = '<button type="button" onclick="history.back()" title="Back">‹ Back</button>'
      + '<button type="button" onclick="history.forward()" title="Forward">Forward ›</button><span class="div"></span>'
      + pick(cfg).map(function (t) { return a(t[1], t[2], t[0] === now); }).join('')
      + '<span class="sp"></span>' + a('/admin/', 'Website admin', false) + a('/', 'Website', false);
    var nav = document.createElement('nav');
    nav.id = 'cp-owner'; nav.setAttribute('aria-label', 'Back end'); nav.innerHTML = html;
    b.insertBefore(nav, b.firstChild);
  }
  // Sveltia fills the window, so there it is a small pill, bottom left, opening each tool in a new tab
  function pill(cfg) {
    if (document.getElementById('cp-float')) return;
    var a = function (href, label) { return '<a href="' + href + '" target="_blank" rel="noopener">' + esc(label) + '</a>'; };
    var nav = document.createElement('nav');
    nav.id = 'cp-float'; nav.setAttribute('aria-label', 'Back end');
    nav.innerHTML = pick(cfg).map(function (t) { return a(t[1], t[2]); }).join('') + a('/', 'Website');
    document.body.appendChild(nav);
  }
  function go() {
    fetch('/backend.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; }).then(bar);
  }
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
