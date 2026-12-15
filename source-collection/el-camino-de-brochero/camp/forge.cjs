// Genera el sitio con medios a demanda y el HTML autónomo a partir de la misma fuente.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const read = file => fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n')
const modules = [
  'phrases','envelope','sculpt','village','sounds','mezcla','play','pulley','temple',
  'story','campaign','ciudad','sierras','ruta','relato','valle','director','momentos',
  'rescate','cine','continuidad','fallos','enlace','cabalgata','memoria','roma','oficios','frame'
]
const license = '/*\n'+read('LICENSE')+'\n'+read('licencias/THREE.txt')+'*/'
const engine = 'const T={};\n'+license+'\n'+read('camp/three.source.js')+
  '\nself.webpackChunk_1js_web_previewer[0][1][24467](null,T,{r(){},d(a,o){for(let k in o)Object.defineProperty(a,k,{get:o[k]})}});\n'
const program = modules.map(name=>read('camp/'+name+'.js')).join('\n;\n')
const template = read('camp/obra.html').replace('/* OFICIOS */',()=>read('camp/oficios.css'))
function build(offline){
  function asset(file, mime){
    const target = path.join(root,'docs',file)
    if(!fs.statSync(target).size)throw Error(file)
    return offline ? 'data:'+mime+';base64,'+fs.readFileSync(target).toString('base64') : file
  }
  const audio = (prefix,count) => Array.from({length:count},(_,i)=>asset('audio/'+prefix+i+'.mp3','audio/mpeg'))
  const values = {scoreFiles:audio('tema',4),clips:audio('d',215),tiles:asset('arte/tiles.png','image/png'),sky:asset('arte/sky.png','image/png')}
  const code = Object.entries(values).map(([k,v])=>'const '+k+'='+JSON.stringify(v)+';\n').join('')+program
  new Function(engine+code)
  const html = template.replace(/@@(cat|gob|francisco|tapices)@@/g,(_,n)=>n==='tapices'?asset('arte/tapices.svg','image/svg+xml'):asset('arte/'+n+'.jpg','image/jpeg'))
    .replace('/* DEPS */',()=>engine).replace('/* CODE */',()=>code)
  const dest = offline?'outputs/Brochero.html':'docs/index.html'
  fs.mkdirSync(path.dirname(path.join(root,dest)),{recursive:true})
  fs.writeFileSync(path.join(root,dest),html)
  console.log(dest,Buffer.byteLength(html),'bytes')
}
build(false)
build(true)
