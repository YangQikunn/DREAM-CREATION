import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),prefix='/DREAM-CREATION/teacher-im-fine/';
const srv=http.createServer((req,res)=>{
 const name=req.url.slice(prefix.length)||'index.html';
 if(!req.url.startsWith(prefix)||!/^[-.\w]+$/.test(name)){res.writeHead(404).end();return}
 const f=path.join(root,'dist',name);if(!fs.existsSync(f)){res.writeHead(404).end();return}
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
 await call('Runtime.enable');await call('Network.enable');await call('Page.enable');await resize(1280,800,false);
 await call('Page.addScriptToEvaluateOnNewDocument',{source:"let stamp=1000,callbacks=[];performance.now=()=>stamp;window.requestAnimationFrame=cb=>callbacks.push(cb);window.advance=sec=>{stamp+=sec*1000;let batch=callbacks;callbacks=[];batch.forEach(cb=>cb(stamp))}"});
 await call('Page.navigate',{url:'http://127.0.0.1:'+srv.address().port+prefix});
 for(let i=0;i<100;i++){if(await ev("document.querySelector('#start')?.disabled===false"))break;await new Promise(ok=>setTimeout(ok,100))}
 assert.equal(await ev("document.querySelector('#start')?.disabled"),false,JSON.stringify(errors));
 await ev("document.querySelector('#start').click()");await step(1);await key(true);await step(4.2);
 assert.match(await ev("document.querySelector('.caption').textContent"),/电钻/);await capture('cover.jpg');
 await key(false);await step(.9);assert.match(await ev("document.querySelector('.caption').textContent"),/粉笔停/);
 await step(1.3);assert.match(await ev("document.querySelector('.caption').textContent"),/老师在看/);
 assert.match(await ev("document.querySelector('#meter').style.transform"),/scaleX\(0\)/);
 await key(true);await step(2.7);assert.equal(await title(),'被发现了。');await key(false);
 await restart();await step(90);assert.equal(await title(),'铃响了。');await restart();
 let won=false;
 for(let i=0;i<8;i++){
 await step(1);await key(true);
 let used=0;
 while(used<4.8){await step(.4);used+=.4;if((await hint()).includes('收紧'))break}
 await key(false);await step(.01);
 if((await hint()).includes('袋子满了')){
 await key(true);await step(1.2);await key(false);await step(.05);assert.match(await hint(),/袋子满了/);
 await key(true);await step(1.1);assert.equal(await ev("document.querySelector('.sheet').hidden"),true);
 await step(1.0);assert.equal(await title(),'安然无事。');won=true;await key(false);break}
 await step(12.99-used);
 }
 assert.ok(won);await restart();await resize(844,390,true);await call('Emulation.setTouchEmulationEnabled',{enabled:true});
 await step(1.1);const pt=await ev("(()=>{const r=document.querySelector('#hold').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
 await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});await step(4);
 assert.match(await hint(),/松手坐直/);await capture('landscape.jpg');
 await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await step(.15);assert.match(await hint(),/松手抄题/);
 await ev("document.querySelector('#mute').click()");assert.equal(await ev("document.querySelector('#mute').getAttribute('aria-pressed')"),'true');
 const hearing=await call('Runtime.evaluate',{expression:`(async()=>{
 const {fresh,tick,release}=await import('./rules.js');
 function sample(t){const s=fresh();Object.assign(s,{mode:'play',held:true,t});for(let i=0;i<270;i++)tick(s,.01);return s}
 const covered=sample(1),quiet=sample(11.57),watch=sample(7.7);
 const progress=quiet.fill;release(quiet);tick(quiet,.1);
 return [covered.ear,covered.suspicion,quiet.ear,quiet.suspicion,quiet.fill===progress,watch.mode];
 })()`,awaitPromise:true,returnByValue:true});
 const [ear,suspicion,quietEar,quietSuspicion,retained,watched]=hearing.result.value;
 assert.equal(ear,0);assert.equal(suspicion,0);assert.ok(quietEar>.5&&quietSuspicion>0);assert.ok(retained);assert.equal(watched,'caught');
 assert.deepEqual(errors,[]);console.log('PASS: production subpath, keyboard, touch, release, noise and line of sight, warning, discovery, timeout, restart, knot interruption, victory, mute.');
}finally{ws?.close();proc.kill();srv.close()}
