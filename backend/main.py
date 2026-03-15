from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image
import numpy as np
import io

from optimizer import optimize, DYE_COLORS
from patterns import PATTERNS, W, H

app = FastAPI(title="Minecraft Banner Optimizer API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"status": "ok", "message": "Minecraft Banner Optimizer API"}


@app.get("/patterns")
def list_patterns():
    """Return all available patterns (id + name, no pixel data)."""
    return [{"id": p["id"], "name": p["name"]} for p in PATTERNS]


@app.get("/dyes")
def list_dyes():
    """Return all dye colors."""
    return [{"id": k, "color_rgb": list(v)} for k, v in DYE_COLORS.items()]


@app.post("/optimize")
async def optimize_banner(
    file: UploadFile = File(...),
    max_layers: int = 6,
):
    """
    Accept an image upload, resize to 20×40, run greedy optimization.
    Returns layer list + final pixel grid.
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    max_layers = max(1, min(6, max_layers))

    try:
        data = await file.read()
        img = Image.open(io.BytesIO(data)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Could not decode image")

    # Resize to banner resolution
    img_small = img.resize((W, H), Image.LANCZOS)
    target_rgb = np.array(img_small, dtype=np.uint8)

    # Also return the resized source pixels for the frontend preview
    source_pixels = target_rgb.tolist()

    result = optimize(target_rgb, max_layers=max_layers)

    return JSONResponse({
        "source_pixels": source_pixels,   # (H, W, 3) list of lists
        "final_pixels":  result["final_pixels"],
        "layers":        result["layers"],
        "width":  W,
        "height": H,
    })
