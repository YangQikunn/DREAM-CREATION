module.exports = async function compact(raw) {
  const { MeshoptSimplifier: simplify } = await import('meshoptimizer')
  await simplify.ready
  const data = []
  let p = 0
  while (p < raw.length) {
    const header = Buffer.from(raw.subarray(p, p + 36)),
      key = header.toString('ascii', 0, 16).replaceAll('\0', '')
    const n = header.readUInt32LE(28),
      m = header.readUInt32LE(32)
    p += 36
    const src = raw.subarray(p, p + n * 20)
    p += n * 20
    const input = Uint32Array.from(new Uint16Array(raw.buffer, raw.byteOffset + p, m))
    p += m * 2 + (m % 2) * 2
    if (key === 'Cap' || m < 800 || key.startsWith('Eye') || key.startsWith('Iris')) {
      data.push(header, src, Buffer.from(Uint16Array.from(input).buffer), Buffer.alloc((m % 2) * 2))
      continue
    }
    const xyz = new Float32Array(n * 3)
    for (let v = 0; v < n; v++)
      for (let j = 0; j < 3; j++) xyz[v * 3 + j] = src.readFloatLE(v * 20 + j * 4)
    const leaves = ['Maple', 'Blossom', 'Evergreen', 'Fir', 'Oak', 'Islet'].includes(key)
    const props = [
      'Macaron',
      'Citadel',
      'TeaHouse',
      'IcePalace',
      'Gate',
      'Bonbon',
      'Balloon',
      'Snowflake',
      'Mint',
      'Lamp',
      'Chocolate',
      'Socket',
      'Lantern',
    ].includes(key)
    const ratio = leaves ? 0.23 : props ? 0.35 : 0.57
    const [indices] = simplify.simplify(
      input,
      xyz,
      3,
      3 * Math.floor((m * ratio) / 3),
      leaves ? 0.039 : props ? 0.012 : 0.005,
      leaves ? ['Prune'] : [],
    )
    const [remap, count] = simplify.compactMesh(indices)
    const verts = Buffer.alloc(count * 20)
    for (let i = 0; i < n; i++)
      if (remap[i] < count) src.copy(verts, 20 * remap[i], 20 * i, 20 * i + 20)
    header.writeUInt32LE(count, 28)
    header.writeUInt32LE(indices.length, 32)
    data.push(
      header,
      verts,
      Buffer.from(Uint16Array.from(indices).buffer),
      Buffer.alloc((indices.length % 2) * 2),
    )
    if (leaves) console.log(key, m / 3, '→', indices.length / 3)
  }
  return Buffer.concat(data)
}
