// cardopoli palette for buttons on the back-end and client pages: each button gets a colour from the palette,
// picked at random, so pages feel a bit 'United Colors'. Plain links (tags, All work, back links) are left alone.
// Add data-plain to any button that should stay plain. The palette: data/palette.yml (and static/admin/config.yml).
(() => {
  const P = ['#ff6b1a', '#c85028', '#b1b4dc', '#c4bad8', '#c99fe6', '#d9adc8'];
  const DARK = new Set(['#c85028']);   // white text reads better on these
  const SEL = '.btn, .lk-btn, button.primary, .next-step, .st-more, .st-zipbtn, button.b, a.b';
  let last = '';
  const paint = el => {
    if (el.dataset.plain !== undefined || el.dataset.painted) return;
    const bg = getComputedStyle(document.body).backgroundColor, hex = c => 'rgb(' + [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join(', ') + ')';
    const ok = P.filter(c => hex(c) !== bg);   // never the page's own colour - the button would vanish
    let c; do { c = ok[Math.floor(Math.random() * ok.length)]; } while (c === last && ok.length > 1); last = c;
    el.dataset.painted = 1;
    el.style.background = c; el.style.borderColor = c; el.style.color = DARK.has(c) ? '#fff' : '#111';
  };
  // back-end tools (<body data-tool>) have one colour of their own, set in /css/backend.css: leave their buttons alone
  if (document.body && document.body.dataset.tool) return;
  const run = root => root.querySelectorAll(SEL).forEach(paint);
  run(document);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches(SEL)) paint(n); run(n); } })))
    .observe(document.documentElement, { childList: true, subtree: true });
})();
