/**
 * Minecraft dye palette (post-17w06a). Single source of truth for frontend.
 * Must match backend optimizer.DYE_COLORS and optimizer.worker.js DYE_COLORS.
 */
export const DYE_PALETTE = [
  { id: 'white', label: 'White', rgb: [249, 255, 254] },
  { id: 'orange', label: 'Orange', rgb: [249, 128, 29] },
  { id: 'magenta', label: 'Magenta', rgb: [199, 78, 189] },
  { id: 'light_blue', label: 'Light Blue', rgb: [58, 179, 218] },
  { id: 'yellow', label: 'Yellow', rgb: [254, 216, 61] },
  { id: 'lime', label: 'Lime', rgb: [128, 199, 31] },
  { id: 'pink', label: 'Pink', rgb: [243, 139, 170] },
  { id: 'gray', label: 'Gray', rgb: [71, 79, 82] },
  { id: 'light_gray', label: 'Light Gray', rgb: [157, 157, 151] },
  { id: 'cyan', label: 'Cyan', rgb: [22, 156, 156] },
  { id: 'purple', label: 'Purple', rgb: [137, 50, 184] },
  { id: 'blue', label: 'Blue', rgb: [60, 68, 170] },
  { id: 'brown', label: 'Brown', rgb: [131, 84, 50] },
  { id: 'green', label: 'Green', rgb: [94, 124, 22] },
  { id: 'red', label: 'Red', rgb: [176, 46, 38] },
  { id: 'black', label: 'Black', rgb: [29, 29, 33] },
]

export const WHITE_DYE_RGB = DYE_PALETTE[0].rgb

/** All dye RGBs in same order, for quantization. */
export const DYE_RGBS = DYE_PALETTE.map((d) => d.rgb)

// Luminance weights for perceptual distance (same as optimizer)
const W_R = 0.299, W_G = 0.587, W_B = 0.114

/** sRGB [0,255] → linear [0,1] (same as optimizer.worker toLinear). */
function toLinear(v) {
  v = v / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

/**
 * Perceptual squared distance between one pixel and one dye in linear RGB.
 * Matches the metric used by the optimizer so "nearest dye" is consistent.
 */
function perceptualD2(r, g, b, dr, dg, db) {
  const lr = toLinear(r) - toLinear(dr)
  const lg = toLinear(g) - toLinear(dg)
  const lb = toLinear(b) - toLinear(db)
  return W_R * lr * lr + W_G * lg * lg + W_B * lb * lb
}

/**
 * Quantize (H,W,3) nested pixel array to nearest Minecraft dye colors
 * using perceptual distance (linear RGB + luminance weights), matching the optimizer.
 * @param {number[][][]} nested - rows of [r,g,b] per pixel
 * @param {number[][]} dyeRgbs - list of [r,g,b] (e.g. DYE_RGBS)
 * @returns {number[][][]} new nested array with only dye colors
 */
export function quantizeToDyeColors(nested, dyeRgbs = DYE_RGBS) {
  return nested.map((row) =>
    row.map(([r, g, b]) => {
      let best = 0
      let bestD2 = Infinity
      for (let i = 0; i < dyeRgbs.length; i++) {
        const [dr, dg, db] = dyeRgbs[i]
        const d2 = perceptualD2(r, g, b, dr, dg, db)
        if (d2 < bestD2) {
          bestD2 = d2
          best = i
        }
      }
      return [...dyeRgbs[best]]
    })
  )
}
