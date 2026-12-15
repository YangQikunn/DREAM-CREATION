const fs = require('node:fs'),
  path = require('node:path'),
  zlib = require('node:zlib'),
  crypto = require('node:crypto')
const sharp = require('sharp'),
  esbuild = require('esbuild'),
  compact = require('./compact.cjs')
process.chdir(path.resolve(__dirname, '..'))
const read = (f) => fs.readFileSync(f, 'utf8')
const b64 = (f) => fs.readFileSync(f).toString('base64')
const inline = (file, type) => 'data:' + type + ';base64,' + b64(file)
async function build() {
  const dir = 'docs/'
  fs.mkdirSync(dir, { recursive: true })
  const out = (name, data) => fs.writeFileSync(dir + name, data)
  function asset(name, blob) {
    const id = crypto.createHash('sha256').update(blob).digest('hex').slice(0, 10)
    out(name, blob)
    return './' + name + '?v=' + id
  }
  const compressed = (name, blob) => asset(name + '.bin', zlib.gzipSync(blob, { level: 9 }))
  const mesh = fs.readFileSync('art/workshop.bin')
  const music = fs.readFileSync('art/orchestra.pcm')
  const clips = [music],
    foley = {}
  let offset = music.length
  for (const file of fs
    .readdirSync('art/foley')
    .filter((f) => f.endsWith('.mp3'))
    .sort()) {
    const bytes = fs.readFileSync('art/foley/' + file)
    foley[file.slice(0, -4)] = [offset, offset + bytes.length]
    offset += bytes.length
    clips.push(bytes)
  }
  const audio = Buffer.concat(clips, offset + (offset % 2))
  const logo = await sharp('art/logo.png').resize(1280).webp({ quality: 91 }).toBuffer()
  const bank = JSON.parse(read('art/orchestra.json'))
  const mobile = { maps: {}, mesh: compressed('pocket', await compact(mesh)) }
  const web = {
    web: true,
    maps: {},
    mesh: compressed('scene', mesh),
    mobile,
    pcm: compressed('orchestra', audio),
    bank,
    foley,
  }
  const offline = {
    maps: {},
    mesh: mesh.toString('base64'),
    pcm: audio.toString('base64'),
    bank,
    foley,
  }
  for (const file of fs.readdirSync('art/surfaces').filter((f) => f.endsWith('.jpg'))) {
    const name = file.slice(0, -4)
    const tex = sharp('art/surfaces/' + file)
    const image = await tex.clone().webp({ quality: 84 }).toBuffer()
    offline.maps[name] = 'data:image/webp;base64,' + image.toString('base64')
    web.maps[name] = asset(name + '.webp', image)
    mobile.maps[name] = asset(
      'm-' + name + '.webp',
      await tex.resize(512).webp({ quality: 77 }).toBuffer(),
    )
  }
  const script = esbuild.buildSync({
    entryPoints: ['src/main.js'],
    bundle: true,
    write: false,
    minify: true,
    target: 'es2020',
    legalComments: 'none',
  }).outputFiles[0].text
  const license = [
    'Keyboard Skies source code, shaders and build scripts',
    read('LICENSE'),
    'Artwork, branding, 3D models, textures, fonts and audio are outside the scope of the game source license.',
    read('Sources.md'),
    'Third-party licenses',
    ...fs
      .readdirSync('licenses')
      .filter((file) => file.endsWith('.txt'))
      .sort()
      .map((file) => read('licenses/' + file)),
  ].join('\n\n')
  const html = read('src/shell.html')
  const notices = asset('credits.txt', license)
  const game = (assets) =>
    'const ART=' + JSON.stringify(assets) + ';\n' + script.replaceAll('</script', '<\\/script')
  const styles = read('src/game.css')
  const sprite = asset('courier.webp', fs.readFileSync('art/courier.webp'))
  const css = styles
    .replaceAll('%runner%', sprite)
    .replaceAll('%sans%', asset('dm-sans.woff2', fs.readFileSync('art/dm-sans.woff2')))
    .replaceAll('%serif%', asset('fraunces.woff2', fs.readFileSync('art/fraunces.woff2')))
  const code = asset('keyboard.js', game(web))
  out(
    'index.html',
    html
      .replace('%logo%', asset('logo.webp', logo))
      .replace('</head>', '<link rel="license" href="' + notices + '"></head>')
      .replace('%styles%', () => css)
      .replace('<script>%game%</script>', '<script src="' + code + '"></script>'),
  )
  out('.nojekyll', '')
  out('favicon.svg', read('art/icon.svg'))
  for (let size of [32, 180, 512])
    out(
      'icon-' + size + '.png',
      await sharp('art/icon.svg', { density: 450 }).resize(size).png().toBuffer(),
    )
  const compactStyles = styles
    .replaceAll('%runner%', inline('art/courier.webp', 'image/webp'))
    .replaceAll('%sans%', inline('art/dm-sans.woff2', 'font/woff2'))
    .replaceAll('%serif%', inline('art/fraunces.woff2', 'font/woff2'))
  const local = html
    .replace('%logo%', 'data:image/webp;base64,' + logo.toString('base64'))
    .replace(
      '</body>',
      () =>
        '<template id="credits">' +
        license.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
        '</template></body>',
    )
    .replace('%styles%', () => compactStyles)
    .replace('%game%', () => game(offline))
    .replace('./favicon.svg', inline('art/icon.svg', 'image/svg+xml'))
    .replace(/<link [^>]+href="\.\/icon-.*?>/g, '')
  fs.writeFileSync('index.html', local)
}
build().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
