// Proposals (26 Dec 2026): /studio/<client>/<project>/proposals
//
// Each .md or .txt file in <project>/proposals/ is one proposal, in file-name order. The first "# heading" is its title
// (otherwise the file name). Only the ones Enrico ticks on the Clients page show to the client: the list is
// proposals-offered.json in the project folder, and no list means nothing shows. The client reads them side by side, chooses one, or none yet, and can add a comment.
// introduction.md (or .txt) in the same folder is not a choice: once ticked it shows above the proposals, full width.
// Every answer is a new file in the project folder, proposals-answer.md then proposals-answer-<stamp>.md. The newest
// one counts; nothing is overwritten. sendProposals emails the link when Enrico presses Send, and keeps a copy as
// proposals-email-<stamp>.md. Nobody can reach the files directly, only through this page after signing in.

import { alert } from './inbox.js';
import { settings, projects, findClient, listAll, readText, writeText } from './projects.js';
import { page, esc } from './studio.js';

const MAX_TEXT = 64 * 1024, MAX_COMMENT = 5000, MAX_BODY = 32 * 1024, MAX_PROPOSALS = 12;
const isIntro = name => /^introduction\.(md|txt)$/i.test(name);
const LONG = 2000;   // above this many characters the proposals stack in one readable column instead of side by side
const isAnswer = e => e['.tag'] === 'file' && /^proposals-answer(-.+)?\.md$/.test(e.name);
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } });
const oneLine = s => String(s).replace(/\s+/g, ' ').trim();
export const day = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' }); };

// The proposal files of a project. inside = the project folder's own entries. null = Dropbox could not be read.
async function proposalFiles(env, projectPath, inside) {
  if (!inside) return null;
  const folder = inside.find(e => e['.tag'] === 'folder' && e.name.toLowerCase() === 'proposals');
  if (!folder) return [];
  const entries = await listAll(env, projectPath + '/' + folder.name);
  return entries && entries.filter(e => e['.tag'] === 'file' && !e.name.startsWith('.') && /\.(md|txt)$/i.test(e.name))
    .sort((a, b) => isIntro(b.name) - isIntro(a.name) || a.name.localeCompare(b.name, 'en', { numeric: true })).slice(0, MAX_PROPOSALS + 1)
    .map(e => ({ file: e.name, path: projectPath + '/' + folder.name + '/' + e.name, modified: e.server_modified || '', size: e.size || 0, intro: isIntro(e.name) }));
}

// The ticked files. A missing or unreadable list offers nothing: better hidden than shown by mistake.
async function offeredNames(env, projectPath, inside) {
  if (!inside || !inside.some(e => e['.tag'] === 'file' && e.name === 'proposals-offered.json')) return [];
  const text = await readText(env, projectPath + '/proposals-offered.json');
  try { const j = JSON.parse(text); return Array.isArray(j?.files) ? j.files.filter(f => typeof f === 'string') : []; } catch { return []; }
}
async function offeredFiles(env, projectPath, inside) {
  const [files, names] = await Promise.all([proposalFiles(env, projectPath, inside), offeredNames(env, projectPath, inside)]);
  return files && files.filter(f => names.includes(f.file));
}

function parseProposal(file, raw) {
  const body = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---(?:\n|$)/, '').trim();
  const m = body.match(/^#\s+(.+)(?:\n|$)/);
  const fallback = file.replace(/\.(md|txt)$/i, '').replace(/^\d+[\s._-]+/, '').replace(/[-_]+/g, ' ').trim() || file;
  return { title: oneLine(m ? m[1].replace(/\*\*/g, '') : fallback), text: (m ? body.slice(m[0].length) : body).trim() };
}

const isLong = list => list.some(p => !p.intro && p.text.length > LONG);
const frontMatter = (text, k) => { const m = text.match(new RegExp('^' + k + ': (".*")$', 'm')); try { return m ? String(JSON.parse(m[1])) : ''; } catch { return ''; } };
const newest = files => files.sort((a, b) => String(b.server_modified).localeCompare(String(a.server_modified)) || b.name.localeCompare(a.name))[0];
const isEmail = e => e['.tag'] === 'file' && /^proposals-email-.+\.md$/.test(e.name);

async function latestAnswer(env, projectPath, inside) {
  const last = newest((inside || []).filter(isAnswer));
  if (!last) return null;
  const text = await readText(env, projectPath + '/' + last.name);
  if (text === null) return { unreadable: true, choice: '', title: '', comment: '', at: last.server_modified || '' };
  const field = k => frontMatter(text, k);
  const mark = '\n**Comment**\n\n', at = text.indexOf(mark);
  return { choice: field('choice'), title: field('choice_title'), saved: field('proposal_saved'), by: field('sent_by'),
    at: field('date') || last.server_modified || '', comment: at < 0 ? '' : text.slice(at + mark.length).trim() };
}

// For the project steps: is there a folder, how many are offered, what was answered. owner = true (Clients page only)
// adds every proposal in full with its tick, and when the last email went out.
export async function proposalState(env, projectPath, inside, owner = false) {
  const folder = !!inside && inside.some(e => e['.tag'] === 'folder' && e.name.toLowerCase() === 'proposals');
  if (!folder) return { folder: false, count: 0, answer: null };
  const [files, names, answer] = await Promise.all([proposalFiles(env, projectPath, inside), offeredNames(env, projectPath, inside), latestAnswer(env, projectPath, inside)]);
  if (answer?.choice && files) {
    const now = files.find(f => f.file === answer.choice);
    answer.changed = !now || (!!answer.saved && now.modified !== answer.saved);
  }
  const state = { folder: true, count: files ? files.filter(f => !f.intro && names.includes(f.file)).length : null, answer };
  if (!owner) return state;
  const mail = newest(inside.filter(isEmail));
  const [texts, sent] = await Promise.all([Promise.all((files || []).map(f => f.size > MAX_TEXT ? null : readText(env, f.path))), mail ? readText(env, projectPath + '/' + mail.name) : null]);
  state.files = (files || []).map((f, i) => ({ file: f.file, intro: f.intro, ...parseProposal(f.file, texts[i] || ''), unread: texts[i] === null, on: names.includes(f.file), tooLong: f.size > MAX_TEXT }));
  state.long = isLong(state.files);
  state.sent = mail ? { at: frontMatter(sent || '', 'date') || mail.server_modified || '', to: frontMatter(sent || '', 'to') } : null;
  return state;
}

// Owner only (src/links.js checks). Save which proposals the client sees.
export async function offerProposals(env, projectPath, wanted) {
  const inside = await listAll(env, projectPath), files = await proposalFiles(env, projectPath, inside);
  if (!files) return { error: 'Could not check the proposals in Dropbox. Try again.' };
  if (!Array.isArray(wanted) || wanted.some(w => !files.some(f => f.file === w))) return { error: 'The proposals in Dropbox have changed. Reload and tick them again.' };
  const names = files.map(f => f.file).filter(f => wanted.includes(f));
  const r = await writeText(env, projectPath + '/proposals-offered.json', JSON.stringify({ version: 1, files: names, updated: new Date().toISOString() }, null, 2) + '\n', true);
  return r.ok ? { ok: true, count: names.filter(n => !isIntro(n)).length } : { error: 'It could not be saved. Try again.' };
}

// Owner only. One plain email, from ALERT_FROM, only to addresses that can sign in to this client's page. mail = { to,
// subject, message, files } as Enrico saw them; link = the page it must contain. It uses this site's own EMAIL binding:
// client sign-in codes go through website-services and are not involved.
export async function sendProposals(env, projectPath, mail, link, allowed) {
  const to = Array.isArray(mail.to) ? [...new Set(mail.to.map(String))] : [];
  const subject = oneLine(mail.subject || ''), message = String(mail.message || '').replace(/\r\n?/g, '\n').trim();
  if (!env.EMAIL) return { error: 'The site cannot send email at the moment. Nothing was sent.' };
  if (!to.length || to.length > 10 || to.some(a => !allowed.includes(a))) return { error: 'Choose an address that can sign in to this page. Nothing was sent.' };
  if (!subject || subject.length > 200) return { error: 'Write a subject, up to 200 characters. Nothing was sent.' };
  if (message.length > 10000) return { error: 'The message is too long. Nothing was sent.' };
  if (!message.split(/\s+/).some(w => w.replace(/^[<("']+|[>)"'.,;:!?]+$/g, '') === link)) return { error: 'The message has lost its link, so nothing was sent. Put it back: ' + link };
  const inside = await listAll(env, projectPath), offered = await offeredFiles(env, projectPath, inside);
  if (!offered) return { error: 'Could not check the proposals in Dropbox. Nothing was sent.' };
  if (!offered.some(f => !f.intro)) return { error: 'Tick at least one proposal first. Nothing was sent.' };
  if (!Array.isArray(mail.files) || mail.files.length !== offered.length || offered.some(f => !mail.files.includes(f.file))) return { error: 'The ticked proposals have changed. Reload and check them. Nothing was sent.' };
  const last = newest(inside.filter(isEmail));
  if (last && Date.now() - Date.parse(last.server_modified) < 60000) return { error: 'An email went out less than a minute ago. Wait a moment if you want to send another.' };
  const from = env.ALERT_FROM || 'info@cardopoli.com', copy = env.ALERT_TO && !to.includes(env.ALERT_TO.toLowerCase()) ? env.ALERT_TO : '';
  try {
    await env.EMAIL.send({ from: { email: from, name: 'cardopoli' }, to, ...(copy ? { bcc: [copy] } : {}), subject, text: message });
  } catch (e) {
    const code = String(e?.code || '');
    console.log('proposals email not confirmed', /^E_[A-Z_]+$/.test(code) ? code : 'unknown');
    if (code === 'E_RECIPIENT_PLAN_RESTRICTED') return { error: 'Cloudflare only lets the site write to verified addresses on the current plan. Nothing was sent.' };
    if (code === 'E_RECIPIENT_SUPPRESSED') return { error: 'Cloudflare has blocked this address after an earlier email bounced. Nothing was sent.' };
    if (code === 'E_DAILY_LIMIT_EXCEEDED' || code === 'E_RATE_LIMIT_EXCEEDED') return { error: 'The sending limit is reached. Nothing was sent: try again later.' };
    return { error: 'The email was not confirmed. Before sending again, check whether a copy reached you.' };
  }
  const now = new Date().toISOString(), q = JSON.stringify;
  const record = ['---', `to: ${q(to.join(', '))}`, `subject: ${q(subject)}`, `proposals: ${q(offered.map(f => f.file).join(', '))}`, `date: ${q(now)}`, '---', '', message, ''].join('\n');
  const saved = await writeText(env, `${projectPath}/proposals-email-${now.slice(0, 19).replace(/[:T]/g, '-')}.md`, record, false).catch(() => null);
  return { ok: true, ...(saved?.ok ? {} : { warning: 'The email was sent, but its date could not be saved in Dropbox.' }) };
}

const STYLE = `<style>
.pp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:16px;margin:0 0 28px}
.pp-grid.long{grid-template-columns:minmax(0,1fr);max-width:760px}
.pp-intro{max-width:720px;margin:0 0 48px}.pp-intro h2{font:500 24px/1.25 var(--cp-font);margin:0 0 16px;overflow-wrap:anywhere}.pp-intro .pp-text{font-size:17px;line-height:1.6}.pp-intro .pp-text :is(h3,h4){font-size:20px;margin:36px 0 10px}.pp-intro .pp-text h5{font-size:17px;margin:24px 0 8px}.pp-intro .pp-text :is(p,ul,ol){margin-bottom:14px}
.pp-choose{font:500 20px/1.3 var(--cp-font);margin:0 0 16px;padding-top:24px;border-top:1px solid var(--cp-dim,#777)}
.pp-text .cb-table{overflow-x:auto;margin:0 0 16px}.pp-text table{border-collapse:collapse;width:100%;font-size:15px;line-height:1.45}.pp-text :is(th,td){text-align:left;vertical-align:top;padding:9px 14px 9px 0;border-bottom:1px solid var(--cp-line,#ddd);overflow-wrap:normal}.pp-text th{font-weight:500;border-bottom-color:currentColor}
.pp-card{display:flex;flex-direction:column;border:1px solid var(--cp-dim,#777);border-radius:8px;padding:18px;min-width:0}
.pp-card:has(input:checked){outline:2px solid var(--cp-ink,#111);outline-offset:1px}
.pp-card h2{font:500 18px/1.3 var(--cp-font);margin:0 0 12px;overflow-wrap:anywhere}.pp-n{display:block;font-size:12px;color:var(--cp-dim,#666);margin:0 0 4px}
.pp-text{flex:1;line-height:1.55;overflow-wrap:anywhere;white-space:pre-wrap}.pp-text.on{white-space:normal}
.pp-text h3,.pp-text h4,.pp-text h5{font:500 15px/1.4 var(--cp-font);margin:18px 0 6px}.pp-text p{margin:0 0 10px}.pp-text ul,.pp-text ol{margin:0 0 12px;padding-left:20px}.pp-text li{margin:0 0 5px}.pp-text>:first-child{margin-top:0}.pp-text a{text-decoration:underline;text-underline-offset:3px}
.pp-text .cb-dot{display:inline-block;width:.8em;height:.8em;border-radius:50%;border:1px solid var(--cp-dim,#777);margin-right:4px}
.pp-pick{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer;font-weight:500}.pp-card .pp-pick{margin-top:14px;border-top:1px solid var(--cp-dim,#777);padding-top:8px}
.pp-pick input{width:20px;height:20px;margin:0;accent-color:var(--cp-ink,#111);flex:none}
.pp-end{max-width:640px}.pp-end label.pp-say{display:block;margin:14px 0 6px}
.pp-end textarea{box-sizing:border-box;width:100%;min-height:120px;font:inherit;font-size:16px;line-height:1.5;padding:10px 12px;border:1px solid var(--cp-dim,#777);border-radius:4px;background:transparent;color:inherit}
.pp-end button{margin:14px 0 0;min-height:44px;cursor:pointer}.pp-end button:disabled{opacity:.5;cursor:default}
.pp-form :focus-visible{outline:2px solid var(--cp-ink,#111);outline-offset:3px}
.pp-done{border:1px solid var(--cp-ink,#111);border-radius:8px;padding:14px 18px;margin:0 0 28px;max-width:640px}.pp-done p{margin:0 0 6px}.pp-done p:last-child{margin:0}.pp-said{white-space:pre-wrap;overflow-wrap:anywhere}
.st-wrap{width:100%;box-sizing:border-box}
</style>`;

const SCRIPT = `<script src="/js/client-board.js?v=20261226-tables"></script><script>(()=>{
document.querySelectorAll('.pp-text').forEach(e=>{const t=e.textContent;if(t.trim()&&window.ClientBoard&&ClientBoard.notes){ClientBoard.notes(e,t);e.classList.add('on')}});
const f=document.querySelector('.pp-form');if(!f)return;const b=f.querySelector('button'),m=f.querySelector('.pp-msg'),say=f.querySelector('textarea');
b.disabled=false;
f.addEventListener('submit',async e=>{e.preventDefault();const c=f.querySelector('input[name=choice]:checked');
  if(!c||(!c.value&&!say.value.trim())){m.textContent=c?'Write a comment, or choose a proposal.':'Choose a proposal, or "None of these yet".';(c?say:f.querySelector('input[name=choice]')).focus();return}
  b.disabled=true;m.textContent='Sending…';
  try{const r=await fetch(location.pathname,{method:'POST',redirect:'manual',headers:{'content-type':'application/json'},body:JSON.stringify({choice:c.value,saved:c.dataset.saved||'',comment:say.value})});
    const d=await r.json().catch(()=>({}));if(!r.ok||!d.ok)throw Error(d.error||'It could not be sent. Try again.');
    location.reload();scrollTo(0,0);
  }catch(x){m.textContent=x instanceof TypeError?'It could not be sent. Check your connection and try again.':x.message;b.disabled=false}
});})();</script>`;

// The page. Sign-in, the project and the cancelled check have already happened (src/worker.js, src/studio.js).
export async function proposalsPage(env, { base, proj, ownerStrip }) {
  const inside = await listAll(env, proj.path);
  const files = await offeredFiles(env, proj.path, inside);
  const home = `${base}/${encodeURIComponent(proj.slug)}`;
  const head = `<div class="st-head"><nav class="st-crumb" aria-label="Breadcrumb"><a href="${base}">‹ Your projects</a><span aria-hidden="true"> › </span><a href="${home}">${esc(proj.title)}</a><span aria-hidden="true"> › </span><span aria-current="page">Proposals</span></nav><h1>Proposals</h1><p class="st-meta">${esc(proj.title)} · ${esc(proj.when)}</p>${ownerStrip}</div>`;
  const failed = () => { const r = page('Proposals', head + '<p class="st-empty">The proposals could not be loaded. Reload to try again.</p>'); return new Response(r.body, { status: 502, headers: r.headers }); };
  if (!files) return failed();
  if (!files.some(f => !f.intro)) return page('Proposals', head + '<p class="st-empty">No proposals here yet.</p>');
  const [answer, texts] = await Promise.all([latestAnswer(env, proj.path, inside),
    Promise.all(files.map(f => f.size > MAX_TEXT ? null : readText(env, f.path)))]);
  if (texts.some(t => t === null)) return failed();
  const all = files.map((f, i) => ({ ...f, ...parseProposal(f.file, texts[i]) })), intro = all.find(p => p.intro), list = all.filter(p => !p.intro);
  const opening = intro ? `<section class="pp-intro"><h2>${esc(intro.title)}</h2><div class="pp-text">${esc(intro.text)}</div></section><h2 class="pp-choose">Choose a proposal</h2>` : '';
  const chosen = answer?.choice ? list.find(p => p.file === answer.choice) : null;
  const done = !answer ? '' : answer.unreadable ? '<div class="pp-done"><p>Your last answer is saved but could not be shown just now.</p></div>'
    : `<div class="pp-done" role="status"><p><b>${answer.choice ? 'You chose: ' + esc(answer.title) : 'Comment sent'}</b>${answer.at ? ' · ' + esc(day(answer.at)) : ''}</p>${
      answer.choice && !chosen ? '<p>This proposal is no longer on offer.</p>' : answer.choice && answer.saved && chosen.modified !== answer.saved ? '<p>This proposal has changed since you chose it.</p>' : ''}${
      answer.comment ? `<p class="pp-said">${esc(answer.comment)}</p>` : ''}<p>You can change your answer below.</p></div>`;
  const cards = list.map((p, i) => `<article class="pp-card"><h2><span class="pp-n">Proposal ${i + 1}</span>${esc(p.title)}</h2><div class="pp-text">${esc(p.text)}</div>
    <label class="pp-pick"><input type="radio" name="choice" value="${esc(p.file)}" data-saved="${esc(p.modified)}" aria-label="Choose proposal ${i + 1}: ${esc(p.title)}"${chosen === p ? ' checked' : ''}>Choose this one</label></article>`).join('');
  return page('Proposals', `${head}${done}${opening}<form class="pp-form"><div class="pp-grid${isLong(list) ? ' long' : ''}">${cards}</div>
    <div class="pp-end"><label class="pp-pick"><input type="radio" name="choice" value=""${answer && !answer.choice && !answer.unreadable ? ' checked' : ''}>None of these yet</label>
    <label class="pp-say" for="pp-comment">Comment (optional if you choose one)</label><textarea id="pp-comment" maxlength="${MAX_COMMENT}">${answer?.comment ? '\n' + esc(answer.comment) : ''}</textarea>
    <button class="st-action st-primary" type="submit" disabled>${answer ? 'Send new answer' : 'Send answer'}</button><p class="pp-msg" role="status" aria-live="polite"></p>
    <noscript><p>Turn on JavaScript to send your answer.</p></noscript></div></form>
    <nav class="st-actions st-bottom" aria-label="Project navigation"><a class="st-action" href="${home}">‹ ${esc(proj.title)}</a></nav>${SCRIPT}`, STYLE);
}

async function readBody(request) {
  const reader = request.body?.getReader(), decoder = new TextDecoder();
  if (!reader) return null;
  let text = '', size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
  try { const j = JSON.parse(text + decoder.decode()); return j && typeof j === 'object' && !Array.isArray(j) ? j : null; } catch { return null; }
}

// Save an answer. scope = the authorised client and project; who = { owner, email } from the sign-in, never from the body.
export async function answerProposals(request, env, scope, who) {
  const origin = new URL(request.url).origin;
  if (request.headers.get('origin') !== origin) return json({ error: 'Not allowed' }, 403);
  const body = await readBody(request);
  if (!body || typeof body.choice !== 'string' || typeof body.comment !== 'string') return json({ error: 'That answer could not be read' }, 400);
  const comment = body.comment.replace(/\r\n?/g, '\n').trim();
  if (comment.length > MAX_COMMENT) return json({ error: `Keep the comment under ${MAX_COMMENT} characters` }, 400);
  if (!body.choice && !comment) return json({ error: 'Choose a proposal or write a comment' }, 400);
  const folder = scope.folder || await findClient(env, scope.client);
  const { kinds } = await settings(env, origin);
  const proj = folder && projects(await listAll(env, folder.path_display) || [], kinds).find(p => p.slug === scope.project);
  if (!proj) return json({ error: 'Project not found' }, 404);
  const inside = await listAll(env, proj.path);
  const files = await offeredFiles(env, proj.path, inside);
  if (!files) return json({ error: 'It could not be sent just now. Try again.' }, 502);
  if (!files.some(f => !f.intro)) return json({ error: 'There are no proposals here' }, 404);
  let picked = null;
  if (body.choice) {
    const f = files.find(x => !x.intro && x.file === body.choice);
    // What they chose must be what they read: if the file changed meanwhile, ask them to look again.
    if (!f || f.modified !== body.saved) return json({ error: 'This proposal has just changed. Reload the page and read it again.' }, 409);
    const text = await readText(env, f.path);
    if (text === null) return json({ error: 'It could not be sent just now. Try again.' }, 502);
    picked = { ...f, ...parseProposal(f.file, text) };
  }
  const now = new Date().toISOString(), q = JSON.stringify;
  const out = ['---', 'form: "proposals"', `name: ${q(folder.name)}`, `project: ${q(proj.folder)}`,
    `choice: ${q(picked ? picked.file : '')}`, `choice_title: ${q(picked ? picked.title : '')}`, `proposal_saved: ${q(picked ? picked.modified : '')}`,
    `sent_by: ${q(who.owner ? 'owner' : 'client')}`, ...(who.email ? [`email: ${q(who.email)}`] : []), `date: ${q(now)}`, '---', '',
    '**Chosen proposal**', '', picked ? picked.title : 'None yet', '', ...(comment ? ['**Comment**', '', comment, ''] : [])].join('\n');
  const name = inside.some(isAnswer) ? `proposals-answer-${now.slice(0, 19).replace(/[:T]/g, '-')}.md` : 'proposals-answer.md';
  const path = `${proj.path}/${name}`;
  const saved = await writeText(env, path, out, false);
  if (!saved.ok) return json({ error: 'It could not be saved. Try again.' }, 502);
  await alert(env, path, out, 'proposals');
  return json({ ok: true });
}
