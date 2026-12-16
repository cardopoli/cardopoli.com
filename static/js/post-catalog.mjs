const split = text => { const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text); return m ? { fm: m[1], body: m[2] } : null; };
const unq = v => { v = v.trim(); if ((v[0] === '"' && v.at(-1) === '"')) { try { return JSON.parse(v); } catch { return v.slice(1, -1); } } if (v[0] === "'" && v.at(-1) === "'") return v.slice(1, -1).replace(/''/g, "'"); return v; };
function flow(v) { const out = []; let cur = '', q = ''; for (const ch of v.trim().replace(/^\[|\]$/g, '')) { if (q) { cur += ch; if (ch === q) q = ''; } else if (ch === '"' || ch === "'") { q = ch; cur += ch; } else if (ch === ',') { if (cur.trim()) out.push(unq(cur)); cur = ''; } else cur += ch; } if (cur.trim()) out.push(unq(cur)); return out; }
function getField(fm, key) {
  const lines = fm.split('\n'), i = lines.findIndex(l => new RegExp('^' + key + ':(\\s|$)').test(l));
  if (i < 0) return undefined;
  const v = lines[i].slice(key.length + 1).trim();
  if (v.startsWith('[')) return flow(v);
  if (v === '' || v === '|' || v === '>') { const items = []; for (let j = i + 1; j < lines.length && /^\s*- /.test(lines[j]); j++) items.push(unq(lines[j].replace(/^\s*- /, ''))); return items.length ? items : (v === '' ? [] : ''); }
  return unq(v);
}

const asList=v=>Array.isArray(v)?v.filter(Boolean).map(String):v?[String(v)]:[];
export async function loadPostCatalog(settings,fetcher=fetch){
 const token=(JSON.parse(localStorage.getItem('sveltia-cms.user')||'{}')||{}).token;
 if(!token)throw Error('Sign in to Sveltia first to see existing posts, including drafts.');
 const repo=settings.repo,branch=settings.branch||'main';
 if(!/^[\w.-]+\/[\w.-]+$/.test(repo))throw Error('Invalid repository settings');
 const [owner,name]=repo.split('/');
 async function gh(path,body){const r=await fetcher('https://api.github.com'+path,{method:body?'POST':'GET',cache:'no-store',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('GitHub catalogue unavailable ('+r.status+'). Check Sveltia sign-in.');return r.json();}
 const head=await gh('/repos/'+repo+'/git/ref/heads/'+encodeURIComponent(branch));
 const sha=head.object.sha;
 const tree=await gh('/repos/'+repo+'/git/trees/'+sha+'?recursive=1');
 if(tree.truncated)throw Error('Repository catalogue is incomplete');
 const section=settings.sections[0].path;
 const found=tree.tree.filter(x=>x.type==='blob'&&x.path.startsWith(section+'/')&&x.path.endsWith('/index.md')).map(x=>({path:x.path,slug:x.path.slice(section.length+1,-9)})).filter(x=>/^[a-z0-9][a-z0-9_-]{0,199}$/i.test(x.slug));
 const posts=[];
 for(let i=0;i<found.length;i+=30){
  const batch=found.slice(i,i+30);
  const q=batch.map((x,j)=>'p'+j+': object(expression: '+JSON.stringify(sha+':'+x.path)+') { ... on Blob { text } }').join(' ');
  const result=await gh('/graphql',{query:'{ repository(owner: '+JSON.stringify(owner)+', name: '+JSON.stringify(name)+') { '+q+' } }'});
  if(result.errors||!result.data?.repository)throw Error('Could not read post metadata');
  batch.forEach((x,j)=>{
   const text=result.data.repository['p'+j]?.text;
   if(typeof text!=='string')throw Error('Incomplete post catalogue');
   const s=split(text.replace(/\r\n/g,'\n'));if(!s)return;
   const field=k=>getField(s.fm,k);
   posts.push({slug:x.slug,title:String(field('title')||field('label')||x.slug),client:String(field('client')||''),projects:asList(field('projects')),tags:asList(field('tags')),discipline:asList(field('discipline')),draft:String(field('draft'))==='true',cover:String(field('cover')||''),photos:(s.body.match(/!\[/g)||[]).length+(s.fm.match(/^\s*- image:/gm)||[]).length});
  });
 }
 return posts.sort((a,b)=>a.title.localeCompare(b.title));
}
export function coverPath(post){
 // Only published same-origin paths. Never send the GitHub token to an image host.
 if(!post.draft&&/^https?:\/\//i.test(post.cover||'')){try{const u=new URL(post.cover);if(!u.username&&!u.password)return u.href;}catch{}}
 if(post.draft||!post.cover||!/^[\w .()/-]+\.(jpe?g|png|webp|gif|avif)$/i.test(post.cover)||post.cover.startsWith('/')||post.cover.split('/').some(x=>x==='..'||x==='.'||!x))return '';
 return '/work/'+encodeURIComponent(post.slug)+'/'+post.cover.split('/').map(encodeURIComponent).join('/');
}
