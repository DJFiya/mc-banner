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

DYE_RGBS = np.array([DYE_COLORS[k] for k in DYE_COLORS], dtype=np.float32)

# Perceptual weights (luminance-based, for linear RGB) — same as optimizer scoring
_W = np.array([0.299, 0.587, 0.114], dtype=np.float32)


def _to_linear(arr: np.ndarray) -> np.ndarray:
    """sRGB uint8 or float [0,255] → linear float32 [0,1]."""
    v = np.asarray(arr, dtype=np.float32) / 255.0
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def quantize_to_dye_colors(target_rgb: np.ndarray) -> np.ndarray:
    """
    Map each pixel to the nearest Minecraft dye color using the same perceptual
    metric as the optimizer (linear RGB + luminance weights). This keeps
    quantization consistent with layer scoring.
    target_rgb: (H, W, 3) uint8. Returns (H, W, 3) uint8 with only dye colors.
    """
    h, w, _ = target_rgb.shape
    flat = target_rgb.reshape(-1, 3).astype(np.float32)  # (N, 3)
    lin_flat = _to_linear(flat)  # (N, 3)
    lin_dyes = _to_linear(DYE_RGBS)  # (16, 3)
    # Perceptual squared distance: (N, 16, 3) diff, then * _W, sum -> (N, 16)
    diff = lin_flat[:, np.newaxis, :] - lin_dyes[np.newaxis, :, :]  # (N, 16, 3)
    d2 = (diff ** 2) * _W[np.newaxis, np.newaxis, :]  # (N, 16, 3)
    d2 = d2.sum(axis=2)  # (N, 16)
    best = np.argmin(d2, axis=1)  # (N,)
    out = DYE_RGBS[best].astype(np.uint8)
    return out.reshape(h, w, 3)


def perceptual_mse_linear(a: np.ndarray, b: np.ndarray) -> float:
    """Perceptual MSE in linear RGB so brightness differences match human perception.
    a, b: (H,W,3) in [0,255] (sRGB). Converts to linear, then luminance-weighted MSE."""
    lin_a = _to_linear(a)
    lin_b = _to_linear(b)
    diff = lin_a - lin_b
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


BEAM_WIDTH = 6  # Keep top 6 layer sequences; more paths = better approximation

DYE_PRUNE_K = 6  # Per pattern: only try top K dyes by distance to mean target in mask region

def _score_candidates_linear(candidates: np.ndarray, target_linear: np.ndarray) -> np.ndarray:
    """candidates (n, H, W, 3) sRGB [0,255], target_linear (H, W, 3). Returns (n,) perceptual MSE in linear space."""
    lin = _to_linear(candidates)
    diff = lin - target_linear[np.newaxis]
    errs = (diff ** 2 * _W[np.newaxis, np.newaxis, np.newaxis, :]).mean(axis=(1, 2, 3))
    return errs


def _top_dye_indices_for_pattern(
    mask: np.ndarray,
    target_linear: np.ndarray,
    dye_colors_arr: np.ndarray,
    k: int = DYE_PRUNE_K,
) -> np.ndarray:
    """Return indices of top k dyes by perceptual distance to mask-weighted mean of target.
    Target is quantized to 16 dyes, so best choices are usually near the mean color in the mask region."""
    m = mask[:, :, np.newaxis]  # (H, W, 1)
    total = m.sum()
    if total < 1e-9:
        return np.arange(len(dye_colors_arr), dtype=np.int32)[:k]  # fallback: first k
    mean_linear = (target_linear * m).sum(axis=(0, 1)) / total  # (3,)
    lin_dyes = _to_linear(dye_colors_arr)  # (16, 3)
    diff = lin_dyes - mean_linear[np.newaxis, :]
    d2 = (diff ** 2 * _W[np.newaxis, :]).sum(axis=1)
    return np.argsort(d2)[:k]

def optimize(
    target_rgb: np.ndarray,
    max_layers: int = 6,
    base_dye: str | None = None,
    progress_cb=None,
) -> list[dict]:
    """
    Beam search over layer sequences for better approximation.
    Uses linear RGB for perceptual error.

    target_rgb: (H, W, 3) uint8 array
    max_layers: 1–16
    base_dye: optional Minecraft dye name to start from (e.g. "black", "red"). If None, start from white.
    progress_cb: optional callable(layer_idx, total, error) for progress reporting

    Returns list of dicts: [{pattern_id, pattern_name, dye, color_rgb, error_after}, ...]
    """
    target_srgb = target_rgb.astype(np.float32)
    target_linear = _to_linear(target_srgb)

    dye_items = list(DYE_COLORS.items())
    dye_colors_arr = np.array([v for _, v in dye_items], dtype=np.float32)

    # Optional base dye step: start from a solid banner color instead of white
    if base_dye is not None and base_dye in DYE_COLORS:
        base_color = np.array(DYE_COLORS[base_dye], dtype=np.float32)
        initial_canvas = np.broadcast_to(base_color[np.newaxis, np.newaxis, :], (H, W, 3)).copy()
        base_record = {
            "layer": 1,
            "pattern_id": "base",
            "pattern_name": "Solid color",
            "dye": base_dye,
            "color_rgb": list(DYE_COLORS[base_dye]),
            "error_after": round(float(perceptual_mse_linear(initial_canvas, target_linear)), 6),
        }
        beam = [(initial_canvas, [base_record], base_record["error_after"])]
        num_greedy_layers = max_layers - 1  # one layer already used for base
    else:
        white = np.full((H, W, 3), 255.0, dtype=np.float32)
        beam = [(white.copy(), [], np.inf)]
        num_greedy_layers = max_layers

    layer_offset = 2 if (base_dye is not None and base_dye in DYE_COLORS) else 1

    for layer_i in range(num_greedy_layers):
        candidates_for_beam = []

        for canvas, chosen, _ in beam:
            for pat in PATTERNS:
                mask = pat["mask"]
                m = mask[:, :, np.newaxis]
                # Dye pruning: only try top K dyes by distance to mean target in mask region
                d_indices = _top_dye_indices_for_pattern(mask, target_linear, dye_colors_arr)
                pruned_colors = dye_colors_arr[d_indices]
                base = canvas * (1.0 - m)
                next_canvases = base[np.newaxis] + pruned_colors[:, np.newaxis, np.newaxis, :] * m[np.newaxis]
                errs = _score_candidates_linear(next_canvases, target_linear)

                for i, d_idx in enumerate(d_indices):
                    err = float(errs[i])
                    dye_name = dye_items[d_idx][0]
                    record = {
                        "layer": layer_i + layer_offset,
                        "pattern_id": pat["id"],
                        "pattern_name": pat["name"],
                        "dye": dye_name,
                        "color_rgb": list(DYE_COLORS[dye_name]),
                        "error_after": round(err, 6),
                    }
                    candidates_for_beam.append((next_canvases[i].copy(), chosen + [record], err))

        # Keep top BEAM_WIDTH; deterministic tie-break by pattern_id, dye
        def _sort_key(x):
            c, recs, e = x
            last = recs[-1]
            return (round(e, 6), last["pattern_id"], last["dye"])
        candidates_for_beam.sort(key=_sort_key)
        beam = candidates_for_beam[:BEAM_WIDTH]

        best_err = beam[0][2]
        if progress_cb:
            progress_cb(layer_i + layer_offset, max_layers, best_err)

        if layer_i > 0 and abs(beam[0][1][-2]["error_after"] - best_err) < 1e-6:
            break

    best_canvas, chosen, best_err = beam[0]
    final_pixels = np.clip(best_canvas, 0, 255).astype(np.uint8).tolist()
    return {"layers": chosen, "final_pixels": final_pixels}
