import { gunzipSync } from 'fflate'
export const mobile =
  matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1 || innerWidth < 620
async function binary(source) {
  if (!ART.web) return Uint8Array.from(atob(source), (c) => c.charCodeAt(0))
  const result = await fetch(source)
  if (!result.ok) throw Error('Download failed for ' + source)
  if (globalThis.DecompressionStream && result.body) {
    const unzipped = result.body.pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(unzipped).arrayBuffer())
  }
  return gunzipSync(new Uint8Array(await result.arrayBuffer()))
}
export async function load() {
  const pack = mobile && ART.web ? ART.mobile : ART
  const [mesh, pcm] = await Promise.all([binary(pack.mesh), binary(ART.pcm)])
  ART.mesh = mesh
  ART.pcm = pcm
  ART.maps = pack.maps
}
