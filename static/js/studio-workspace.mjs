import {areas} from './studio-navigation.mjs';
import {mountSignal} from './studio-signal.mjs';
import {commandMenu} from './studio-interaction.mjs';

const applications = [
  [
    "https://cardopoli.github.io/tools/processing-studio.html",
    "Processing Studio"
  ],
  [
    "https://cardopoli.github.io/tools/shredder.html",
    "Shredder"
  ],
  [
    "https://cardopoli.github.io/tools/writing-tool.html",
    "Writing Desk"
  ],
  [
    "https://cardopoli.github.io/tools/bit-reduction/",
    "1-bit Reduction"
  ],
  [
    "https://cardopoli.github.io/tools/positive-film/",
    "Positive Film"
  ],
  [
    "https://cardopoli.github.io/tools/music.html",
    "Music"
  ],
  [
    "https://cardopoli.github.io/tools/bread.html",
    "Bread Desk"
  ],
  [
    "https://cardopoli.github.io/tools/cookbook.html",
    "Cookbook"
  ],
  [
    "https://cardopoli.github.io/tools/lingo.html",
    "Lingo"
  ],
  [
    "https://cardopoli.github.io/tools/mvmnt.html",
    "MVMNT"
  ],
  [
    "https://cardopoli.github.io/tools/pasto-semplice.html",
    "Pasto Semplice"
  ],
  [
    "https://cardopoli.github.io/tools/lotsen/",
    "Lotsen"
  ],
  [
    "https://cardopoli.github.io/tools/property-toolkit.html",
    "Property Toolkit"
  ],
  [
    "https://cardopoli.github.io/opportunities/",
    "Opportunities"
  ],
  [
    "https://cardopoli.github.io/tools/deepgram_transcripts.html",
    "Deepgram Transcripts"
  ],
  [
    "https://cardopoli.github.io/tools/move-data.html",
    "Move Data"
  ],
  [
    "https://cardopoli.github.io/tools/swiss-knife/",
    "Swiss knife"
  ]
];
const main=document.getElementById('main');
mountSignal(document.getElementById('studio-signal'));
const descriptions={
 'Editor':'Compose a post with text, photographs, film, sound or links.',
 'Post Manager':'Select work by date and edit tags, clients or visibility together.',
 'Media Library':'Browse, find and download original files.',
 'Contact Sheet':'Review frames, build a sequence or send it to Editor.',
 'Clients':'Manage project links and deliverables.',
 'Tasker':'Review requests and approve changes.',
 'Utilities':'Prepare images, embeds, QR codes, PDFs, colour and type.',
 'Creative applications':'Open independent tools for image, sound and type.',
 'Overview':'Check site status and recent activity.',
 'Sveltia':'Open the native content editor.',
 'Terms':'Look up publishing terms.',
 'Website':'View the public site.',
 'Processing Studio':'Build moving grids, halftones and layered effects.',
 'Shredder':'Distress and print type.',
 'Writing Desk':'Collect, order and edit a piece of writing.',
 '1-bit Reduction':'Reduce images to a limited palette.',
 'Positive Film':'Compare film looks and adjust grain.',
 'Music':'Listen to local files or a connected library.',
 'Bread Desk':'Calculate a recipe and follow a bake.',
 'Cookbook':'Keep and scale recipes.',
 'Lingo':'Practise English and Italian.',
 'MVMNT':'Arrange movement routines.',
 'Pasto Semplice':'Plan meals and shopping.',
 'Lotsen':'Control a network speaker.',
 'Property Toolkit':'Organise a property project.',
 'Opportunities':'Track calls and deadlines.',
 'Deepgram Transcripts':'Transcribe recordings.',
 'Move Data':'Transfer saved tool preferences and work.',
 'Swiss knife':'Open standalone publishing utilities.'
};
let number=0;
function section(name,links,external=false){
  const section=document.createElement('section');
  const heading=document.createElement('h2');
  heading.textContent=name;
  const count=document.createElement('small');
  count.textContent=String(links.length).padStart(2,'0');
  heading.append(count);
  const grid=document.createElement('div');
  grid.className='tiles';
  for(const [url,label] of links){
    const link=document.createElement('a');
    link.href=url;
    link.className='tile';
    const index=document.createElement('span');
    index.className='ui-meta';
    index.textContent=String(++number).padStart(2,'0');
    const title=document.createElement('strong');
    title.textContent=label;
    const detail=document.createElement('span');
    detail.className='description';
    detail.textContent=descriptions[label]||'Open the tool or script.';
    const arrow=document.createElement('span');
    arrow.className='direction';
    arrow.setAttribute('aria-hidden','true');
    arrow.textContent=external?'↗':'→';
    link.append(index,title,detail,arrow);
    if(external&&url.startsWith('https://cardopoli.github.io/tools/')&&!url.endsWith('.jsx')){
      link.dataset.studioApp='';
      link.hash='studio-theme='+(document.documentElement.dataset.theme==='terminal'?'terminal':'clean');
    }
    if(external){
      link.target='_blank';
      link.rel='noopener noreferrer';
    }
    grid.append(link);
  }
  section.append(heading,grid);
  main.append(section);
  return section;
}
const title=document.createElement('h1');
title.className='ui-name';
title.textContent='Cardopoli Studio';
main.append(title);
for(const area of areas)section(...area);
const apps=section('Creative applications',applications,true);
section('Scripts and plugins',[
  ['https://cardopoli.github.io/tools/Shredder.jsx','Shredder for Photoshop'],
  ['https://cardopoli.github.io/tools/Shredder-Styles.jsx','Shredder Styles for Photoshop'],
  ['https://cardopoli.github.io/tools/InDesign_Relinker.jsx','InDesign Relinker'],
  ['https://cardopoli.github.io/tools/wordpress-mcp-bridge.html','WordPress MCP Bridge']
],true);
apps.id='applications';
apps.tabIndex=-1;
if(location.hash==='#applications')apps.focus();
document.getElementById('commands').onclick=commandMenu(()=>areas.flatMap(([,links])=>
  links.map(([url,label])=>({label:'Open '+label,run:()=>location.assign(url)}))));
