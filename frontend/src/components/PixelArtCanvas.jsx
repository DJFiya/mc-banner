import { useState, useCallback, useRef, useEffect } from 'react'

const W = 20, H = 40

function createWhiteGrid() {
  const grid = []
  for (let y = 0; y < H; y++) {
    const row = []
    for (let x = 0; x < W; x++) row.push([255, 255, 255])
    grid.push(row)
  }
  return grid
}

/**
 * Deep-clone (H,W,3) pixel grid.
 */
function clonePixels(pixels) {
  return pixels.map(row => row.map(([r, g, b]) => [r, g, b]))
}

/**
 * 20×40 pixel-art canvas. Draw by clicking/dragging.
 * pixels: (H,W,3) nested array; onChange(newPixels) when grid changes.
 */
export default function PixelArtCanvas({ pixels, onChange, displayCellSize = 10 }) {
  const [color, setColor] = useState('#000000')
  const [isDrawing, setIsDrawing] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const gridRef = useRef(null)
  const pickerRef = useRef(null)

  useEffect(() => {
    if (!pickerOpen) return
    const close = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) setPickerOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [pickerOpen])

  const getCell = useCallback((e) => {
    const el = gridRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * W)
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * H)
    if (x >= 0 && x < W && y >= 0 && y < H) return { x, y }
    return null
  }, [])

  const drawAt = useCallback((x, y) => {
    const hex = color.replace('#', '')
    const r = parseInt(hex.slice(0, 2), 16)
    const g = parseInt(hex.slice(2, 4), 16)
    const b = parseInt(hex.slice(4, 6), 16)
    const next = clonePixels(pixels)
    next[y][x] = [r, g, b]
    onChange(next)
  }, [color, pixels, onChange])

  const handlePointerDown = useCallback((e) => {
    e.preventDefault()
    const cell = getCell(e)
    if (cell) {
      setIsDrawing(true)
      drawAt(cell.x, cell.y)
    }
  }, [getCell, drawAt])

  const handlePointerMove = useCallback((e) => {
    if (!isDrawing) return
    const cell = getCell(e)
    if (cell) drawAt(cell.x, cell.y)
  }, [isDrawing, getCell, drawAt])

  const handlePointerUp = useCallback(() => setIsDrawing(false), [])
  const handlePointerLeave = useCallback(() => setIsDrawing(false), [])

  const handleClear = useCallback(() => onChange(createWhiteGrid()), [onChange])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <span style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        Draw (20×40)
      </span>
      <div
        ref={gridRef}
        role="img"
        aria-label="Pixel art canvas 20 by 40"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerUp}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${W}, ${displayCellSize}px)`,
          gridTemplateRows: `repeat(${H}, ${displayCellSize}px)`,
          border: '1px solid var(--border)',
          borderRadius: 4,
          background: '#fff',
          cursor: 'crosshair',
          touchAction: 'none',
        }}
      >
        {pixels.map((row, y) =>
          row.map(([r, g, b], x) => (
            <div
              key={`${y}-${x}`}
              style={{
                width: displayCellSize,
                height: displayCellSize,
                background: `rgb(${r},${g},${b})`,
                border: '0.5px solid var(--border)',
              }}
            />
          ))
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', position: 'relative' }}>
        <div ref={pickerRef} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setPickerOpen((o) => !o)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 10px',
              borderRadius: 8,
              fontSize: 13,
              color: 'var(--muted)',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              cursor: 'pointer',
            }}
          >
            <span
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                background: color,
                border: '1px solid var(--border)',
                flexShrink: 0,
              }}
            />
            Color
          </button>
          {pickerOpen && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: '100%',
                marginTop: 6,
                padding: 12,
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                zIndex: 10,
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                Pick color
              </div>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                style={{
                  display: 'block',
                  width: '100%',
                  minWidth: 160,
                  height: 36,
                  padding: 2,
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  cursor: 'pointer',
                  background: 'var(--surface2)',
                }}
              />
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={handleClear}
          style={{ padding: '5px 12px', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}
        >
          Clear
        </button>
      </div>
    </div>
  )
}

export { W as PIXEL_ART_WIDTH, H as PIXEL_ART_HEIGHT, createWhiteGrid }
