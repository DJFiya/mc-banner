import logging
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image
import numpy as np
import io

from optimizer import optimize, DYE_COLORS, quantize_to_dye_colors
from patterns import PATTERNS, W, H

logger = logging.getLogger("uvicorn.error")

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
    file: UploadFile = File(..., description="Image file to approximate as a banner"),
    max_layers: int = 6,
    base_dye: str | None = None,
):
    """
    Accept an image upload, resize to 20×40, run greedy optimization.
    Optional base_dye: start from this Minecraft dye (e.g. black, red) instead of white.
    Returns layer list + final pixel grid.
    """
    logger.info("optimize: filename=%s content_type=%s", getattr(file, "filename", None), getattr(file, "content_type", None))

    if file.content_type is not None and not file.content_type.startswith("image/"):
        logger.warning("optimize: 400 File must be an image (content_type=%s)", file.content_type)
        raise HTTPException(status_code=400, detail="File must be an image")

    max_layers = max(1, min(16, max_layers))

    try:
        data = await file.read()
    except Exception as e:
        logger.warning("optimize: 400 Could not read file: %s", e)
        raise HTTPException(status_code=400, detail="Could not read file")
    if not data:
        logger.warning("optimize: 400 Empty file (filename=%s)", getattr(file, "filename", None))
        raise HTTPException(status_code=400, detail="Empty file - ensure you're sending a file in the 'file' form field")
    try:
        img = Image.open(io.BytesIO(data)).convert("RGB")
    except Exception as e:
        logger.warning("optimize: 400 Could not decode image: %s", e)
        raise HTTPException(status_code=400, detail="Could not decode image")

    # Resize to banner resolution, then quantize to the 16 dye colors
    img_small = img.resize((W, H), Image.LANCZOS)
    target_rgb = np.array(img_small, dtype=np.uint8)
    target_rgb = quantize_to_dye_colors(target_rgb)

    source_pixels = target_rgb.tolist()
    result = optimize(target_rgb, max_layers=max_layers, base_dye=base_dye or None)

    return JSONResponse({
        "source_pixels": source_pixels,   # (H, W, 3) list of lists
        "final_pixels":  result["final_pixels"],
        "layers":        result["layers"],
        "width":  W,
        "height": H,
    })
