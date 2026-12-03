#!/usr/bin/env node
// hugo-site-kit setup: asks a few questions and fills in the settings files for you.
// Run it once, right after making your copy:   npm run setup
// You can run it again later; it rewrites the same lines.
// Without questions (for scripts):  npm run setup -- --name "My Site" --domain example.org --repo me/my-site

import { readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout, argv, exit } from 'node:process';

const args = {};
for (let i = 2; i < argv.length; i++) if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1] ?? '', i++;

const rl = args.name ? null : createInterface({ input: stdin, output: stdout });
async function ask(key, question, fallback = '') {
  if (args[key] !== undefined) return args[key] || fallback;
  if (!rl) return fallback;
  const a = (await rl.question(`${question}${fallback ? ` [${fallback}]` : ''}: `)).trim();
  return a || fallback;
}
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const yamlStr = s => JSON.stringify(s);   // safe quoting for YAML and TOML alike

console.log('\nhugo-site-kit setup. Press Enter to keep the suggestion in [brackets].\n');
const name    = await ask('name',    'Site name (shown at the top of every page)', 'New Site');
const domain  = (await ask('domain', 'Web address, without https:// (e.g. mysite.co.uk)', 'example.com')).replace(/^https?:\/\//, '').replace(/\/+$/, '');
const repo    = await ask('repo',    'GitHub repository (your-name/repo-name)', 'your-github-name/' + slug(name));
const owner   = repo.split('/')[0];
const auth    = (await ask('auth',   'Sign-in worker address (see docs/sign-in.md)', `https://sveltia-cms-auth.${owner}.workers.dev`)).replace(/\/+$/, '');
const section = await ask('section', 'Name of the main section (Work, Catalogue, Projects...)', 'Work');
const email   = await ask('email',   'Public email address for the footer (optional)', '');
const short   = await ask('short',   'Short name for the Studio and /manage/', name.split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 4) || 'Site');
rl?.close();
const worker = slug(name) || 'my-site';

let changed = 0;
function patch(file, edits) {
  let s = readFileSync(file, 'utf8');
  const before = s;
  for (const [re, to] of edits) s = s.replace(re, to);
  if (s !== before) { writeFileSync(file, s); changed++; console.log('  updated ' + file); }
}

console.log('');
patch('hugo.toml', [
  [/^baseURL = .*$/m, `baseURL = ${yamlStr('https://' + domain + '/')}`],
  [/^title = .*$/m, `title = ${yamlStr(name)}`],
  [/^(  description = ).*$/m, `$1${yamlStr(name + '.')}`],
  [/^(  publisher = ).*$/m, `$1${yamlStr(name)}`],
  [/^(  section_label = )"[^"]*"/m, `$1${yamlStr(section)}`],
  [/^(    repo = ).*$/m, `$1${yamlStr(repo)}`],
  [/^(    short_title = ).*$/m, `$1${yamlStr(short)}`],
  [/(\[\[menus\.main\]\]\n  name = )"[^"]*"(\n  url = "\/work\/")/, `$1${yamlStr(section)}$2`],
]);
patch('static/admin/config.yml', [
  [/^(  repo: ).*$/m, `$1${repo}`],
  [/^(  base_url: ).*$/m, `$1${auth}`],
  [/^site_url: .*$/m, `site_url: https://${domain}`],
  [/^display_url: .*$/m, `display_url: https://${domain}`],
  [/https:\/\/[^\s/]+\/admin\/ once/, `https://${domain}/admin/ once`],
  [/# ([^\s]+) must be in that worker/, `# ${domain} must be in that worker`],
  [/(  - name: work\n    label: )[^\n]*/, `$1${section}`],
  [/(label: )[^\n]*( intro\n        file: content\/work\/_index\.md)/, `$1${section}$2`],
]);
patch('content/_index.md', [
  [/^title: .*$/m, `title: ${yamlStr(name)}`],
  [/^heading: .*$/m, `heading: ${yamlStr(name)}`],
  [/^description: .*$/m, `description: ${yamlStr(name + '.')}`],
]);
patch('content/work/_index.md', [[/^title: .*$/m, `title: ${yamlStr(section)}`]]);
patch('data/site.yml', [[/^email: .*$/m, `email: ${email ? yamlStr(email) : "''"}`]]);
patch('wrangler.jsonc', [
  [/("name": )"[^"]*"/, `$1"${worker}"`],
  [/[a-z0-9-]+-files/g, `${worker}-files`],
]);
patch('package.json', [[/("name": )"[^"]*"/, `$1"${worker}"`]]);
patch('static/tools/studio.json', [[/("name": )"[^"]*"/, `$1${JSON.stringify(short)}`]]);

console.log(`
Done (${changed} files). Next:
  1. Commit and push:      git add -A && git commit -m "Set up ${name}" && git push
  2. Put it online:        README.md, step 3 (Cloudflare)
  3. Let the editor in:    add ${domain} to ALLOWED_DOMAINS on your sign-in worker (docs/sign-in.md)
  4. Edit the site:        https://${domain}/admin/
`);
exit(0);
