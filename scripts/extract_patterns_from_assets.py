"""
Extract banner pattern masks from Minecraft PNG assets in frontend/public/banner-assets.
Uses UV region (0,0,20,40) for atlas layout; falls back to full image for single-pattern files.
Outputs patterns.json at project root and syncs to frontend/public.
Run from project root: python scripts/extract_patterns_from_assets.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "frontend" / "public" / "banner-assets"
JSON_PATH = ROOT / "patterns.json"
PUBLIC_PATH = ROOT / "frontend" / "public" / "patterns.json"

W, H = 20, 40

# Asset filename (stem) -> (id, display name)
ASSET_TO_PATTERN = {
    "base": ("base", "Solid color (base)"),
    "stripe_bottom": ("bs", "Bottom stripe"),
    "stripe_top": ("ts", "Top stripe"),
    "stripe_left": ("ls", "Left stripe"),
    "stripe_right": ("rs", "Right stripe"),
    "stripe_center": ("cs", "Center stripe (vertical)"),
    "stripe_middle": ("ms", "Middle stripe (horizontal)"),
    "stripe_downright": ("drs", "Down-right stripe"),
    "stripe_downleft": ("dls", "Down-left stripe"),
    "small_stripes": ("ss", "Small stripes (vertical)"),
    "cross": ("cr", "Saltire (diagonal cross)"),
    "straight_cross": ("sc", "Cross (square)"),
    "diagonal_left": ("ld", "Left diagonal half"),
    "diagonal_up_right": ("rd", "Right diagonal half"),
    "diagonal_up_left": ("lud", "Left of upside-down diagonal"),
    "diagonal_right": ("rud", "Right of upside-down diagonal"),
    "half_vertical": ("lh", "Left half"),
    "half_vertical_right": ("rh", "Right half"),
    "half_horizontal": ("th", "Top half"),
    "half_horizontal_bottom": ("bh", "Bottom half"),
    "square_bottom_left": ("bl", "Bottom-left corner"),
    "square_bottom_right": ("br", "Bottom-right corner"),
    "square_top_left": ("tl", "Top-left corner"),
    "square_top_right": ("tr", "Top-right corner"),
    "triangle_bottom": ("bt", "Bottom triangle"),
    "triangle_top": ("tt", "Top triangle"),
    "triangles_bottom": ("bts", "Bottom triangle sawtooth"),
    "triangles_top": ("tts", "Top triangle sawtooth"),
    "circle": ("mc", "Roundel (circle)"),
    "rhombus": ("mr", "Rhombus (diamond)"),
    "border": ("bo", "Border"),
    "curly_border": ("cbo", "Curly border"),
    "bricks": ("bri", "Bricks"),
    "gradient": ("gra", "Gradient (top→bottom)"),
    "gradient_up": ("gru", "Gradient (bottom→top)"),
    "skull": ("sku", "Skull"),
    "flower": ("flo", "Flower"),
    "creeper": ("cre", "Creeper face"),
    "piglin": ("pig", "Piglin snout"),
    "mojang": ("moj", "Mojang logo"),
    "globe": ("glb", "Globe"),
    "flow": ("flw", "Flow (spiral)"),
    "guster": ("gus", "Guster (Breeze)"),
}


# Patterns that use a value spectrum (0–1), not binary; use luminance not alpha
SPECTRUM_PATTERNS = {"gradient", "gradient_up"}


def extract_mask(img: Image.Image, *, binarize: bool = False, use_luminance: bool = False) -> np.ndarray:
    """
    Extract 20×40 mask from banner texture.
    Alpha for most; luminance for spectrum patterns (gradient).
    """
    arr = np.array(img)
    if arr.ndim == 2:
        data = arr.astype(np.float32) / 255.0
    elif arr.shape[2] >= 3:
        lum = (0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]).astype(np.float32) / 255.0
        alpha = arr[:, :, 3].astype(np.float32) / 255.0 if arr.shape[2] == 4 else np.ones_like(lum)
        data = lum if use_luminance else alpha
    else:
        data = np.array(img, dtype=np.float32) / 255.0

    h_src, w_src = data.shape

    # Crop front region; skip 1px top and left (atlas seam), same 20×40 size
    if w_src >= 21 and h_src >= 41:
        region = data[1:41, 1:21]
    elif w_src >= 20 and h_src >= 40:
        region = data[0:40, 0:20]
    else:
        region = data

    # Resize to 20×40
    if region.shape != (H, W):
        pil_region = Image.fromarray((np.clip(region * 255, 0, 255)).astype(np.uint8))
        pil_resized = pil_region.resize((W, H), Image.LANCZOS)
        region = np.array(pil_resized, dtype=np.float32) / 255.0

    if binarize:
        region = np.where(region >= 0.5, 1.0, 0.0).astype(np.float32)
    return np.clip(region, 0.0, 1.0).astype(np.float32)


def main():
    if not ASSETS_DIR.exists():
        print(f"Assets dir not found: {ASSETS_DIR}")
        return

    patterns = []
    for png_path in sorted(ASSETS_DIR.glob("*.png")):
        stem = png_path.stem
        if stem not in ASSET_TO_PATTERN:
            print(f"Skipping unknown asset: {stem}")
            continue
        pat_id, pat_name = ASSET_TO_PATTERN[stem]
        img = Image.open(png_path)
        img = img.convert("RGBA")  # ensure we have alpha
        mask = extract_mask(
            img,
            binarize=(stem in ("triangle_bottom", "triangle_top")),
            use_luminance=(stem in SPECTRUM_PATTERNS),
        )
        mask_flat = mask.flatten().tolist()
        patterns.append({"id": pat_id, "name": pat_name, "mask": mask_flat})
        print(f"  {stem} -> {pat_id}")

    out = {"w": W, "h": H, "patterns": patterns}
    JSON_PATH.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"\nWrote {JSON_PATH} ({len(patterns)} patterns)")

    PUBLIC_PATH.parent.mkdir(parents=True, exist_ok=True)
    PUBLIC_PATH.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"Synced to {PUBLIC_PATH}")


if __name__ == "__main__":
    main()
