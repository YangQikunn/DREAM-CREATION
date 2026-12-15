// The machine fronts face into the aisle. The handwheels and pedals all turn
// around X, with opposite signs on the two sides of the room.
import { storey, type XYZ } from './plan'

const place = (x: number, up: number, z: number): XYZ => [x, storey + up, z - 40.92]
function station(index: 1 | 2 | 3 | 4, x: number, z: number) {
  const side = z < 0 ? 1 : -1
  const point = (along: number, up: number, forward: number) =>
    place(x + side * along, up, z + side * forward)
  return {
    id: `sew${index}` as const,
    index,
    origin: point(0, 0, 0),
    yaw: side === 1 ? 0 : Math.PI,
    wheel: point(0.322, 1.047, -0.019),
    needle: point(-0.213, 0.88, -0.019),
    treadle: point(-0.079, 0.127, 0.055),
    switch: point(0.431, 0.727, 0.333),
    target: point(-0.055, 1.012, 0.047),
  }
}
export const machines = [
  station(1, 28.641, -1.472),
  station(2, 28.928, 1.527),
  station(3, 31.385, -1.508),
  station(4, 31.633, 1.471),
] as const
export type Machine = (typeof machines)[number]

export const workProps = {
  fan: place(31.08, 2.744, -0.351),
  radio: place(29.417, 0.944, 1.398),
  rates: place(32.731, 1.454, 1.272),
  iron: place(32.874, 0.975, -1.274),
  ledger: place(30.905, 0.834, -1.381),
}
