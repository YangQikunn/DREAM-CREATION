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
