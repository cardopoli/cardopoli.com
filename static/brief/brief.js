/* Brief page: public forms submit to /inbox (LEADS); private Studio forms submit to their authenticated page.
   If delivery fails, the visitor can keep the .md file to email.
   Old notes: builds a form from forms/<name>.json (?f=<name>, default 'brief') and turns the answers into a .md file.
   One page, many forms: each form is a JSON file edited in Sveltia (Forms).
   Step 1: "Send" saves brief.md to the client's computer. Step 2 will post it to the inbox worker. */
(function () {
  'use strict';

  // Version of this script as loaded (from ?v= on its tag). A page left open for days keeps running the
  // version it loaded; before sending we compare it with the page as served now (see checkFresh).
  var loadedVersion = ((document.currentScript && document.currentScript.src || '').match(/[?&]v=([^&#]+)/) || [])[1] || '';

  var params = new URLSearchParams(location.search);
  // the address names client and project:
  //   /studio/<client>/profile           the client's profile (form 'profile', saved as <client>/profile.md)
  //   /studio/<client>/<project>/brief   a project brief (form 'brief', saved in the numbered project folder)
  //   older: /brief/?c=<client>&f=<form>
  var parts = location.pathname.split('/').filter(Boolean);
  var clean = function (v) { return (v || '').replace(/[^a-z0-9-]/gi, '').toLowerCase().slice(0, 40); };
  var isProfile = parts[0] === 'studio' && parts.length === 3 && parts[2] === 'profile';
  var fromPath = parts[0] === 'studio' && (isProfile || parts.length >= 4);
  var code = clean(fromPath ? decodeURIComponent(parts[1]) : params.get('c'));
  var project = isProfile ? '' : clean(fromPath ? decodeURIComponent(parts[2]) : params.get('p'));
  var formName = isProfile ? 'profile' : ((params.get('f') || 'brief').replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'brief');
  var draftKey = 'brief-draft:' + formName + ':' + (code || 'none') + ':' + (project || '');
  
  var config = null, context = null;
  var form = document.getElementById('form');
  var security = fromPath ? 'off' : 'pending';
  var securityToken = '', widget = null;

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else if (attrs[k] !== false && attrs[k] != null) n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function store(get, value) {
    try {
      if (get) return JSON.parse(localStorage.getItem(draftKey) || '{}');
      localStorage.setItem(draftKey, JSON.stringify(value));
    } catch (e) { return {}; }
  }

  // ---- Building the form ----------------------------------------------------

  function labelFor(q, tag) {
    var l = el(tag || 'label', { text: q.label, class: q.required ? 'req' : '' });
    if (tag !== 'legend') l.setAttribute('for', 'q-' + q.id);
    return l;
  }
  function hint(q) { return q.hint ? el('p', { class: 'hint', text: q.hint }) : null; }

  function choices(q, multiple, name) {
    var wrap = el('div', { class: 'choices' });
    (q.options || []).forEach(function (opt) {
      wrap.appendChild(el('label', null, [
        el('input', { type: multiple ? 'checkbox' : 'radio', name: name || q.id, value: opt }),
        el('span', { text: opt })
      ]));
    });
    return wrap;
  }

  var builders = {
    text: function (q) { return [labelFor(q), hint(q), el('input', { type: q.type === 'email' ? 'email' : 'text', id: 'q-' + q.id, name: q.id, required: !!q.required, autocomplete: q.id === 'name' ? 'name' : q.id === 'email' ? 'email' : 'off' })]; },
    date: function (q) { return [labelFor(q), hint(q), el('input', { type: 'date', id: 'q-' + q.id, name: q.id, required: !!q.required })]; },
    long: function (q) { return [labelFor(q), hint(q), el('textarea', { id: 'q-' + q.id, name: q.id, required: !!q.required })]; },
    one: function (q) { return [labelFor(q, 'legend'), hint(q), choices(q, false)]; },
    many: function (q) {
      var c = choices(q, true);
      var parts = [labelFor(q, 'legend'), hint(q), c];
      if (q.other) parts.push(el('input', { type: 'text', class: 'other', name: q.id + '__other', placeholder: 'Other', 'aria-label': 'Other' }));
      if (q.max) c.addEventListener('change', function () {
        var boxes = c.querySelectorAll('input');
        var n = c.querySelectorAll('input:checked').length;
        boxes.forEach(function (b) { b.disabled = !b.checked && n >= q.max; });
      });
      return parts;
    },
    colours: function (q) {
      var list = el('div', { class: 'swatches', 'data-colours': q.id });
      var picker = el('input', { type: 'color', value: '#888888', 'aria-label': 'Add a colour' });
      var add = el('label', { class: 'addcolour', title: 'Add a colour' }, [document.createTextNode('+'), picker]);
      list.appendChild(add);
      picker.addEventListener('change', function () { addSwatch(list, picker.value, q.max || 5); save(); });
      return [labelFor(q, 'legend'), hint(q), list];
    },
    rate: function (q) {
      var grid = el('div', { class: 'rate' });
      (q.items || []).forEach(function (item, i) {
        var show;
        if (item.font) {
          show = el('div', { class: 'specimen' }, [document.createTextNode(q.sample || item.name), el('small', { text: item.name })]);
          show.style.fontFamily = '"' + item.font + '", serif';
        } else if (item.image) {
          show = el('div', null, [el('img', { src: item.image, alt: item.name, loading: 'lazy' }), el('small', { class: 'hint', text: item.name })]);
        } else {
          show = el('div', null, [el('div', { class: 'noimg', text: 'no image yet' }), el('small', { class: 'hint', text: item.name })]);
        }
        var c = choices({ options: ['love', 'fine', 'no'] }, false, q.id + '__' + i);
        c.querySelectorAll('input').forEach(function (r) { r.setAttribute('aria-label', item.name + ': ' + r.value); });
        grid.appendChild(el('div', { class: 'row' }, [show, c]));
      });
      return [labelFor(q, 'legend'), hint(q), grid];
    },
    links: function (q) {
      var rows = el('div', { 'data-links': q.id });
      var more = el('button', { type: 'button', text: 'Add another link' });
      more.addEventListener('click', function () { addLinkRow(rows); });
      addLinkRow(rows);
      return [labelFor(q, 'legend'), hint(q), rows, more];
    },
    upload: function (q) {
      if (!config.upload_link) return [labelFor(q, 'legend'), el('p', { class: 'hint', text: 'Upload link not set yet.' })];
      var a = el('a', { href: config.upload_link, target: '_blank', rel: 'noopener', text: 'Open the upload page' });
      return [labelFor(q, 'legend'), hint(q), a];
    }
  };
  builders.email = builders.text;

  function addSwatch(list, hex, max) {
    if (list.querySelectorAll('.swatch').length >= max) return;
    hex = hex.toLowerCase();
    if (list.querySelector('[data-hex="' + hex + '"]')) return;
    var x = el('button', { type: 'button', 'aria-label': 'Remove ' + hex, text: '×' });
    var s = el('div', { class: 'swatch', 'data-hex': hex }, [el('i'), document.createTextNode(hex), x]);
    s.querySelector('i').style.background = hex;
    x.addEventListener('click', function () { s.remove(); toggleAdd(list, max); save(); });
    list.insertBefore(s, list.querySelector('.addcolour'));
    toggleAdd(list, max);
  }
  function toggleAdd(list, max) { list.querySelector('.addcolour').hidden = list.querySelectorAll('.swatch').length >= max; }

  function addLinkRow(rows, url, why) {
    var x = el('button', { type: 'button', 'aria-label': 'Remove link', text: '×' });
    var row = el('div', { class: 'linkrow' }, [
      el('input', { type: 'url', placeholder: 'https://', 'aria-label': 'Link', value: url || '' }),
      el('input', { type: 'text', placeholder: 'Why', 'aria-label': 'Why', value: why || '' }),
      x
    ]);
    x.addEventListener('click', function () { if (rows.children.length > 1) row.remove(); else row.querySelectorAll('input').forEach(function (i) { i.value = ''; }); save(); });
    rows.appendChild(row);
  }

  // a rate question with no usable items (no font, no picture yet) is left out, and so is an empty section
  function usable(q) {
    if (q.type === 'rate') q.items = (q.items || []).filter(function (i) { return i.font || i.image; });
    if (q.type === 'rate' && !q.items.length) return false;
    if (q.type === 'upload' && !config.upload_link) return false;
    return !!builders[q.type];
  }

  // Breadcrumb on private forms: where this form sits and the way back. The current page is the last item, not a link.
  function crumbs() {
    var owner = context.viewer === 'owner', client = encodeURIComponent(context.client || ''), project = encodeURIComponent(context.project || '');
    var trail = owner
      ? [['Clients', '/studio/links'], [context.clientName, '/studio/links#' + client]]
      : [['Your projects', '/studio/' + client]];
    if (!isProfile) trail.push([context.projectTitle, owner ? '/studio/links#' + client : '/studio/' + client + '/' + project]);
    trail.push([isProfile ? 'Questionnaire' : 'Brief', '']);
    var nav = el('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' }), list = el('ol');
    trail.forEach(function (t, i) {
      var li = el('li');
      if (t[1]) li.appendChild(el('a', { href: t[1], text: (i === 0 ? '‹ ' : '') + t[0] }));
      else { var cur = el('span', { text: t[0] }); cur.setAttribute('aria-current', 'page'); li.appendChild(cur); }
      list.appendChild(li);
    });
    nav.appendChild(list);
    var header = document.querySelector('#brief header');
    header.parentNode.insertBefore(nav, header);
  }

  function build() {
    config.sections = (config.sections || []).map(function (s) { s.questions = (s.questions || []).filter(usable); return s; })
      .filter(function (s) { return s.questions.length; });
    var root = document.documentElement.style;
    if (config.background) root.setProperty('--bg', config.background);
    if (config.ink) root.setProperty('--ink', config.ink);
    var tc = document.querySelector('meta[name=theme-color]'); if (tc && config.background) tc.content = config.background;
    document.title = config.title;
    document.getElementById('title').textContent = config.title;
    if (fromPath && context) {
      var kind = document.getElementById('form-kind'), heading = document.getElementById('form-context');
      kind.textContent = isProfile ? 'Client questionnaire' : 'Project brief';
      kind.hidden = false;
      document.getElementById('title').textContent = context.clientName;
      heading.textContent = isProfile ? config.title : context.projectTitle;
      heading.hidden = !heading.textContent;
      document.title = context.clientName + ' · ' + (isProfile ? config.title : context.projectTitle);
      crumbs();
    }
    document.getElementById('intro').textContent = config.intro || '';
    config.sections.forEach(function (s, i) {
      var sec = el('div', { class: 'sec', 'data-sec': i });
      sec.appendChild(el('h2', { text: s.heading }));
      s.questions.forEach(function (q) {
        var make = builders[q.type];
        if (!make) return;
        var box = el(['one', 'many', 'colours', 'rate', 'links', 'upload'].indexOf(q.type) > -1 ? 'fieldset' : 'div', { class: 'q', 'data-q': q.id }, make(q));
        sec.appendChild(box);
      });
      form.appendChild(sec);
    });
    form.addEventListener('change', showSections);
    form.appendChild(el('div', { class: 'actions' }, [
      el('button', { type: 'submit', class: 'primary', text: 'Send', 'data-plain': '' }),
      el('span', { id: 'error', role: 'alert' }),
      el('p', { class: 'privacy-note' }, [document.createTextNode('How your details are used: '), el('a', { href: '/privacy/', target: '_blank', text: 'Privacy' })])
    ]));
  }

  // Public forms only: load the challenge when protection is enabled.
  function securityMessage(message) {
    document.getElementById('error').textContent = message;
    document.getElementById('download-answers').hidden = false;
  }
  function resetChallenge() {
    securityToken = '';
    if (widget !== null && window.turnstile) { try { window.turnstile.reset(widget); } catch (e) {} }
  }
  function loadSecurity() {
    if (fromPath) return;
    var manual = el('button', { type: 'button', id: 'download-answers', text: 'Download answers', hidden: true });
    manual.addEventListener('click', function () {
      download(toMarkdown(read()), formName + '-answers.md');
      document.getElementById('error').textContent = 'Email your downloaded answers to info@cardopoli.com.';
    });
    form.querySelector('.actions').appendChild(manual);
    fetch('/inbox?security=1', {cache:'no-store', redirect:'manual'})
      .then(function (r) { if (!r.ok) throw Error('Security unavailable'); return r.json(); })
      .then(function (state) {
        if (state.enabled === false) { security = 'off'; return; }
        if (state.enabled !== true || !state.siteKey) throw Error('Security unavailable');
        security = 'on';
        var container = el('div', {class:'enquiry-check'});
        form.insertBefore(container, form.querySelector('.actions'));
        var script = el('script', {src:'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async:true});
        script.onerror = function () { securityMessage('Security check unavailable. Reload this page or download your answers.'); };
        script.onload = function () {
          try {
            widget = window.turnstile.render(container, {
              sitekey:state.siteKey, action:'enquiry', appearance:'interaction-only', size:container.clientWidth < 300 ? 'compact' : 'flexible',
              callback:function (token) { securityToken = token; },
              'expired-callback':function () { securityToken = ''; },
              'error-callback':function () { securityToken = ''; securityMessage('Security check unavailable. Try again or download your answers.'); }
            });
          } catch (e) { securityMessage('Security check unavailable. Reload this page or download your answers.'); }
        };
        document.head.appendChild(script);
      })
      .catch(function () { security = 'unknown'; });
  }

  // ---- Sections that depend on a choice --------------------------------------
  // A form can name a `selector` question (pick several, e.g. "What do you need?"). A section with `when`
  // (a list of that question's options) only shows when at least one of them is picked.
  function picked() {
    if (!config.selector) return null;
    return [].map.call(form.querySelectorAll('[data-q="' + config.selector + '"] input[type=checkbox]:checked, [data-q="' + config.selector + '"] input[type=radio]:checked'), function (i) { return i.value; });
  }
  function active(s) {
    var p = picked();
    if (!s.when || !s.when.length || p === null) return true;
    return s.when.some(function (w) { return p.indexOf(w) > -1; });
  }
  function showSections() {
    config.sections.forEach(function (s, i) { var d = form.querySelector('[data-sec="' + i + '"]'); if (d) d.hidden = !active(s); });
  }
  // ?pick=photos,video preselects options of the selector question (matched ignoring case and spaces)
  function preselect() {
    var want = (params.get('pick') || '').toLowerCase().split(',').map(function (x) { return x.replace(/[^a-z0-9]/g, ''); }).filter(Boolean);
    if (!want.length || !config.selector) return;
    form.querySelectorAll('[data-q="' + config.selector + '"] input').forEach(function (i) {
      if (want.indexOf(i.value.toLowerCase().replace(/[^a-z0-9]/g, '')) > -1) i.checked = true;
    });
  }

  // ---- Reading answers -----------------------------------------------------

  function allQuestions() { return config.sections.reduce(function (a, s) { return a.concat(s.questions); }, []); }
  function questions() { return config.sections.filter(active).reduce(function (a, s) { return a.concat(s.questions); }, []); }

  function read() {
    var a = {};
    allQuestions().forEach(function (q) {
      var box = form.querySelector('[data-q="' + q.id + '"]');
      if (!box) return;
      if (q.type === 'many') {
        var picked = [].map.call(box.querySelectorAll('input[type=checkbox]:checked'), function (i) { return i.value; });
        var other = box.querySelector('.other');
        if (other && other.value.trim()) picked.push(other.value.trim());
        a[q.id] = picked;
      } else if (q.type === 'one') {
        var on = box.querySelector('input:checked');
        a[q.id] = on ? on.value : '';
      } else if (q.type === 'colours') {
        a[q.id] = [].map.call(box.querySelectorAll('.swatch'), function (s) { return s.dataset.hex; });
      } else if (q.type === 'rate') {
        a[q.id] = {};
        (q.items || []).forEach(function (item, i) {
          var on = box.querySelector('input[name="' + q.id + '__' + i + '"]:checked');
          if (on) a[q.id][item.name] = on.value;
        });
      } else if (q.type === 'links') {
        a[q.id] = [].map.call(box.querySelectorAll('.linkrow'), function (r) {
          var i = r.querySelectorAll('input');
          return { url: i[0].value.trim(), why: i[1].value.trim() };
        }).filter(function (l) { return l.url; });
      } else if (q.type !== 'upload') {
        var f = box.querySelector('input, textarea');
        a[q.id] = f ? f.value.trim() : '';
      }
    });
    return a;
  }

  function restore(a) {
    allQuestions().forEach(function (q) {
      var v = a[q.id], box = form.querySelector('[data-q="' + q.id + '"]');
      if (v == null || !box) return;
      if (q.type === 'many') {
        var known = q.options || [];
        box.querySelectorAll('input[type=checkbox]').forEach(function (i) { i.checked = v.indexOf(i.value) > -1; });
        var extra = v.filter(function (x) { return known.indexOf(x) < 0; });
        if (box.querySelector('.other')) box.querySelector('.other').value = extra.join(', ');
        var c = box.querySelector('.choices'); c.dispatchEvent(new Event('change'));
      } else if (q.type === 'one') {
        box.querySelectorAll('input').forEach(function (i) { i.checked = i.value === v; });
      } else if (q.type === 'colours') {
        var list = box.querySelector('.swatches');
        v.forEach(function (h) { addSwatch(list, h, q.max || 5); });
      } else if (q.type === 'rate') {
        (q.items || []).forEach(function (item, i) {
          var r = box.querySelector('input[name="' + q.id + '__' + i + '"][value="' + v[item.name] + '"]');
          if (r) r.checked = true;
        });
      } else if (q.type === 'links') {
        var rows = box.querySelector('[data-links]');
        if (v.length) { rows.innerHTML = ''; v.forEach(function (l) { addLinkRow(rows, l.url, l.why); }); }
      } else {
        var f = box.querySelector('input, textarea'); if (f) f.value = v;
      }
    });
  }

  // ---- saved answers -> form (the reverse of toMarkdown) ---------------------------
  // The private page can open filled in with the answers already in the client's folder. The .md is read back with
  // this form's own questions: a "**Label**" line, then the answer, until the next label or heading.
  function fromMarkdown(md) {
    var a = {}, byLabel = {}, text = String(md || '').replace(/\r\n?/g, '\n');
    allQuestions().forEach(function (q) { if (q.label && !byLabel[q.label]) byLabel[q.label] = q; });
    if (text.indexOf('---\n') === 0) { var end = text.indexOf('\n---', 4); if (end > -1) text = text.slice(text.indexOf('\n', end + 1) + 1); }
    var lines = text.split('\n'), q = null, buf = [];
    function flush() {
      if (!q) return;
      while (buf.length && !buf[0].trim()) buf.shift();
      while (buf.length && !buf[buf.length - 1].trim()) buf.pop();
      var v = buf.join('\n');
      if (v && v.trim() !== '_(no answer)_') a[q.id] = valueOf(q, v);
      q = null; buf = [];
    }
    lines.forEach(function (line) {
      var m = line.match(/^\*\*(.+)\*\*\s*$/);
      if (m && byLabel[m[1]]) { flush(); q = byLabel[m[1]]; return; }
      if (/^#{1,2} /.test(line)) { flush(); return; }
      if (q) buf.push(line);
    });
    flush();
    return a;
  }
  function valueOf(q, v) {
    var items = function () { return v.split('\n').map(function (l) { return l.replace(/^- /, '').trim(); }).filter(Boolean); };
    if (q.type === 'many') return v.split(/,\s*/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (q.type === 'colours') return v.split(/,\s*/).map(function (x) { return x.trim(); }).filter(function (x) { return /^#[0-9a-f]{3,8}$/i.test(x); });
    if (q.type === 'rate') {
      var r = {};
      items().forEach(function (l) { var i = l.lastIndexOf(': '); if (i > 0) r[l.slice(0, i)] = l.slice(i + 2); });
      return r;
    }
    if (q.type === 'links') return items().map(function (l) { var i = l.indexOf(' - '); return i > -1 ? { url: l.slice(0, i), why: l.slice(i + 3) } : { url: l, why: '' }; });
    return v;
  }
  function hasAnswers(a) {
    return Object.keys(a || {}).some(function (k) {
      var v = a[k];
      return Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : !!String(v || '').trim();
    });
  }
  function savedNote(text) {
    var note = el('p', { class: 'saved-note', role: 'status', text: text });
    form.parentNode.insertBefore(note, form);
  }
  function longDate(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  // A draft typed in this browser and not yet sent wins over the saved file, so nobody loses what they were writing.
  function fillOnLoad() {
    var draft = store(true), saved = context && context.saved;
    var when = saved ? longDate(saved.modified) : '';
    var whose = context && context.viewer === 'owner' ? context.clientName + '’s answers' : 'Your answers';
    if (hasAnswers(draft)) {
      restore(draft);
      if (saved) savedNote('Showing the changes not yet sent from this browser.' + (when ? ' The last answers sent are from ' + when + '.' : ''));
      return;
    }
    if (saved && saved.markdown) {
      var a = fromMarkdown(saved.markdown);
      if (hasAnswers(a)) {
        restore(a);
        savedNote(whose + (when ? ' from ' + when : '') + ' are filled in. Change anything you like, then press Send to save a new version. The earlier one is kept.');
      }
    }
  }

  var timer;
  function save() { clearTimeout(timer); timer = setTimeout(function () { store(false, read()); }, 300); }

  // ---- brief.md ----------------------------------------------------------------

  function y(v) { return JSON.stringify(v); } // JSON strings and lists are valid YAML

  function toMarkdown(a) {
    var today = new Date().toISOString().slice(0, 10);
    var rated = function (id, val) { var r = a[id] || {}; return Object.keys(r).filter(function (k) { return r[k] === val; }); };
    var props = [
      '---',
      'form: ' + y(formName),
      'client: ' + y(code || ''),
      'project: ' + y(project || ''),
      'name: ' + y(a.name || ''),
      'business: ' + y(a.business || ''),
      'email: ' + y(a.email || ''),
      'received: ' + today,
      'deadline: ' + y(a.deadline || ''),
      'budget: ' + y(a.budget || ''),
      'tone: ' + y(a.tone || []),
      'colours: ' + y(a.colours || []),
      'colours_avoid: ' + y(a.colours_avoid || []),
      'fonts_love: ' + y(rated('fonts', 'love')),
      'fonts_no: ' + y(rated('fonts', 'no')),
      'styles_love: ' + y(rated('styles', 'love')),
      'needs: ' + y(picked() || []),
      'tags: ' + y([formName]),
      '---',
      ''
    ];
    var body = ['# ' + (config.title || 'Brief') + (a.business ? ': ' + a.business : a.name ? ': ' + a.name : ''), ''];
    config.sections.filter(active).forEach(function (s) {
      body.push('## ' + s.heading, '');
      s.questions.forEach(function (q) {
        if (q.type === 'upload') return;
        var v = a[q.id], out;
        if (q.type === 'many' || q.type === 'colours') out = (v || []).join(', ');
        else if (q.type === 'rate') out = Object.keys(v || {}).map(function (k) { return '- ' + k + ': ' + v[k]; }).join('\n');
        else if (q.type === 'links') out = (v || []).map(function (l) { return '- ' + l.url + (l.why ? ' - ' + l.why : ''); }).join('\n');
        else out = v || '';
        body.push('**' + q.label + '**', '', out || '_(no answer)_', '');
      });
    });
    return props.join('\n') + body.join('\n');
  }

  function download(text, name) {
    var blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    var a = el('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function check(a) {
    var missing = null;
    form.querySelectorAll('.invalid').forEach(function (b) { b.classList.remove('invalid'); });
    questions().forEach(function (q) {
      var v = a[q.id];
      var empty = v == null || v === '' || (Array.isArray(v) && !v.length);
      var bad = q.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      if ((q.required && empty) || bad) {
        var box = form.querySelector('[data-q="' + q.id + '"]');
        box.classList.add('invalid');
        if (!missing) missing = box;
      }
    });
    return missing;
  }

  function checkFresh() {
    if (!loadedVersion || !window.fetch) return Promise.resolve(true);
    var check = fetch(location.pathname + location.search, { cache: 'no-store', redirect: 'manual', credentials: 'same-origin' })
      .then(function (r) {
        if (!r.ok) return true;
        return r.text().then(function (html) {
          var now = (html.match(/brief\.js\?v=([^"'&#\s>]+)/) || [])[1];
          return !now || now === loadedVersion;
        });
      })
      .catch(function () { return true; });
    var timeout = new Promise(function (resolve) { setTimeout(function () { resolve(true); }, 5000); });
    return Promise.race([check, timeout]);
  }
  function showStale() {
    var err = document.getElementById('error');
    if (!err) return;
    err.textContent = 'This form has been updated since you opened it. Your answers are saved: reload the page, check them, then press Send again.';
    var again = el('button', { type: 'button', class: 'primary', text: 'Reload the page' });
    again.addEventListener('click', function () { location.reload(); });
    var row = el('p', null, [again]);
    row.style.marginTop = '12px';
    err.appendChild(row);
  }

  function submit(e) {
    e.preventDefault();
    var a = read();
    var missing = check(a);
    var err = document.getElementById('error');
    if (missing) { err.textContent = 'A couple of answers are still needed.'; missing.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    err.textContent = '';
    if (!fromPath && security === 'on' && !securityToken) {
      store(false, a);
      securityMessage('Complete the security check, then press Send again, or download your answers.');
      return;
    }
    var name = formName + '-' + (code || 'answers') + (project ? '-' + project : '') + '-' + new Date().toISOString().slice(0, 10) + '.md';
    var md = toMarkdown(a);
    var btn = form.querySelector('button.primary');
    if (btn.disabled) return;
    btn.disabled = true; btn.textContent = 'Sending…';
    var finish = function (sent) {
      if (!sent) download(md, name);   // no inbox (or no client code): they keep a copy to send by email
      form.hidden = true;
      document.getElementById('thanks').textContent = config.thanks || '';
      document.getElementById('filename').textContent = name;
      document.getElementById('saved').hidden = sent;
      // optional next step (e.g. booking): from the campaign link (?next=) or the form's own next_url
      var nextUrl = params.get('next') || config.next_url || '';
      if (/^https?:\/\//.test(nextUrl)) {
        var link = el('a', { href: nextUrl, class: 'next-step', text: (params.get('nextlabel') || config.next_label || 'Next step') + ' →' });
        document.getElementById('done').appendChild(el('p', null, [link]));
      }
      document.getElementById('done').hidden = false;
      try { localStorage.removeItem(draftKey); } catch (e) {}
      window.scrollTo(0, 0);
    };
    var endpoint = fromPath ? location.pathname : '/inbox';
    var payload = { form: formName, code: code, project: project, profile: isProfile, markdown: md };
    if (!fromPath && securityToken) payload.turnstileToken = securityToken;
    function retain(message) {
      store(false, read()); btn.disabled = false; btn.textContent = 'Send';
      resetChallenge(); securityMessage(message);
    }
    // Before sending: if the form has been updated since this page was opened, stop and ask for a reload
    // (the draft stays). If the check itself fails, send as usual: it must never block a send by mistake.
    checkFresh().then(function (fresh) {
      if (!fresh) { store(false, read()); btn.disabled = false; btn.textContent = 'Send'; showStale(); return; }
      post();
    });
    function post() {
    fetch(endpoint, { method: 'POST', redirect:'manual', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) {
        if (fromPath && (r.status === 401 || r.status === 403)) {
          err.textContent = 'Your Studio session is not available. Your draft is saved. Open your private page and sign in again.';
          store(false, read()); btn.disabled = false; btn.textContent = 'Send'; return;
        }
        if (!fromPath && !r.ok) {
          return r.json().catch(function () { return {}; }).then(function (data) {
            if (data.reason === 'challenge-required' || data.reason === 'security-unavailable') {
              retain('Your draft is saved. Complete the security check or reload the page, then try again. You can also download your answers.'); return;
            }
            if (security !== 'off') {
              retain('Delivery could not be confirmed. Your draft is saved. Please contact info@cardopoli.com before sending again.'); return;
            }
            finish(false);
          });
        }
        finish(r.ok);
      })
      .catch(function () {
        if (!fromPath && security !== 'off') retain('Delivery could not be confirmed. Your draft is saved. Please contact info@cardopoli.com before sending again.');
        else finish(false);
      });
    }
  }

  function loadContext() {
    if (!fromPath) return Promise.resolve(null);
    var url = location.pathname + '?saved=1';
    return fetch(url, {cache:'no-store',redirect:'manual',credentials:'same-origin'})
      .then(function (r) { if (!r.ok) throw Error('Private form unavailable'); return r.json(); })
      .then(function (data) {
        if (!data || typeof data.clientName !== 'string' || !data.clientName ||
            (!isProfile && (typeof data.projectTitle !== 'string' || !data.projectTitle))) throw Error('Missing form identity');
        return data;
      });
  }
  Promise.all([fetch('/brief/forms/' + formName + '.json', { cache: 'no-cache', redirect:'manual' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }), loadContext()])
    .then(function (loaded) {
      config = loaded[0]; context = loaded[1];
      build();
      document.getElementById('form-status').hidden = true;
      fillOnLoad();
      preselect();
      showSections();
      form.addEventListener('input', save);
      form.addEventListener('change', save);
      form.addEventListener('submit', submit);
      loadSecurity();
    })
    .catch(function () {
      document.getElementById('form-status').hidden = true;
      form.textContent = fromPath ? 'Your private form could not be loaded. Sign in again if needed, then reload this page.' : 'The questions could not be loaded. Please try again later.';
      var retry = el('button', {type:'button',text:'Reload page'});
      retry.addEventListener('click',function(){location.reload();}); form.appendChild(retry);
    });

  // For testing: window.__brief.markdown() returns the current answers as brief.md
  window.__brief = { markdown: function () { return toMarkdown(read()); } };
})();
