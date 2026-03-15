import { useEffect, useRef } from 'react'

const W = 20, H = 40

/**
 * Shows the amplified pixel-diff between source and approximation.
 */
export default function DiffCanvas({ source, approx, displayWidth = 100, label }) {
  const ref = useRef(null)
  const displayHeight = Math.round(displayWidth * (H / W))

  useEffect(() => {
    if (!source || !approx || !ref.current) return
    const ctx = ref.current.getContext('2d')
    const img = ctx.createImageData(W, H)

    const isFlat = !(Array.isArray(approx[0]))

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const idx = y * W + x
        let ar, ag, ab
        if (isFlat) {
          ar = approx[idx*3]; ag = approx[idx*3+1]; ab = approx[idx*3+2]
        } else {
          ;[ar, ag, ab] = approx[y][x]
        }
        const [sr, sg, sb] = source[y][x]
        img.data[idx*4]     = Math.min(255, Math.abs(ar - sr) * 4)
        img.data[idx*4+1]   = Math.min(255, Math.abs(ag - sg) * 4)
        img.data[idx*4+2]   = Math.min(255, Math.abs(ab - sb) * 4)
        img.data[idx*4+3]   = 255
      }
    }
    ctx.putImageData(img, 0, 0)
  }, [source, approx])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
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
          background: '#000',
        }}
      />
    </div>
  )
}
