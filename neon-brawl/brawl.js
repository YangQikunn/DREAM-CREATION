'use strict';
const $=id=>document.getElementById(id),canvas=$('scene'),g=canvas.getContext('2d');
const names=['红砖机械师','雪地邮差','日常青年'],files=['mechanic','courier','everyday'],images=[],keys=new Set(),stages=['铜锣夜市','机修后巷','东岸码头'];
let chosen=0,mode='menu',stage=0,points=0,time=0,cam=0,hero,mobs=[],sparks=[],W,H,last=performance.now(),serial=0;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),rnd=i=>Math.abs(Math.sin(i*13.27)*7431)%1;
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))}
function word(str,x,y,size,color){g.fillStyle=color;g.font='bold '+size+'px monospace';g.fillText(str,x,y)}
function street(){
 const horizon=H*.52,floor=H*.68;rect(0,0,W,H,'#1a1c34');
 for(let i=0;i<52;i++)rect((rnd(i)*1400-cam*.12+2800)%1400,rnd(i+2)*horizon,1,1,'#9891a4');
 for(let i=-1;i<W/32+2;i++){let n=i+Math.floor(cam*.16/32),x=i*32-(cam*.16%32),h=20+rnd(n)*72;rect(x,horizon-h,31,h,'#33304a');for(let j=1;j<9;j++)rect(x+5+(j%3)*8,horizon-h+4+Math.floor(j/3)*8,3,2,'#927261')}
 const signs=[['金 龍 冰 室','#f79677'],['電 機 商 行','#78d3c5'],['東 岸 貨 運','#edb45e']];
 for(let i=-1;i<W/115+2;i++){const n=i+Math.floor(cam*.63/115),x=i*115-cam*.63%115,y=horizon-46-rnd(n+2)*22,s=signs[((n+stage)%3+3)%3];
 rect(x,y,112,floor-y,'#403547');rect(x-2,y-3,116,4,'#625164');rect(x+6,y+5,29,21,'#24273b');rect(x+8,y+8,10,14,'#98725d');rect(x+21,y+8,10,14,'#6c6871');
 rect(x+44,y+6,38,14,'#5c5361');for(let j=0;j<4;j++)rect(x+47,y+8+j*2,30,1,'#313448');
 rect(x+4,y+30,105,20,'#252634');rect(x+6,y+32,101,1,s[1]);word(s[0],x+13,y+46,13,s[1]);rect(x+6,y+51,99,floor-y-51,'#333443');
 for(let j=y+54;j<floor;j+=4)rect(x+8,j,94,1,'#51505c');
 if(n%3===0){rect(x+96,y-18,17,47,'#ae514f');word('夜',x+98,y-1,13,'#ffdda0');word('市',x+98,y+15,13,'#ffdda0')}
 for(let j=0;j<115;j+=2)rect(x+j,y-10+Math.sin(j/115*Math.PI)*8,2,1,'#242437')}
 rect(0,floor,W,H-floor,'#464559');rect(0,floor,W,4,'#837684');
 for(let i=0;i<180;i++){const x=(rnd(i)*1600-cam+3200)%1600,y=floor+rnd(i+75)*(H-floor);rect(x,y,3+rnd(i+4)*18,1,i%4?'#57556a':'#a08178')}
 for(let i=0;i<8;i++){const x=(i*200-cam+2400)%1600;rect(x,H*.94,43,2,'#ab916d')}
}
function fighter(x,y,id,enemy=false,boss=false){return{x,y,id,enemy,boss,hp:boss?12:enemy?4:100,dir:enemy?-1:1,cd:0,flash:0,pose:0,wind:0,z:0,vz:0,walking:false,attack:'',combo:0}}
function drawFighter(a){const size=a.boss?92:75,x=Math.round(a.x-cam),y=Math.round(a.y),row=a.z?3:a.pose||a.wind?0:a.walking?2:0,col=a.pose||a.wind?3:Math.floor(time*(a.walking?10:3))%(row?4:2),img=images[a.id];
 rect(x-13,y-2,27,4,'#2c2938');g.save();g.translate(x,y-a.z);g.scale(a.dir,1);
 if(a.flash>.12)g.globalAlpha=.48;if(a.enemy)g.filter='hue-rotate(100deg) saturate(.7)';
 if(img.complete&&img.naturalWidth)g.drawImage(img,col*128,row*128,128,128,-size/2,-size*.89,size,size);
 if(a.pose){const kick=a.attack==='k',reach=kick?31:24;rect(3,kick?-18:-33,reach,5,kick?'#504451':'#a9634d');rect(reach,kick?-19:-34,8,6,kick?'#262533':'#daa780');rect(reach+12,kick?-22:-34,10,2,'#ffe3a6')}
 g.restore();if(a.enemy){rect(x-11,y-size*.87-4,22,2,'#251b30');rect(x-11,y-size*.87-4,22*a.hp/(a.boss?12:4),2,a.wind?'#fff9ca':'#ed7466');if(a.wind)word('!',x+12,y-43,13,'#ffdb80')}
}
function resize(){H=250;W=clamp(Math.round(250*canvas.clientWidth/canvas.clientHeight),260,900);canvas.width=W;canvas.height=H;g.imageSmoothingEnabled=false}
function wave(){mobs=Array.from({length:stage+2},(_,i)=>fighter(Math.max(hero.x+80,stage*340+175)+i*40,H*.8+(i%3-1)*12,(chosen+1+i%2)%3,true,stage===2&&i===3));$('label').textContent=(stage+1)+'/3 '+stages[stage]}
function begin(){stage=points=cam=0;sparks=[];hero=fighter(48,H*.82,chosen);wave();play()}
function play(){keys.clear();mode='play';$('panel').hidden=true;$('hud').hidden=false;$('pad').hidden=false}
function panel(state,title,msg,action){mode=state;keys.clear();$('panel').hidden=false;$('roles').hidden=true;$('pad').hidden=true;$('title').textContent=title;$('desc').textContent=msg;$('go').textContent=action}
function pause(){if(mode==='play')panel('paused','街机暂停','休息一下，街头见。','继续闯关');else if(mode==='paused')play()}
function attack(k){if(mode!=='play')return;if(k==='l'){if(hero.z===0)hero.vz=200;return}if(hero.cd>0)return;
 hero.attack=k;hero.combo=k==='j'?(hero.combo+1)%3:0;hero.pose=.19;hero.cd=k==='k'?.46:.24;
 for(const e of mobs){const dx=(e.x-hero.x)*hero.dir;if(dx< -5||dx>(k==='k'?51:40)||Math.abs(e.y-hero.y)>16||hero.z>27)continue;
 const damage=k==='k'||hero.combo===2?2:1;e.hp-=damage;e.x+=hero.dir*(k==='k'?15:7);e.flash=.23;e.wind=0;e.cd=.55;points+=damage*50;
 sparks.push({x:e.x,y:e.y-32,t:.2});if(e.hp<=0)points+=200}
 mobs=mobs.filter(e=>e.hp>0)}
function update(dt){const dx=+keys.has('d')-+keys.has('a'),dy=+keys.has('s')-+keys.has('w'),len=Math.hypot(dx,dy)||1;
 hero.walking=!!(dx||dy);if(dx)hero.dir=dx;hero.x=clamp(hero.x+dx*95*dt/len,Math.max(12,stage*340-75),(stage+1)*340+30);hero.y=clamp(hero.y+dy*59*dt/len,H*.70,H*.96);
 hero.z=Math.max(0,hero.z+hero.vz*dt);hero.vz=hero.z?hero.vz-570*dt:0;
 for(const a of [hero,...mobs])for(const k of ['cd','pose','flash'])a[k]=Math.max(0,a[k]-dt);
 for(const e of mobs){const x=hero.x-e.x,y=hero.y-e.y;e.dir=x<0?-1:1;e.walking=false;
 if(e.wind){e.wind=Math.max(0,e.wind-dt);if(!e.wind){e.pose=.15;e.cd=1.15;if(Math.abs(x)<34&&Math.abs(y)<13&&hero.z<13&&!hero.flash){hero.hp=Math.max(0,hero.hp-(e.boss?16:9));hero.flash=.65}}}
 else if(!e.flash){if(Math.abs(x)>24){e.x+=e.dir*(34+stage*5)*dt;e.walking=true}e.y+=clamp(y,-22*dt,22*dt);if(!e.cd&&Math.abs(x)<32&&Math.abs(y)<12)e.wind=.48}}
 cam=Math.max(0,hero.x-W*.36);$('hp').value=hero.hp;$('score').textContent=String(points).padStart(5,'0');
 if(!hero.hp)panel('end','再战一局','本次得分 '+points,'重新挑战');
 else if(!mobs.length){if(stage===2)panel('end','街区已夺回','三条街区全部通关 · 得分 '+points,'再来一局');else if(hero.x>=(stage+1)*340){stage++;hero.hp=Math.min(100,hero.hp+18);wave()}}
 for(const s of sparks)s.t-=dt;sparks=sparks.filter(s=>s.t>0)}
function frame(now){const dt=Math.min(.04,(now-last)/1000);last=now;if(mode==='play'||mode==='menu')time+=dt;if(mode==='play')update(dt);street();
 if(mode==='menu'){drawFighter(fighter(W*.73,H*.84,chosen));drawFighter(fighter(W*.86,H*.81,(chosen+1)%3,true))}
 else{[hero,...mobs].sort((a,b)=>a.y-b.y).forEach(drawFighter);for(const s of sparks)word('✦',s.x-cam,s.y,18,'#ffe59a');if(!mobs.length&&stage<2)word('GO >>',W-65,H*.63,15,'#ffe2a0')}requestAnimationFrame(frame)}
files.forEach((f,i)=>{const img=new Image();img.src='../assets/'+f+'.png';images.push(img);const b=document.createElement('button');b.innerHTML='<i></i>'+names[i];b.firstElementChild.style.backgroundImage='url('+img.src+')';b.setAttribute('aria-pressed',String(i===0));b.onclick=()=>{chosen=i;Array.from($('roles').children).forEach((el,n)=>el.setAttribute('aria-pressed',String(n===i)))};$('roles').append(b)});
const bind=k=>({ArrowLeft:'a',ArrowRight:'d',ArrowUp:'w',ArrowDown:'s'}[k]||k.toLowerCase());
function down(k){keys.add(k);if('jkl'.includes(k)&&k.length===1)attack(k)}
onkeydown=e=>{if(e.key==='Escape'&&!e.repeat)pause();if(mode!=='play')return;const k=bind(e.key);if('wasdjkl'.includes(k)){e.preventDefault();if(!e.repeat)down(k)}};
onkeyup=e=>keys.delete(bind(e.key));onblur=()=>{if(mode==='play')pause()};$('pause').onclick=pause;$('go').onclick=()=>mode==='paused'?play():begin();
for(const b of document.querySelectorAll('[data-k]')){b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);down(b.dataset.k)};b.onlostpointercapture=()=>keys.delete(b.dataset.k)}
resize();onresize=resize;requestAnimationFrame(frame);
