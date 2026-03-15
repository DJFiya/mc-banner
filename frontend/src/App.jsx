import { useState, useRef, useCallback, useEffect } from 'react'
import BannerCanvas from './components/BannerCanvas.jsx'
import DiffCanvas from './components/DiffCanvas.jsx'
import LayerList from './components/LayerList.jsx'
import PixelArtCanvas, { createWhiteGrid } from './components/PixelArtCanvas.jsx'
import { DYE_PALETTE, DYE_RGBS, quantizeToDyeColors } from './constants/dyes.js'

const W = 20, H = 40

// Single source of truth: patterns loaded from /patterns.json
const patternsRef = { current: null }

const BASE_DYE_OPTIONS = [
  { id: '', label: 'White (default)' },
  ...DYE_PALETTE.slice(1).map((d) => ({ id: d.id, label: d.label })),
]

// Convert ImageData pixels (RGBA flat) to (H,W,3) nested array for DiffCanvas
function imageDataToNested(data) {
  const rows = []
  for (let y = 0; y < H; y++) {
    const row = []
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      row.push([data[i], data[i+1], data[i+2]])
    }
    rows.push(row)
  }
  return rows
}

// Convert (H,W,3) nested pixels to ImageData-like { data: Uint8ClampedArray } for worker
function nestedToImageData(nested) {
  const data = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const [r, g, b] = nested[y][x]
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255
    }
  }
  return { data }
}

export default function App() {
  const [file, setFile] = useState(null)
  const [sourceMode, setSourceMode] = useState('upload') // 'upload' | 'draw'
  const [maxLayers, setMaxLayers] = useState(6)
  const [baseDye, setBaseDye] = useState('') // '' or 'white' = start from white; other dye id = start from that color
  const [mode, setMode] = useState('backend') // 'backend' | 'worker'

  const [sourcePixels, setSourcePixels] = useState(null)   // (H,W,3) nested
  const [drawnPixels, setDrawnPixels] = useState(() => createWhiteGrid())
  const [livePixels, setLivePixels] = useState(null)        // flat Float32 or nested
  const [layers, setLayers] = useState(null)
  const [status, setStatus] = useState(null)                // null | 'running' | 'done' | 'error'
  const [statusMsg, setStatusMsg] = useState('')
  const [progress, setProgress] = useState(0)

  const workerRef = useRef(null)
  const dropRef = useRef(null)
  useEffect(() => {
    fetch('/patterns.json')
      .then((r) => r.json())
      .then((data) => { patternsRef.current = data })
      .catch(() => {})
  }, [])

  // ── drop zone ──────────────────────────────────────────────────────────────
  const handleFile = useCallback((f) => {
    if (!f || !f.type.startsWith('image/')) return
    setFile(f)
    setLayers(null)
    setLivePixels(null)
    setStatus(null)
    setStatusMsg('')

    // Preview resized source, quantized to 16 dye colors
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = W; c.height = H
      c.getContext('2d').drawImage(img, 0, 0, W, H)
      const data = c.getContext('2d').getImageData(0, 0, W, H)
      const nested = imageDataToNested(data.data)
      setSourcePixels(quantizeToDyeColors(nested, DYE_RGBS))
    }
    img.src = URL.createObjectURL(f)
  }, [])

  const onDrop = (e) => { e.preventDefault(); handleFile(e.dataTransfer.files[0]) }
  const onDragOver = (e) => e.preventDefault()

  // ── run via backend ────────────────────────────────────────────────────────
  const runBackend = async () => {
    if (!file) return
    setStatus('running'); setProgress(0); setLayers(null); setLivePixels(null)
    setStatusMsg('Sending to backend…')

    const form = new FormData()
    form.append('file', file)

    try {
      const params = new URLSearchParams({ max_layers: maxLayers })
      if (baseDye && baseDye !== 'white') params.set('base_dye', baseDye)
      const res = await fetch(`/api/optimize?${params}`, { method: 'POST', body: form })
      if (!res.ok) throw new Error(`Server error ${res.status}`)
      const data = await res.json()
      setSourcePixels(data.source_pixels)
      setLivePixels(data.final_pixels)
      setLayers(data.layers)
      setStatus('done')
      setStatusMsg(`Done — ${data.layers.length} layers`)
    } catch (err) {
      setStatus('error')
      setStatusMsg(`Backend error: ${err.message}. Try Worker mode.`)
    }
  }

  // ── run via Web Worker ─────────────────────────────────────────────────────
  const runWorker = () => {
    if (!file) return
    if (workerRef.current) workerRef.current.terminate()

    setStatus('running'); setProgress(0); setLayers(null); setLivePixels(null)
    setStatusMsg('Starting worker…')

    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = W; c.height = H
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0, W, H)
      const imageData = ctx.getImageData(0, 0, W, H)
      const nested = imageDataToNested(imageData.data)
      const quantized = quantizeToDyeColors(nested, DYE_RGBS)
      setSourcePixels(quantized)

      const worker = new Worker(new URL('./workers/optimizer.worker.js', import.meta.url), { type: 'module' })
      workerRef.current = worker

      worker.onmessage = (e) => {
        const { type, layer, total, error, canvas, layers: doneLayers, finalPixels, message } = e.data
        if (type === 'error') {
          setStatus('error')
          setStatusMsg(message || 'Worker error')
          worker.terminate()
        } else if (type === 'progress') {
          setProgress(Math.round((layer / total) * 100))
          setStatusMsg(`Layer ${layer}/${total} — error: ${error.toFixed(5)}`)
          setLivePixels(canvas) // flat array
        } else if (type === 'done') {
          setLayers(doneLayers)
          setLivePixels(finalPixels)
          setStatus('done')
          setStatusMsg(`Done — ${doneLayers.length} layers`)
          worker.terminate()
        }
      }
      worker.onerror = (e) => {
        setStatus('error'); setStatusMsg(`Worker error: ${e.message}`)
        worker.terminate()
      }

      const imageDataForWorker = nestedToImageData(quantized)
      worker.postMessage({
        imageData: imageDataForWorker,
        maxLayers,
        baseDye: baseDye && baseDye !== 'white' ? baseDye : null,
        patterns: patternsRef.current,
      })
    }
    img.src = URL.createObjectURL(file)
  }

  // Run optimization: from file (upload) or from drawn pixels (draw mode)
  const run = () => {
    if (sourceMode === 'draw') {
      runWorkerWithPixels(drawnPixels)
      return
    }
    mode === 'backend' ? runBackend() : runWorker()
  }

  const runWorkerWithPixels = (nestedPixels) => {
    if (workerRef.current) workerRef.current.terminate()
    setSourcePixels(nestedPixels)
    setStatus('running'); setProgress(0); setLayers(null); setLivePixels(null)
    setStatusMsg('Starting worker…')

    const imageData = nestedToImageData(nestedPixels)
    const worker = new Worker(new URL('./workers/optimizer.worker.js', import.meta.url), { type: 'module' })
    workerRef.current = worker

    worker.onmessage = (e) => {
      const { type, layer, total, error, canvas, layers: doneLayers, finalPixels, message } = e.data
      if (type === 'error') {
        setStatus('error')
        setStatusMsg(message || 'Worker error')
        worker.terminate()
      } else if (type === 'progress') {
        setProgress(Math.round((layer / total) * 100))
        setStatusMsg(`Layer ${layer}/${total} — error: ${error.toFixed(5)}`)
        setLivePixels(canvas)
      } else if (type === 'done') {
        setLayers(doneLayers)
        setLivePixels(finalPixels)
        setStatus('done')
        setStatusMsg(`Done — ${doneLayers.length} layers`)
        worker.terminate()
      }
    }
    worker.onerror = (e) => {
      setStatus('error'); setStatusMsg(`Worker error: ${e.message}`)
      worker.terminate()
    }
    worker.postMessage({
      imageData,
      maxLayers,
      baseDye: baseDye && baseDye !== 'white' ? baseDye : null,
      patterns: patternsRef.current,
    })
  }

  // ── render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: '100vh', padding: '2rem 1rem' }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 6 }}>
            Minecraft Banner Optimizer
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>
            Upload any image — get the closest banner using real patterns &amp; dye colors.
          </p>
        </div>

        {/* Source: Upload or Draw */}
        <div style={{ display: 'flex', gap: 6, marginBottom: '1rem' }}>
          {['upload', 'draw'].map(m => (
            <button
              key={m}
              onClick={() => setSourceMode(m)}
              style={{
                padding: '6px 14px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                border: '1px solid ' + (sourceMode === m ? 'var(--highlight)' : 'var(--border)'),
                background: sourceMode === m ? 'var(--surface2)' : 'transparent',
                color: sourceMode === m ? 'var(--text)' : 'var(--muted)',
                transition: 'all 0.12s',
              }}
            >
              {m === 'upload' ? '🖼️ Upload image' : '✏️ Draw pixel art'}
            </button>
          ))}
        </div>

        {sourceMode === 'upload' && (
          <div
            ref={dropRef}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onClick={() => document.getElementById('fileInput').click()}
            style={{
              border: '1.5px dashed var(--upload-border)',
              borderRadius: 12,
              padding: '2rem',
              textAlign: 'center',
              cursor: 'pointer',
              marginBottom: '1.5rem',
              transition: 'border-color 0.15s, background 0.15s',
              background: file ? 'var(--surface2)' : 'transparent',
            }}
          >
            <input
              id="fileInput"
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => handleFile(e.target.files[0])}
            />
            <div style={{ fontSize: 32, marginBottom: 8 }}>🖼️</div>
            <div style={{ color: file ? 'var(--highlight)' : 'var(--muted)', fontSize: 14 }}>
              {file ? file.name : 'Drop an image here or click to browse'}
            </div>
          </div>
        )}

        {sourceMode === 'draw' && (
          <div style={{ marginBottom: '1.5rem' }}>
            <PixelArtCanvas pixels={drawnPixels} onChange={setDrawnPixels} displayCellSize={10} />
          </div>
        )}

        {/* Controls */}
        <div style={{
          display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap',
          marginBottom: '1.5rem',
          background: 'var(--surface)', border: '1px solid var(--border)',
          borderRadius: 10, padding: '1rem 1.25rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
            <label style={{ fontSize: 13, color: 'var(--muted)', whiteSpace: 'nowrap' }}>Max layers</label>
            <input
              type="range" min={1} max={16} step={1} value={maxLayers}
              onChange={(e) => setMaxLayers(+e.target.value)}
              style={{ flex: 1, minWidth: 80 }}
            />
            <span style={{ fontSize: 14, fontWeight: 600, minWidth: 16 }}>{maxLayers}</span>
          </div>

          {maxLayers > 6 && (
            <div style={{
              flex: '1 1 100%',
              fontSize: 12,
              color: '#f59e0b',
              background: 'rgba(245,158,11,0.12)',
              border: '1px solid rgba(245,158,11,0.3)',
              borderRadius: 6,
              padding: '6px 10px',
              marginLeft: 0,
            }}>
              ⚠️ Beyond 6 layers you must apply patterns using <strong>commands</strong> — the Loom only supports up to 6 layers.
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={{ fontSize: 13, color: 'var(--muted)', whiteSpace: 'nowrap' }}>Base dye</label>
            <select
              value={baseDye}
              onChange={(e) => setBaseDye(e.target.value)}
              style={{
                fontSize: 13, padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border)',
                background: 'var(--surface2)', color: 'var(--text)', minWidth: 120,
              }}
            >
              {BASE_DYE_OPTIONS.map(({ id, label }) => (
                <option key={id || 'default'} value={id}>{label}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {['backend','worker'].map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                style={{
                  padding: '5px 12px', borderRadius: 6, fontSize: 12, cursor: 'pointer',
                  border: '1px solid ' + (mode === m ? 'var(--highlight)' : 'var(--border)'),
                  background: 'transparent',
                  color: mode === m ? 'var(--text)' : 'var(--muted)',
                  transition: 'all 0.12s',
                }}
              >
                {m === 'backend' ? '⚡ Backend (Python)' : '🧵 Worker (JS)'}
              </button>
            ))}
          </div>

          <button
            onClick={run}
            disabled={(sourceMode === 'upload' && !file) || status === 'running'}
            style={{
              padding: '8px 20px', borderRadius: 8, fontSize: 14, fontWeight: 600,
              cursor: (sourceMode === 'draw' || file) && status !== 'running' ? 'pointer' : 'not-allowed',
              border: '1px solid ' + ((sourceMode === 'draw' || file) && status !== 'running' ? 'var(--highlight)' : 'var(--border)'),
              background: 'transparent',
              color: (sourceMode === 'draw' || file) && status !== 'running' ? 'var(--text)' : 'var(--muted)',
              transition: 'opacity 0.12s',
            }}
          >
            {status === 'running' ? 'Running…' : 'Optimize'}
          </button>
        </div>

        {/* Progress bar */}
        {status === 'running' && (
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ height: 3, background: 'var(--surface2)', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${progress}%`, background: 'var(--highlight)', transition: 'width 0.2s' }} />
            </div>
            <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>{statusMsg}</p>
          </div>
        )}
        {status === 'error' && (
          <p style={{ fontSize: 13, color: '#f87171', marginBottom: '1rem' }}>{statusMsg}</p>
        )}

        {/* Canvases */}
        {(sourcePixels || livePixels) && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 16,
            marginBottom: '1.5rem',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 12,
            padding: '1.25rem',
          }}>
            {sourcePixels && <BannerCanvas pixels={sourcePixels} label="Original" displayWidth={120} />}
            {livePixels   && <BannerCanvas pixels={livePixels}  label="Approximation" displayWidth={120} />}
            {sourcePixels && livePixels && <DiffCanvas source={sourcePixels} approx={livePixels} label="Diff (×4)" displayWidth={120} />}
          </div>
        )}

        {/* Layer list */}
        {layers && <LayerList layers={layers} />}

        {/* Footer */}
        <p style={{ marginTop: '2rem', fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>
          Backend mode uses Python + NumPy (faster, better vectorization) •
          Worker mode runs entirely in your browser — no server needed
        </p>
      </div>
    </div>
  )
}
