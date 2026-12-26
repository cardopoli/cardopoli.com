// Client board: a read-only, visual view of a submitted questionnaire or brief on the owner Clients page.
// Reads the .md the form wrote (brief.js toMarkdown) back with the form's own questions; nothing is edited or saved.
// The same reading rule as brief.js fromMarkdown: a "**Label**" line, then the answer, until the next label or heading.
(function () {
  'use strict';
  var configs = {}, fontsReady = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function config(form) {
    if (!configs[form]) configs[form] = fetch('/brief/forms/' + form + '.json', { cache: 'no-cache', redirect: 'manual' })
      .then(function (r) { if (!r.ok) throw Error('form ' + r.status); return r.json(); });
    return configs[form];
  }

  // The form's own sample fonts: take only the @font-face rules from the form's stylesheet (one source of truth).
  function loadFonts() {
    if (!fontsReady) fontsReady = fetch('/brief/brief.css', { redirect: 'manual' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (css) {
        var rules = (css.match(/@font-face\s*{[^}]*}/g) || []).join('\n').replace(/url\(\.\.\/fonts\//g, 'url(/fonts/');
        var s = document.createElement('style'); s.textContent = rules; document.head.appendChild(s);
      })
      .catch(function () {});
    return fontsReady;
  }

  function frontMatter(md) {
    var out = {}, text = String(md || '').replace(/\r\n?/g, '\n');
    if (text.indexOf('---\n') !== 0) return { meta: out, body: text };
    var end = text.indexOf('\n---', 4);
    if (end < 0) return { meta: out, body: text };
    text.slice(4, end).split('\n').forEach(function (line) {
      var i = line.indexOf(': ');
      if (i < 1) return;
      var k = line.slice(0, i), v = line.slice(i + 2);
      try { out[k] = JSON.parse(v); } catch (e) { out[k] = v; }
    });
    return { meta: out, body: text.slice(text.indexOf('\n', end + 1) + 1) };
  }

  function answers(body, questions) {
    var byLabel = {}, a = {}, extra = [], q = null, label = '', buf = [];
    questions.forEach(function (x) { if (x.label && !byLabel[x.label]) byLabel[x.label] = x; });
    function flush() {
      if (!label) return;
      while (buf.length && !buf[0].trim()) buf.shift();
      while (buf.length && !buf[buf.length - 1].trim()) buf.pop();
      var v = buf.join('\n');
      if (v && v.trim() !== '_(no answer)_') { if (q) a[q.id] = v; else extra.push({ label: label, value: v }); }
      q = null; label = ''; buf = [];
    }
    body.split('\n').forEach(function (line) {
      var m = line.match(/^\*\*(.+)\*\*\s*$/);
      if (m) { flush(); label = m[1]; q = byLabel[label] || null; return; }
      if (/^#{1,2} /.test(line)) { flush(); return; }
      if (label) buf.push(line);
    });
    flush();
    return { a: a, extra: extra };
  }

  var list = function (v) { return v.split(/,\s*/).map(function (x) { return x.trim(); }).filter(Boolean); };
  var lines = function (v) { return v.split('\n').map(function (l) { return l.replace(/^- /, '').trim(); }).filter(Boolean); };
  var isUrl = function (v) { return /^https?:\/\/\S+$/i.test(v); };

  function link(href, text) {
    var x = el('a', 'cb-link', text);
    x.href = href; x.target = '_blank'; x.rel = 'noopener noreferrer';
    return x;
  }

  function chips(values, cls) {
    var w = el('div', 'cb-chips');
    values.forEach(function (v) { w.appendChild(el('span', 'cb-chip' + (cls ? ' ' + cls : ''), v)); });
    return w;
  }

  function swatches(values, avoid) {
    var w = el('div', 'cb-swatches' + (avoid ? ' avoid' : ''));
    values.filter(function (h) { return /^#[0-9a-f]{3,8}$/i.test(h); }).forEach(function (hex) {
      var s = el('div', 'cb-swatch');
      var c = el('span', 'cb-colour'); c.style.background = hex;
      s.appendChild(c); s.appendChild(el('small', null, hex.toLowerCase()));
      w.appendChild(s);
    });
    return w;
  }

  function ratings(q, v) {
    var verdict = {};
    lines(v).forEach(function (l) { var i = l.lastIndexOf(': '); if (i > 0) verdict[l.slice(0, i)] = l.slice(i + 2); });
    var w = el('div', 'cb-rate');
    ['love', 'fine', 'no'].forEach(function (want) {
      var items = (q.items || []).filter(function (it) { return verdict[it.name] === want; });
      if (!items.length) return;
      var group = el('div', 'cb-rate-group ' + want);
      group.appendChild(el('h5', null, want === 'no' ? 'No' : want === 'love' ? 'Love' : 'Fine'));
      items.forEach(function (it) {
        var row = el('div', 'cb-specimen');
        if (it.font) {
          var t = el('span', 'cb-sample', q.sample || it.name);
          t.style.fontFamily = '"' + it.font + '", serif';
          row.appendChild(t);
        } else if (it.image) {
          var img = el('img'); img.src = it.image; img.alt = it.name; img.loading = 'lazy';
          row.appendChild(img);
        }
        row.appendChild(el('small', null, it.name));
        group.appendChild(row);
      });
      w.appendChild(group);
    });
    return w;
  }

  function value(q, v) {
    switch (q.type) {
      case 'many': return chips(list(v));
      case 'one': return chips([v]);
      case 'colours': return swatches(list(v), /avoid/i.test(q.id));
      case 'rate': return ratings(q, v);
      case 'links': {
        var w = el('div', 'cb-links');
        lines(v).forEach(function (l) {
          var i = l.indexOf(' - '), url = i > -1 ? l.slice(0, i) : l, why = i > -1 ? l.slice(i + 3) : '';
          var card = el('div', 'cb-ref');
          card.appendChild(isUrl(url) ? link(url, url.replace(/^https?:\/\/(www\.)?/, '').replace(/\?.*$/, '')) : el('span', null, url));
          if (why) card.appendChild(el('small', null, why));
          w.appendChild(card);
        });
        return w;
      }
      case 'email': return link('mailto:' + v, v);
      case 'long': return el('p', 'cb-long', v);
      default: return isUrl(v) ? link(v, v) : el('p', 'cb-short', v);
    }
  }

  function render(target, md, form) {
    target.textContent = 'Loading board…';
    return Promise.all([config(form), loadFonts()]).then(function (got) {
      var cfg = got[0], fm = frontMatter(md);
      var all = (cfg.sections || []).reduce(function (x, s) { return x.concat(s.questions || []); }, []);
      var parsed = answers(fm.body, all), a = parsed.a;
      var board = el('div', 'cb-board');
      var head = el('div', 'cb-head');
      head.appendChild(el('b', null, fm.meta.business && fm.meta.business !== '?' ? fm.meta.business : fm.meta.name || ''));
      if (fm.meta.business && fm.meta.business !== '?' && fm.meta.name) head.appendChild(el('span', null, fm.meta.name));
      if (fm.meta.received) head.appendChild(el('small', null, 'Received ' + fm.meta.received));
      board.appendChild(head);
      var shown = 0;
      (cfg.sections || []).forEach(function (s) {
        var qs = (s.questions || []).filter(function (q) { return q.type !== 'upload' && a[q.id]; });
        if (!qs.length) return;
        var card = el('section', 'cb-card' + (qs.some(function (q) { return q.type === 'long'; }) ? ' wide' : ''));
        card.appendChild(el('h4', null, s.heading));
        qs.forEach(function (q) {
          var row = el('div', 'cb-q');
          row.appendChild(el('span', 'cb-label', q.label));
          row.appendChild(value(q, a[q.id]));
          card.appendChild(row); shown++;
        });
        board.appendChild(card);
      });
      if (parsed.extra.length) {
        var other = el('section', 'cb-card wide');
        other.appendChild(el('h4', null, 'Other answers'));
        parsed.extra.forEach(function (x) { var row = el('div', 'cb-q'); row.appendChild(el('span', 'cb-label', x.label)); row.appendChild(el('p', 'cb-long', x.value)); other.appendChild(row); });
        board.appendChild(other); shown++;
      }
      target.textContent = '';
      target.appendChild(shown ? board : el('p', 'cb-empty', 'No answers in this file.'));
    }).catch(function () { target.textContent = 'Could not draw the board. The text view still works.'; });
  }

  // Enrico's analysis.md: headings, lists, paragraphs, bold and web links only. Built as text nodes, so nothing in the
  // file can run. A colour written as #a1b2c3 gets a small swatch.
  function inline(target, text) {
    var re = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>)]+)|(#[0-9a-f]{6})(?![0-9a-z])/gi, at = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > at) target.appendChild(document.createTextNode(text.slice(at, m.index)));
      if (m[1]) inline(target.appendChild(el('strong')), m[1]);
      else if (m[3]) target.appendChild(link(m[3], m[2]));
      else if (m[4]) {
        var url = m[4].replace(/[.,;:!?]+$/, '');
        target.appendChild(link(url, url));
        re.lastIndex = m.index + url.length;
      } else {
        var dot = el('span', 'cb-dot'); dot.style.background = m[5];
        target.appendChild(dot); target.appendChild(document.createTextNode(m[5]));
      }
      at = re.lastIndex;
    }
    if (at < text.length) target.appendChild(document.createTextNode(text.slice(at)));
  }

  // Plain Markdown tables: | a | b |, a |---|---| line, then the rows.
  function isRow(line) { return /^\s*\|.*\|\s*$/.test(line || ''); }
  function isRule(line) { return isRow(line) && /^[\s|:-]+$/.test(line) && line.indexOf('-') > -1; }
  function cells(line) { return line.trim().slice(1, -1).split('|').map(function (c) { return c.trim(); }); }
  function table(target, rows) {
    var wrap = target.appendChild(el('div', 'cb-table')), t = wrap.appendChild(el('table')), body, wide = cells(rows[0]).length;
    wrap.tabIndex = 0; wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-label', 'Table');
    rows.forEach(function (row, i) {
      if (i === 1) body = t.appendChild(el('tbody'));
      var tr = (i ? body : t.appendChild(el('thead'))).appendChild(el('tr')), c = cells(row);
      for (var k = 0; k < wide; k++) {
        var cell = tr.appendChild(el(i ? 'td' : 'th'));
        if (!i) cell.setAttribute('scope', 'col');
        inline(cell, c[k] || '');
      }
    });
  }
  function notes(target, md) {
    var box = null, last = null;
    target.textContent = '';
    var lines = frontMatter(md).body.split('\n'), skip = 0;
    lines.forEach(function (line, at) {
      var m;
      if (skip) { skip--; return; }
      if (isRow(line) && isRule(lines[at + 1])) {
        var rows = [line];
        for (var n = at + 2; isRow(lines[n]); n++) rows.push(lines[n]);
        skip = rows.length; table(target, rows); box = last = null; return;
      }
      if (!line.trim()) { last = null; if (box && box.tagName === 'P') box = null; return; }
      if ((m = line.match(/^(#{1,6})\s+(.+)$/))) {
        inline(target.appendChild(el('h' + Math.min(5, m[1].length + 2))), m[2]);
        box = last = null; return;
      }
      if ((m = line.match(/^\s*(?:([-*])|\d+[.)])\s+(.+)$/))) {
        var tag = m[1] ? 'UL' : 'OL';
        if (!box || box.tagName !== tag) box = target.appendChild(el(tag.toLowerCase()));
        last = box.appendChild(el('li')); inline(last, m[2]); return;
      }
      if (last) { last.appendChild(document.createTextNode(' ')); inline(last, line.trim()); return; }
      box = last = target.appendChild(el('p')); inline(last, line.trim());
    });
    if (!target.firstChild) target.appendChild(el('p', 'cb-empty', 'The analysis file is empty.'));
  }

  window.ClientBoard = { render: render, notes: notes };
})();
