import {readFile,writeFile} from 'node:fs/promises';
const local=path=>new URL(path,import.meta.url);
const assets={};
for(const id of ['C','K','gift-box']){
  const bytes=await readFile(local('assets/'+id+'.webp'));
  assets[id]='data:image/webp;base64,'+bytes.toString('base64');
}
const page=await readFile(local('src/delivery.html'),'utf8');
await writeFile(local('../Krystal_KaBop_Special_Delivery.html'),page.replace('/*ASSETS*/{}',()=>JSON.stringify(assets)));
