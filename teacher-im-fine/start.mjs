import './build.mjs';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',txt:'text/plain'};
const port=Number(process.env.PORT||4173);
http.createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/'){res.writeHead(302,{Location:'/teacher-im-fine/'}).end();return}
 const name=path.slice('/teacher-im-fine/'.length)||'index.html';
 if(!path.startsWith('/teacher-im-fine/')||!/^[-.\w]+$/.test(name)||name==='..'){res.writeHead(404).end();return}
 try{const bytes=await readFile(new URL('./dist/'+name,import.meta.url));res.writeHead(200,{'Content-Type':types[name.split('.').pop()]||'application/octet-stream'}).end(bytes)}
 catch{res.writeHead(404).end()}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/teacher-im-fine/'));