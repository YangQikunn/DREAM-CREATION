// Signed distance modelling for the soft parts of the pilot: a few primitives, smooth unions, and surface nets to
// turn a field into one seamless mesh with normals from the field's own gradient. Used at load only.
import * as THREE from 'three/webgpu';

/** Polynomial smooth union (negative inside): k is the width of the blend. */
export function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export const smax = (a, b, k) => -smin(-a, -b, k);

/** Ellipsoid, a close bound (Quilez). */
export function sdEllipsoid(x, y, z, rx, ry, rz) {
  const k0 = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2);
  const k1 = Math.sqrt((x / (rx * rx)) ** 2 + (y / (ry * ry)) ** 2 + (z / (rz * rz)) ** 2);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

/** A capsule from a to b whose radius runs from ra to rb; a and b are [x, y, z]. */
export function capsule(a, b, ra, rb = ra) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz || 1;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    let t = (px * bx + py * by + pz * bz) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t);
  };
}

/** A chain of capsules through points with a radius at each, blended by k. */
export function chain(points, radii, k = 0.004) {
  const links = [];
  for (let i = 0; i + 1 < points.length; i++) links.push(capsule(points[i], points[i + 1], radii[i], radii[i + 1]));
  return (x, y, z) => {
    let d = links[0](x, y, z);
    for (let i = 1; i < links.length; i++) d = smin(d, links[i](x, y, z), k);
    return d;
  };
}

/**
 * Surface nets over the box [min, max] with cells of size h. One vertex per cell the surface crosses, eased onto
 * the surface, with normals from the field's gradient. `keep(x, y, z)` drops triangles whose centre fails it.
 */
export function surfaceNets(f, min, max, h, { keep = null } = {}) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const field = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) field[at(i, j, k)] = f(min[0] + i * h, min[1] + j * h, min[2] + k * h) || 1e-7;
    }
  }
  const cell = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cellAt = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const pos = [], nor = [], idx = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const e = h * 0.35;
  const grad = (x, y, z, out) => {
    out[0] = f(x + e, y, z) - f(x - e, y, z);
    out[1] = f(x, y + e, z) - f(x, y - e, z);
    out[2] = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(out[0], out[1], out[2]) || 1;
    out[0] /= l; out[1] /= l; out[2] /= l;
    return out;
  };
  const g = [0, 0, 0], v = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        for (let c = 0; c < 8; c++) {
          v[c] = field[at(i + corner[c][0], j + corner[c][1], k + corner[c][2])];
          if (v[c] < 0) inside++;
        }
        if (inside === 0 || inside === 8) continue;
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const [a, b] of edges) {
          if ((v[a] < 0) === (v[b] < 0)) continue;
          const t = v[a] / (v[a] - v[b]);
          sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
          sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
          sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
          n++;
        }
        let x = min[0] + (i + sx / n) * h, y = min[1] + (j + sy / n) * h, z = min[2] + (k + sz / n) * h;
        grad(x, y, z, g);
        const d = Math.max(-h * 0.6, Math.min(h * 0.6, f(x, y, z)));
        x -= g[0] * d; y -= g[1] * d; z -= g[2] * d;
        grad(x, y, z, g);
        cell[cellAt(i, j, k)] = pos.length / 3;
        pos.push(x, y, z);
        nor.push(g[0], g[1], g[2]);
      }
    }
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), E = new THREE.Vector3();
  const tri = (a, b, c) => {
    A.fromArray(pos, a * 3); B.fromArray(pos, b * 3); C.fromArray(pos, c * 3);
    N.subVectors(B, A).cross(E.subVectors(C, A));
    if (N.lengthSq() < 1e-18) return;
    if (keep && !keep((A.x + B.x + C.x) / 3, (A.y + B.y + C.y) / 3, (A.z + B.z + C.z) / 3)) return;
    const facing = N.x * (nor[a * 3] + nor[b * 3] + nor[c * 3]) + N.y * (nor[a * 3 + 1] + nor[b * 3 + 1] + nor[c * 3 + 1])
      + N.z * (nor[a * 3 + 2] + nor[b * 3 + 2] + nor[c * 3 + 2]);
    if (facing >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  const quad = (a, b, c, d) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // Split along the shorter diagonal.
    A.fromArray(pos, a * 3); C.fromArray(pos, c * 3);
    const ac = A.distanceToSquared(C);
    A.fromArray(pos, b * 3); C.fromArray(pos, d * 3);
    if (ac <= A.distanceToSquared(C)) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); }
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        if ((field[at(i, j, k)] < 0) !== (field[at(i + 1, j, k)] < 0)) quad(cell[cellAt(i, j - 1, k - 1)], cell[cellAt(i, j, k - 1)], cell[cellAt(i, j, k)], cell[cellAt(i, j - 1, k)]);
      }
    }
  }
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        if ((field[at(i, j, k)] < 0) !== (field[at(i, j + 1, k)] < 0)) quad(cell[cellAt(i - 1, j, k - 1)], cell[cellAt(i, j, k - 1)], cell[cellAt(i, j, k)], cell[cellAt(i - 1, j, k)]);
      }
    }
  }
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        if ((field[at(i, j, k)] < 0) !== (field[at(i, j, k + 1)] < 0)) quad(cell[cellAt(i - 1, j - 1, k)], cell[cellAt(i, j - 1, k)], cell[cellAt(i, j, k)], cell[cellAt(i - 1, j, k)]);
      }
    }
  }
  // Drop vertices no triangle uses.
  const used = new Int32Array(pos.length / 3).fill(-1);
  const outPos = [], outNor = [];
  for (let i = 0; i < idx.length; i++) {
    const o = idx[i];
    if (used[o] < 0) {
      used[o] = outPos.length / 3;
      outPos.push(pos[o * 3], pos[o * 3 + 1], pos[o * 3 + 2]);
      outNor.push(nor[o * 3], nor[o * 3 + 1], nor[o * 3 + 2]);
    }
    idx[i] = used[o];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(outNor, 3));
  geo.setIndex(idx);
  return geo;
}
