import {readFile,writeFile} from 'node:fs/promises';
const local=path=>new URL(path,import.meta.url);
const logo='data:image/webp;base64,'+(await readFile(local('assets/logo.webp'))).toString('base64');
const assets={};
const html=await readFile(local('src/compass.html'),'utf8');
async function embed(keys){
  for(const key of keys)assets[key]='data:image/webp;base64,'+(await readFile(local('assets/'+key+'.webp'))).toString('base64');
  return html.replace('%%LOGO%%',()=>logo).replace('/*ASSETS*/{}',()=>JSON.stringify(assets));
}
const sampler=await embed(['C','K','blaster','workshop-box','candy-lab','compass-bell','compass-flipper','compass-post','compass-marquee','aqua']);
await writeFile(local('public/compass.html'),sampler);
const tour=await embed(['B','F','M','P','route-soda','route-mint','route-foundry']);
const config=await readFile(local('src/delivery-tour.js'),'utf8');
await writeFile(local('public/delivery-tour.html'),tour.replace('/*TOUR_CONFIG*/',()=>config));
