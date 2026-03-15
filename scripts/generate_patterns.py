"""
Sync patterns.json (source of truth at project root) to frontend/public
so the frontend can fetch it. Run from project root: python scripts/generate_patterns.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JSON_PATH = ROOT / "patterns.json"
PUBLIC_PATH = ROOT / "frontend" / "public" / "patterns.json"


def main():
    if not JSON_PATH.exists():
        print("patterns.json not found at project root. Create it first.")
        return
    content = JSON_PATH.read_text(encoding="utf-8")
    PUBLIC_PATH.parent.mkdir(parents=True, exist_ok=True)
    PUBLIC_PATH.write_text(content, encoding="utf-8")
    print(f"Synced {JSON_PATH} -> {PUBLIC_PATH}")


if __name__ == "__main__":
    main()
