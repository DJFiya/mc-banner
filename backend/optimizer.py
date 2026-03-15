"""
Greedy layer optimizer for Minecraft banner approximation.
Uses NumPy for fast vectorized scoring.
"""
import numpy as np
from patterns import PATTERNS, W, H

DYE_COLORS: dict[str, tuple[int, int, int]] = {
    "white":      (249, 255, 254),
    "orange":     (249, 128,  29),
    "magenta":    (199,  78, 189),
    "light_blue": ( 58, 179, 218),
    "yellow":     (254, 216,  61),
    "lime":       (128, 199,  31),
    "pink":       (243, 139, 170),
    "gray":       ( 71,  79,  82),
    "light_gray": (157, 157, 151),
    "cyan":       ( 22, 156, 156),
    "purple":     (137,  50, 184),
    "blue":       ( 60,  68, 170),
    "brown":      (131,  84,  50),
    "green":      ( 94, 124,  22),
    "red":        (176,  46,  38),
    "black":      ( 29,  29,  33),
}

# Perceptual weights (luminance-based)
_W = np.array([0.299, 0.587, 0.114], dtype=np.float32)

def _to_linear(arr: np.ndarray) -> np.ndarray:
    """sRGB uint8 → linear float32 [0,1]."""
    v = arr.astype(np.float32) / 255.0
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)

def perceptual_mse(a: np.ndarray, b: np.ndarray) -> float:
    """Mean squared perceptual error between two (H,W,3) float arrays [0,255]."""
    diff = (a - b) / 255.0
    weighted = (diff ** 2) * _W[np.newaxis, np.newaxis, :]
    return float(weighted.mean())

def render_layer(
    canvas: np.ndarray,
    mask: np.ndarray,
    color: tuple[int, int, int],
) -> np.ndarray:
    """
    Composite a pattern layer onto canvas.
    canvas: (H, W, 3) float32 [0,255]
    mask:   (H, W)    float32 [0,1]
    color:  (r, g, b) int [0,255]
    Returns new canvas (H, W, 3) float32.
    """
    m = mask[:, :, np.newaxis]  # (H,W,1)
    c = np.array(color, dtype=np.float32)[np.newaxis, np.newaxis, :]  # (1,1,3)
    return canvas * (1.0 - m) + c * m


def optimize(
    target_rgb: np.ndarray,
    max_layers: int = 6,
    progress_cb=None,
) -> list[dict]:
    """
    Greedy layer search.

    target_rgb: (H, W, 3) uint8 array
    max_layers: 1–6
    progress_cb: optional callable(layer_idx, total, error) for progress reporting

    Returns list of dicts: [{pattern_id, pattern_name, dye, color_rgb, error_after}, ...]
    """
    target = target_rgb.astype(np.float32)
    canvas = np.full((H, W, 3), 255.0, dtype=np.float32)

    dye_items = list(DYE_COLORS.items())
    # Prestack color arrays for vectorized scoring: (n_dyes, 3)
    dye_colors_arr = np.array([v for _, v in dye_items], dtype=np.float32)

    chosen = []

    for layer_i in range(max_layers):
        best_err = np.inf
        best_pat = None
        best_dye = None
        best_canvas = None

        for pat in PATTERNS:
            mask = pat["mask"]  # (H, W)
            m = mask[:, :, np.newaxis]  # (H, W, 1)

            # Vectorize over all dyes at once
            # new_canvas[d] = canvas*(1-m) + color[d]*m
            base = canvas * (1.0 - m)  # (H, W, 3)
            # (n_dyes, H, W, 3)
            candidates = base[np.newaxis] + dye_colors_arr[:, np.newaxis, np.newaxis, :] * m[np.newaxis]

            # Compute MSE for all dyes at once
            diffs = (candidates - target[np.newaxis]) / 255.0  # (n_dyes, H, W, 3)
            errs = (diffs ** 2 * _W[np.newaxis, np.newaxis, np.newaxis, :]).mean(axis=(1, 2, 3))  # (n_dyes,)

            best_d_idx = int(np.argmin(errs))
            err = float(errs[best_d_idx])

            if err < best_err:
                best_err = err
                best_pat = pat
                best_dye = dye_items[best_d_idx][0]
                best_canvas = candidates[best_d_idx]

        canvas = best_canvas
        record = {
            "layer": layer_i + 1,
            "pattern_id": best_pat["id"],
            "pattern_name": best_pat["name"],
            "dye": best_dye,
            "color_rgb": list(DYE_COLORS[best_dye]),
            "error_after": round(best_err, 6),
        }
        chosen.append(record)

        if progress_cb:
            progress_cb(layer_i + 1, max_layers, best_err)

        # Early stop if we used a solid base (no point adding more)
        if best_pat["id"] == "base" and layer_i == 0:
            pass  # solid base is valid — continue layering

        # Stop if error improvement is negligible
        if layer_i > 0 and abs(chosen[-2]["error_after"] - best_err) < 1e-6:
            break

    # Return final canvas pixels too
    final_pixels = np.clip(canvas, 0, 255).astype(np.uint8).tolist()
    return {"layers": chosen, "final_pixels": final_pixels}
