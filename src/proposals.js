// Proposals (26 Dec 2026): /studio/<client>/<project>/proposals
//
// Each .md or .txt file in <project>/proposals/ is one proposal, in file-name order. The first "# heading" is its title
// (otherwise the file name). The client reads them side by side, chooses one, or none yet, and can add a comment.
// Every answer is a new file in the project folder, proposals-answer.md then proposals-answer-<stamp>.md. The newest
// one counts; nothing is overwritten. Nobody can reach the files directly, only through this page after signing in.

import { alert } from './inbox.js';
import { settings, projects, findClient, listAll, readText, writeText } from './projects.js';
import { page, esc } from './studio.js';

const MAX_TEXT = 64 * 1024, MAX_COMMENT = 5000, MAX_BODY = 32 * 1024, MAX_PROPOSALS = 12;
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
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).slice(0, MAX_PROPOSALS)
    .map(e => ({ file: e.name, path: projectPath + '/' + folder.name + '/' + e.name, modified: e.server_modified || '', size: e.size || 0 }));
}

function parseProposal(file, raw) {
  const body = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---(?:\n|$)/, '').trim();
  const m = body.match(/^#\s+(.+)(?:\n|$)/);
  const fallback = file.replace(/\.(md|txt)$/i, '').replace(/^\d+[\s._-]+/, '').replace(/[-_]+/g, ' ').trim() || file;
  return { title: oneLine(m ? m[1].replace(/\*\*/g, '') : fallback), text: (m ? body.slice(m[0].length) : body).trim() };
}

async function latestAnswer(env, projectPath, inside) {
  const files = (inside || []).filter(isAnswer)
    .sort((a, b) => String(b.server_modified).localeCompare(String(a.server_modified)) || b.name.localeCompare(a.name));
  if (!files.length) return null;
  const text = await readText(env, projectPath + '/' + files[0].name);
  if (text === null) return { unreadable: true, choice: '', title: '', comment: '', at: files[0].server_modified || '' };
  const field = k => { const m = text.match(new RegExp('^' + k + ': (".*")$', 'm')); try { return m ? String(JSON.parse(m[1])) : ''; } catch { return ''; } };
  const mark = '\n**Comment**\n\n', at = text.indexOf(mark);
  return { choice: field('choice'), title: field('choice_title'), saved: field('proposal_saved'), by: field('sent_by'),
    at: field('date') || files[0].server_modified || '', comment: at < 0 ? '' : text.slice(at + mark.length).trim() };
}

// For the project steps, on the client's pages and on the Clients page: is there a folder, how many, what was answered.
export async function proposalState(env, projectPath, inside) {
  const folder = !!inside && inside.some(e => e['.tag'] === 'folder' && e.name.toLowerCase() === 'proposals');
  if (!folder) return { folder: false, count: 0, answer: null };
  const [files, answer] = await Promise.all([proposalFiles(env, projectPath, inside), latestAnswer(env, projectPath, inside)]);
  if (answer?.choice && files) {
    const now = files.find(f => f.file === answer.choice);
    answer.changed = !now || (!!answer.saved && now.modified !== answer.saved);
  }
  return { folder: true, count: files ? files.length : null, answer };
}

const STYLE = `<style>
.pp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:16px;margin:0 0 28px}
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

const SCRIPT = `<script src="/js/client-board.js?v=20261226-analysis"></script><script>(()=>{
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
  const files = await proposalFiles(env, proj.path, inside);
  const home = `${base}/${encodeURIComponent(proj.slug)}`;
  const head = `<div class="st-head"><nav class="st-crumb" aria-label="Breadcrumb"><a href="${base}">‹ Your projects</a><span aria-hidden="true"> › </span><a href="${home}">${esc(proj.title)}</a><span aria-hidden="true"> › </span><span aria-current="page">Proposals</span></nav><h1>Proposals</h1><p class="st-meta">${esc(proj.title)} · ${esc(proj.when)}</p>${ownerStrip}</div>`;
  const failed = () => { const r = page('Proposals', head + '<p class="st-empty">The proposals could not be loaded. Reload to try again.</p>'); return new Response(r.body, { status: 502, headers: r.headers }); };
  if (!files) return failed();
  if (!files.length) return page('Proposals', head + '<p class="st-empty">No proposals here yet.</p>');
  const [answer, texts] = await Promise.all([latestAnswer(env, proj.path, inside),
    Promise.all(files.map(f => f.size > MAX_TEXT ? null : readText(env, f.path)))]);
  if (texts.some(t => t === null)) return failed();
  const list = files.map((f, i) => ({ ...f, ...parseProposal(f.file, texts[i]) }));
  const chosen = answer?.choice ? list.find(p => p.file === answer.choice) : null;
  const done = !answer ? '' : answer.unreadable ? '<div class="pp-done"><p>Your last answer is saved but could not be shown just now.</p></div>'
    : `<div class="pp-done" role="status"><p><b>${answer.choice ? 'You chose: ' + esc(answer.title) : 'Comment sent'}</b>${answer.at ? ' · ' + esc(day(answer.at)) : ''}</p>${
      answer.choice && (!chosen || answer.saved && chosen.modified !== answer.saved) ? '<p>This proposal has changed since you chose it.</p>' : ''}${
      answer.comment ? `<p class="pp-said">${esc(answer.comment)}</p>` : ''}<p>You can change your answer below.</p></div>`;
  const cards = list.map((p, i) => `<article class="pp-card"><h2><span class="pp-n">Proposal ${i + 1}</span>${esc(p.title)}</h2><div class="pp-text">${esc(p.text)}</div>
    <label class="pp-pick"><input type="radio" name="choice" value="${esc(p.file)}" data-saved="${esc(p.modified)}" aria-label="Choose proposal ${i + 1}: ${esc(p.title)}"${chosen === p ? ' checked' : ''}>Choose this one</label></article>`).join('');
  return page('Proposals', `${head}${done}<form class="pp-form"><div class="pp-grid">${cards}</div>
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
  const files = await proposalFiles(env, proj.path, inside);
  if (!files) return json({ error: 'It could not be sent just now. Try again.' }, 502);
  if (!files.length) return json({ error: 'There are no proposals here' }, 404);
  let picked = null;
  if (body.choice) {
    const f = files.find(x => x.file === body.choice);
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
