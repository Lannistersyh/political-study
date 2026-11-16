import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dist=new URL('../dist/',import.meta.url),index=new URL('index.html',dist);
const html=await readFile(index,'utf8');
const pattern=/(<(?:script|link)\b[^>]*\b(?:src|href)=")([a-zA-Z0-9._/-]+\.(?:js|css))(?:\?[^"<>]*)?("[^>]*>)/g;
let stamped=html,count=0;
const matches=[...html.matchAll(pattern)];
for(const match of matches){
 const url=new URL(match[2],dist);if(!fileURLToPath(url).startsWith(fileURLToPath(dist)))throw new Error('Asset path leaves dist');
 const bytes=await readFile(url),hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);
 stamped=stamped.replace(match[0],match[1]+match[2]+'?v='+hash+match[3]);count++;
}
if(stamped!==html)await writeFile(index,stamped);
console.log('Stamped '+count+' script/style asset versions.');
