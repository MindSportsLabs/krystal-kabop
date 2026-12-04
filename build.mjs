import {readFile, mkdir, writeFile} from 'node:fs/promises';
const read=(path)=>readFile(new URL(path,import.meta.url));
const embed=async(path)=>'data:image/webp;base64,'+(await read(path)).toString('base64');
const readEngine=(await read('src/game.js')).toString();
let html=(await read('src/shell.html')).toString();
const sprites={};
for(const id of 'CFMKPB')sprites[id]=await embed('assets/'+id+'.webp');
const cabinet=await embed('assets/candy-lab.webp');
const equipment={};
for(const name of ['blaster','ruby','aqua'])equipment[name]=await embed('assets/'+name+'.webp');
const gift=await embed('assets/workshop-box.webp');
const cards={};
for(const name of ['bank','turbo','forge','switch'])cards[name]=await embed('assets/lab-'+name+'.webp');
html=html.replace('</style>','body{--gift:url('+gift+')}</style>');
const ui=(await read('src/ui.js')).toString().replace('%%GIFT%%',()=>gift).replace('/*TRAY_ART*/{}',()=>JSON.stringify(cards)).replace('/*EQUIPMENT*/{}',()=>JSON.stringify(equipment)).replace('%%CABINET%%',()=>cabinet).replace('/*CREW_ASSETS*/{}',()=>JSON.stringify(sprites));
html=html.replaceAll('%%LOGO%%',await embed('assets/logo.webp'))
  .replace('%%ENGINE%%',()=>(readEngine)).replace('%%UI%%',()=>ui);
await mkdir(new URL('public/',import.meta.url),{recursive:true});
await writeFile(new URL('public/index.html',import.meta.url),html);
