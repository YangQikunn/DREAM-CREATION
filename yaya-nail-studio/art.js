// The hand, nail editor and photograph all use the same nail-local coordinates.
export const fingers = [
  { x: 78, y: 241, w: 32, h: 46, angle: -0.59 },
  { x: 169, y: 92, w: 30, h: 49, angle: -0.20 },
  { x: 234, y: 53, w: 32, h: 51, angle: -0.055 },
  { x: 305, y: 78, w: 31, h: 49, angle: 0.09 },
  { x: 377, y: 141, w: 25, h: 40, angle: 0.24 }
];

export const nailPath = new Path2D(
  'M -46 39 C -49 18 -49 -11 -45 -35 C -42 -59 -28 -74 -2 -75 ' +
  'C 25 -76 41 -61 46 -36 C 50 -12 49 17 46 39 ' +
  'C 44 59 31 73 1 74 C -25 74 -42 63 -46 39 Z'
);

const handPath = new Path2D(
  'M 188 474 C 188 453 177 431 157 412 C 132 390 116 372 103 348 ' +
  'C 91 325 71 291 54 262 C 44 245 45 229 55 219 C 64 209 77 208 87 217 ' +
  'C 99 227 109 249 121 264 C 132 280 147 288 153 274 C 160 255 158 233 156 212 ' +
  'C 153 181 146 139 143 109 C 140 86 140 73 151 65 C 163 56 177 61 182 73 ' +
  'C 187 85 190 107 194 129 L 209 199 Q 215 218 218 198 ' +
  'C 218 162 212 104 211 65 C 209 42 210 24 225 19 C 241 13 253 24 255 38 ' +
  'C 258 63 258 100 261 133 L 266 190 Q 269 206 274 188 ' +
  'C 279 152 279 105 283 69 C 285 50 293 42 306 42 C 322 43 330 56 328 75 ' +
  'C 326 111 322 155 321 197 L 322 220 Q 324 232 330 220 ' +
  'C 342 196 350 152 357 131 C 362 114 374 111 384 115 C 396 120 398 132 394 148 ' +
  'C 386 178 376 217 372 246 C 368 278 373 304 363 342 ' +
  'C 356 371 346 393 337 414 C 328 439 329 458 333 479 ' +
  'Q 262 496 188 474 Z'
);

const cuffPath = new Path2D(
  'M 172 458 Q 173 450 183 452 Q 249 466 339 450 Q 346 449 349 456 ' +
  'L 360 495 Q 361 503 351 505 Q 266 523 168 505 Q 162 504 163 498 Z'
);

function strokePath(ctx, path, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

function ink(ctx, curve, color, width) {
  strokePath(ctx, new Path2D(curve), color, width);
}

function softLight(ctx, x, y, rx, ry, inner, outer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function star(ctx) {
  const vertices = Array.from({ length: 10 }, (_, i) => {
    const a = i * Math.PI / 5 - Math.PI / 2;
    const r = i % 2 ? 8 : 18;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const bezel = new Path2D();
  vertices.forEach(([x, y], i) => i ? bezel.lineTo(x, y) : bezel.moveTo(x, y));
  bezel.closePath();
  ctx.fillStyle = '#9aa3ae';
  ctx.fill(bezel);
  const facets = ['#fffefa', '#a4b8cf', '#e7f0f7', '#8c9aae', '#d7e2f0',
    '#8f94a2', '#eaf1f5', '#9eaebd', '#fffdfc', '#d1dce6'];
  for (let i = 0; i < vertices.length; i++) {
    const [x, y] = vertices[i];
    const [nx, ny] = vertices[(i + 1) % vertices.length];
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(x, y);
    ctx.lineTo(nx, ny);
    ctx.closePath();
    ctx.fillStyle = facets[i];
    ctx.fill();
  }
  strokePath(ctx, bezel, '#737e93', 1.7);
}

function enamel(ctx, outline, fill, edge, width = 1.4) {
  const shape = new Path2D(outline);
  ctx.fillStyle = fill;
  ctx.fill(shape);
  strokePath(ctx, shape, edge, width);
}

function bead(ctx, x, y, radius, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function flower(ctx, petal, edge, center) {
  ctx.save();
  for (let i = 0; i < 5; i++) {
    enamel(ctx, 'M -3 -2 C -9 -7 -9 -14 -4 -16 C 3 -21 10 -12 6 -6 L 3 -2 Z', petal, edge);
    ink(ctx, 'M 1 -12 Q -2 -10 0 -7', '#fff9ec', 1.4);
    ctx.rotate(Math.PI * 2 / 5);
  }
  bead(ctx, 0, 0, 5.2, edge);
  bead(ctx, 0, -.3, 4.1, center);
  bead(ctx, -1, -1.6, 1.25, '#fff4cf');
  ctx.restore();
}

const enamelCharms = {
  daisy(ctx) {
    flower(ctx, '#fff5e5', '#b38d79', '#e8b657');
  },
  bow(ctx) {
    enamel(ctx, 'M -1 1 Q -4 12 -11 15 L -10 9 L -15 10 Q -7 6 -6 -1 Z M 0 0 Q 7 4 14 10 L 9 10 L 9 15 Q 3 12 0 5 Z', '#ca788f', '#905c70');
    enamel(ctx, 'M -2 -3 C -14 -15 -20 -15 -17 -3 C -21 9 -15 12 -2 3 Z M 2 -3 C 13 -16 20 -14 17 -1 C 20 11 13 10 2 3 Z', '#efa9bd', '#94596f');
    ink(ctx, 'M -14 -7 Q -8 -5 -4 -1 M 14 -6 Q 7 -4 4 0','#ffe2df', 1.8);
    enamel(ctx, 'M -3 -5 Q 0 -7 3 -5 Q 6 0 3 5 Q 0 7 -3 5 Q -5 0 -3 -5 Z','#ee97ae','#a6647a');
  },
  shell(ctx) {
    enamel(ctx, 'M -4 13 C -9 8 -17 4 -17 -3 Q -18 -9 -13 -9 Q -12 -16 -6 -14 Q 0 -21 6 -14 Q 13 -16 14 -9 Q 20 -8 17 -1 Q 15 6 4 13 L 6 16 Q 0 18 -6 16 Z', '#f3c4b4', '#a57880');
    ink(ctx, 'M -12 -7 Q -10 1 -2 10 M -6 -12 Q -5 0 -1 9 M 1 -14 L 1 9 M 8 -11 Q 7 -1 3 9 M 14 -6 Q 11 2 5 9','#c79190', 1.4);
    ink(ctx, 'M -8 -10 Q -7 -3 -4 1 M 3 -13 L 3 -5','#fff1df', 1.8);
  },
  berry(ctx) {
    ink(ctx, 'M -8 4 Q -6 -7 2 -13 M 9 7 Q 9 -4 3 -12', '#596e51', 2.4);
    enamel(ctx, 'M 0 -10 Q -10 -9 -13 -17 Q -4 -19 0 -10 Z', '#95ad75', '#648056');
    for (const [x, y] of [[-7, 4], [7, 8]]) {
      bead(ctx, x, y, 8.8, '#964653');
      bead(ctx, x, y-.6, 7.6, '#cb586a');
      bead(ctx, x-2.3, y-3.1, 2.1, '#ffd6c4');
    }
  },
  ticket(ctx) {
    ctx.rotate(-.31);
    enamel(ctx, 'M -15 -11 H 15 Q 17 -11 17 -8 V -4 Q 11 -1 17 3 V 8 Q 17 11 14 11 H -15 Q -17 11 -17 8 V 3 Q -12 0 -17 -4 V -8 Q -17 -11 -15 -11 Z', '#f5d28e', '#a27966');
    ink(ctx,'M 7 -8 V -5 M 7 -2 V 1 M 7 4 V 8 M -11 3 H 1', '#ad7965', 1.5);
    ink(ctx,'M -11 -4 H 1', '#716285', 3);
    ink(ctx,'M -11 -7 H -3', '#fff0c8', 1.3);
  },
  leaf(ctx) {
    enamel(ctx, 'M -12 10 C -18 -7 -1 -14 16 -16 C 15 -1 8 16 -10 13 Z', '#a4c294', '#577862');
    ink(ctx, 'M -15 16 Q -4 4 11 -11 M -5 5 L -6 -3 M 1 0 L 7 0 M 4 -3 L 4 -8', '#668b6c', 1.8);
    ink(ctx, 'M -10 1 Q -7 -5 -2 -7','#d9e6b6', 2);
  }
};

export function drawCharm(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'star') {
    star(ctx);
  } else if (kind === 'pearl') {
    const sheen = ctx.createRadialGradient(-4, -5, 1, 0, 0, 13);
    sheen.addColorStop(0, '#fffef6');
    sheen.addColorStop(0.4, '#faf3e4');
    sheen.addColorStop(0.72, '#e4cecd');
    sheen.addColorStop(0.93, '#b69da8');
    sheen.addColorStop(1, '#f3dccd');
    ctx.beginPath();
    ctx.arc(0, 0, 12.7, 0, 2 * Math.PI);
    ctx.fillStyle = sheen;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#9f8589';
    ctx.stroke();
  } else if (kind === 'snow') {
    const flake = new Path2D('M 0 0 L 0 -16 M -4.5 -10 L 0 -7 L 4.5 -10');
    for (let arm = 0; arm < 6; arm++) {
      strokePath(ctx, flake, '#7090aa', 4);
      strokePath(ctx, flake, '#f5ffff', 2.3);
      ctx.rotate(Math.PI / 3);
    }
  } else if (kind === 'moon') {
    const crescent = new Path2D('M 7 -15 C -3 -13 -9 -2 -4 7 C -1 13 5 15 11 13 C 3 21 -11 16 -15 6 C -19 -5 -10 -18 2 -18 Q 5 -18 7 -15 Z');
    const gold = ctx.createLinearGradient(-14, -9, 5, 15);
    gold.addColorStop(0, '#fff5c3');
    gold.addColorStop(0.47, '#f1cd85');
    gold.addColorStop(0.72, '#ffe9a6');
    gold.addColorStop(1, '#c9a263');
    ctx.fillStyle = gold;
    ctx.fill(crescent);
    strokePath(ctx, crescent, '#987548', 1.6);
  } else if (Object.hasOwn(enamelCharms, kind)) {
    enamelCharms[kind](ctx);
  }
  ctx.restore();
}

const paintedPatterns = {
  plaid(ctx) {
    for (let x = -47; x < 50; x += 35) {
      ctx.fillStyle = 'rgba(177,113,132,.44)';
      ctx.fillRect(x, -76, 10, 152);
      ctx.fillStyle = 'rgba(255,241,213,.87)';
      ctx.fillRect(x + 13, -76, 2, 152);
    }
    for (let y = -67; y < 76; y += 35) {
      ctx.fillStyle = 'rgba(167,102,125,.4)';
      ctx.fillRect(-50, y, 100, 10);
      ctx.fillStyle = 'rgba(255,241,213,.86)';
      ctx.fillRect(-50, y + 13, 100, 2);
    }
  },
  waves(ctx) {
    for (let y = -80; y < 85; y += 27) {
      ctx.save();
      ctx.translate(0, y);
      ink(ctx, 'M -55 0 Q -41 -15 -27 0 T 1 0 T 29 0 T 57 0', '#9bbbc6', 5);
      ink(ctx, 'M -55 -2 Q -41 -17 -27 -2 T 1 -2 T 29 -2 T 57 -2', '#fffaf0', 2.5);
      ctx.restore();
    }
  },
  vines(ctx) {
    ink(ctx, 'M -42 77 C 1 44 -35 18 -8 -6 S 8 -51 40 -80', '#86a184', 2.8);
    for (const [x, y, flip] of [[-26,49,1],[-20,16,-1],[3,-21,1],[16,-53,-1]]) {
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(flip*.53,.53);
      enamel(ctx,'M 5 1 Q 13 -13 26 -9 Q 19 4 5 1 Z','#add0a5','#769477',1);
      flower(ctx,'#fce6d9','#cd918f','#efb967');
      ctx.restore();
    }
  },
  checker(ctx) {
    const tile = 20;
    ctx.fillStyle = 'rgba(255,248,235,.75)';
    for (let row = 0; row < 8; row++) {
      for (let x = -50 + (row % 2) * tile; x < 50; x += tile * 2) {
        ctx.fillRect(x, -76 + row * tile, tile, tile);
        ctx.save();
        ctx.strokeStyle = 'rgba(139,107,138,.35)';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(x, -76 + row * tile, tile, tile);
        ctx.restore();
      }
    }
  },
  glints(ctx) {
    for (const [x, y, r] of [[-22,-45,8],[19,-61,5],[11,-10,12],[-34,4,5],[-17,42,10],[30,51,6]]) {
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(r/10,r/10);
      enamel(ctx,'M 0 -12 Q 1 -2 9 0 Q 1 1 0 12 Q -1 2 -9 0 Q -1 -1 0 -12 Z','#fff0c9','#be9c79',1.2);
      bead(ctx, 10, -9, 1.8, '#fffce0');
      ctx.restore();
    }
  },
  lace(ctx) {
    ctx.save();
    ctx.rotate(-0.25);
    for (const y of [-46, 17]) {
      ctx.fillStyle = 'rgba(255,240,232,.46)';
      ctx.fillRect(-80, y, 160, 13);
      for (let x = -80; x < 80; x += 16) {
        ctx.save();
        ctx.translate(x, y);
        ink(ctx,'M 0 2 Q 8 17 16 2 M 0 11 Q 8 32 16 11 M 0 11 L 8 2 L 16 11','rgba(155,125,142,.5)',3.7);
        ink(ctx,'M 0 2 Q 8 17 16 2 M 0 11 Q 8 32 16 11 M 0 11 L 8 2 L 16 11','#fff8ee',2.4);
        bead(ctx,8,21,2.1,'#fff7ec');
        ctx.restore();
      }
      ctx.fillStyle = '#fff6ea';
      ctx.fillRect(-80,y,160,2);
    }
    ctx.restore();
  }
};

export function drawNail(ctx, nail) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.save();
  ctx.clip(nailPath);
  const bare = ctx.createLinearGradient(0, -75, 8, 74);
  bare.addColorStop(0, '#fce6de');
  bare.addColorStop(0.53, '#f0c9c4');
  bare.addColorStop(1, '#eeb6ae');
  ctx.fillStyle = nail.base || bare;
  ctx.fillRect(-50, -76, 100, 152);
  for (const stroke of nail.strokes) {
    if (!stroke.points.length) continue;
    const first = stroke.points[0];
    ctx.fillStyle = ctx.strokeStyle = stroke.color;
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(first.x, first.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    for (const p of stroke.points.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  // The double line under pale motifs keeps them legible over cream polish.
  const motif = new Path2D();
  if (nail.pattern === 'stripes') {
    for (let y = -100; y < 160; y += 24) {
      motif.moveTo(-52, y);
      motif.lineTo(52, y - 74);
    }
    strokePath(ctx, motif, 'rgba(120,103,137,.35)', 3.7);
    strokePath(ctx, motif, '#fff7ef', 2.4);
  } else if (nail.pattern === 'dots') {
    for (let row = 0; row < 7; row++) {
      for (let col = -1; col < 5; col++) {
        const x = -40 + 25 * col + row % 2 * 12;
        const y = -62 + 23 * row;
        motif.moveTo(x + 3.6, y);
        motif.arc(x, y, 3.6, 0, 2 * Math.PI);
      }
    }
    ctx.fillStyle = '#fff8f2';
    ctx.fill(motif);
    strokePath(ctx, motif, 'rgba(125,100,125,.36)', 1);
  } else if (nail.pattern === 'french') {
    const tip = new Path2D('M -52 -83 L 52 -83 L 52 -28 Q 4 -60 -52 -28 Z');
    ctx.fillStyle = '#fffaf1';
    ctx.fill(tip);
    ink(ctx, 'M -52 -28 Q 2 -60 52 -28', 'rgba(157,123,139,.39)', 1.7);
  } else if (Object.hasOwn(paintedPatterns, nail.pattern)) {
    paintedPatterns[nail.pattern](ctx);
  }
  const surface = ctx.createLinearGradient(-50, 0, 50, 0);
  surface.addColorStop(0, 'rgba(120,67,77,.15)');
  surface.addColorStop(0.2, 'rgba(255,255,255,.11)');
  surface.addColorStop(0.53, 'rgba(255,255,255,0)');
  surface.addColorStop(1, 'rgba(96,56,72,.12)');
  ctx.fillStyle = surface;
  ctx.fillRect(-50, -76, 100, 152);
  ink(ctx, 'M -30 -21 Q -32 -36 -22 -48', 'rgba(255,255,255,.66)', 5);
  ink(ctx, 'M -31 -10 L -31 -7', 'rgba(255,255,255,.55)', 4);
  for (const charm of nail.charms) drawCharm(ctx, charm.kind, charm.x, charm.y);
  ctx.restore();
  strokePath(ctx, nailPath, 'rgba(139,84,87,.67)', 2.35);
  ctx.restore();
}

function contour(ctx) {
  ctx.save();
  const skin = ctx.createLinearGradient(121, 147, 352, 352);
  skin.addColorStop(0, '#ffd7c5');
  skin.addColorStop(0.36, '#ffe1cb');
  skin.addColorStop(0.72, '#f8cbb7');
  skin.addColorStop(1, '#efb6a5');
  ctx.shadowColor = 'rgba(101,66,70,.15)';
  ctx.shadowBlur = 11;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = skin;
  ctx.fill(handPath);
  ctx.shadowColor = 'transparent';
  ctx.clip(handPath);
  strokePath(ctx, handPath, 'rgba(176,103,94,.15)', 7);
  softLight(ctx, 252, 274, 120, 120, 'rgba(255,243,218,.64)', 'rgba(255,243,218,0)');
  softLight(ctx, 147, 333, 55, 70, 'rgba(230,129,127,.19)', 'rgba(230,129,127,0)');
  for (const [i, f] of fingers.entries()) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    softLight(ctx, 0, 6, f.w, 57, 'rgba(231,127,128,.29)', 'rgba(231,127,128,0)');
    const joint = [49, 66, 77, 68, 51][i];
    softLight(ctx, 0, joint, 17, 15, 'rgba(225,143,136,.20)', 'rgba(225,143,136,0)');
    ink(ctx, 'M -10 ' + joint + ' q 4 -2.5 10 -1.2 m 3.6 -.1 q 3 .2 5.4 1.3', '#cd9a8a', 1.25);
    ink(ctx, 'M -7 ' + (joint + 4) + ' q 4 -1.9 9 -1', '#e6b09c', 1);
    const secondJoint = joint * 1.54;
    ink(ctx, 'M -8 ' + secondJoint + ' q 3 -1.7 8 -1 m 4 0 l 3 1', 'rgba(187,125,115,.47)', 1);
    ctx.restore();
  }
  // Soft tendon strokes follow the length of the hand.
  ink(ctx, 'M 210 266 C 215 294 225 338 240 371', 'rgba(255,238,209,.55)', 3);
  ink(ctx, 'M 273 239 C 272 266 265 317 264 346', 'rgba(255,239,216,.48)', 3);
  ink(ctx, 'M 146 302 C 175 320 177 348 189 359', 'rgba(189,122,112,.34)', 1.4);
  ink(ctx, 'M 314 302 Q 307 337 302 350', 'rgba(201,140,126,.29)', 1.3);
  ink(ctx, 'M 224 438 Q 259 446 288 440', 'rgba(186,126,116,.32)', 1.3);
  ctx.restore();
  strokePath(ctx, handPath, '#b77d70', 1.95);
}

function knitCuff(ctx) {
  ctx.save();
  const knit = ctx.createLinearGradient(180, 450, 192, 515);
  knit.addColorStop(0, '#efded1');
  knit.addColorStop(0.25, '#fbecdd');
  knit.addColorStop(1, '#ead7cc');
  ctx.fillStyle = knit;
  ctx.fill(cuffPath);
  strokePath(ctx, cuffPath, '#bba099', 1.8);
  ctx.clip(cuffPath);
  for (let x = 163; x < 368; x += 11) {
    const lean = (x - 258) * 0.10;
    ink(ctx, 'M ' + x + ' 450 q ' + (lean * .12) + ' 24 ' + lean + ' 66', '#d4bcaf', 2.1);
    ink(ctx, 'M ' + (x + 2.2) + ' 450 q ' + (lean * .12) + ' 24 ' + lean + ' 66', '#fff6e8', 2.6);
  }
  ink(ctx, 'M 169 456 Q 257 474 350 454 M 163 499 Q 247 518 357 497', 'rgba(159,127,119,.38)', 1.6);
  ctx.restore();
}

export function drawHand(ctx, nails, selected = -1) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  contour(ctx);
  knitCuff(ctx);
  fingers.forEach((f, i) => {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    ctx.scale(f.w / 100, f.h / 150);
    drawNail(ctx, nails[i]);
    if (selected === i) {
      ctx.save();
      ctx.scale(1.26, 1.17);
      strokePath(ctx, nailPath, '#fffaf3', 10);
      ctx.setLineDash([12, 9]);
      strokePath(ctx, nailPath, '#785389', 5);
      ctx.restore();
    }
    ctx.restore();
  });
  ctx.restore();
}
