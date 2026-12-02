import {mkdir,copyFile,readFile,writeFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const src=path.dirname(fileURLToPath(import.meta.url));
const dest=path.resolve(src,'dist'), assets=['main.js','rules.js','scene.js','style.css'];
let vendor=path.resolve(src,'../cloud-salvage');
try{await access(path.join(vendor,'three.min.js'))}catch{vendor=path.resolve(src,'../cloud-salvage-3d')}
await mkdir(dest,{recursive:true});
for(const file of assets)await copyFile(path.join(src,file),path.join(dest,file));
for(const file of ['three.min.js','THREE-LICENSE.txt'])await copyFile(path.join(vendor,file),path.join(dest,file));
const html=(await readFile(path.join(src,'index.html'),'utf8'))
  .replace('../cloud-salvage/three.min.js','./three.min.js')
  .replace('href="../"','href="https://yangqikunn.github.io/DREAM-CREATION/"');
await writeFile(path.join(dest,'index.html'),html);
console.log('Static build ready in '+dest);