import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),prefix='/DREAM-CREATION/neon-brawl/';
const srv=http.createServer((req,res)=>{
 if(req.url.startsWith('/DREAM-CREATION/assets/')){res.setHeader('Content-Type','image/png');fs.createReadStream(path.join(fs.existsSync(path.join(root,'assets'))?root:path.dirname(root),'assets',path.basename(req.url))).pipe(res);return}
 const name=req.url.slice(prefix.length)||'index.html';
 if(!req.url.startsWith(prefix)||!/^[-.\w]+$/.test(name)){res.writeHead(404).end();return}
 const f=path.join(root,name);if(!fs.existsSync(f)){res.writeHead(404).end();return}
 res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html');fs.createReadStream(f).pipe(res);
});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const exe=process.env.CHROME_BIN||path.join(process.env.LOCALAPPDATA||'','ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-win64/chrome-headless-shell.exe');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'classroom-'));
const proc=spawn(exe,['--headless','--remote-debugging-port=0','--enable-unsafe-swiftshader','--use-angle=swiftshader','--user-data-dir='+profile,'about:blank'],{windowsHide:true});
let ws;
try{
 const dev=await new Promise((ok,no)=>{proc.once('error',no);proc.once('exit',()=>no(Error('Chromium exited')));proc.stderr.on('data',b=>{const m=b.toString().match(/DevTools listening on (ws:\/\/\S+)/);if(m)ok(m[1])})});
 const [tab]=await(await fetch('http://'+new URL(dev).host+'/json')).json();
 ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(ok=>ws.onopen=ok);
 let seq=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const msg=JSON.parse(e.data);if(msg.id){pending.get(msg.id)?.(msg);pending.delete(msg.id)}else if(msg.method==='Runtime.exceptionThrown'||(msg.method==='Network.responseReceived'&&msg.params.response.status>=400))errors.push(msg.params)};
 const call=(method,params={})=>new Promise((ok,no)=>{const id=++seq;pending.set(id,r=>r.error?no(Error(r.error.message)):ok(r.result));ws.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 const resize=(width,height,mobile)=>call('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1});
 const step=t=>ev('advance('+t+')'), key=(down,code='Space')=>call('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',code,key:code==='Space'?' ':'r',windowsVirtualKeyCode:code==='Space'?32:82});
 const restart=async()=>{await key(true,'KeyR');await key(false,'KeyR');await step(.01)};
 const title=()=>ev("document.querySelector('#title').textContent"),hint=()=>ev("document.querySelector('#hint').textContent");
 const capture=async file=>{const r=await call('Page.captureScreenshot',{format:'jpeg',quality:87});fs.writeFileSync(path.join(root,file),Buffer.from(r.data,'base64'))};
 await call('Runtime.enable');await call('Network.enable');await call('Page.enable');await resize(1152,686,false);
 await call('Page.navigate',{url:process.env.GAME_URL||'http://127.0.0.1:'+srv.address().port+prefix});
 for(let i=0;i<100;i++){if(await ev("document.querySelectorAll('#roles button').length===3 && images.every(i=>i.naturalWidth)"))break;await new Promise(ok=>setTimeout(ok,125))}
 console.log(errors);
 await capture('menu.jpg');
 await ev("$('go').click()");
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'d',code:'KeyD'});
 await new Promise(ok=>setTimeout(ok,350));
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD'});
 assert.ok(await ev("hero.x>55"));
 await ev("pause();pause()");
 await capture('fight.jpg');
 console.log(await ev(`(()=>{
 muted=true;begin(0);const results=[];
 for(let level=0;level<8;level++){
 for(let n=0;n<6000&&mode==='play';n++){
 keys.clear();
 const target=mobs.slice().sort((a,b)=>Math.abs(a.x-hero.x)-Math.abs(b.x-hero.x))[0];
 if(target){
 const dx=target.x-hero.x,dy=target.y-hero.y;
 if(Math.abs(dx)>31||hero.dir*dx<0)keys.add(dx<0?'a':'d');
 if(Math.abs(dy)>6)keys.add(dy<0?'w':'s');
 if(pulses.some(p=>p.age>=0&&Math.abs(p.x-hero.x)<30)||mobs.some(e=>e.dash&&Math.abs(e.x-hero.x)<52))attack('l');
 if(Math.abs(dx)<49&&Math.abs(dy)<15&&!hero.cd)attack(target.guard||Math.abs(dx)>39?'k':'j')
 }
 update(1/60)
 }
 results.push([stage,mode,hero.hp,points]);
 if(mode!=='clear')break;
 $('go').click()
 }
 return results
 })()`));
 assert.equal(await ev('mode'),'won');
 assert.ok(await ev("unlocked===8 && Number(localStorage.getItem(progressKey))===8"));
 assert.ok(await ev("begin(2,700);for(let i=0;i<3600&&mode==='play';i++)update(1/60);mode==='lost'"));
 assert.ok(await ev("$('go').click();hero.hp===100&&stage===2&&points===700&&wave===0"));
 await resize(844,390,true);await call('Emulation.setTouchEmulationEnabled',{enabled:true});
 await ev("menu();selectLevel();document.querySelectorAll('#levels button')[6].click();document.querySelector('#go').click()");
 await new Promise(ok=>setTimeout(ok,220));
 const pts=await ev(`['d','l'].map(k=>{const r=document.querySelector('[data-k='+k+']').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})`);
 await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts});
 await new Promise(ok=>setTimeout(ok,170));
 assert.ok(await ev("hero.z>0&&keys.has('d')"));
 await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await new Promise(ok=>setTimeout(ok,350));
 await capture('mobile.jpg');
 assert.ok(await ev("keys.size===0"));
 assert.deepEqual(errors,[]);console.log('PASS');
}finally{ws?.close();proc.kill();srv.close()}

