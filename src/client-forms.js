// Read the identity of the already authorised Studio form. Never accept a Dropbox path from the browser.
import { resolveAccessClient, privateResponse } from './client-access.js';
import { settings, projects, listAll } from './projects.js';

const json = (body,status=200) => privateResponse(Response.json(body,{status}));
const displayName = name => name === name.toUpperCase()
  ? name.toLowerCase().replace(/(^|[ -])([a-z])/g,(_,space,c)=>space+c.toUpperCase()) : name;

export async function formContext(env, origin, scope) {
  const folder = scope.folder || await resolveAccessClient(env, scope.client);
  if (!folder) return json({error:'Private page not available.'},404);
  const clientName = displayName(folder.name);
  let projectTitle = '';
  if (!scope.profile) {
    const entries = await listAll(env, folder.path_display);
    if (!entries) return json({error:'Could not load project details.'},502);
    const { kinds } = await settings(env,origin);
    const project = projects(entries,kinds).find(p=>p.slug===scope.project);
    // The existing submission flow permits a named project link before its folder exists.
    projectTitle = project ? project.title : displayName(scope.project.replace(/-/g,' ').toUpperCase());
  }
  return json({clientName,projectTitle});
}
