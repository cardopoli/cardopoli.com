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
function section(name,links,external=false){
  const section=document.createElement('section');
  const heading=document.createElement('h2');
  heading.textContent=name;
  const grid=document.createElement('div');
  grid.className='tiles';
  for(const [url,label] of links){
    const link=document.createElement('a');
    link.href=url;
    link.className='tile';
    link.textContent=label+(external?' ↗':'');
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
