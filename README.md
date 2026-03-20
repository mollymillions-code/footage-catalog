# Footage Catalog

AI-powered video and image metadata catalog. Analyze raw footage with Gemini, Twelve Labs, or Claude Vision, then browse, search, and match clips through a web UI.

## What it does

1. **Pipeline** (`pipeline/`) - Python scripts that analyze video/image files using AI and build a structured JSON catalog with:
   - Scene-by-scene breakdowns with timestamps
   - Mood, energy level, and visual elements per scene
   - People detection and descriptions
   - Dialogue transcription
   - Dominant colors, text on screen, suggested uses
   - Technical metadata (resolution, fps, codecs)

2. **Frontend** (`src/`) - Next.js web app to browse and search the catalog:
   - Thumbnail grid view and list view
   - Search across all AI analysis fields
   - Filter by media type, mood, energy level, suggested use
   - Detailed view per clip with full scene timeline

## Quick start

### 1. Analyze footage

```bash
cd pipeline
pip install -r requirements.txt
export GEMINI_API_KEY=your-key

python video_contextualizer.py \
  --source /path/to/footage/ \
  --method gemini \
  --output ../src/data/catalog.json
```

Supports three AI backends:
- **gemini** (recommended) - Native video + image understanding
- **twelvelabs** - Purpose-built video indexing with persistent search
- **claude** - Frame extraction + Claude Vision fallback

### 2. Run the frontend

```bash
npm install
npm run dev
```

Open http://localhost:3000

### 3. Search and match clips

```bash
# Search catalog
python pipeline/clip_matcher.py search \
  --catalog src/data/catalog.json \
  --query "team celebrating high energy"

# Match script to clips (generates an Edit Decision List)
python pipeline/clip_matcher.py match \
  --catalog src/data/catalog.json \
  --script script.json \
  --output edl.json \
  --remotion
```

## Deploy

```bash
npm run build
# or deploy to Vercel:
vercel --prod
```

## Stack

- **Pipeline**: Python, Google Gemini, Twelve Labs, Claude Vision, ffmpeg, Whisper
- **Frontend**: Next.js 15, React 19, Tailwind CSS 4, TypeScript
