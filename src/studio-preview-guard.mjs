// Preview routes intentionally never call production services.
export function previewRoute(method,path,host){
 if(host==='cardopoli.com'||host==='www.cardopoli.com')return 503;
 if(!['GET','HEAD'].includes(method))return 405;
 if(path==='/admin/manage/settings.js')return 200;
 if(path==='/_pdf-map.json'||path==='/dropbox'||path==='/dropbox-api'||path==='/inbox'||path.startsWith('/studio/')||path==='/studio'||path.startsWith('/files/')||path.startsWith('/pdf/')||path.startsWith('/manage')||path.startsWith('/tools')||path.startsWith('/admin/dropbox-picker-api')||path.startsWith('/admin/manage')||path.startsWith('/admin/dropbox-media')||/^\/admin\/?$/.test(path))return 403;
 return 200;
}
