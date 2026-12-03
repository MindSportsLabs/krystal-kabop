import {readFile, mkdir, writeFile} from 'node:fs/promises';
const read=(path)=>readFile(new URL(path,import.meta.url));
const embed=async(path)=>'data:image/webp;base64,'+(await read(path)).toString('base64');
const readEngine=(await read('src/game.js')).toString();
let html=(await read('src/shell.html')).toString();
const sprites={};
for(const id of 'CFMKPB')sprites[id]=await embed('assets/'+id+'.webp');
const cabinet=await embed('assets/cabinet.webp');
const ui=(await read('src/ui.js')).toString().replace('%%CABINET%%',()=>cabinet).replace('/*CREW_ASSETS*/{}',()=>JSON.stringify(sprites));
html=html.replaceAll('%%LOGO%%',await embed('assets/logo.webp'))
  .replace('%%ENGINE%%',()=>(readEngine)).replace('%%UI%%',()=>ui);
await mkdir(new URL('public/',import.meta.url),{recursive:true});
await writeFile(new URL('public/index.html',import.meta.url),html);
