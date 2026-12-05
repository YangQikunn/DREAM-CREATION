import { cp, mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const modules = ['catalog.js','journal.js','art.js','scenery.js','icons.js','game.js']
for (const file of modules) execFileSync(process.execPath,['--check',file],{stdio:'inherit'})
await mkdir('dist',{recursive:true})
for (const file of ['index.html','style.css','assets',...modules]) await cp(file,'dist/'+file,{recursive:true})
console.log('已生成可直接部署的静态网页 dist/')
