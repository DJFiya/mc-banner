"""
Load banner patterns from the single source of truth: patterns.json (project root).
"""
import json
from pathlib import Path

import numpy as np

# patterns.json lives at project root (parent of backend)
_ROOT = Path(__file__).resolve().parent.parent
_JSON_PATH = _ROOT / "patterns.json"


def _load():
    data = json.loads(_JSON_PATH.read_text(encoding="utf-8"))
    w, h = data["w"], data["h"]
    size = h * w
    patterns = []
    for p in data["patterns"]:
        arr = np.array(p["mask"], dtype=np.float32).flatten()
        if len(arr) != size:
            arr = np.pad(arr, (0, max(0, size - len(arr))))[:size]
        mask = arr.reshape((h, w))
        patterns.append({"id": p["id"], "name": p["name"], "mask": mask})
    return w, h, patterns


W, H, PATTERNS = _load()
PATTERN_BY_ID = {p["id"]: p for p in PATTERNS}
