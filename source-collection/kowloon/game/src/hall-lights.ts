import { MathUtils } from 'three'

// The relay on each circuit trips as the advancing wet footsteps reach it.
// Use the same timings for room light, glass, fog, wet reflections and halos.
export const breakers = [
  [0, 33.8],
  [4, 36.91],
  [8, 39.19],
  [12, 41.24],
  [16, 44.19],
  [20, 46.52],
] as const
export const strideTime = 0.319
const fade = 0.29
const landingStart = 31.7

// Looking out past the open gate, even gaps in the geometry show daylight.
// Tie that view to the first relay and ease back to daylight on the stairs.
export function stairwellOutage(depth: number, arrival: number, restore: number) {
  if (restore >= 1 || arrival <= 0 || depth <= landingStart) return 0
  return (
    MathUtils.smoothstep(depth, landingStart, 33.6) * MathUtils.smoothstep(arrival, 0, fade) * (1 - restore)
  )
}
const bands = breakers.slice(1).map(([step, depth], i) => {
  const mid = (depth + breakers[i][1]) / 2
  return `off=mix(off,trip(${(step * strideTime).toFixed(3)}),smoothstep(${(mid - 0.42).toFixed(3)},${(mid + 0.42).toFixed(3)},d));`
})
export const hallLighting = /*glsl*/ `
uniform vec3 uOutage; // approach time, restored power, view through the stairwell
float trip(float delay){return smoothstep(delay,delay+${fade},uOutage.x);}
float switchedOff(float d) {
  if(uOutage.x<0. || uOutage.y>=1.) return 0.;
  if(d<${landingStart}) return uOutage.z;
  float off=trip(0.);
  ${bands.join('\n')}
  return off*(1.-uOutage.y);
}
`
