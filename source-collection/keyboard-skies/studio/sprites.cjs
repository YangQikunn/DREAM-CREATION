const { chromium } = require('playwright-core')
const esbuild = require('esbuild')
const fs = require('fs')
process.chdir(require('path').resolve(__dirname, '..'))
async function render() {
  const b = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await b.newPage()
    page.on('console', (m) => console.log(m.text().slice(0, 1100)))
    page.on('pageerror', console.error)
    const source = esbuild.buildSync({
      entryPoints: ['studio/mini.js'],
      bundle: true,
      write: false,
      nodePaths: [require('path').dirname(require.resolve('three')) + '/../../'],
    }).outputFiles[0].text
    const mesh = fs.readFileSync('art/workshop.bin').toString('base64')
    await page.addScriptTag({
      content: 'const ART={mesh:Uint8Array.from(atob("' + mesh + '"),c=>c.charCodeAt(0))};' + source,
    })
    const data = await page.evaluate(() => window.sheet)
    fs.writeFileSync('art/courier.webp', Buffer.from(data.split(',')[1], 'base64'))
  } finally {
    await b.close()
  }
}
render()
