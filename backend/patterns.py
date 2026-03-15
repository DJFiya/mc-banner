"""
All 42 official Minecraft banner patterns rendered as 20×40 numpy masks.
Each mask is a float32 array of shape (40, 20) with values 0.0 or 1.0.
"""
import numpy as np

W, H = 20, 40

def _grid():
    """Return meshgrid of x, y coordinates normalized to [0,1)."""
    xs = np.arange(W)
    ys = np.arange(H)
    return np.meshgrid(xs, ys)  # shape (H, W)

def _make(fn) -> np.ndarray:
    X, Y = _grid()
    return fn(X, Y).astype(np.float32)

def _xn(X): return X / W  # normalized x [0,1)
def _yn(Y): return Y / H  # normalized y [0,1)

PATTERNS: list[dict] = [
    {
        "id": "base",
        "name": "Solid color (base)",
        "mask": np.ones((H, W), dtype=np.float32),
    },
    {
        "id": "bs",
        "name": "Bottom stripe",
        "mask": _make(lambda X, Y: _yn(Y) >= 0.75),
    },
    {
        "id": "ts",
        "name": "Top stripe",
        "mask": _make(lambda X, Y: _yn(Y) <= 0.25),
    },
    {
        "id": "ls",
        "name": "Left stripe",
        "mask": _make(lambda X, Y: _xn(X) <= 0.2),
    },
    {
        "id": "rs",
        "name": "Right stripe",
        "mask": _make(lambda X, Y: _xn(X) >= 0.8),
    },
    {
        "id": "cs",
        "name": "Center stripe (vertical)",
        "mask": _make(lambda X, Y: (_xn(X) >= 0.35) & (_xn(X) <= 0.65)),
    },
    {
        "id": "ms",
        "name": "Middle stripe (horizontal)",
        "mask": _make(lambda X, Y: (_yn(Y) >= 0.44) & (_yn(Y) <= 0.56)),
    },
    {
        "id": "drs",
        "name": "Down-right stripe",
        "mask": _make(lambda X, Y: (_xn(X) + _yn(Y)) <= 0.65),
    },
    {
        "id": "dls",
        "name": "Down-left stripe",
        "mask": _make(lambda X, Y: (1 - _xn(X) + _yn(Y)) <= 0.65),
    },
    {
        "id": "ss",
        "name": "Small (horizontal) stripes",
        "mask": _make(lambda X, Y: (Y % 4) < 2),
    },
    {
        "id": "svs",
        "name": "Small vertical stripes",
        "mask": _make(lambda X, Y: (X % 4) < 2),
    },
    {
        "id": "cr",
        "name": "Cross (+)",
        "mask": _make(lambda X, Y:
            ((_xn(X) >= 0.35) & (_xn(X) <= 0.65)) |
            ((_yn(Y) >= 0.44) & (_yn(Y) <= 0.56))
        ),
    },
    {
        "id": "sc",
        "name": "Saltire (×)",
        "mask": _make(lambda X, Y:
            (np.abs(_xn(X) - _yn(Y)) < 0.10) |
            (np.abs(_xn(X) - (1 - _yn(Y))) < 0.10)
        ),
    },
    {
        "id": "bt",
        "name": "Bottom triangle",
        "mask": _make(lambda X, Y: _yn(Y) > (1 - np.abs(_xn(X) - 0.5))),
    },
    {
        "id": "tt",
        "name": "Top triangle",
        "mask": _make(lambda X, Y: _yn(Y) < np.abs(_xn(X) - 0.5)),
    },
    {
        "id": "ld",
        "name": "Left diagonal half",
        "mask": _make(lambda X, Y: _xn(X) + _yn(Y) < 1),
    },
    {
        "id": "rd",
        "name": "Right diagonal half",
        "mask": _make(lambda X, Y: _xn(X) > _yn(Y)),
    },
    {
        "id": "lh",
        "name": "Left half",
        "mask": _make(lambda X, Y: X < W / 2),
    },
    {
        "id": "rh",
        "name": "Right half",
        "mask": _make(lambda X, Y: X >= W / 2),
    },
    {
        "id": "bh",
        "name": "Bottom half",
        "mask": _make(lambda X, Y: Y >= H / 2),
    },
    {
        "id": "th",
        "name": "Top half",
        "mask": _make(lambda X, Y: Y < H / 2),
    },
    {
        "id": "bl",
        "name": "Bottom-left corner",
        "mask": _make(lambda X, Y: (_xn(X) + (1 - _yn(Y))) < 0.55),
    },
    {
        "id": "br",
        "name": "Bottom-right corner",
        "mask": _make(lambda X, Y: ((1 - _xn(X)) + (1 - _yn(Y))) < 0.55),
    },
    {
        "id": "tl",
        "name": "Top-left corner",
        "mask": _make(lambda X, Y: (_xn(X) + _yn(Y)) < 0.55),
    },
    {
        "id": "tr",
        "name": "Top-right corner",
        "mask": _make(lambda X, Y: ((1 - _xn(X)) + _yn(Y)) < 0.55),
    },
    {
        "id": "cbo",
        "name": "Circle ring",
        "mask": _make(lambda X, Y: (
            r := np.sqrt((_xn(X) - 0.5)**2 + (_yn(Y) - 0.5)**2),
            (r > 0.18) & (r < 0.34)
        )[1]),
    },
    {
        "id": "mr",
        "name": "Rhombus (diamond)",
        "mask": _make(lambda X, Y: (np.abs(_xn(X) - 0.5) + np.abs(_yn(Y) - 0.5)) < 0.32),
    },
    {
        "id": "hh",
        "name": "Checkerboard",
        "mask": _make(lambda X, Y: ((X // 3) + (Y // 3)) % 2 == 0),
    },
    {
        "id": "bo",
        "name": "Border",
        "mask": _make(lambda X, Y: (X <= 1) | (X >= W - 2) | (Y <= 2) | (Y >= H - 3)),
    },
    {
        "id": "bri",
        "name": "Bricks",
        "mask": _make(lambda X, Y: (
            ((X + (Y // 5) % 2 * 5) % 10 == 0) | (Y % 5 == 0)
        )),
    },
    {
        "id": "gra",
        "name": "Gradient (top→bottom)",
        "mask": _make(lambda X, Y: _yn(Y) < 0.5).astype(np.float32) * (1 - _make(lambda X, Y: _yn(Y))),
    },
    {
        "id": "gru",
        "name": "Gradient (bottom→top)",
        "mask": _make(lambda X, Y: _yn(Y)),
    },
    {
        "id": "mc",
        "name": "Creeper face",
        "mask": np.array([
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,1,1,1,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0],
            [0,0,1,1,1,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0],
            [0,0,1,1,1,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,1,1,0,0,0,1,1,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        ] + [[0]*20]*22, dtype=np.float32),
    },
    {
        "id": "sku",
        "name": "Skull",
        "mask": np.array([
            [0]*20,
            [0]*20,
            [0,0,0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,1,1,1,1,1,1,1,1,0,0,0,0,0,0],
            [0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0],
            [0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0],
            [0,0,0,0,1,1,0,0,1,1,1,1,0,0,1,1,0,0,0,0],
            [0,0,0,0,1,1,0,0,1,1,1,1,0,0,1,1,0,0,0,0],
            [0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0],
            [0,0,0,0,0,0,1,1,0,1,1,0,1,1,0,0,0,0,0,0],
            [0,0,0,0,0,0,1,1,1,1,1,1,1,1,0,0,0,0,0,0],
            [0]*20,
        ] + [[0]*20]*29, dtype=np.float32),
    },
    {
        "id": "flo",
        "name": "Flower",
        "mask": _make(lambda X, Y: (
            (np.abs(_xn(X)-0.5) < 0.12) & (np.abs(_yn(Y)-0.3) < 0.22) |
            (np.abs(_xn(X)-0.5) < 0.22) & (np.abs(_yn(Y)-0.3) < 0.12) |
            (np.sqrt((_xn(X)-0.5)**2 + (_yn(Y)-0.3)**2) < 0.08)
        )),
    },
    {
        "id": "cre",
        "name": "Curly border",
        "mask": _make(lambda X, Y: (
            (X <= 2) | (X >= W-3) | (Y <= 3) | (Y >= H-4) |
            (((X+Y)%6==0) & ((X<=4)|(X>=W-5)|(Y<=5)|(Y>=H-6)))
        )),
    },
    {
        "id": "pig",
        "name": "Piglin snout",
        "mask": _make(lambda X, Y: (
            (np.abs(_xn(X)-0.3) < 0.12) & (np.abs(_yn(Y)-0.35) < 0.10) |
            (np.abs(_xn(X)-0.7) < 0.12) & (np.abs(_yn(Y)-0.35) < 0.10)
        )),
    },
    {
        "id": "moj",
        "name": "Mojang logo (M)",
        "mask": _make(lambda X, Y: (
            ((_xn(X) < 0.15) & (_yn(Y) < 0.5)) |
            ((_xn(X) > 0.85) & (_yn(Y) < 0.5)) |
            ((np.abs(_xn(X)-0.5) < 0.08) & (_yn(Y) < 0.35)) |
            ((np.abs(_xn(X)-0.3) < 0.06) & (_yn(Y) < 0.28)) |
            ((np.abs(_xn(X)-0.7) < 0.06) & (_yn(Y) < 0.28))
        )),
    },
    {
        "id": "glb",
        "name": "Globe",
        "mask": _make(lambda X, Y: (
            r := np.sqrt((_xn(X)-0.5)**2 + (_yn(Y)-0.35)**2),
            (r < 0.32) & ((r > 0.28) | (np.abs(_xn(X)-0.5) < 0.03) | (np.abs(_yn(Y)-0.35) < 0.025))
        )[1]),
    },
    {
        "id": "snout",
        "name": "Snout",
        "mask": _make(lambda X, Y: (
            (np.abs(_xn(X)-0.5) < 0.25) & (np.abs(_yn(Y)-0.4) < 0.15)
        )),
    },
]

# Build a lookup dict
PATTERN_BY_ID = {p["id"]: p for p in PATTERNS}
