// World coordinates in metres. Street at z = 0, the lightwell at -28.
export type XYZ = [number, number, number]
export const wing = {
  tap: [1.286, 1.205, -15.772],
  water: [1.28, 1.062, -15.553],
  cord: [1.833, 1.568, -15.696],
  scale: [-0.61, 1.114, -15.636],
  curtain: [1.855, 1.389, -18.315],
  voice: [1.366, 1.58, -18.956],
  radio: [0.036, 1.407, -17.982],
  fan: [-0.608, 2.018, -17.735],
  bigLamp: [-0.12, 2.695, -15.353],
  littleLamp: [1.247, 2.699, -15.436],
  exit: [0, 1.47, -20.3],
} satisfies Record<string, XYZ>
export const rack = [-0.58, -0.237, 0.11, 0.459]
export const railZ = -15.964
export const railY = 2.044
export const curtainWidth = 1.256
export const aisleBounds = [-3.467, 2.976] as const
export const innerStart = 13.044
export const innerEnd = 22.044
export const wellShift = innerEnd - innerStart

// The corridor begins just beyond the first gate. Unit numbers increase
// outwards from the stairs. The residents' register ends with 206.
export const storey = 1.98
// Flat 204 is built facing east, with a common local origin at the inside of its threshold.
export const inside = (right: number, up: number, back: number): XYZ => [
  1.3 - back,
  storey + up,
  -41.97 + right,
]
export const unitDepths = [36.48, 37.9, 40.72, 41.97, 44.27, 45.53] as const
export const tenement = {
  entry: [0, 3.387, -33.49],
  directory: [1.027, 3.447, -34.95],
  fan: [0.599, 2.84, -39.45],
  bike: [-0.825, 2.46, -38.99],
  pipe: [-0.895, 3.16, -42.315],
  kitchen: [1.23, 3.38, -36.22],
  old: [1.12, 3.39, -41.97],
  end: [0, 3.42, -47.37],
  memo: [-0.872, 3.434, -45.685],
  tv: [-0.619, 3.388, -43.168],
} satisfies Record<string, XYZ>
