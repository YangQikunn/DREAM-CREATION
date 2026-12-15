export type Part = {
  material: string
  zone: number
  motion?: string
  vertices: number
  indices: number
}
export type Layout = {
  batches: Part[]
  solids: number[][]
  fixtures: { pos: number[]; color: number[]; extent: number[]; radius: number; circuit?: number }[]
}
