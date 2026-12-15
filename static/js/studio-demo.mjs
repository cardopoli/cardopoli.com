// Local-only demo storage. Never calls GitHub or Dropbox.
const KEY='cardopoli-studio-demo-v1';
export const sample='---\ntitle: "Sample project"\nclient: "Test client"\ndraft: true\ncolumns: overview\n---\n\n## Example project\n\nUse this fictional draft to test the editor.\n';
export function openDemo(storage){
 let state={version:1,posts:{sample:{markdown:sample,revision:'sample-1'}}};
 try{const s=JSON.parse(storage.getItem(KEY)||'null');if(s?.version===1&&s.posts&&typeof s.posts==='object')state=s;}catch{}
 return {
 list(){return Object.entries(state.posts).map(([slug,p])=>({slug,markdown:p.markdown}));},
 read(slug){return state.posts[slug]||null;},
 save(slug,markdown,expected){const previous=state.posts[slug];if((previous?.revision||'')!==expected)throw Error('Demo draft changed elsewhere. Reopen before saving.');const revision=crypto.randomUUID();const next={...state,posts:{...state.posts,[slug]:{markdown,revision}}};storage.setItem(KEY,JSON.stringify(next));state=next;return revision;}
 };
}
