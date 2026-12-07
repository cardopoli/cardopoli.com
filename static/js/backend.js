/* Hugo Site Kit: navigation grouped by activity. Worker-managed sites supply their authenticated navigation. */
(function(){
  const defaults={tools:['posts','overview','tools']};
  const groups=[['Content',[['posts','/admin/manage/','Posts']]],['Business',[['clients','/studio/links','Clients']]],['Website',[['admin','/admin/','Admin'],['design','/admin/design/','Design'],['tools','/tools/studio.html','Tools']]]];
  const enabled=(c,t)=>t==='sheet'?c.contact_sheet:t==='clients'?c.clients:t==='admin'?true:(c.tools||defaults.tools).includes(t);
  const here=p=>/^\/studio\/sheet\/?$/.test(p)?'posts':/^\/studio\//.test(p)?'clients':/^\/admin\/manage(?:\/|$)/.test(p)?'posts':/^\/admin\/design(?:\/|$)/.test(p)?'design':/^\/admin(?:\/|$)/.test(p)?'admin':/^\/manage(?:\/|$)/.test(p)?'overview':/^\/tools\//.test(p)?'tools':'';
  const a=(href,label,on,pill)=>'<a href="'+href+'"'+(on?' class="here" aria-current="page"':'')+(pill?' target="_blank" rel="noopener"':'')+'>'+label+'</a>';
  function run(c){
    const now=here(location.pathname),b=document.body,pill=now==='admin',id=pill?'cp-float':'cp-owner';
    const sheetLink=document.getElementById('contact-sheet-link');
    if(sheetLink && c.contact_sheet && (c.bar!=='worker'||b.dataset.owner==='true'))sheetLink.hidden=false;
    if(c.bar==='worker'||document.getElementById(id))return;
    if(now&&!b.dataset.tool&&!pill)b.dataset.tool=now;
    const n=document.createElement('nav');n.id=id;n.setAttribute('aria-label','Back end');
    n.innerHTML=a('/manage/','Overview',now==='overview',pill)+groups.map(([name,items])=>{
      const links=items.filter(t=>enabled(c,t[0])&&(!pill||t[0]!=='admin')).map(t=>a(t[1],t[2],t[0]===now,pill)).join('');
      return links?'<span class="cp-navgroup"><span class="cp-navlabel">'+name+'</span>'+links+'</span>':'';
    }).join('')+'<span class="sp"></span>'+a('/manage/terms/','Terms',false,pill)+a('/manage/#workflow','Help',false,pill)+a('/','Website',false,pill);
    pill?b.appendChild(n):b.prepend(n);
  }
  const go=()=>fetch('/backend.json',{cache:'no-cache'}).then(r=>r.ok?r.json():defaults).catch(()=>defaults).then(run);
  document.body?go():document.addEventListener('DOMContentLoaded',go);
})();
