const DYE_LABELS = {
  white: 'White', orange: 'Orange', magenta: 'Magenta', light_blue: 'Light Blue',
  yellow: 'Yellow', lime: 'Lime', pink: 'Pink', gray: 'Gray',
  light_gray: 'Light Gray', cyan: 'Cyan', purple: 'Purple', blue: 'Blue',
  brown: 'Brown', green: 'Green', red: 'Red', black: 'Black',
}

export default function LayerList({ layers }) {
  if (!layers || layers.length === 0) return null

  // Same perceptual MSE scale as backend/worker (linear RGB). Error 0 = 100%, 0.08+ ≈ 0%
  const lastErr = Number(layers[layers.length - 1].error_after)
  const similarity = Math.max(0, Math.min(100, Math.round((1 - lastErr / 0.08) * 100)))

  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 12,
      padding: '1.25rem',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '1rem' }}>
        <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>
          Layer recipe
        </h2>
        <div style={{ display: 'flex', gap: 12 }}>
          <Stat value={layers.length} label="layers" />
          <Stat value={`${similarity}%`} label="similarity" accent />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {layers.map((l, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 10px',
              background: 'var(--surface2)',
              borderRadius: 8,
              fontSize: 13,
            }}
          >
            <span style={{ color: 'var(--muted)', minWidth: 18, textAlign: 'right' }}>{i + 1}.</span>
            <div
              style={{
                width: 16, height: 16, borderRadius: 3,
                background: `rgb(${l.color_rgb.join(',')})`,
                border: '1px solid rgba(255,255,255,0.15)',
                flexShrink: 0,
              }}
            />
            <span style={{ color: 'var(--text)', flex: 1 }}>{l.pattern_name}</span>
            <span style={{
              fontSize: 11,
              background: 'var(--surface)',
              color: 'var(--muted)',
              padding: '2px 8px',
              borderRadius: 20,
              border: '1px solid var(--border)',
            }}>
              {DYE_LABELS[l.dye] ?? l.dye}
            </span>
          </div>
        ))}
      </div>

      <p style={{ marginTop: '1rem', fontSize: 12, color: 'var(--muted)', lineHeight: 1.6 }}>
        {layers.length > 6 ? (
          <>Apply these layers in order. Beyond 6 layers you must use <strong style={{ color: '#f59e0b' }}>commands</strong> — the Loom only supports up to 6 layers.</>
        ) : (
          <>Apply these layers in order using a <strong style={{ color: 'var(--text)' }}>Loom</strong>. Start with the base color on a blank banner, then add each pattern layer with the specified dye.</>
        )}
      </p>
    </div>
  )
}

function Stat({ value, label, accent }) {
  return (
    <div style={{ textAlign: 'right' }}>
      <div style={{ fontSize: 20, fontWeight: 600, color: accent ? 'var(--highlight)' : 'var(--text)' }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--muted)' }}>{label}</div>
    </div>
  )
}
