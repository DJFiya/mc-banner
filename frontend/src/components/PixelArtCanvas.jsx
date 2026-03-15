import { useState, useCallback, useRef } from 'react'
import { DYE_PALETTE, WHITE_DYE_RGB } from '../constants/dyes.js'

const W = 20, H = 40

function createWhiteGrid() {
  const grid = []
  for (let y = 0; y < H; y++) {
    const row = []
    for (let x = 0; x < W; x++) row.push([...WHITE_DYE_RGB])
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

/** Compare two [r,g,b] colors. */
function sameColor(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
}

/**
 * Iterative flood fill (4-connected). Replaces all pixels matching targetColor with fillColor.
 */
function floodFill(pixels, startX, startY, fillColor) {
  const target = pixels[startY][startX]
  if (sameColor(target, fillColor)) return pixels
  const next = clonePixels(pixels)
  const stack = [[startX, startY]]
  const seen = new Set()
  seen.add(`${startX},${startY}`)
  while (stack.length) {
    const [x, y] = stack.pop()
    next[y][x] = [...fillColor]
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx
      const ny = y + dy
      const key = `${nx},${ny}`
      if (nx >= 0 && nx < W && ny >= 0 && ny < H && !seen.has(key) && sameColor(pixels[ny][nx], target)) {
        seen.add(key)
        stack.push([nx, ny])
      }
    }
  }
  return next
}

/**
 * Return list of {x,y} cells for brush at center (cx, cy).
 * size: radius in "cells" (1 = 1x1, 2 = 3x3, etc.)
 * type: 'circle' | 'square' | 'soft' (soft = circle with no falloff for pixel art, same as circle)
 */
function getBrushCells(cx, cy, size, type) {
  const cells = []
  const r = Math.max(0, size - 1) // radius in cells: size 1 -> 0, size 2 -> 1, etc.
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx
      const y = cy + dy
      if (x < 0 || x >= W || y < 0 || y >= H) continue
      if (type === 'square') {
        cells.push({ x, y })
      } else {
        // circle or soft: inside Manhattan or Euclidean radius
        const inCircle = dx * dx + dy * dy <= r * r
        if (inCircle) cells.push({ x, y })
      }
    }
  }
  return cells
}

/**
 * 20×40 pixel-art canvas. Draw by clicking/dragging.
 * pixels: (H,W,3) nested array; onChange(newPixels) when grid changes.
 */
const TOOLS = [
  { id: 'pencil', label: 'Pencil', icon: '✏️' },
  { id: 'brush', label: 'Brush', icon: '🖌️' },
  { id: 'fill', label: 'Fill', icon: '🪣' },
]
const BRUSH_TYPES = [
  { id: 'circle', label: 'Circle' },
  { id: 'square', label: 'Square' },
]

export default function PixelArtCanvas({ pixels, onChange, displayCellSize = 10 }) {
  const [selectedRgb, setSelectedRgb] = useState(() => [...DYE_PALETTE[15].rgb]) // black
  const [colorModalOpen, setColorModalOpen] = useState(false)
  const [tool, setTool] = useState('pencil')
  const [brushSize, setBrushSize] = useState(2)
  const [brushType, setBrushType] = useState('circle')
  const [isDrawing, setIsDrawing] = useState(false)
  const gridRef = useRef(null)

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
    const [r, g, b] = selectedRgb
    const next = clonePixels(pixels)
    if (tool === 'brush' && brushSize > 1) {
      const cells = getBrushCells(x, y, brushSize, brushType)
      cells.forEach(({ x: cx, y: cy }) => { next[cy][cx] = [r, g, b] })
    } else {
      next[y][x] = [r, g, b]
    }
    onChange(next)
  }, [selectedRgb, pixels, onChange, tool, brushSize, brushType])

  const fillAt = useCallback((x, y) => {
    const fillColor = [...selectedRgb]
    const next = floodFill(pixels, x, y, fillColor)
    onChange(next)
  }, [selectedRgb, pixels, onChange])

  const handlePointerDown = useCallback((e) => {
    e.preventDefault()
    const cell = getCell(e)
    if (!cell) return
    if (tool === 'fill') {
      fillAt(cell.x, cell.y)
      return
    }
    setIsDrawing(true)
    drawAt(cell.x, cell.y)
  }, [getCell, tool, drawAt, fillAt])

  const handlePointerMove = useCallback((e) => {
    if (!isDrawing || tool === 'fill') return
    const cell = getCell(e)
    if (cell) drawAt(cell.x, cell.y)
  }, [isDrawing, tool, getCell, drawAt])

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
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        {/* Tool selection */}
        <div style={{ display: 'flex', gap: 4 }}>
          {TOOLS.map(({ id, label, icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              title={label}
              style={{
                padding: '6px 10px',
                borderRadius: 8,
                fontSize: 13,
                cursor: 'pointer',
                border: '1px solid ' + (tool === id ? 'var(--highlight)' : 'var(--border)'),
                background: tool === id ? 'var(--surface2)' : 'var(--surface)',
                color: tool === id ? 'var(--text)' : 'var(--muted)',
              }}
            >
              {icon}
            </button>
          ))}
        </div>
        {/* Brush options (when Brush selected) */}
        {tool === 'brush' && (
          <>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--muted)' }}>
              Size
              <input
                type="range"
                min={1}
                max={5}
                value={brushSize}
                onChange={(e) => setBrushSize(+e.target.value)}
                style={{ width: 60 }}
              />
              <span style={{ minWidth: 14, fontWeight: 600 }}>{brushSize}</span>
            </label>
            <div style={{ display: 'flex', gap: 4 }}>
              {BRUSH_TYPES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBrushType(id)}
                  style={{
                    padding: '4px 8px',
                    borderRadius: 6,
                    fontSize: 11,
                    cursor: 'pointer',
                    border: '1px solid ' + (brushType === id ? 'var(--highlight)' : 'var(--border)'),
                    background: brushType === id ? 'var(--surface2)' : 'transparent',
                    color: brushType === id ? 'var(--text)' : 'var(--muted)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setColorModalOpen((o) => !o)}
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
                background: `rgb(${selectedRgb[0]},${selectedRgb[1]},${selectedRgb[2]})`,
                border: '1px solid var(--border)',
                flexShrink: 0,
              }}
            />
            Color
          </button>
          {colorModalOpen && (
            <>
              <div
                role="presentation"
                style={{
                  position: 'fixed',
                  inset: 0,
                  zIndex: 1000,
                  background: 'rgba(0,0,0,0.4)',
                }}
                onClick={() => setColorModalOpen(false)}
              />
              <div
                style={{
                  position: 'fixed',
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  zIndex: 1001,
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: 16,
                  boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
                }}
                role="dialog"
                aria-label="Pick dye color"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>Dye color</span>
                  <button
                    type="button"
                    onClick={() => setColorModalOpen(false)}
                    style={{
                      padding: 4,
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--muted)',
                      cursor: 'pointer',
                      fontSize: 18,
                      lineHeight: 1,
                    }}
                    aria-label="Close"
                  >
                    ×
                  </button>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: 8,
                  }}
                >
                  {DYE_PALETTE.map((d) => {
                    const isSelected =
                      selectedRgb[0] === d.rgb[0] && selectedRgb[1] === d.rgb[1] && selectedRgb[2] === d.rgb[2]
                    return (
                      <button
                        key={d.id}
                        type="button"
                        title={d.label}
                        onClick={() => {
                          setSelectedRgb([...d.rgb])
                          setColorModalOpen(false)
                        }}
                        style={{
                          width: 48,
                          height: 48,
                          padding: 0,
                          borderRadius: 8,
                          border: `2px solid ${isSelected ? 'var(--highlight)' : 'var(--border)'}`,
                          background: `rgb(${d.rgb[0]},${d.rgb[1]},${d.rgb[2]})`,
                          cursor: 'pointer',
                          boxSizing: 'border-box',
                        }}
                      />
                    )
                  })}
                </div>
              </div>
            </>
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
