# Minecraft Banner Optimizer

Upload any image and get the closest Minecraft banner using real patterns and dye colors.

## Stack
- **Frontend**: React + Vite (with Web Workers for non-blocking optimization)
- **Backend**: FastAPI (Python)

## Setup

### 1. Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```
Backend runs at http://localhost:8000

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at http://localhost:5173

## How it works

### Optimization algorithm
The tool uses a **greedy layer search**:
1. The uploaded image is resized to 20×40px (Minecraft banner resolution)
2. For each of up to 6 layers, every combination of **all banner patterns × 16 dye colors** is tested (standard + special, including Flow and Guster)
3. Each combo is rendered onto the current canvas and scored using perceptual RGB distance
4. The best-scoring pattern+dye pair is committed, then the process repeats
5. The result is a list of layers you can recreate in-game using a **Loom**

### Web Worker
The optimization runs in a Web Worker so the UI stays responsive during computation.

### Backend
The FastAPI backend receives the image, runs the same algorithm in Python (NumPy-accelerated), and returns the layer list. This offloads heavy work from the browser and enables future ML improvements.

## Patterns
Patterns are extracted from official Minecraft banner assets in **`frontend/public/banner-assets/`** (PNG textures).

To regenerate `patterns.json` from the assets:
```bash
python scripts/extract_patterns_from_assets.py
```
This extracts masks using the UV region (0,0,20,40), writes `patterns.json` at project root, and syncs to `frontend/public/patterns.json`.

- **Backend**: loads `patterns.json` from the project root.
- **Frontend**: fetches `/patterns.json`.

## In-game usage
Apply the layers **in order** using a Loom with the specified dye color. Start with the base color, then add each pattern layer on top.
