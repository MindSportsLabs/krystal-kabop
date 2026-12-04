import {readFile,writeFile} from 'node:fs/promises';
const local=path=>new URL(path,import.meta.url);
const assets={};
for(const key of ['C','K','blaster','workshop-box','candy-lab','compass-bell','compass-flipper','compass-post','compass-marquee','aqua']){
  assets[key]='data:image/webp;base64,'+(await readFile(local('assets/'+key+'.webp'))).toString('base64');
}
const html=await readFile(local('src/compass.html'),'utf8');
await writeFile(local('public/compass.html'),html.replace('/*ASSETS*/{}',()=>JSON.stringify(assets)));
