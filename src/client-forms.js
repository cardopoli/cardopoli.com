// Read the identity of the already authorised Studio form. Never accept a Dropbox path from the browser.
import { resolveAccessClient, privateResponse } from './client-access.js';
import { settings, projects, listAll, readText } from './projects.js';

const json = (body,status=200) => privateResponse(Response.json(body,{status}));
const MAX_SAVED = 65536;
// The newest saved answers of this form type in one folder: profile.md / profile-<date>.md, brief.md / brief-<stamp>.md.
// The current profile.md wins for profiles (earlier ones are dated copies); for briefs the newest file wins.
async function latestSaved(env, folderPath, entries, type) {
  const files = (entries || []).filter(e => e['.tag'] === 'file' && e.size <= MAX_SAVED &&
    (e.name === type + '.md' || (e.name.startsWith(type + '-') && e.name.endsWith('.md'))));
  if (!files.length) return null;
  files.sort((a,b) => type === 'profile'
    ? (Number(b.name === 'profile.md') - Number(a.name === 'profile.md')) || String(b.server_modified).localeCompare(String(a.server_modified))
    : String(b.server_modified).localeCompare(String(a.server_modified)));
  const f = files[0];
  const markdown = await readText(env, folderPath + '/' + f.name);
  return typeof markdown === 'string' && markdown.length <= MAX_SAVED ? { name: f.name, modified: f.server_modified || '', markdown } : null;
}
const displayName = name => name === name.toUpperCase()
  ? name.toLowerCase().replace(/(^|[ -])([a-z])/g,(_,space,c)=>space+c.toUpperCase()) : name;

export async function formContext(env, origin, scope, owner = false) {
  const folder = scope.folder || await resolveAccessClient(env, scope.client);
  if (!folder) return json({error:'Private page not available.'},404);
  const clientName = displayName(folder.name);
  let projectTitle = '', saved = null;
  const entries = await listAll(env, folder.path_display);
  if (!entries) return json({error:'Could not load project details.'},502);
  if (scope.profile) {
    saved = await latestSaved(env, folder.path_display, entries, 'profile');
  } else {
    const { kinds } = await settings(env,origin);
    const project = projects(entries,kinds).find(p=>p.slug===scope.project);
    // The existing submission flow permits a named project link before its folder exists.
    projectTitle = project ? project.title : displayName(scope.project.replace(/-/g,' ').toUpperCase());
    if (project) saved = await latestSaved(env, project.path, await listAll(env, project.path), 'brief');
  }
  // saved: the newest answers already in the folder, so the form can open filled in. Same authorisation as sending.
  // viewer: who is looking, so the page can offer the right way back (owner: Clients page; client: their own page).
  return json({clientName,projectTitle,saved,viewer:owner?'owner':'client',client:scope.client,project:scope.project||''});
}
