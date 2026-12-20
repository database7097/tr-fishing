/// <reference types="vite/client" />
import { createWorker, OEM, PSM } from 'tesseract.js'
import workerPath from 'tesseract.js/dist/worker.min.js?url'
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url'
import korean from '@tesseract.js-data/kor/4.0.0_best_int/kor.traineddata.gz?url'
import { items } from './trcal.json'

export type Reading = { preview: string; name: string; index: number; qty: string; selected: boolean }

function canvas(width: number, height: number) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  return el.getContext('2d', { willReadFrequently: true })!
}

// The pale blue quantity strip has uninterrupted rows above and below the text.
function cards(image: ImageBitmap) {
  const ctx = canvas(image.width, image.height)
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, image.width, image.height).data
  const bars: { x: number; y: number; width: number; bottom: number }[] = []
  for (let y = 0; y < image.height; y++) {
    let start = 0
    for (let x = 0; x <= image.width; x++) {
      const i = (y * image.width + x) * 4
      const r = pixels[i], g = pixels[i+1], b = pixels[i+2]
      if (x < image.width && r >= 190 && r <= 222 && g >= r && b-r >= 6 && b-r <= 27 && b >= g) continue
      const width = x - start
      if (width >= 74) {
        const bar = bars.find(a => y-a.y < width * .14 && Math.abs(a.x-start) < width*.05 && Math.abs(a.width-width) < width*.08)
        if (bar) bar.bottom = y
        else bars.push({ x: start, y, width, bottom: y })
      }
      start = x+1
    }
  }
  const strips = bars.filter(a => a.bottom-a.y >= a.width*.065 && a.y >= a.width*.12)
  // Gaps beside short numbers can look like narrower strips inside the same card.
  return strips.filter(a => !strips.some(b => b.width > a.width &&
    a.x >= b.x-3 && a.x+a.width <= b.x+b.width+3 && a.y <= b.bottom && a.bottom >= b.y))
}

function distance(a: string, b: string) {
  const costs = Array.from({ length: b.length+1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = costs[0]
    costs[0] = i
    for (let j = 1; j <= b.length; j++) {
      const old = costs[j]
      costs[j] = Math.min(old+1, costs[j-1]+1, prev+Number(a[i-1] !== b[j-1]))
      prev = old
    }
  }
  return costs[b.length]
}

function match(name: string) {
  const text = name.replace(/[^가-힣0-9a-z]/gi, '')
  const [best, next] = items.map(({ name }, index) => {
    const key = name.replaceAll(' ', '')
    return { index, score: distance(text,key) / Math.max(text.length,key.length) }
  }).sort((a,b) => a.score-b.score)
  return best.score <= .55 && best.score < next.score ? best.index : -1
}

export async function scan(files: File[], progress: (message: string) => void) {
  const results: Reading[] = []
  const worker = await createWorker('kor', OEM.LSTM_ONLY, {
    workerPath, corePath, langPath: korean.slice(0,korean.lastIndexOf('/')), cacheMethod: 'none', errorHandler: () => {},
  })
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE })
    for (const [n,file] of files.entries()) {
      const image = await createImageBitmap(file)
      try {
        const list = cards(image)
        for (const [i,bar] of list.entries()) {
          progress(`사진 ${n+1}/${files.length} · 아이템 ${i+1}/${list.length} 인식 중`)
          const scale = bar.width / 136
          const center = (bar.bottom+bar.y+1)/2
          const crop = (y: number, height: number, width = 148) => {
            const ctx = canvas(width*4, height*4)
            ctx.drawImage(image, bar.x+(136-width)*scale/2, center+y*scale, width*scale,height*scale,0,0,width*4,height*4)
            return ctx
          }
          const preview = crop(-28,37).canvas.toDataURL()
          const read = async (ctx: CanvasRenderingContext2D) => {
            const { width,height } = ctx.canvas
            const pixels = ctx.getImageData(0,0,width,height)
            for (let p=0;p<pixels.data.length;p+=4) {
              const v = Math.max(0,Math.min(255,(pixels.data[p]-85)*2.5))
              pixels.data[p] = pixels.data[p+1] = pixels.data[p+2] = v
            }
            ctx.putImageData(pixels,0,0)
            return (await worker.recognize(ctx.canvas)).data.text.trim()
          }
          const name = await read(crop(-27,19))
          const count = await read(crop(-6.5,13,92))
          const qty = count.replace(/[\s,]/g,'').match(/^([0-9]{1,8})/)?.[1] ?? ''
          const index = match(name)
          const exact = index >= 0 && items[index].name.replaceAll(' ','') === name.replace(/\s/g,'')
          results.push({ preview,name,index,qty,selected: exact && !!qty && /^[\d,\s]+개?$/.test(count) })
        }
      } finally { image.close() }
    }
    return results
  } finally { await worker.terminate() }
}
