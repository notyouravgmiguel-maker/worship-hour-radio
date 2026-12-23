import { asset, lines } from './lib'

export const styles = { photo: 'Big photo', paper: 'Torn paper', city: 'Yellow dots', red: 'Red poster', bold: 'Bright' } as const
export type Style = keyof typeof styles
export type Flyer = { style: Style; kicker: string; title: string; detail: string; /** Under the photo, on the bright one */ name?: string; photo?: string; /** Shows a play button: it is about something to hear */ play?: boolean }

/** Our own covers have words on them, which a poster would cut in half. These are the photos without words */
const plain: Record<string, string> = { prayer: 'praying', journey: 'singer', bible: 'host', testimony: 'host', station: 'host' }
export const posterPhoto = (cover: string) => asset(plain[cover] ? `photos/${plain[cover]}.webp` : cover)

/** What a poster about an episode says. For two weeks it is new */
export const episodePoster = (title: string, programme: string, date: string, photo: string) => ({
  kicker: `${Date.now() - Date.parse(date) < 14 * 86400000 ? 'New on' : 'From'} ${programme || 'the radio'}`,
  title,
  detail: `Listen free at\n${`${location.host}${asset('')}`.replace(/\/$/, '')}`,
  photo,
  play: true,
})

const [W, H] = [1080, 1350]
const FONT = '"Bricolage Grotesque Variable", system-ui, sans-serif'
/** The big font puts the accent of letters such as ọ̀ beside them. This one puts it on top */
const fontFor = (text: string) => (/\p{M}/u.test(text.normalize('NFC')) ? '"Figtree Variable", system-ui, sans-serif' : FONT)
type Pen = CanvasRenderingContext2D

/** The same torn edges each time a flyer is drawn, so it does not jump while someone types */
function dice(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

/** Without the picture the flyer is still a flyer. crossOrigin: a canvas with a picture it may not read cannot be saved */
const picture = (src: string) => new Promise<HTMLImageElement | undefined>((done) => {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.onload = () => done(image)
  image.onerror = () => done(undefined)
  image.src = src
})

/** Fills the box with the picture, cut to fit. Faces are near the top, so nearly all is cut off below */
function cover(pen: Pen, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / image.width, h / image.height)
  const [sw, sh] = [w / scale, h / scale]
  pen.drawImage(image, (image.width - sw) / 2, (image.height - sh) * 0.08, sw, sh, x, y, w, h)
}

type Words = { x: number; y: number; width: number; height: number; size: number; color: string; weight?: number; align?: CanvasTextAlign; leading?: number; middle?: boolean; bottom?: boolean }
/** Writes text as large as its box allows. Gives back where it ends, or with bottom where it starts */
function write(pen: Pen, text: string, { x, y, width, height, size, color, weight = 800, align = 'left', leading = 1.02, middle, bottom }: Words) {
  if (!text.trim()) return y
  let all: string[]
  for (; ; size -= 2) {
    pen.font = `${weight} ${size}px ${fontFor(text)}`
    all = lines((t) => pen.measureText(t).width, text, width)
    if (size <= 22 || all.length * size * leading <= height && all.every((l) => pen.measureText(l).width <= width) && (size < 60 || !text.split(/\s+/).some((w) => pen.measureText(w).width > width))) break
  }
  const tall = all.length * size * leading
  const top = middle ? y + (height - tall) / 2 : bottom ? y + height - tall : y
  pen.fillStyle = color
  pen.textAlign = align
  pen.textBaseline = 'alphabetic'
  all.forEach((line, i) => pen.fillText(line, x, top + size * (0.82 + i * leading)))
  return bottom ? top : top + tall
}

/** Fine speckles, as on rough paper */
function grain(pen: Pen, strength: number) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 256
  const small = tile.getContext('2d')!
  const dots = small.createImageData(256, 256)
  const roll = dice(7)
  for (let i = 0; i < dots.data.length; i += 4) {
    dots.data.fill(roll() > 0.5 ? 255 : 0, i, i + 3)
    dots.data[i + 3] = roll() * strength
  }
  small.putImageData(dots, 0, 0)
  pen.fillStyle = pen.createPattern(tile, 'repeat')!
  pen.fillRect(0, 0, W, H)
}

/** A torn edge from left to right */
function edge(from: number, to: number, seed: number) {
  const roll = dice(seed)
  const points: [number, number][] = []
  let wander = 0
  for (let x = -20; x <= W + 20; x += 7 + roll() * 11) {
    wander = wander * 0.86 + (roll() - 0.5) * 16
    points.push([x, from + ((to - from) * x) / W + wander + (roll() - 0.5) * 7])
  }
  return points
}
function shape(pen: Pen, points: [number, number][]) {
  pen.beginPath()
  points.forEach(([x, y]) => pen.lineTo(x, y))
  pen.closePath()
}
/** A sheet between two torn edges, with a soft shadow under it */
function sheet(pen: Pen, top: [number, number][], bottom: [number, number][], color: string) {
  pen.save()
  pen.shadowColor = 'rgb(0 0 0 / 0.35)'
  pen.shadowBlur = 24
  pen.shadowOffsetY = 6
  shape(pen, [...top, ...[...bottom].reverse()])
  pen.fillStyle = color
  pen.fill()
  pen.restore()
}

/** Turns the picture into printed dots: the darker the spot, the larger the dot */
function halftone(pen: Pen, image: HTMLImageElement, x: number, y: number, w: number, h: number, step: number) {
  const small = document.createElement('canvas')
  ;[small.width, small.height] = [Math.ceil(w / step), Math.ceil(h / step)]
  const look = small.getContext('2d', { willReadFrequently: true })!
  cover(look, image, 0, 0, small.width, small.height)
  const { data } = look.getImageData(0, 0, small.width, small.height)
  const light = Array.from({ length: data.length / 4 }, (_, i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11)
  // A dark photo would print as one black block, so its own darkest and lightest are stretched
  const sorted = [...light].sort((a, b) => a - b)
  const [low, high] = [sorted[Math.floor(sorted.length * 0.04)], sorted[Math.floor(sorted.length * 0.96)]]
  pen.beginPath()
  light.forEach((value, i) => {
    const dark = 1 - Math.min(1, Math.max(0, (value - low) / (high - low || 1)))
    const [cx, cy, r] = [x + (i % small.width) * step + step / 2, y + Math.floor(i / small.width) * step + step / 2, dark ** 0.8 * step * 0.7]
    pen.moveTo(cx + r, cy)
    pen.arc(cx, cy, r, 0, 7)
  })
  pen.fill()
}

function box(pen: Pen, x: number, y: number, w: number, h: number, r: number | number[], color: string) {
  pen.beginPath()
  pen.roundRect(x, y, w, h, r)
  pen.fillStyle = color
  pen.fill()
}
function turned(pen: Pen, image: HTMLImageElement | undefined, x: number, y: number, width: number, angle: number) {
  if (!image) return
  pen.save()
  pen.translate(x, y)
  pen.rotate(angle)
  const height = (width * image.height) / image.width
  pen.drawImage(image, -width / 2, -height / 2, width, height)
  pen.restore()
}

function playButton(pen: Pen, x: number, y: number, r: number, back: string, front: string) {
  pen.beginPath()
  pen.arc(x, y, r, 0, 7)
  pen.fillStyle = back
  pen.fill()
  pen.beginPath()
  pen.moveTo(x - r * 0.28, y - r * 0.42)
  pen.lineTo(x + r * 0.46, y)
  pen.lineTo(x - r * 0.28, y + r * 0.42)
  pen.closePath()
  pen.lineJoin = 'round'
  pen.lineWidth = r * 0.12
  pen.fillStyle = pen.strokeStyle = front
  pen.fill()
  pen.stroke()
}

const station = 'Worship Hour Radio'

const draw: Record<Style, (pen: Pen, flyer: Flyer, photo?: HTMLImageElement, horn?: HTMLImageElement) => void> = {
  photo(pen, { kicker, title, detail, play }, photo) {
    pen.fillStyle = '#0c1424'
    pen.fillRect(0, 0, W, H)
    if (photo) cover(pen, photo, 0, 0, W, 1240)
    const shade = pen.createLinearGradient(0, 430, 0, 1130)
    shade.addColorStop(0, 'rgb(12 20 36 / 0)')
    shade.addColorStop(0.5, 'rgb(12 20 36 / 0.8)')
    shade.addColorStop(1, 'rgb(12 20 36 / 0.97)')
    pen.fillStyle = shade
    pen.fillRect(0, 430, W, H)
    const top = write(pen, title, { x: 64, y: 740, width: 950, height: 370, size: 148, color: '#ffffff', leading: 0.98, bottom: true })
    if (kicker.trim()) {
      pen.save()
      pen.translate(64, top - 62)
      pen.rotate(-0.025)
      pen.font = `800 44px ${fontFor(kicker)}`
      const wide = Math.min(pen.measureText(kicker).width, 860)
      box(pen, 0, -44, wide + 52, 80, 8, '#f4b613')
      write(pen, kicker, { x: 26, y: -44, width: wide + 1, height: 80, size: 44, color: '#0c1424', middle: true })
      pen.restore()
    }
    sheet(pen, edge(1168, 1140, 31), [[-20, H + 40], [W + 20, H + 40]], '#f4b613')
    grain(pen, 20)
    if (play) playButton(pen, 122, 1254, 58, '#0c1424', '#f4b613')
    write(pen, detail, { x: play ? 206 : 64, y: 1180, width: play ? 520 : 660, height: 148, size: 42, color: '#0c1424', weight: 600, leading: 1.2, middle: true })
    write(pen, station, { x: W - 64, y: 1180, width: 260, height: 148, size: 44, color: '#0c1424', align: 'right', middle: true })
  },
  paper(pen, { kicker, title, detail, play }, _, horn) {
    pen.fillStyle = '#263e74'
    pen.fillRect(0, 0, W, H)
    turned(pen, horn, 215, 225, 320, -0.12) // the arm goes behind the paper
    sheet(pen, edge(368, 128, 11), edge(1230, 990, 12), '#4365ab')
    sheet(pen, edge(408, 168, 13), edge(1190, 950, 14), '#f3f2ee')
    grain(pen, 26)
    write(pen, station, { x: W - 70, y: 60, width: 560, height: 60, size: 42, color: '#ffffff', align: 'right' })
    const end = write(pen, kicker, { x: 80, y: 450, width: 860, height: 60, size: 46, color: '#2f4f97' })
    write(pen, title, { x: 80, y: Math.max(end + 14, 510), width: 920, height: 390, size: 150, color: '#16233f', leading: 0.98 })
    write(pen, detail, { x: W - 70, y: 1130, width: 720, height: 160, size: 48, color: '#ffffff', weight: 600, align: 'right', leading: 1.2, middle: true })
    if (play) playButton(pen, 126, 1276, 46, '#f4b613', '#16233f')
  },
  city(pen, { kicker, title, detail }, photo) {
    pen.fillStyle = '#f0605f'
    pen.fillRect(0, 0, W, H)
    grain(pen, 60)
    shape(pen, [[0, 800], [90, 770], [190, 690], [270, 640], [350, 660], [480, 650], [560, 580], [640, 660], [700, 590], [930, 560], [945, 500], [W, 480], [W, H], [0, H]])
    pen.fillStyle = '#ffe135'
    pen.fill()
    pen.save()
    shape(pen, [[0, 850], [100, 815], [200, 735], [268, 690], [345, 712], [490, 700], [560, 635], [650, 712], [725, 638], [955, 605], [975, 545], [W, 525], [W, H], [0, H]])
    pen.clip()
    pen.fillStyle = '#121212'
    if (photo) halftone(pen, photo, 0, 600, W, H - 600, 9)
    pen.restore()
    const end = write(pen, kicker, { x: 70, y: 66, width: 940, height: 56, size: 44, color: '#121212' })
    write(pen, title, { x: 70, y: Math.max(end + 12, 124), width: 880, height: 400, size: 150, color: '#121212', leading: 0.98 })
    box(pen, 0, 1160, W, 190, 0, '#121212')
    write(pen, detail, { x: 70, y: 1180, width: 600, height: 150, size: 44, color: '#ffe135', weight: 600, leading: 1.2, middle: true })
    write(pen, station, { x: W - 70, y: 1180, width: 280, height: 150, size: 46, color: '#ffffff', align: 'right', middle: true })
  },
  red(pen, { kicker, title, detail }, photo, horn) {
    pen.fillStyle = '#7d1420'
    pen.fillRect(0, 0, W, H)
    if (photo) {
      pen.save()
      pen.filter = 'grayscale(1) contrast(1.15)' // Safari leaves the colours: the red over it hides most of them
      cover(pen, photo, 0, 0, W, 740)
      pen.restore()
      pen.save()
      pen.globalCompositeOperation = 'multiply'
      pen.fillStyle = '#c4363f'
      pen.fillRect(0, 0, W, 740)
      pen.restore()
    }
    const [torn, below] = [edge(700, 560, 21), edge(725, 582, 22)]
    sheet(pen, torn, [[-20, H + 40], [W + 20, H + 40]], '#ecd3c8')
    shape(pen, [...below, [W + 20, H + 40], [-20, H + 40]])
    pen.fillStyle = '#7d1420'
    pen.fill()
    grain(pen, 34)
    turned(pen, horn, W - 140, 1240, 230, -0.15) // the arm goes off the page
    write(pen, station, { x: 70, y: 56, width: 620, height: 60, size: 42, color: '#ffffff' })
    const end = write(pen, kicker, { x: 70, y: 752, width: 900, height: 56, size: 44, color: '#f5b9a6' })
    write(pen, title, { x: 70, y: Math.max(end + 12, 808), width: 940, height: 286, size: 130, color: '#fff3ea', leading: 0.98 })
    write(pen, detail, { x: 70, y: 1120, width: 640, height: 180, size: 46, color: '#fff3ea', weight: 600, leading: 1.2, middle: true })
  },
  bold(pen, { kicker, title, detail, name, play }, photo) {
    const glow = pen.createLinearGradient(0, H, W, 0)
    glow.addColorStop(0, '#ffc13d')
    glow.addColorStop(0.35, '#f7a30a')
    glow.addColorStop(1, '#f49200')
    pen.fillStyle = glow
    pen.fillRect(0, 0, W, H)
    pen.beginPath()
    pen.arc(W + 60, 70, 210, 0, 7)
    pen.fillStyle = '#f5530f'
    pen.fill()
    const middle = { x: W / 2, align: 'center' as const, color: '#14110c' }
    write(pen, station, { ...middle, y: 58, width: 700, height: 50, size: 40 })
    // With a name the small words are the message, "I will be there". Without one the title is
    if (name) write(pen, kicker, { ...middle, y: 130, width: 860, height: 230, size: 124, leading: 0.94, middle: true })
    else write(pen, kicker, { ...middle, y: 122, width: 860, height: 70, size: 56, middle: true })
    const [x, y, size] = name ? [285, 390, 510] : [255, 236, 570]
    for (const [dx, dy, corner, color] of [[-36, -26, [120, 0, 0, 0], '#f5530f'], [size / 2 + 20, -26, [120, 0, 0, 0], '#d9141f'], [-36, size / 2 + 20, [0, 0, 0, 120], '#3d4a12'], [size / 2 + 20, size / 2 + 20, [0, 0, 120, 0], '#fff7e8']] as const) box(pen, x + dx, y + dy, size / 2 + 16, size / 2 + 6, [...corner], color)
    pen.save()
    box(pen, x, y, size, size, 36, '#14110c')
    pen.clip()
    if (photo) cover(pen, photo, x, y, size, size)
    pen.restore()
    if (play) playButton(pen, x + size - 40, y + size - 40, 74, '#14110c', '#ffc13d')
    if (name) {
      box(pen, 230, 860, 620, 92, 10, '#fbe3bb')
      write(pen, name, { ...middle, y: 868, width: 570, height: 76, size: 50, weight: 600, middle: true })
    }
    const top = name ? 985 : 862
    const end = write(pen, title, { ...middle, y: top, width: 940, height: 1180 - top, size: name ? 84 : 120, leading: 1 })
    write(pen, detail, { ...middle, y: end + 16, width: 900, height: 1300 - end - 16, size: 42, weight: 600, leading: 1.2 })
  },
}

/** Draws the flyer: 1080 by 1350, which WhatsApp, Instagram and Facebook all show whole */
export async function flyer(what: Flyer) {
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = [W, H]
  // With the text, so the letters of Yoruba names are fetched too
  const text = Object.values(what).join(' ') + station
  const [photo, horn] = await Promise.all([
    // A picture store may not let its pictures be drawn: then the station's own is used
    what.photo ? picture(what.photo).then((found) => found ?? picture(asset('photos/singer.webp'))) : undefined,
    picture(asset('megaphone.webp')),
    ...[600, 800].flatMap((weight) => [FONT, fontFor(text)].map((font) => document.fonts.load(`${weight} 80px ${font}`, text).catch(() => {}))),
  ]) as [HTMLImageElement | undefined, HTMLImageElement | undefined]
  draw[what.style](canvas.getContext('2d')!, what, photo, horn)
  return canvas
}
