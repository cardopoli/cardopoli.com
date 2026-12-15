import {previewRoute} from './studio-preview-guard.mjs';
export default {async fetch(request,env){const u=new URL(request.url),code=previewRoute(request.method,u.pathname,u.hostname);if(code!==200)return new Response('Unavailable in isolated Studio preview',{status:code,headers:{'cache-control':'no-store'}});return env.ASSETS.fetch(request);}};
