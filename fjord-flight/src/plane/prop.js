// Three-blade constant-speed propeller with real twisted aerofoil blades (shown while it turns slowly), and the
// one faint disc it blurs into at power (drawn per pixel by materials.js). The spinner is a surface of revolution,
// so it stays with the airframe.
import { V, curve1D, ringSurface, cap, lathe, paint, skin, merge } from './geom.js';
import * as THREE from 'three/webgpu';
import { THRUST_Y, PROP_Z } from './fuselage.js';

export const PROP_R = 1.285;
const chordAt = curve1D([[0.13, 0.082], [0.22, 0.088], [0.36, 0.142], [0.55, 0.188], [0.8, 0.198], [1.02, 0.178], [1.16, 0.146], [1.24, 0.102], [1.285, 0.026]]);
const thickAt = curve1D([[0.13, 0.072], [0.22, 0.058], [0.36, 0.030], [0.55, 0.022], [0.8, 0.016], [1.05, 0.011], [1.285, 0.003]]);
const twistAt = curve1D([[0.13, 58], [0.36, 46], [0.55, 34], [0.8, 24], [1.05, 18], [1.285, 13]]);

function blade() {
  const rs = [0.13, 0.17, 0.22, 0.29, 0.36, 0.45, 0.55, 0.67, 0.8, 0.92, 1.03, 1.115, 1.125, 1.165, 1.175, 1.21, 1.24, 1.265, 1.28, 1.285];
  const rings = rs.map((r) => {
    const b = (twistAt(r) * Math.PI) / 180;
    // Rotation is about +Z, so the blade along +X travels toward +Y with its leading edge pitched forward.
    const cd = V(0, Math.cos(b), Math.sin(b));
    const nd = V(0, -Math.sin(b), Math.cos(b));
    const c = chordAt(r), t = thickAt(r);
    const ring = [];
    const N = 18;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const u = Math.cos(a); // +1 leading edge, -1 trailing edge
      const x = (1 - u) / 2;
      const foil = r < 0.26 ? Math.abs(Math.sin(a)) : Math.min(1, 2.6 * Math.sqrt(x) * (1 - x) + 0.02 * Math.abs(Math.sin(a)));
      const th = (t / 2) * foil * Math.sign(Math.sin(a));
      ring.push(V(r, 0, 0).addScaledVector(cd, u * c * 0.5).addScaledVector(nd, th));
    }
    return ring;
  });
  const centres = rings.map((ring) => ring.reduce((s, p) => s.add(p), V()).divideScalar(ring.length));
  const body = ringSurface(rings, { closed: true, outward: (p, i) => p.clone().sub(centres[i]) });
  return merge([body, cap(rings[rings.length - 1], V(1, 0, 0))]);
}

export function buildPropeller(bins, moving) {
  const colour = (p) => {
    const r = Math.hypot(p.x, p.y);
    if (r > 1.168) return 0xd99a10;
    if (r > 1.12) return 0xd8d4c6;
    return 0x14161a;
  };
  const one = blade();
  const others = [1, 2].map((i) => one.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), (i * Math.PI * 2) / 3)));
  moving.add('blades', ...[one, ...others].map((blade3) => paint(blade3, colour, 0.34, 0.45)));
  moving.add('blades', paint(lathe([[0.12, -0.05], [0.12, 0.05], [0.12, 0.05], [0.07, 0.07]], 20, V(0, 0, 0), V(0, 0, 1)), 0x9da0a4, 0.3, 0.95));
  const spinner = [[0.176, 2.985], [0.178, 3.045], [0.174, 3.12], [0.162, 3.20], [0.14, 3.275], [0.108, 3.336], [0.068, 3.382], [0.03, 3.404], [0.001, 3.41]];
  bins.add('skin', skin(lathe(spinner, 40, V(0, THRUST_Y, 0), V(0, 0, 1)), 8));

  // Everything on the disc is drawn per pixel, so the mesh only has to be round enough at its edge.
  const disc = new THREE.RingGeometry(0.172, PROP_R + 0.006, 112, 1);
  return { disc, hub: V(0, THRUST_Y, PROP_Z), chordAt };
}
