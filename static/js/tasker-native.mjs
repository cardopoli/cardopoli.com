import {taskerFetch,requireOk} from './tasker-client.mjs';
const get = id => document.getElementById(id);
const dialog = get('tasker-dialog');
const form = get('tasker-form');
const fields = get('tasker-fields');
const status = get('tasker-status');
const prepare = get('prepare');
const selectAll = get('select-all');
const picks = [...document.querySelectorAll('.pick')];
let pendingJob;
let busy = false;

function taskRef(row) {
  return { id: row.dataset.id, revision: row.dataset.revision };
}

function selectionChanged() {
  const count = picks.filter(p => p.checked).length;
  prepare.disabled = busy || count === 0 || count > 100;
  prepare.textContent = count ? 'Prepare for review (' + count + ')' : 'Prepare for review';
  selectAll.checked = count === picks.length;
  selectAll.indeterminate = count > 0 && count < picks.length;
  status.textContent = count > 100 ? 'Select up to 100 tasks for one batch.' : '';
}

async function send(job, errorTarget) {
  if (busy) return;
  busy = true;
  const control = job.action === 'prepare' ? prepare : job.action === 'sync' ? get('sync') : get('save');
  control.disabled = true;
  errorTarget.textContent = '';
  try {
    const response = await requireOk(await taskerFetch('view', job));
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Could not save. Try again.');
    if (data.batch) {
      const url = new URL(location.href);
      url.searchParams.set('tab', 'batches');
      url.searchParams.set('batch', data.batch);
      location.assign(url);
    } else {
      location.reload();
    }
  } catch (error) {
    errorTarget.textContent = error.message;
    // Outcome may be uncertain. Do not send the same write again before reloading.
    errorTarget.textContent += ' Refresh before retrying.';
  }
}

const prompts = {
  create: ['Add a task', '<label>Type<select name="kind"><option value="development">Development</option><option value="media">New media</option></select></label><label>Task title<input name="title" maxlength="200" required></label><label>What needs doing?<textarea name="text" required maxlength="8000"></textarea></label>', 'Add task'],
  review: ['Save the reviewed plan', '<label>Plan for this task<textarea name="result" required maxlength="8000"></textarea></label>', 'Save plan'],
  approve: ['Approve this task?', '<p>This approves the saved plan for the current task revision.</p>', 'Approve task'],
  complete: ['Log verified completion', '<label>What did you verify?<textarea name="result" required maxlength="8000"></textarea></label><label>Full GitHub commit URL<input type="url" name="commit" required></label><label class="check"><input type="checkbox" required> I checked the deployed result.</label>', 'Log completion'],
  'record-results': ['Import verified results', '<p>Paste the results receipt supplied after completed work. Each matching task moves to History; unfinished work remains open.</p><label>Results receipt<textarea name="receipt" required rows="10"></textarea></label><label class="check"><input type="checkbox" name="confirmed" value="yes" required> I approved this work and confirm the verified results.</label>', 'Close verified tasks'],
  reconcile: ['Close previously completed work', '<p>Use this only for work you previously approved and which has already been implemented. The task moves to History; notes and selections remain intact.</p><label>Verified result<textarea name="result" required maxlength="8000"></textarea></label><label>Full GitHub commit URL<input type="url" name="commit" required></label><label class="check"><input type="checkbox" name="confirmed" value="yes" required> I previously approved this work and have verified the result.</label>', 'Close task'],
  reset: ['Return this task to Inbox?', '<p>You’ll need to prepare it for review again.</p>', 'Return to Inbox'],
  exclude: ['Exclude this task', '<label>Reason<textarea name="result" required maxlength="8000"></textarea></label>', 'Exclude task'],
  reopen: ['Reopen this task?', '<p>The task will return to Inbox.</p>', 'Reopen task'],
};

get('cancel').addEventListener('click', () => { if (!busy) dialog.close(); });
dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
form.addEventListener('submit', event => {
  event.preventDefault();
  const values=Object.fromEntries(new FormData(form));
  if(pendingJob.action==='record-results'){
    try{const receipt=JSON.parse(values.receipt);if(!Array.isArray(receipt.items))throw Error('Receipt needs an items array');send({action:'record-results',items:receipt.items,confirmed:values.confirmed},get('tasker-error'));}
    catch(e){get('tasker-error').textContent=e.message;}
    return;
  }
  send({ ...pendingJob, ...values }, get('tasker-error'));
});
get('sync').addEventListener('click', () => send({ action: 'sync' }, status));
prepare?.addEventListener('click', () =>
  send({ action: 'prepare', items: picks.filter(p => p.checked).map(p => taskRef(p.closest('.task'))) }, status));
selectAll?.addEventListener('change', () => {
  picks.forEach(p => { p.checked = selectAll.checked; });
  selectionChanged();
});
picks.forEach(p => p.addEventListener('change', selectionChanged));
if (prepare) selectionChanged();

document.addEventListener('click', async event => {
  const copy = event.target.closest('[data-copy]');
  if (copy) {
    const brief = copy.closest('.batch').querySelector('[data-brief]');
    try {
      await navigator.clipboard.writeText(brief.value);
      copy.textContent = 'Brief copied';
    } catch {
      brief.closest('details').open = true;
      brief.focus();
      brief.select();
      status.textContent = 'The brief is selected. Use your usual Copy command.';
    }
    return;
  }
  const button = event.target.closest('[data-action]');
  if (!button || busy) return;
  const action = button.dataset.action;
  if(!Object.hasOwn(prompts,action))return;
  const [title, contents, label] = prompts[action];
  const row = button.closest('.task');
  pendingJob = { action, ...(row ? taskRef(row) : {}) };
  get('dialog-title').textContent = title;
  get('save').textContent = label;
  get('tasker-error').textContent = '';
  fields.innerHTML = contents;
  dialog.showModal();
  (fields.querySelector('textarea, input, select') || get('cancel')).focus();
});
