import * as T from 'three'

// The shop CRT has its own small phosphor image. The corridor TV is a separate set.
export class Broadcast {
  private panel = document.createElement('canvas')
  private ctx = this.panel.getContext('2d')!
  readonly texture = new T.CanvasTexture(this.panel)
  private stamp = ''
  constructor() {
    this.panel.width = 384
    this.panel.height = 288
    this.texture.generateMipmaps = false
    this.texture.minFilter = T.LinearFilter
  }
  draw(channel: number, time: number, story: string) {
    const frame = Math.floor(time * 8),
      stamp = channel + '/' + frame + '/' + story
    if (!channel || stamp === this.stamp) return
    this.stamp = stamp
    const c = this.ctx
    const fill = (color: string, x: number, y: number, w: number, h: number) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    const label = (msg: string, x: number, y: number, size: number, color = '#eee9ce') => {
      c.fillStyle = color
      c.font = 'bold ' + size + 'px serif'
      c.fillText(msg, x, y)
    }
    const oval = (x: number, y: number, w: number, h: number, color: string) => {
      c.fillStyle = color
      c.beginPath()
      c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
      c.fill()
    }
    const night = c.createLinearGradient(0, 0, 0, 260)
    night.addColorStop(0, '#102048')
    night.addColorStop(1, '#5594a1')
    c.fillStyle = night
    c.fillRect(0, 0, 384, 288)
    for (let j = 0; j < 25; j++) {
      const top = 70 + ((j * 59) % 100)
      fill('#152943', 16 * j, top, 15, 210)
      for (let y = top + 6; y < 215; y += 11) if ((j * y) % 7 < 3) fill('#be9561', 16 * j + 4, y, 4, 4)
    }
    const late = story === 'update' || story === 'window'
    if (channel === 1) {
      fill('#102540', 183, 42, 171, 122)
      fill('#b69b67', 183, 42, 171, 3)
      label(late ? '尋 人 續 報' : '晚 間 新 聞', 200, 78, 24)
      label(late ? '龍津樓 204' : '九龍城　龍津路', 202, 110, 18)
      label('14 · 3 · 1989', 205, 143, 19)
      if (late) {
        fill('#d7d7b4', 44, 43, 114, 152)
        for (let x = 47; x < 159; x += 35) fill('#122435', x, 43, 5, 152)
        fill('#122435', 44, 110, 114, 5)
      }
      const bob = 2 * Math.sin(frame * 0.61)
      c.save()
      c.translate(106, 95 + bob)
      c.rotate(0.035 * Math.sin(time * 1.7))
      oval(0, 0, 32, 42, '#10151b')
      oval(-1, -13, 34, 30, '#090d16')
      fill('#111620', -16, 26, 32, 38)
      oval(0, 105, 75, 55, '#0c1019')
      c.restore()
      fill('#624035', 0, 206, 384, 45)
      fill('#c5c4b8', 51, 208, 108, 4)
    } else if (channel === 2) {
      fill('#13495a', 25, 50, 334, 147)
      for (let j = 0; j < 6; j++) oval(60 + j * 45, 116 + 21 * Math.sin(j * 1.6), 39, 23, '#53704c')
      for (let j = 0; j < 32; j++)
        fill('#a4c5cd', 34 + ((j * 71) % 313), 54 + ((frame * 6 + j * 43) % 128), 2, 9)
      label('天 氣 報 告', 42, 86, 24)
      label('21°C', 202, 148, 42)
      label('濕度 93%', 204, 179, 18)
    } else {
      fill('#84232e', 0, 0, 384, 288)
      for (let j = 0; j < 18; j++) oval(26 + j * 20, 37, 4, 4, (j + frame) % 3 ? '#ffd678' : '#db8041')
      label(story === 'cooker' ? '金 福 牌' : '恭 喜 晒', 90, 112, 49)
      label(story === 'cooker' ? '自 動 電 飯 煲' : '雙 人 來 回 機 票', 77, 168, 27)
    }
    fill('#101f36', 0, 222, 384, 48)
    fill('#a22326', 18, 228, 53, 34)
    label('香江', 24, 253, 20)
    label(
      channel === 1
        ? late
          ? '目擊地點　廚房窗口'
          : story === 'missing' || story === 'two'
            ? '警方呼籲市民提供消息'
            : '本港新聞　晚上七時'
        : channel === 2
          ? '局部地區有雷暴'
          : '街坊同樂　有獎問答',
      85,
      254,
      22,
    )
    this.texture.needsUpdate = true
  }
}
