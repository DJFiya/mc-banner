// optimizer.worker.js
// Mirrors the Python greedy search entirely in the browser.
// Used when the backend is unavailable OR for instant preview while backend processes.

const W = 20, H = 40

const DYE_COLORS = {
  white:      [249,255,254], orange:     [249,128, 29], magenta:    [199, 78,189],
  light_blue: [ 58,179,218], yellow:     [254,216, 61], lime:       [128,199, 31],
  pink:       [243,139,170], gray:       [ 71, 79, 82], light_gray: [157,157,151],
  cyan:       [ 22,156,156], purple:     [137, 50,184], blue:       [ 60, 68,170],
  brown:      [131, 84, 50], green:      [ 94,124, 22], red:        [176, 46, 38],
  black:      [ 29, 29, 33],
}

const DYE_ENTRIES = Object.entries(DYE_COLORS)

function xn(x) { return x / W }
function yn(y) { return y / H }

function makeMask(fn) {
  const m = new Float32Array(W * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      m[y * W + x] = fn(x, y) ? 1 : 0
  return m
}

const PATTERNS = [
  { id:'base',   name:'Solid color',              mask: makeMask(()=>true) },
  { id:'bs',     name:'Bottom stripe',             mask: makeMask((x,y)=>yn(y)>=0.75) },
  { id:'ts',     name:'Top stripe',                mask: makeMask((x,y)=>yn(y)<=0.25) },
  { id:'ls',     name:'Left stripe',               mask: makeMask((x,y)=>xn(x)<=0.2) },
  { id:'rs',     name:'Right stripe',              mask: makeMask((x,y)=>xn(x)>=0.8) },
  { id:'cs',     name:'Center stripe (vertical)',  mask: makeMask((x,y)=>xn(x)>=0.35&&xn(x)<=0.65) },
  { id:'ms',     name:'Middle stripe (horizontal)',mask: makeMask((x,y)=>yn(y)>=0.44&&yn(y)<=0.56) },
  { id:'drs',    name:'Down-right stripe',         mask: makeMask((x,y)=>xn(x)+yn(y)<=0.65) },
  { id:'dls',    name:'Down-left stripe',          mask: makeMask((x,y)=>(1-xn(x))+yn(y)<=0.65) },
  { id:'ss',     name:'Small horiz stripes',       mask: makeMask((x,y)=>y%4<2) },
  { id:'svs',    name:'Small vert stripes',        mask: makeMask((x,y)=>x%4<2) },
  { id:'cr',     name:'Cross (+)',                 mask: makeMask((x,y)=>(xn(x)>=0.35&&xn(x)<=0.65)||(yn(y)>=0.44&&yn(y)<=0.56)) },
  { id:'sc',     name:'Saltire (×)',               mask: makeMask((x,y)=>Math.abs(xn(x)-yn(y))<0.10||Math.abs(xn(x)-(1-yn(y)))<0.10) },
  { id:'bt',     name:'Bottom triangle',           mask: makeMask((x,y)=>yn(y)>(1-Math.abs(xn(x)-0.5))) },
  { id:'tt',     name:'Top triangle',              mask: makeMask((x,y)=>yn(y)<Math.abs(xn(x)-0.5)) },
  { id:'ld',     name:'Left diagonal half',        mask: makeMask((x,y)=>xn(x)+yn(y)<1) },
  { id:'rd',     name:'Right diagonal half',       mask: makeMask((x,y)=>xn(x)>yn(y)) },
  { id:'lh',     name:'Left half',                 mask: makeMask((x,y)=>x<W/2) },
  { id:'rh',     name:'Right half',                mask: makeMask((x,y)=>x>=W/2) },
  { id:'bh',     name:'Bottom half',               mask: makeMask((x,y)=>y>=H/2) },
  { id:'th',     name:'Top half',                  mask: makeMask((x,y)=>y<H/2) },
  { id:'bl',     name:'Bottom-left corner',        mask: makeMask((x,y)=>xn(x)+(1-yn(y))<0.55) },
  { id:'br',     name:'Bottom-right corner',       mask: makeMask((x,y)=>(1-xn(x))+(1-yn(y))<0.55) },
  { id:'tl',     name:'Top-left corner',           mask: makeMask((x,y)=>xn(x)+yn(y)<0.55) },
  { id:'tr',     name:'Top-right corner',          mask: makeMask((x,y)=>(1-xn(x))+yn(y)<0.55) },
  { id:'cbo',    name:'Circle ring',               mask: makeMask((x,y)=>{const r=Math.sqrt((xn(x)-.5)**2+(yn(y)-.5)**2);return r>0.18&&r<0.34}) },
  { id:'mr',     name:'Rhombus',                   mask: makeMask((x,y)=>Math.abs(xn(x)-.5)+Math.abs(yn(y)-.5)<0.32) },
  { id:'hh',     name:'Checkerboard',              mask: makeMask((x,y)=>(Math.floor(x/3)+Math.floor(y/3))%2===0) },
  { id:'bo',     name:'Border',                    mask: makeMask((x,y)=>x<=1||x>=W-2||y<=2||y>=H-3) },
  { id:'bri',    name:'Bricks',                    mask: makeMask((x,y)=>((x+(Math.floor(y/5)%2)*5)%10===0)||y%5===0) },
  { id:'gra',    name:'Gradient top→bottom',       mask: (()=>{const m=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)m[y*W+x]=1-yn(y);return m})() },
  { id:'gru',    name:'Gradient bottom→top',       mask: (()=>{const m=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)m[y*W+x]=yn(y);return m})() },
  { id:'snout',  name:'Snout rectangle',           mask: makeMask((x,y)=>Math.abs(xn(x)-.5)<0.25&&Math.abs(yn(y)-.4)<0.15) },
  { id:'flo',    name:'Flower (cross+circle)',      mask: makeMask((x,y)=>
    (Math.abs(xn(x)-.5)<0.1&&Math.abs(yn(y)-.3)<0.22)||
    (Math.abs(xn(x)-.5)<0.22&&Math.abs(yn(y)-.3)<0.1)||
    (Math.sqrt((xn(x)-.5)**2+(yn(y)-.3)**2)<0.08)
  )},
  { id:'cre',    name:'Curly border',              mask: makeMask((x,y)=>x<=2||x>=W-3||y<=3||y>=H-4) },
  { id:'pig',    name:'Piglin snout',              mask: makeMask((x,y)=>
    (Math.abs(xn(x)-.3)<0.12&&Math.abs(yn(y)-.35)<0.10)||
    (Math.abs(xn(x)-.7)<0.12&&Math.abs(yn(y)-.35)<0.10)
  )},
]

// canvas is Float32Array of length W*H*3 (r,g,b interleaved)
function renderLayer(canvas, mask, color) {
  const next = new Float32Array(canvas)
  for (let i = 0; i < W * H; i++) {
    const m = mask[i]
    if (m > 0) {
      next[i*3]   = canvas[i*3]   * (1-m) + color[0] * m
      next[i*3+1] = canvas[i*3+1] * (1-m) + color[1] * m
      next[i*3+2] = canvas[i*3+2] * (1-m) + color[2] * m
    }
  }
  return next
}

// sRGB [0,255] -> linear [0,1]
function toLinear(v) {
  v = v / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

// Perceptual MSE in linear RGB (matches backend)
function mse(canvas, target) {
  const wr = 0.299, wg = 0.587, wb = 0.114
  let err = 0
  for (let i = 0; i < W * H; i++) {
    const lr = toLinear(canvas[i*3])   - toLinear(target[i*4])
    const lg = toLinear(canvas[i*3+1]) - toLinear(target[i*4+1])
    const lb = toLinear(canvas[i*3+2]) - toLinear(target[i*4+2])
    err += wr * lr * lr + wg * lg * lg + wb * lb * lb
  }
  return err / (W * H)
}

const BEAM_WIDTH = 2

self.onmessage = function(e) {
  const { imageData, maxLayers, baseDye } = e.data
  const target = imageData.data

  // Optional base dye: start from a solid banner color instead of white
  const useBaseDye = baseDye && DYE_COLORS[baseDye]

  let beam
  if (useBaseDye) {
    const color = DYE_COLORS[baseDye]
    const canvas = new Float32Array(W * H * 3)
    for (let i = 0; i < W * H; i++) {
      canvas[i * 3] = color[0]; canvas[i * 3 + 1] = color[1]; canvas[i * 3 + 2] = color[2]
    }
    const err = mse(canvas, target)
    beam = [{
      canvas,
      chosen: [{
        layer: 1,
        pattern_id: 'base',
        pattern_name: 'Solid color',
        dye: baseDye,
        color_rgb: color,
        error_after: Math.round(err * 1e6) / 1e6,
      }],
      err,
    }]
  } else {
    beam = [{ canvas: new Float32Array(W * H * 3).fill(255), chosen: [], err: Infinity }]
  }

  const numGreedyLayers = useBaseDye ? maxLayers - 1 : maxLayers
  const layerOffset = useBaseDye ? 2 : 1

  for (let layer = 0; layer < numGreedyLayers; layer++) {
    const candidates = []

    for (const { canvas, chosen } of beam) {
      for (const pat of PATTERNS) {
        for (const [dyeName, color] of DYE_ENTRIES) {
          const next = renderLayer(canvas, pat.mask, color)
          const err = mse(next, target)
          candidates.push({
            canvas: next,
            chosen: chosen.concat({
              layer: layer + layerOffset,
              pattern_id: pat.id,
              pattern_name: pat.name,
              dye: dyeName,
              color_rgb: DYE_COLORS[dyeName],
              error_after: Math.round(err * 1e6) / 1e6,
            }),
            err,
          })
        }
      }
    }

    candidates.sort((a, b) => a.err - b.err)
    beam = candidates.slice(0, BEAM_WIDTH)

    const best = beam[0]
    self.postMessage({ type: 'progress', layer: layer + layerOffset, total: maxLayers, error: best.err, canvas: Array.from(best.canvas) })

    if (layer > 0 && best.chosen.length >= 2 && Math.abs(best.chosen[best.chosen.length - 2].error_after - best.err) < 1e-6) break
  }

  const { canvas, chosen } = beam[0]
  const finalPixels = []
  for (let y = 0; y < H; y++) {
    const row = []
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      row.push([Math.round(canvas[i*3]), Math.round(canvas[i*3+1]), Math.round(canvas[i*3+2])])
    }
    finalPixels.push(row)
  }

  self.postMessage({ type: 'done', layers: chosen, finalPixels })
}
