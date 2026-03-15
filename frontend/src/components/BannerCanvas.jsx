import { useEffect, useRef } from 'react'

const W = 20, H = 40

/**
 * Renders a 20×40 banner from a pixels array.
 * pixels: (H, W, 3) nested array OR flat Float32Array (r,g,b interleaved)
 * displayWidth: CSS width in px
 */
export default function BannerCanvas({ pixels, displayWidth = 100, label, style }) {
  const ref = useRef(null)
  const displayHeight = Math.round(displayWidth * (H / W))

  useEffect(() => {
    if (!pixels || !ref.current) return
    const ctx = ref.current.getContext('2d')
    const img = ctx.createImageData(W, H)

    const isFlat = !(Array.isArray(pixels[0]))

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const idx = y * W + x
        let r, g, b
        if (isFlat) {
          r = pixels[idx * 3]; g = pixels[idx * 3 + 1]; b = pixels[idx * 3 + 2]
        } else {
          ;[r, g, b] = pixels[y][x]
        }
        img.data[idx * 4]     = Math.round(r)
        img.data[idx * 4 + 1] = Math.round(g)
        img.data[idx * 4 + 2] = Math.round(b)
        img.data[idx * 4 + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
  }, [pixels])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, ...style }}>
      {label && (
        <span style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {label}
        </span>
      )}
      <canvas
        ref={ref}
        width={W}
        height={H}
        style={{
          width: displayWidth,
          height: displayHeight,
          imageRendering: 'pixelated',
          borderRadius: 4,
          border: '1px solid var(--border)',
          background: '#fff',
        }}
      />
    </div>
  )
}
