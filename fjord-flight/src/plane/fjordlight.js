// What the paint, the metal and the perspex mirror. The environment map holds only open sky, so a glossy
// aeroplane built on it looks like it stands on an airfield. Here the reflected ray meets a fjord instead:
// rock walls rising on both sides under a jagged skyline, bright sky above them and down the fjord, and below
// the horizon the mirror water with the walls upside down in it and the sun's glitter moving with the ripples.
// The same water also throws light back up under the aircraft.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, max, mix, smoothstep, pow, dot, normalize, abs, texture, positionWorld, positionViewDirection,
  normalView, clearcoatNormalView, cameraWorldMatrix, roughness, clearcoatRoughness,
} from 'three/tsl';

export function createFjordLight({ A, noise, time, sunOn, seat }) {
  const flatOf = (d) => normalize(d.xz.add(vec2(1e-4, 2e-4)));
  const sunFlat = normalize(A.sunDir.xz.add(vec2(1e-5, 1e-5)));
  const sunLight = A.sunColor.mul(A.sunIntensity).mul(A.sunVisible).mul(sunOn);
  const sunInWater = normalize(vec3(A.sunDir.x, A.sunDir.y.negate(), A.sunDir.z));

  /**
   * The wall a rising direction d runs into. The fjord runs along Z, so the walls stand highest square to it and
   * leave the sky open fore and aft. `soft` blurs the skyline for rough surfaces.
   */
  const walls = (d, soft) => {
    const f = flatOf(d);
    const side = smoothstep(0.16, 0.94, abs(f.x));
    // Looked up round a circle, so the skyline has no seam at any bearing.
    const crags = texture(noise, f.mul(0.43).add(vec2(0.31, 0.62))).level(0);
    const jag = crags.g.sub(0.5).mul(0.3).add(crags.b.sub(0.5).mul(0.09));
    const skyline = side.mul(0.38).add(0.045).add(jag.mul(side.add(0.3)));
    const cliff = smoothstep(skyline.sub(soft), skyline.add(soft), d.y).oneMinus();

    // Rock in sky light: woods dark along the foot, pale slabs and black gullies above, one wall catching the sun.
    const slabs = texture(noise, vec2(f.x.mul(2.3).add(f.y.mul(1.1)), d.y.mul(1.4))).level(1).r;
    const shade = A.mid.mul(0.115).add(A.horizonSun.mul(0.024)).mul(vec3(1.02, 0.93, 0.83));
    const lit = A.sunColor.mul(A.sunIntensity).mul(A.sunVisible).mul(0.03)
      .mul(smoothstep(0.15, 0.85, f.x.negate())).mul(smoothstep(0.1, 0.32, d.y));
    const woods = smoothstep(0.03, 0.15, d.y).mul(0.55).add(0.45);
    const rock = shade.add(lit).mul(slabs.mul(1.2).add(0.38)).mul(woods);
    return { cliff, rock };
  };

  /** The open sky toward d without clouds (the environment map has those for everything above the horizon). */
  const openSky = (d) => {
    const side = pow(max(dot(flatOf(d), sunFlat).mul(0.5).add(0.5), 0), 3.2);
    const base = mix(mix(A.horizonAway, A.horizonSun, side), A.mid, smoothstep(0, 0.24, d.y));
    const mu = max(dot(d, A.sunDir), 0);
    return mix(base, A.zenith, smoothstep(0.08, 0.78, d.y))
      .add(A.glow.mul(pow(mu, 5).mul(0.2).add(pow(mu, 28).mul(0.42))).mul(A.glowStrength));
  };

  /**
   * Everything about the ray R (world, unit): `see(sky)` returns what a surface mirrors along it, given what the
   * environment map holds there.
   */
  const trace = (R, rough) => {
    const up = vec3(R.x, abs(R.y).max(0.004), R.z);
    const { cliff, rock } = walls(up, rough.mul(0.34).add(0.012));
    const below = smoothstep(-0.035, 0.035, R.y).oneMinus();
    // Where the ray meets the water: ripples there break the mirror and slide past as the aircraft flies over.
    const hit = positionWorld.xz.add(R.xz.div(max(R.y.negate(), 0.09)).mul(positionWorld.y.max(1)));
    const waves = texture(noise, hit.mul(1 / 23).add(vec2(time.mul(0.017), time.mul(0.011))));
    const swell = waves.g, ripple = waves.b;
    const fresnel = pow(float(1).sub(up.y).clamp(0, 1), 4).mul(0.82).add(0.18);
    const mirrored = mix(openSky(up), rock.mul(0.72), cliff);
    const body = vec3(0.017, 0.021, 0.026).mul(A.mid.y.add(0.25));
    // The glitter path: the low sun broken into a broad scatter of facets round its mirror image.
    const toGlint = max(dot(R, sunInWater), 0);
    const facets = smoothstep(0.42, 0.78, ripple.add(swell.sub(0.5).mul(0.5)));
    const glitter = sunLight.mul(pow(toGlint, mix(float(46), float(9), rough))).mul(facets.mul(0.85).add(0.05)).mul(0.55);
    const water = mirrored.mul(fresnel).add(body.mul(fresnel.oneMinus())).mul(swell.mul(0.9).add(ripple.mul(0.5)).add(0.3)).add(glitter);
    return {
      cliff,
      rock,
      /** The map's sky is held down for the fill light; a lacquer mirrors the sky nearer to its true brightness. */
      see: (sky, gain = 1.3) => mix(mix(sky.mul(gain), rock, cliff), water, below),
    };
  };

  /** Light the water throws up under the aircraft, per unit albedo, onto a surface facing the world normal n. */
  const bounce = (n) => {
    const facing = float(0.5).sub(n.y.mul(0.5)).clamp(0, 1);
    const wide = A.horizonSun.mul(0.15).add(A.mid.mul(0.085)).mul(facing.mul(facing));
    // The bright road the sun lays on the water lights whatever looks down toward it, in slow moving patches.
    const crawl = texture(noise, positionWorld.xz.mul(1 / 11).add(vec2(time.mul(0.13), time.mul(0.083)))).g;
    const toward = normalize(vec3(A.sunDir.x, A.sunDir.y.negate().sub(0.35), A.sunDir.z));
    const road = sunLight.mul(max(dot(n, toward).add(0.12), 0)).mul(smoothstep(0.25, -0.4, n.y))
      .mul(smoothstep(0.3, 0.76, crawl).mul(0.65).add(0.68)).mul(0.1);
    // The sunlit wall on one hand and the shaded one on the other colour what reaches the underside, so the two
    // faces of a V-bottomed float never match and its shape shows from below.
    const sides = mix(vec3(0.66, 0.77, 0.92), vec3(1.34, 1.17, 0.96), smoothstep(-0.5, 0.5, n.x.negate()));
    return wide.add(road).mul(sides);
  };

  class FjordLightingModel extends THREE.PhysicalLightingModel {
    indirectSpecular(builder) {
      const coated = this.clearcoat === true;
      const n = coated ? clearcoatNormalView : normalView;
      const rough = coated ? clearcoatRoughness : roughness;
      const R = positionViewDirection.negate().reflect(n).transformDirection(cameraWorldMatrix).toVar();
      const ray = trace(R, rough);
      // Under a lacquer, or bare, the metal takes the sky as the map has it.
      builder.context.radiance.assign(ray.see(builder.context.radiance, 1.05));
      if (coated) {
        // Looking into the sunrise from outside, every upper surface is seen aslant against the brightest sky, and
        // the lacquer's sheen would wash the red out to salmon. It is eased there; the sun's own glint is not.
        const into = pow(max(dot(positionViewDirection.negate().transformDirection(cameraWorldMatrix), A.sunDir), 0), 3);
        this.clearcoatRadiance.assign(ray.see(this.clearcoatRadiance).mul(into.mul(seat.oneMinus()).mul(-0.42).add(1)));
      }
      super.indirectSpecular(builder);
    }
  }

  /** Makes a standard or physical node material mirror the fjord instead of the open sky. */
  const mirrorsFjord = (material) => {
    material.setupLightingModel = function setupLightingModel() {
      return new FjordLightingModel(this.useClearcoat === true);
    };
    return material;
  };

  return { walls, openSky, trace, bounce, mirrorsFjord };
}
