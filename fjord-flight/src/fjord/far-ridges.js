// Two ranges of far mountains beyond the streamed fjord, so the end of every view is land fading into the
// morning haze and never an empty horizon. Spurs run down from their tops, one flank of each catching the low sun
// and the other lying in blue shade, snow gathered in the gullies between them and over the summits, which take
// the pink and gold of the sunrise through the haze. They sit far enough away to travel with the camera, and dip
// toward the sunrise so the sun comes up through a saddle.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, float, attribute, mix, smoothstep, normalize, positionWorld, positionLocal, cameraPosition, atan, mx_noise_float } from 'three/tsl';
import { lin } from '../lib/core.js';
import { createNoise, smoothstep as ss } from './noise.js';

export function createFarRidges({ atmosphere, sunAzimuth, seed = 19 }) {
  const u = atmosphere.uniforms;
  const N = createNoise(seed);
  const group = new THREE.Group();
  group.name = 'far-ridges';
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });
  const info = attribute('aRidge', 'vec3');     // how much it faces the sun, snow, gully
  material.colorNode = Fn(() => {
    const y = positionWorld.y;
    const gully = info.z;
    // Rock ribs that run down aslant from the tops, broken finer across them: dark through the snow, and each
    // with one side to the dawn and one in shade. (The mesh is too coarse to carry them.)
    const round = atan(positionLocal.x, positionLocal.z).mul(11000);
    const ribAt = vec2(round.add(y.mul(0.55)).div(150), y.div(430));
    const rib = mx_noise_float(ribAt).add(mx_noise_float(ribAt.mul(vec2(2.7, 3.4)).add(7.3)).mul(0.55)).toVar();
    const sideLit = mx_noise_float(ribAt.add(vec2(0.28, 0))).sub(mx_noise_float(ribAt.sub(vec2(0.28, 0))));
    const flank = info.x.add(sideLit.mul(0.55)).clamp(0, 1);
    const high = smoothstep(900, 1500, y);
    const snow = smoothstep(0.34, 0.66, info.y).mul(smoothstep(0.08, 0.42, rib).mul(high.mul(0.88)).oneMinus());
    const rock = vec3(...lin(0x4a4a50));
    const wood = vec3(...lin(0x26301f));
    const base = mix(wood, rock, smoothstep(200, 520, y.add(gully.mul(160))));
    const albedo = mix(base.mul(float(1).sub(gully.mul(0.34))), vec3(...lin(0xdde1e9)), snow);
    const sky = u.mid.mul(0.5).add(u.zenith.mul(0.36));
    // The tops catch the sun first.
    const lit = smoothstep(0.09, 0.2, u.sunTan.add(y.div(5200)));
    const sunlight = u.sunColor.mul(u.sunIntensity).mul(u.sunVisible).mul(lit);
    const lightOnIt = albedo.mul(sky.add(sunlight.mul(flank.mul(0.2))));
    // Thick in the valleys, thinner up the summits, yet never so thin that a far top stands out sharper than the
    // walls in front of it.
    const haze = mix(float(0.9), float(0.62), smoothstep(280, 1500, y)).sub(smoothstep(1500, 2600, y).mul(0.05));
    const seen = mix(lightOnIt, atmosphere.hazeColor(normalize(positionWorld.sub(cameraPosition))), haze);
    // Alpenglow on the high snow that faces the dawn: strong enough to come through the haze.
    const glow = sunlight.mul(vec3(1.0, 0.66, 0.55)).mul(snow).mul(flank).mul(smoothstep(620, 1250, y)).mul(0.045);
    // The high summits have the sun long before the fjord does: a faint rose-gold on the snow turned to it.
    const summit = sunlight.mul(vec3(1.0, 0.64, 0.5)).mul(smoothstep(1150, 2200, y)).mul(flank).mul(snow.mul(0.8).add(0.2)).mul(0.018);
    return seen.add(glow).add(summit);
  })();

  const SEGMENTS = 1800, ROWS = 26;
  for (const [layer, radius, tall] of [[0, 9600, 900], [1, 12600, 1280]]) {
    const pos = [], ridge = [], index = [];
    const crest = new Float64Array(SEGMENTS);
    for (let i = 0; i < SEGMENTS; i++) {
      const a = (i / SEGMENTS) * Math.PI * 2;
      const cx = Math.sin(a), cz = Math.cos(a);
      // Sampled on a circle so the range closes on itself.
      const broad = N.n2(cx * 3.1 + layer * 9, cz * 3.1);
      const craggy = 1 - Math.abs(N.n2(cx * 9.5 + layer * 3, cz * 9.5 + 4));
      const fine = N.n2(cx * 37, cz * 37 + layer);
      let h = tall * (0.55 + broad * 0.42 + (craggy * craggy - 0.45) * 0.42 + fine * 0.055);
      const toSun = Math.abs(Math.atan2(Math.sin(a - sunAzimuth), Math.cos(a - sunAzimuth)));
      h *= 1 - 0.56 * (1 - ss(0.05, 0.42, toSun));
      h = Math.max(150, h);
      // Snowy summits either side of the sunrise, seen down the fjord over the walls.
      if (layer === 1) {
        // Massifs with several broken tops and shoulders, never one smooth cone.
        const teeth = (1 - Math.abs(N.n2(cx * 31 + 11.3, cz * 31 + 2.1))) ** 2;
        const chips = N.n2(cx * 83 + 5.7, cz * 83);
        for (const [offset, height, width] of [[-0.13, 1720, 0.13], [0.16, 1500, 0.11], [-0.33, 1960, 0.18], [0.39, 1840, 0.17]]) {
          const away = Math.atan2(Math.sin(a - sunAzimuth - offset), Math.cos(a - sunAzimuth - offset)) / width;
          const mass = Math.max(0, 1 - away * away) ** 0.8;
          h = Math.max(h, height * mass * (0.62 + 0.34 * teeth + 0.14 * craggy + chips * 0.06));
        }
      }
      crest[i] = h;
    }
    // Worn a little, so that no summit is a needle.
    for (let pass = 0; pass < 5; pass++) {
      let before = crest[SEGMENTS - 1];
      const first = crest[0];
      for (let i = 0; i < SEGMENTS; i++) {
        const own = crest[i];
        crest[i] = (before + own * 2 + (i === SEGMENTS - 1 ? first : crest[i + 1])) / 4;
        before = own;
      }
    }
    // Two higher summits, one either side of the sunrise, that show above the walls: broad at the base, a broken
    // top, a toothed ridge down to a lower shoulder. (Narrower or taller they read as spikes stood on the walls.)
    if (layer === 1) {
      for (let i = 0; i < SEGMENTS; i++) {
        const a = (i / SEGMENTS) * Math.PI * 2;
        const cx = Math.sin(a), cz = Math.cos(a);
        const tooth = 1 - Math.abs(N.n2(cx * 57 + 3.9, cz * 57 + 8.1));
        const chip = N.n2(cx * 140 + 1.3, cz * 140);
        for (const [offset, height, width, lean] of [[-0.21, 2240, 0.19, 0.35], [0.29, 2030, 0.18, -0.3]]) {
          let away = Math.atan2(Math.sin(a - sunAzimuth - offset), Math.cos(a - sunAzimuth - offset)) / width;
          away *= away > 0 ? 1 + lean : 1 - lean;
          const t = Math.abs(away);
          const horn = t < 1 ? (1 - t) ** 1.25 * 0.52 + (1 - t) ** 0.55 * 0.22 : 0;
          const shoulder = t < 2.1 ? (1 - t / 2.1) ** 0.8 * 0.34 : 0;
          const saw = (1 - Math.abs(N.n2(cx * 118 + 4.4, cz * 118 + 6.6))) ** 2;
          const rise = height * (horn + shoulder) * (1 + (tooth - 0.62) * 0.22 * Math.min(1, 0.35 + t * 4) + (saw - 0.45) * 0.09 * Math.min(1, 0.4 + t * 6) + chip * 0.034);
          if (rise > crest[i]) crest[i] = rise;
        }
      }
    }
    for (let i = 0; i <= SEGMENTS; i++) {
      const a = (i / SEGMENTS) * Math.PI * 2;
      const cx = Math.sin(a), cz = Math.cos(a);
      const h = crest[i % SEGMENTS];
      const east = Math.atan2(Math.sin(sunAzimuth - a), Math.cos(sunAzimuth - a)) > 0 ? 1 : -1;
      for (let r = 0; r <= ROWS; r++) {
        const f = r / ROWS;
        const y = -40 + (h + 40) * f;
        const pull = 1 - (1 - f) * 0.09;
        pos.push(cx * radius * pull, y, cz * radius * pull);
        // Spurs lean as they come down from the crest and wander; the field's slope across says which flank faces
        // the dawn, its hollows are the gullies.
        const spur = (da) => {
          const t = a + da;
          const warp = N.n2(t * 23 + layer * 5, y / 430) * 0.032;
          const s = t + warp + (h - y) * 0.000021 * N.n1(t * 11 + 3.1) * 2.4;
          return (1 - Math.abs(N.n2(s * 34 + layer * 17, y / 1500))) * 0.72
            + (1 - Math.abs(N.n2(s * 96 + 7.7, y / 520 + layer))) * 0.28;
        };
        const here = spur(0);
        const slope = (spur(0.0022) - spur(-0.0022)) * 7;
        const flank = Math.max(0, Math.min(1, 0.4 + slope * east));
        const gully = 1 - ss(0.5, 0.82, here);
        const broken = N.n2(a * 210, y / 95 + layer * 3);
        // Snow: deep in the gullies from high up, over everything toward the tops, bare on the steep ribs.
        const high = ss(500, 1050, y + broken * 90);
        const lying = high * Math.max(ss(0.24, 0.7, gully + broken * 0.3), ss(0.72, 1.0, f + broken * 0.16) * ss(760, 1150, y))
          * (0.78 + 0.22 * ss(-0.4, 0.3, broken));
        ridge.push(flank, lying, gully);
      }
    }
    for (let i = 0; i < SEGMENTS; i++) {
      for (let r = 0; r < ROWS; r++) {
        const a = i * (ROWS + 1) + r, b = a + ROWS + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('aRidge', new THREE.Float32BufferAttribute(ridge, 3));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    // Drawn after the walls and woods: the group travels with the camera, so it would be sorted as the nearest
    // thing of all and shaded over the whole picture only to be painted over.
    mesh.renderOrder = 1;
    group.add(mesh);
  }
  return {
    group,
    follow(camera) { group.position.set(camera.position.x, 0, camera.position.z); },
  };
}
