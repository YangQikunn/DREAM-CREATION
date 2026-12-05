// Both illustrations are drawn in fixed paper coordinates and scale to the canvas bitmap.
function illustration(canvas, width, height, draw) {
  const c = canvas.getContext("2d");
  c.save();
  c.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  c.clearRect(0, 0, width, height);
  c.lineJoin = "round";
  c.lineCap = "round";
  const ink = "#88716a";
  function finish(fill, stroke, weight) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = weight; c.stroke(); }
  }
  function path(data, fill, stroke = ink, weight = 1) {
    const p = new Path2D(data);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = weight; c.stroke(p); }
  }
  function box(x,y,w,h,r,fill,stroke = ink,weight = 1) {
    c.beginPath(); c.roundRect(x,y,w,h,r); finish(fill,stroke,weight);
  }
  function oval(x,y,rx,ry,angle,fill,stroke = null,weight = 1) {
    c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,Math.PI*2); finish(fill,stroke,weight);
  }
  function line(x,y,xx,yy,color = ink,weight = 1) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(xx,yy); finish(null,color,weight);
  }
  function gradient(x,y,xx,yy,stops) {
    const g = c.createLinearGradient(x,y,xx,yy);
    for (const [offset,color] of stops) g.addColorStop(offset,color);
    return g;
  }
  // Repeatable paper grain, including during resize.
  let seed = 71023;
  function noise() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  draw({c,path,box,oval,line,gradient,noise});
  c.restore();
}

export function drawStorefront(canvas) {
  illustration(canvas,620,395,({c,path,box,oval,line,gradient,noise}) => {
    const wall = gradient(0,0,590,330,[[0,"#f7e8d9"],[.48,"#f1e4dd"],[1,"#deccd0"]]);
    box(0,0,620,395,0,wall,null);
    // Warm linen wallpaper with sprigs printed in alternate columns.
    for (let x=5; x<620; x+=25) {
      line(x,0,x,307,"#d9bfc034",.65);
      for (let y=(x%50===5 ? 6 : 21); y<300; y+=36) {
        line(x+3,y-1,x+3,y+6,"#bca8a34a",.7);
        oval(x+1.5,y,1.3,2.6,-.58,"#c7aaa744");
        oval(x+4.8,y+2,1.3,2.3,.6,"#b9a59a40");
      }
    }
    box(0,235,620,66,0,"#e6cfc7","#b19b94");
    for (let x=-16; x<620; x+=57) {
      box(x,242,49,51,1,null,"#c2a49b",1);
      box(x+2,244,46,48,1,null,"#f3ddd1",1);
    }
    box(-2,232,624,5,0,"#f4dfcc","#bd9e91");
    box(-2,296,624,7,0,"#c69d88","#a18378");
    box(0,303,620,92,0,gradient(300,298,300,396,[[0,"#d7af96"],[1,"#ebc7a4"]]),null);
    for (const y of [314,330,351,379]) {
      line(0,y,620,y,"#b58e7a",1);
      line(0,y+1.4,620,y+1.4,"#f6d6b5",1);
    }
    for(let i=0; i<5; i++){
      const rows=[303,314,330,351,379,395];
      for(let x=-60+i%2*88; x<640; x+=158+i*12){
        line(x,rows[i],x+(x-300)*.034,rows[i+1],"#b79580",.85);
      }
    }
    for(let i=0;i<150;i++){
      const x=noise()*620,y=304+noise()*92;
      path(`M${x} ${y} q7 -1 16 -.3`,null,"#af8d722d",.65);
    }
    // A woven oval mat anchors the character even when its pose changes.
    oval(310,340,113,19,0,"#b89a9d44");
    oval(309,337,110,18.5,0,"#c3a9b6","#a9909c",1.15);
    for(let i=1;i<6;i++)oval(309,337,110-i*3.1,18.5-i*.65,0,null,i%2?"#dec8ce":"#b69da9",.9);
    for(let i=0;i<26;i++){
      const a=i/26*Math.PI*2;
      line(309+Math.cos(a)*100,337+Math.sin(a)*16,309+Math.cos(a)*107,337+Math.sin(a)*17,"#ead8d6",1);
    }
    // Bay window with a quiet street behind the glass.
    box(-15,19,174,195,5,"#c2a48e70",null);
    box(-17,13,174,196,3,"#aa8978","#856e67",1.25);
    box(-11,20,160,182,0,"#f5e4cf","#d0af96");
    box(-6,26,150,169,0,gradient(0,23,140,200,[[0,"#c5d9dc"],[.6,"#e2e3d8"],[1,"#f4dcbb"]]),"#ae988e");
    c.save(); c.beginPath(); c.rect(0,26,144,169); c.clip();
    for(const [x,y,s] of [[16,53,1],[83,75,.8],[132,42,.5]]){
      oval(x,y,13*s,4*s,0,"#f8f4e5aa");
      oval(x+9*s,y-2*s,8*s,5*s,0,"#f8f4e5aa");
    }
    for(const [x,y,w,col] of [[-20,128,49,"#c1bab4"],[27,136,58,"#cbbcaa"],[79,117,46,"#c6c2b4"],[120,131,39,"#d7c9bb"]]){
      box(x,y,w,76,0,col,null);
      path(`M${x-4} ${y+1} l9 -13 h${w-13} l12 13 Z`,"#adada5",null);
      for(let i=0;i<3;i++)box(x+6+i*12,y+8,6,11,0,"#f1ddbd","#a5a39b",.65);
    }
    for(let i=0;i<76;i++){
      const x=noise()*158-8,y=185-Math.sin(x*.05)*5-noise()*13;
      oval(x,y,4+noise()*6,6+noise()*4,-.3,i%3?"#adbca3":"#c3cfb0");
    }
    path("M3 26 H39 L-3 117 Z M55 26 H69 L-1 165 V143 Z M145 77 V112 L102 195 H82 Z","#fff8e63a",null);
    c.restore();
    box(63,24,5,175,0,"#efdbc6","#af9482");
    box(-7,89,153,5,0,"#eedcc8","#b19582");
    path("M-7 13 H151 Q150 40 143 48 Q135 43 130 49 Q122 44 117 50 Q111 44 106 49 Q99 44 92 49 Q84 43 77 48 Q70 44 62 48 Q55 43 48 48 Q41 46 35 48 Q28 44 21 47 Q13 44 5 47 L-7 45 Z","#fff4dce8","#c3ab96");
    for(let x=0;x<151;x+=14)path(`M${x} 14 q3 19 -2 30`,null,"#decbb5",1.1);
    box(-8,200,170,6,2,"#dec2a8","#9f8372");
    box(-8,205,164,5,1,"#bd9982","#947c71");
    // A ceramic vessel or a lacquer bottle can be reused on the window and shelves.
    const colors=["#add8de","#c4aecf","#f4e4bc","#bf8f9f","#839b8a","#a8a4bb"];
    function bottle(x,y,hue,scale=1) {
      c.save(); c.translate(x,y); c.scale(scale,scale);
      oval(0,0,7.9,1.35,0,"#79666a38");
      box(-5.5,-10.8,11,10.7,2.5,hue,"#826f74",1);
      box(-4.3,-2.5,8.6,1.25,.5,"#f2dfdc99",null);
      box(-2.8,-19,5.6,9,1,"#8c8088","#776b72",.8);
      line(-1.4,-17.5,-1.4,-12.1,"#c6b9bd",.9);
      line(-3.4,-8.2,-3.4,-4.4,"#fff7e7",1);
      c.restore();
    }
    function plant(x,y,s,pot) {
      c.save(); c.translate(x,y); c.scale(s,s);
      oval(0,1,13,2.2,0,"#836c6a36");
      for(const [ex,ey] of [[-13,-34],[8,-45],[15,-31],[-5,-49],[0,-31],[-19,-39],[15,-42]]){
        path(`M0 -10 Q${ex*.14} ${ey*.8} ${ex} ${ey}`,null,"#77856f",1);
        oval(ex,ey,3.1,6.6,ex*.044,"#94a58d","#768772",.65);
        oval(ex*.52-3,ey*.71,4.6,2.2,.4,"#b0b79a","#899780",.6);
      }
      path("M-12 -17 Q0 -15 12 -17 L9 0 Q0 3 -9 0 Z",pot,"#8d7d73");
      box(-13,-18,26,4,1.3,pot,"#938078");
      line(-7,-11,-5.8,-4,"#fff0d8",1);
      c.restore();
    }
    plant(18,199,.8,"#d7b5a1");
    box(110,189,25,9,1.5,"#9aabab","#817f78"); box(108,185,27,4,1,"#ebd6c0","#99897b");
    // Walnut manicure desk, stitched stool and adjustable brass task light.
    oval(66,342,93,9,0,"#a8908036");
    for(const [x,y,h] of [[3,255,88],[145,254,73],[125,253,82]]) {
      path(`M${x} ${y} h7 l-2 ${h} h-4 Z`,"#b99179","#8c756c");
    }
    box(-7,246,163,15,2,"#d5b294","#a28577");
    box(7,249,55,22,2,"#dabb9f","#a28577");
    oval(35,257,3.4,2.1,0,"#a78b69","#8a715f");
    path("M-8 232 L134 230 L158 241 L155 247 L-6 250 Z","#be987f","#8c746c",1.25);
    path("M-8 232 L134 229 L158 240 L-6 244 Z","#efd3ae","#a98a76");
    line(0,245,154,241,"#fae0bf",1.3);
    oval(40,234,16,3,0,"#c8ac91","#8a786f");
    path("M40 231 L32 218 L52 194 L66 199",null,"#83746f",4);
    path("M40 231 L32 218 L52 194 L66 199",null,"#d9c0a0",2.1);
    oval(32,218,3,3,0,"#bba18c","#8e786b");
    path("M61 195 Q66 189 72 195 L79 206 L59 204 Z","#a6aea0","#7e8479");
    oval(69,205,10.5,2.6,.12,"#fff2cd","#978f7d");
    box(91,233,38,4,2,"#c0adb2","#a48b89");
    bottle(99,232,colors[1],.81); bottle(110,232,colors[3],.77); bottle(122,231,colors[0],.68);
    for(const [x,lean] of [[53,-7],[86,8],[63,0]]){
      path(`M${x} 292 h4 l${lean} 52 h-4 Z`,"#b79c87","#8d7f73");
    }
    oval(72,293,25,6,0,"#c3a6ac","#967f82");
    oval(72,288,25,7,0,"#d8c1c4","#9b888b");
    oval(72,287,20,4.3,0,null,"#ecdad5",.85);
    // Pendant, wall art and a small carved arch over the display shelves.
    line(199,0,199,36,"#8b7771",1.4);
    box(195.5,32,7,7,2,"#ab977e","#8d7b6e");
    path("M183 56 Q185 39 198 37 Q211 37 216 56 Z","#d3b59a","#967e70");
    oval(199.5,56,16.6,3.6,0,"#fbebc6","#ad957f");
    oval(199,56.5,4,2.6,0,"#fff4d8");
    line(421,48,435,33,"#aa9486",.8); line(435,33,449,48,"#aa9486",.8);
    box(415,47,40,53,1,"#c49e87","#a08374");
    box(418,50,34,47,0,"#f6ecd6","#d5bfa9");
    path("M426 90 Q435 77 443 57 M433 78 Q427 75 427 68 M438 69 L444 65",null,"#84927b",1.2);
    for(const [x,y,a] of [[429,79,-.7],[434,74,.6],[438,66,-.65],[428,69,-.4],[443,61,.6]])oval(x,y,2.6,5.2,a,"#a2ab8e","#8c9981",.5);
    path("M486 203 V67 Q486 23 539 23 Q592 23 592 68 V203 Z","#ccaeba","#a08790",1.4);
    path("M492 199 V69 Q492 30 539 30 Q586 30 586 69 V199 Z","#e3d3ce","#b39995");
    path("M497 198 V70 Q497 36 539 36 Q582 36 582 70 V198 Z","#ebddd4","#d6beb4");
    function shelf(y) {
      box(480,y+1,119,6,1.2,"#b59a8a","#977f75");
      box(478,y-1,122,4,1.2,"#e6c6a8","#ac8d7b");
    }
    shelf(94); shelf(143); shelf(195);
    for(let i=0;i<5;i++)bottle(502+i*18,93,colors[(i+1)%6],i%2?.87:1);
    for(let i=0;i<4;i++)bottle(509+i*16,142,colors[i],.87);
    box(493,182,24,11,2,"#dfc3bc","#ab9290"); box(491,180,28,4,1.5,"#f4e3d0","#b09d90");
    bottle(532,193,colors[4],1.18); bottle(548,193,colors[3],1.04);
    plant(574,194,.63,"#d2c3b7");
    // Sideboard and a second, larger pot in the foreground frame the owner.
    oval(554,319,78,7,0,"#a3877f40");
    for(const x of [483,601])path(`M${x} 301 h8 l-2 17 h-5 Z`,"#b7937f","#957e72");
    box(476,236,138,70,2,"#ccb2a4","#9a8177",1.2);
    box(482,242,60,57,2,"#dcc2ad","#b39786");
    box(547,242,60,57,2,"#d7bcaa","#b39786");
    for(const x of [486,551])box(x,246,52,49,1,null,"#e9d2bd");
    for(const x of [533,555])oval(x,266,2.1,2.1,0,"#b29374","#8f7768");
    path("M473 236 L483 229 H609 L619 235 V240 H473 Z","#c6a28a","#9f8476");
    path("M473 235 L483 228 H609 L619 235 Z","#ead0b2","#a9907e");
    plant(588,230,.86,"#dac3ae");
    box(488,223,42,6,1.4,"#b7a5b5","#96828d");
    box(490,220,43,4.5,1.1,"#ece0c9","#b9a495");
    bottle(509,219,colors[0],.73);
    // Speckled paper unifies the color fields.
    for(let i=0;i<7400;i++){
      c.fillStyle = i%2 ? "#60453e0c" : "#fff9ed24";
      c.fillRect(noise()*620,noise()*395,.45+noise(),.5);
    }
  });
}

export function drawMountain(canvas) {
  illustration(canvas,200,116,({c,path,box,oval,line,gradient,noise}) => {
    box(0,0,200,116,0,gradient(20,0,140,115,[[0,"#383758"],[.58,"#787598"],[1,"#c9b4ba"]]),null);
    for(let i=0;i<65;i++){
      const x=noise()*200,y=noise()*77,r=.25+noise()*.65;
      oval(x,y,r,r,0,"#fff1cbe0");
      if(i%17===0){line(x-2,y,x+2,y,"#fff6d1",.6);line(x,y-2,x,y+2,"#fff6d1",.6);}
    }
    oval(151,25,10,10,0,"#fff2ce");
    path("M0 64 L22 52 L35 59 L66 36 L75 46 L91 33 L119 58 L151 45 L179 60 L200 48 V116 H0 Z","#898ba5",null);
    path("M0 82 L31 64 L46 69 L83 37 L111 68 L127 61 L141 71 L164 55 L200 73 V116 H0 Z","#555d80",null);
    path("M46 69 L83 37 L100 56 L90 52 L88 55 L81 47 L76 56 L75 52 L65 60 L66 56 Z","#e5ddeb",null);
    path("M144 69 L164 55 L183 65 L166 61 L160 64 L160 61 Z","#c4bfd2",null);
    path("M0 89 Q48 63 92 77 T200 78 V116 H0 Z","#909ab5",null);
    path("M0 86 Q46 74 84 88 Q128 99 172 80 L200 75 V116 H0 Z","#d8d9e2",null);
    path("M26 116 Q66 100 112 92 Q93 91 96 86 Q99 81 135 79 Q116 82 111 85 Q106 88 129 89 Q144 92 97 104 L74 116 Z","#fbecdd",null);
    const pine=(x,y,s,col)=>{
      c.save();c.translate(x,y);c.scale(s,s);
      path("M0 -24 L-4 -15 L-1.8 -16 L-6.5 -9 L-3.4 -10.2 L-9 -3 Q-5 -1 -1.1 -2 V1 H1 V-2 Q5 -1 9 -3 L3.5 -10 L6.4 -9 L2 -16 L4 -15 Z",col,null);
      c.restore();
    };
    for(let i=0;i<16;i++)pine(i*14+noise()*5,85-Math.sin(i*.5)*3,.2+noise()*.45,"#65778b");
    for(const [x,y,s] of [[-3,109,1.25],[7,112,1.55],[19,108,.86],[28,104,.58],[173,112,.84],[185,113,1.18],[199,111,1.85]])pine(x,y,s,"#4c5b73");
    for(const [x,y] of [[61,98],[104,88],[131,82]]){
      line(x,y,x,y-6,"#75728a",1);
      oval(x,y-6,2.6,2.6,0,"#ffe8a83b"); oval(x,y-6,1.2,1.2,0,"#fff2c6");
    }
  });
}

function trainPostcard({path, box, oval, line, gradient, noise}) {
  box(0,0,200,116,0,gradient(0,0,40,116,[[0,"#393852"],[.58,"#9e8494"],[1,"#d7ac98"]]),null);
  for(let i=0;i<38;i++) oval(noise()*200,noise()*46,.65,.65,0,"#f9e1bf");
  for(let i=0;i<16;i++){
    const x=i*15-4, y=44+noise()*21;
    box(x,y,14,49,0,"#626378",null);
    for(let j=0;j<3;j++)box(x+2+j*4,y+5,1.4,3,0,"#e4cba3",null);
  }
  // A lit carriage waiting at the end of its platform.
  path("M-3 38 L105 55 Q112 56 113 61 V78 L-3 89 Z","#8babb0","#53576c",1.4);
  path("M-3 43 L105 59 L106 65 L-3 54 Z","#dfd4bc",null);
  path("M-3 73 L112 71 V75 L-3 82 Z","#ba7779",null);
  for(const [x,y,w,h] of [[3,47,17,19],[24,50,17,17],[46,54,14,14],[64,56,12,12],[80,59,10,10],[94,60,8,9]]){
    box(x,y,w,h,1.3,"#f3d69c","#576270",1.1);
    line(x+w*.56,y+1,x+w*.56,y+h-1,"#ac9e91",1);
  }
  path("M-2 99 L118 80 L200 80 V116 H-2 Z","#79768a",null);
  path("M0 104 L127 82 M0 108 L133 82",null,"#e6cd9c",1.3);
  for(const [x,y,h] of [[144,79,30],[175,82,54]]){
    line(x,y,x,y-h,"#4f4b5c",2);
    path(`M${x} ${y-h+2} q-1 -6 -9 -4`,null,"#4f4b5c",1.6);
    oval(x-9,y-h,4,1.5,0,"#ffdea4");
    oval(x-9,y-h,7,4,0,"#ffe9a832");
  }
  // Station clock doubles as the postmark motif.
  oval(175,32,9,9,0,"#f7e4bc","#564e61",1.6);
  line(175,32,173,26,"#6e5d63",1.2); line(175,32,180,30,"#6e5d63",1.2);
}

function lanePostcard({box, path, line, oval, gradient, noise}) {
  box(0,0,200,116,0,gradient(0,0,40,116,[[0,"#315d63"],[.55,"#80a090"],[1,"#eddab0"]]),null);
  oval(121,28,9,9,0,"#f3dea4");
  path("M0 58 L71 66 L101 69 L122 61 L200 54 V116 H0 Z","#b1aa93",null);
  path("M0 32 L83 59 L105 66 L104 80 L0 111 Z","#92948b","#606e6b");
  path("M0 22 Q38 43 88 56 L107 65 L101 66 L0 39 Z","#536b6a","#496362");
  for(let i=0;i<11;i++)line(i*9,24+i*3.78,i*9-3,37+i*2.75,"#8c9b8f",.9);
  path("M124 62 L200 29 V111 L124 78 Z","#a39687","#62716c");
  path("M119 64 Q162 42 200 19 V34 L121 68 Z","#485f5d","#4c625f");
  path("M17 49 L45 58 V95 L17 102 Z","#a36959","#716e64");
  path("M20 53 L42 60 V92 L20 98 Z",null,"#bd8670",1.4);
  line(31,56,31,95,"#815f55",1.2);
  for(const x of [28,35])oval(x,79,1.2,1.2,0,"#e2bf80");
  path("M3 6 Q61 53 117 44 T199 16",null,"#4d625c");
  for(const [x,y,s] of [[32,25,1.1],[75,43,.72],[110,44,.58],[163,32,.8]]){
    line(x,y,x,y+5*s,"#645f50"); oval(x,y+10*s,6*s,6.7*s,0,"#e3aa75","#94765b",.85);
    box(x-3*s,y+3.7*s,6*s,1.6*s,0,"#9a7058",null);
    line(x,y+16*s,x,y+20*s,"#d6985e",1.15);
  }
  for(let i=0;i<47;i++){
    const x=noise()*65-12, y=noise()*22-Math.max(x,0)*.17;
    oval(x,y,4.4,2.1,noise()-.45,i%2?"#4a6c5c":"#608370");
  }
  for(let i=0;i<20;i++){
    const x=50+noise()*99,y=64+noise()*41;
    oval(x,y,1.8,1.8,0,"#f9e49135");oval(x,y,.62,.62,0,"#fbe6a0");
  }
  for(const [x,y,w] of [[64,99,29],[98,85,13],[93,91,21],[131,103,32],[29,111,24]])line(x,y,x+w,y-2,"#d4cab0",1.2);
}

function tidePostcard({box, path, line, oval, gradient}) {
  box(0,0,200,116,0,gradient(0,0,10,72,[[0,"#83c2cf"],[1,"#f5dcc0"]]),null);
  oval(57,31,12,12,0,"#ffeac3");
  path("M0 62 Q40 56 72 59 T133 58 T201 54 V116 H0 Z","#68a8aa",null);
  path("M0 73 Q48 61 81 70 T164 65 T201 68 V116 H0 Z","#86c1b8",null);
  path("M0 88 Q36 72 67 85 T145 82 T201 78 V116 H0 Z","#efcfac",null);
  path("M0 86 Q34 72 66 83 T145 80 T201 76",null,"#f7eee0",2.7);
  for(const [x,y] of [[10,67],[37,76],[63,65],[91,75],[109,63],[158,70],[182,62]])path(`M${x} ${y} q6 1 15 -1`,null,"#daeee0",1.1);
  // Folded envelope with a small wax seal and a shell in the foreground.
  path("M96 83 L150 71 L161 96 L106 108 Z","#e9c09b","#a87f69");
  path("M95 80 L149 68 L160 93 L105 105 Z","#fff1ce","#b49177",1.2);
  path("M97 81 L129 88 L148 70 M106 102 L121 86 M157 92 L139 82",null,"#bd977a",1.05);
  oval(130,87,3.2,3.2,0,"#d09284","#ab796c",.7);
  path("M38 101 Q24 96 29 89 Q31 86 34 88 Q37 82 41 86 Q47 82 48 87 Q55 86 54 91 Q59 92 54 96 L42 104 Z","#e8b29c","#b38673");
  for(const x of [30,35,41,47,53])line(41,101,x,89,"#f6d1b7",.9);
  for(const [x,y] of [[131,32],[147,23],[109,41]])path(`M${x} ${y} q4 -2 7 2 q3 -5 7 -5`,null,"#6b8d95",1.35);
}

function bakeryPostcard({c,box, path, line, oval, gradient, noise}) {
  box(0,0,200,116,0,gradient(0,0,188,116,[[0,"#f2d8c4"],[1,"#fbeaca"]]),null);
  // Gingham cloth, with alternating darker squares underneath the plate.
  for(let x=0;x<200;x+=19)box(x,0,7,116,0,"#d28d862c",null);
  for(let y=0;y<116;y+=19)box(0,y,200,7,0,"#cc857f2e",null);
  oval(101,91,65,14,0,"#c69f9377");
  oval(101,87,65,14,0,"#bbc8ba","#9ba896");
  oval(101,86,58,10.5,0,"#ebedda","#a1b2a1");
  path("M54 56 L106 39 L148 54 L143 83 L100 93 L56 82 Z","#dba977","#ba8868");
  path("M55 64 L101 77 L146 63 L145 74 L101 85 L56 73 Z","#fff0d6","#d5ac92",.7);
  for(const [x,y] of [[66,71],[80,75],[94,79],[110,78],[123,74],[135,71]])oval(x,y,3.6,2.3,0,"#d77972");
  path("M53 54 L105 36 L149 52 L147 59 Q144 64 139 62 L105 72 Q101 77 96 72 L59 62 Q53 62 53 54 Z","#fff3dc","#d7b296");
  function berry(x,y,angle,s) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
    path("M0 8 Q-12 -3 -7 -9 Q-2 -14 0 -10 Q5 -14 9 -8 Q12 -1 0 8 Z","#cb655e","#af6355");
    path("M0 -8 L-6 -11 L-2 -12 L-3 -16 L1 -12 L6 -15 L4 -11 L8 -10 Z","#83996e","#72875f",.7);
    for(const [dx,dy] of [[-5,-6],[2,-6],[-2,-2],[4,-2],[0,3]])line(dx,dy,dx-.3,dy+1.1,"#f7d9a6",.9);
    c.restore();
  }
  berry(86,51,-.32,.9);berry(103,42,.17,.83);berry(121,50,.39,.92);
  for(let i=0;i<23;i++){const x=38+noise()*124,y=93+noise()*10;oval(x,y,.7,.5,0,"#bb926e");}
}

function encorePostcard({box, path, line, oval, gradient, noise}) {
  box(0,0,200,116,0,gradient(50,0,170,116,[[0,"#6a455d"],[.55,"#a27685"],[1,"#d2ac9d"]]),null);
  path("M0 0 H38 Q29 32 11 63 Q18 81 19 116 H0 Z","#81475b","#704157");
  path("M200 0 H166 Q170 33 191 66 Q180 86 181 116 H200 Z","#995a6c","#804959");
  for(const [x,w] of [[8,11],[19,15],[183,-9],[194,-13]])path(`M${x} 0 q${w} 25 ${w*.08} 52`,null,"#c38b90",.9);
  for(let i=0;i<37;i++)oval(17+noise()*165,noise()*88,1.2,.75,-.8,"#e7c8a081");
  path("M52 34 L79 44 L117 105 L108 110 Z","#dfb69b","#aa837d");
  path("M108 108 L73 39 L133 36 L149 48 Z","#f2ceb5","#b59283");
  for(const [x,y] of [[64,45],[78,32],[92,36],[107,24],[121,42],[137,35],[143,52]]){
    line(109,94,x,y,"#859478",1.8);
    oval(x+3,y+13,3,6,-.7,"#9baa8a");
  }
  for(const [x,y,s,color] of [[65,44,.8,"#c391a5"],[77,32,1,"#e7aaa7"],[92,38,.88,"#f2d8a6"],[106,24,.9,"#deabb9"],[121,40,1.02,"#e4a0a7"],[137,33,.74,"#efceae"],[145,49,.82,"#c38ca3"]]){
    for(let i=0;i<6;i++){const a=i*Math.PI/3;oval(x+Math.cos(a)*4*s,y+Math.sin(a)*4*s,5.4*s,3.8*s,a+.12,color,"#ae8489",.55);}
    oval(x,y,3.2*s,3*s,0,"#eac79b","#bd9b85",.6);
  }
  path("M55 48 Q78 65 88 56 L111 92 L126 59 Q137 67 150 53 L113 110 L104 113 Z","#efd0b6","#b49183");
  path("M111 90 Q95 79 94 85 Q93 90 108 92 Q120 79 124 84 Q126 89 111 92 L119 102 M109 93 L101 103",null,"#ab6c7c",2.6);
}

const postcardScenes = {train: trainPostcard, lane: lanePostcard, tide: tidePostcard, bakery: bakeryPostcard, encore: encorePostcard};

export function drawOrderCard(canvas, id) {
  const scene = postcardScenes[id];
  if (!scene) return drawMountain(canvas);
  illustration(canvas,200,116,scene);
}
