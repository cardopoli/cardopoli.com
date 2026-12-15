// Adapted from Cardopoli terminal-mode.js (wave) and studio-index.js (radial pulse).
// Motion encodes actual editor activity, never fake progress.
export const STATES=Object.freeze({ready:{label:'Ready',speed:0,amplitude:.24},editing:{label:'Unsaved changes',speed:.018,amplitude:.65},loading:{label:'Loading',speed:.035,amplitude:1},saving:{label:'Saving',speed:.045,amplitude:1},error:{label:'Attention required',speed:0,amplitude:.15}});
export function waveY(i,j,phase,amp){return 24+(j-2.5)*3+(Math.sin(i*.045+j*.25+phase)*Math.sin(i*.016-phase*.3)*12+Math.sin(i*.07-phase*.6)*4)*amp;}
export function pulseSize(r,i,z,t){return 1.1+1.05*Math.sin(r*.85-t*2+i*.12)*z;}
export function mountSignal(host){
 if(!host)return {set(){}};
 const canvas=document.createElement('canvas');canvas.width=240;canvas.height=48;canvas.setAttribute('aria-hidden','true');
 const dot=document.createElement('canvas');dot.width=48;dot.height=48;dot.setAttribute('aria-hidden','true');
 const label=document.createElement('span');label.setAttribute('role','status');
 const toggle=document.createElement('button');toggle.type='button';toggle.className='signal-toggle';toggle.textContent='Pause motion';
 host.append(canvas,dot,label,toggle);
 const ctx=canvas.getContext('2d'),dc=dot.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let state='ready',phase=0,frame=0,last=0,paused=reduced.matches,visible=true;
 function draw(){if(!ctx||!dc)return;const {amplitude}=STATES[state];ctx.clearRect(0,0,240,48);for(let j=0;j<6;j++){ctx.beginPath();for(let i=0;i<=240;i+=2){const y=waveY(i,j,phase,amplitude);i?ctx.lineTo(i,y):ctx.moveTo(i,y);}ctx.strokeStyle='rgba(255,107,26,'+(.25+j*.12)+')';ctx.stroke();}
 dc.clearRect(0,0,48,48);dc.fillStyle='#ff6b1a';for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const r=Math.hypot(i,j);if(r>6)continue;const z=Math.sqrt(36-r*r)/6,s=pulseSize(r,i,z,phase)*(.6+.4*amplitude);dc.globalAlpha=.3+.7*z;dc.fillRect(24+i*3-s/2,24+j*3+Math.sin(i*.25+phase)*z*3*amplitude-s/2,s,s);}dc.globalAlpha=1;}
 function canAnimate(){return document.documentElement.dataset.theme==='terminal'&&!!STATES[state].speed&&!paused&&!reduced.matches&&!document.hidden&&visible&&!!ctx&&!!dc;}
 function tick(t){if(!canAnimate())return;if(t-last>=50){phase+=STATES[state].speed;last=t;draw();}frame=requestAnimationFrame(tick);}
 function sync(){cancelAnimationFrame(frame);frame=0;toggle.hidden=document.documentElement.dataset.theme!=='terminal'||!ctx||!dc||reduced.matches;toggle.textContent=paused?'Play motion':'Pause motion';toggle.setAttribute('aria-pressed',String(paused));draw();if(canAnimate())frame=requestAnimationFrame(tick);}
 toggle.onclick=()=>{paused=!paused;sync();};document.addEventListener('visibilitychange',sync);reduced.addEventListener?.('change',sync);
 new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries.some(x=>x.isIntersecting);sync();}).observe(host);
 function set(next){if(!Object.hasOwn(STATES,next))next='ready';if(host.dataset.state===next)return;state=next;host.dataset.state=next;label.textContent=STATES[next].label;phase=0;sync();}
 set('ready');return {set};
}
