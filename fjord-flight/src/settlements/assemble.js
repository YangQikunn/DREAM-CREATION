// Turns the filled builders into meshes (one per material) with the right shadow flags.
import * as THREE from 'three/webgpu';
import { MeshBuilder } from './builder.js';
import { uTime } from './materials.js';

export function createContext(rng) {
  return {
    rng,
    b: new MeshBuilder(),                          // buildings, props: casts and receives
    gnd: new MeshBuilder(),                        // roads, yards, lawns: receives only
    g: new MeshBuilder({ aPane: 4, aLit: 2 }),     // window glass
    f: new MeshBuilder(),                          // leaf and grass cards
    flags: new MeshBuilder({ aWave: 4 }),
    animals: new MeshBuilder({ aPivot: 4, aAxis: 4 }),
    smoke: [],                                     // chimney tops (group coordinates)
  };
}

function mesh(group, builder, material, name, cast, receive = true) {
  if (!builder.count) return null;
  const m = new THREE.Mesh(builder.build(), material);
  m.name = name;
  m.castShadow = cast;
  m.receiveShadow = receive;
  group.add(m);
  return m;
}

/** Soft puffs rising from every chimney, one instanced draw. */
function smokeMesh(sources, material, perChimney, rng) {
  const count = sources.length * perChimney;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('normal', quad.attributes.normal);
  geo.setAttribute('uv', quad.attributes.uv);
  const data = new Float32Array(count * 4);
  const box = new THREE.Box3();
  sources.forEach((p, s) => {
    const offset = rng.next();
    box.expandByPoint(p);
    for (let i = 0; i < perChimney; i++) data.set([p.x, p.y, p.z, (i + rng.range(-0.25, 0.25)) / perChimney + offset], (s * perChimney + i) * 4);
  });
  geo.setAttribute('aSmoke', new THREE.InstancedBufferAttribute(data, 4));
  geo.instanceCount = count;
  geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  geo.boundingSphere.radius += 12;
  const m = new THREE.Mesh(geo, material);
  m.name = 'smoke';
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 2;
  return m;
}

export function assemble(group, ctx, mats, { smokePuffs = 16 } = {}) {
  mesh(group, ctx.b, mats.surface, 'buildings', true);
  mesh(group, ctx.gnd, mats.ground, 'ground', false);
  mesh(group, ctx.g, mats.glass, 'glass', false);
  mesh(group, ctx.f, mats.foliage, 'foliage', true);
  mesh(group, ctx.flags, mats.flag, 'flags', false);
  mesh(group, ctx.animals, mats.sheep, 'sheep', true);
  if (ctx.smoke.length) group.add(smokeMesh(ctx.smoke, mats.smoke, smokePuffs, ctx.rng));
  const triangles = [ctx.b, ctx.gnd, ctx.g, ctx.f, ctx.flags, ctx.animals].reduce((s, m) => s + m.triangles, 0) + ctx.smoke.length * smokePuffs * 2;
  group.userData.triangles = Math.round(triangles);
  group.userData.drawCalls = group.children.length;
  return (dt, time) => { uTime.value = time; };
}
