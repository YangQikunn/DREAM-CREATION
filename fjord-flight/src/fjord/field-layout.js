// Layout of the water map: a scrolling strip texture of cliff-shadow angle, distance to shore and mist cover.
// 256 columns of 16 m across x ∈ [-2048, 2048]; rows of 8 m along z in a ring of 1536 rows (12 288 m).
// Shaders add `fieldShift` (the floating origin modulo the ring) before looking a row up.
export const FIELD = {
  cols: 256, dx: 16, x0: -2048,
  rows: 1536, dz: 8,
};
export const FIELD_SPAN = FIELD.rows * FIELD.dz;   // 12288 m
