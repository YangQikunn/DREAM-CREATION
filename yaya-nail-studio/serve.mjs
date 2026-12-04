import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,extname,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('.',import.meta.url))
const prefix='/yaya-nail-studio'
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png'}
const port=Number(process.env.PORT||4173)
createServer(async(req,res)=>{
  try {
    let pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    if(pathname===prefix){res.writeHead(302,{Location:prefix+'/'}).end();return}
    if(pathname.startsWith(prefix+'/'))pathname=pathname.slice(prefix.length)
    const file=resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''))
    if(!file.startsWith(resolve(root)+sep)){res.writeHead(403).end();return}
    const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(data)
  }catch{res.writeHead(404).end()}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+prefix+'/'))
