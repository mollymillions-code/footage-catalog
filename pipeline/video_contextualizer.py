"""
Video & Image Contextualizer for Team Blue Rising
===================================================
This pipeline analyzes raw video footage AND images using AI models
and builds a structured, searchable metadata catalog that an AI agent can use
for script writing and automated video editing.

Supports:
  1. Google Gemini (native video + image input - best quality, handles audio + visuals)
  2. Twelve Labs (purpose-built video understanding - best for large libraries)
  3. Frame extraction + Claude Vision (fallback, no audio context)

Handles: .mp4, .mov, .avi, .mkv, .webm, .mpeg, .flv, .jpg, .jpeg, .png, .webp, .gif, .bmp, .tiff

Usage:
  python video_contextualizer.py --source ./footage/ --method gemini --output catalog.json
  python video_contextualizer.py --source ./footage/ --method twelvelabs --output catalog.json
  python video_contextualizer.py --source ./footage/ --method claude --output catalog.json
"""

import os
import sys
import json
import argparse
import hashlib
import subprocess
import time
from pathlib import Path
from datetime import datetime
from typing import Optional


SUPPORTED_VIDEO_FORMATS = {".mp4", ".mov", ".avi", ".mkv", ".webm", ".mpeg", ".flv"}
SUPPORTED_IMAGE_FORMATS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tiff", ".tif"}
SUPPORTED_FORMATS = SUPPORTED_VIDEO_FORMATS | SUPPORTED_IMAGE_FORMATS

IMAGE_ANALYSIS_PROMPT = """You are a professional video editor's assistant analyzing an image from a footage library.

Analyze this image thoroughly and return a JSON object with these fields:

{
  "summary": "2-3 sentence description of what this image shows",
  "visual_elements": ["list", "of", "key", "visuals"],
  "people": ["descriptions of people visible, e.g. 'man in blue jersey #7'"],
  "text_on_image": ["any text, logos, titles, graphics visible"],
  "dominant_colors": ["blue", "white", "green"],
  "overall_mood": "the primary emotional tone of the image",
  "energy_level": "low | medium | high | very-high",
  "composition": "description of framing, angle, perspective",
  "shot_type": "wide | medium | close-up | extreme-close-up | aerial | portrait | landscape | etc",
  "lighting": "natural | studio | dramatic | low-light | backlit | golden-hour | etc",
  "suggested_use": ["thumbnail", "background plate", "overlay graphic", "title card", "b-roll still", "social media post", "poster image"],
  "quality_notes": "any issues like blur, poor exposure, noise, or strengths like sharp detail, great color"
}

Be specific and detailed. This metadata will be used by an AI to match images to script segments and video compositions.
Return ONLY valid JSON, no markdown formatting."""

ANALYSIS_PROMPT = """You are a professional video editor's assistant analyzing raw footage.

Analyze this video thoroughly and return a JSON object with these fields:

{
  "summary": "2-3 sentence overview of what happens in this clip",
  "scenes": [
    {
      "timestamp_start": "MM:SS",
      "timestamp_end": "MM:SS",
      "description": "What happens in this scene",
      "visual_elements": ["list", "of", "key", "visuals"],
      "mood": "energetic | calm | dramatic | inspirational | tense | celebratory | etc",
      "camera_movement": "static | pan | tilt | tracking | handheld | drone | etc",
      "shot_type": "wide | medium | close-up | extreme-close-up | aerial | etc"
    }
  ],
  "people": ["descriptions of people visible, e.g. 'man in blue jersey #7'"],
  "dialogue_or_narration": "transcript of any spoken words, or 'none'",
  "text_on_screen": ["any text overlays, titles, graphics visible"],
  "dominant_colors": ["blue", "white", "green"],
  "overall_mood": "the primary emotional tone of the clip",
  "energy_level": "low | medium | high | very-high",
  "suggested_use": ["hype reel", "intro sequence", "transition shot", "b-roll", "interview clip", "action highlight"],
  "audio_description": "description of background music, sound effects, crowd noise, etc.",
  "quality_notes": "any issues like shaky footage, poor lighting, audio problems"
}

Be specific and detailed. This metadata will be used by an AI to match clips to script segments.
Return ONLY valid JSON, no markdown formatting."""


def get_video_metadata(filepath: str) -> dict:
    """Extract technical metadata from a video file using ffprobe."""
    try:
        cmd = [
            "ffprobe", "-v", "quiet", "-print_format", "json",
            "-show_format", "-show_streams", filepath
        ]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if result.returncode == 0:
            data = json.loads(result.stdout)
            video_stream = next(
                (s for s in data.get("streams", []) if s.get("codec_type") == "video"), {}
            )
            audio_stream = next(
                (s for s in data.get("streams", []) if s.get("codec_type") == "audio"), {}
            )
            fmt = data.get("format", {})
            fps_str = video_stream.get("r_frame_rate", "0/1")
            try:
                num, den = fps_str.split("/")
                fps = int(num) / int(den) if int(den) != 0 else 0
            except (ValueError, ZeroDivisionError):
                fps = 0
            return {
                "duration_seconds": float(fmt.get("duration", 0)),
                "file_size_mb": round(int(fmt.get("size", 0)) / (1024 * 1024), 2),
                "width": int(video_stream.get("width", 0)),
                "height": int(video_stream.get("height", 0)),
                "fps": round(fps, 2),
                "video_codec": video_stream.get("codec_name", "unknown"),
                "audio_codec": audio_stream.get("codec_name", "none"),
                "has_audio": bool(audio_stream),
            }
        return {"error": "ffprobe failed", "stderr": result.stderr[:500]}
    except FileNotFoundError:
        return {"error": "ffprobe not installed. Install ffmpeg: brew install ffmpeg"}
    except Exception as e:
        return {"error": str(e)}


def get_image_metadata(filepath: str) -> dict:
    """Extract technical metadata from an image file."""
    try:
        from PIL import Image
        with Image.open(filepath) as img:
            file_size = os.path.getsize(filepath)
            return {
                "width": img.width,
                "height": img.height,
                "format": img.format,
                "mode": img.mode,
                "file_size_mb": round(file_size / (1024 * 1024), 2),
                "media_type": "image",
            }
    except ImportError:
        file_size = os.path.getsize(filepath)
        return {
            "file_size_mb": round(file_size / (1024 * 1024), 2),
            "media_type": "image",
            "note": "Install Pillow for full image metadata: pip install Pillow",
        }
    except Exception as e:
        return {"error": str(e), "media_type": "image"}


def extract_frames(filepath: str, output_dir: str, fps: float = 0.2) -> list[str]:
    """Extract frames from video at specified FPS (default: 1 frame every 5 seconds)."""
    os.makedirs(output_dir, exist_ok=True)
    cmd = [
        "ffmpeg", "-i", filepath,
        "-vf", f"fps={fps}",
        "-q:v", "2",
        os.path.join(output_dir, "frame_%04d.jpg")
    ]
    subprocess.run(cmd, capture_output=True, timeout=300)
    frames = sorted([
        os.path.join(output_dir, f)
        for f in os.listdir(output_dir) if f.endswith(".jpg")
    ])
    return frames


def extract_audio_transcript(filepath: str, output_dir: str) -> str:
    """Extract audio and transcribe using Whisper (if available)."""
    audio_path = os.path.join(output_dir, "audio.wav")
    cmd = [
        "ffmpeg", "-i", filepath,
        "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
        audio_path
    ]
    subprocess.run(cmd, capture_output=True, timeout=120)

    if not os.path.exists(audio_path):
        return ""

    try:
        import whisper
        model = whisper.load_model("base")
        result = model.transcribe(audio_path)
        return result.get("text", "")
    except ImportError:
        pass

    try:
        from faster_whisper import WhisperModel
        model = WhisperModel("base", compute_type="int8")
        segments, _ = model.transcribe(audio_path)
        return " ".join(seg.text for seg in segments)
    except ImportError:
        pass

    return "[Audio present but no transcription model available. Install: pip install openai-whisper]"


def file_hash(filepath: str) -> str:
    """Generate a short hash for cache/dedup purposes."""
    h = hashlib.md5()
    with open(filepath, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()[:12]


def is_image(filepath: str) -> bool:
    return Path(filepath).suffix.lower() in SUPPORTED_IMAGE_FORMATS


def is_video(filepath: str) -> bool:
    return Path(filepath).suffix.lower() in SUPPORTED_VIDEO_FORMATS


# --- Method 1: Google Gemini ---

def analyze_with_gemini(filepath: str, api_key: str) -> dict:
    """Upload video or image directly to Gemini for comprehensive analysis."""
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)

    file_size = os.path.getsize(filepath)
    ext = Path(filepath).suffix.lower()

    mime_map = {
        ".mp4": "video/mp4", ".mov": "video/mov", ".avi": "video/avi",
        ".mkv": "video/x-matroska", ".webm": "video/webm",
        ".mpeg": "video/mpeg", ".flv": "video/x-flv",
        ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
        ".png": "image/png", ".webp": "image/webp",
        ".gif": "image/gif", ".bmp": "image/bmp",
        ".tiff": "image/tiff", ".tif": "image/tiff",
    }
    mime = mime_map.get(ext, "application/octet-stream")
    prompt = IMAGE_ANALYSIS_PROMPT if is_image(filepath) else ANALYSIS_PROMPT

    if file_size < 20 * 1024 * 1024:
        with open(filepath, "rb") as f:
            file_bytes = f.read()
        parts = [
            types.Part(inline_data=types.Blob(data=file_bytes, mime_type=mime)),
        ]
        if is_video(filepath):
            parts[0] = types.Part(
                inline_data=types.Blob(data=file_bytes, mime_type=mime),
                video_metadata=types.VideoMetadata(fps=1)
            )
        parts.append(types.Part(text=prompt))
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=types.Content(parts=parts),
        )
    else:
        uploaded = client.files.upload(file=filepath)
        poll_start = time.time()
        while uploaded.state.name == "PROCESSING":
            if time.time() - poll_start > 600:
                raise TimeoutError(f"Gemini file processing timed out after 600s for {filepath}")
            time.sleep(5)
            uploaded = client.files.get(name=uploaded.name)
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[uploaded, prompt],
        )

    # Extract token usage from response
    token_usage = {}
    if hasattr(response, "usage_metadata") and response.usage_metadata:
        um = response.usage_metadata
        token_usage = {
            "prompt_tokens": getattr(um, "prompt_token_count", 0),
            "response_tokens": getattr(um, "candidates_token_count", 0),
            "total_tokens": getattr(um, "total_token_count", 0),
        }
        print(f"  Tokens: {token_usage.get('prompt_tokens', 0)} prompt + {token_usage.get('response_tokens', 0)} response = {token_usage.get('total_tokens', 0)} total", file=sys.stderr)

    text = response.text
    text = text.replace("```json", "").replace("```", "").strip()
    try:
        result = json.loads(text)
        if token_usage:
            result["_token_usage"] = token_usage
        return result
    except json.JSONDecodeError:
        result = {"raw_analysis": text, "parse_error": True}
        if token_usage:
            result["_token_usage"] = token_usage
        return result


# --- Method 2: Twelve Labs ---

def analyze_with_twelvelabs(filepath: str, api_key: str, index_name: str = "team-blue-rising") -> dict:
    """Use Twelve Labs to index and analyze video."""
    from twelvelabs import TwelveLabs

    client = TwelveLabs(api_key=api_key)

    indexes = client.index.list()
    index = None
    for idx in indexes:
        if idx.name == index_name:
            index = idx
            break

    if not index:
        index = client.index.create(
            name=index_name,
            engines=[
                {"name": "marengo2.7", "options": ["visual", "audio"]},
                {"name": "pegasus1.2", "options": ["visual", "conversation"]},
            ],
        )

    task = client.task.create(index_id=index.id, file=filepath, language="en")
    task.wait_for_done(sleep_interval=5)

    if task.status != "ready":
        return {"error": f"Indexing failed: {task.status}"}

    video_id = task.video_id

    analysis = client.generate.text(video_id=video_id, prompt=ANALYSIS_PROMPT)
    chapters = client.generate.text(
        video_id=video_id,
        prompt="Break this video into chapters with timestamps. For each chapter describe the content, mood, and key moments. Return as JSON.",
    )
    transcript = client.generate.text(
        video_id=video_id,
        prompt="Provide a complete transcript of all spoken words in this video with timestamps.",
    )

    result = {"twelvelabs_video_id": video_id, "twelvelabs_index": index.id}
    try:
        analysis_text = analysis.data if hasattr(analysis, "data") else str(analysis)
        analysis_text = analysis_text.replace("```json", "").replace("```", "").strip()
        result["analysis"] = json.loads(analysis_text)
    except (json.JSONDecodeError, AttributeError):
        result["analysis_raw"] = str(analysis)

    result["chapters_raw"] = str(chapters)
    result["transcript_raw"] = str(transcript)
    return result


# --- Method 3: Frame Extraction + Claude Vision ---

def analyze_with_claude(filepath: str, api_key: str, work_dir: str) -> dict:
    """Extract frames + audio, then use Claude's vision to analyze."""
    import anthropic
    import base64

    client = anthropic.Anthropic(api_key=api_key)

    frame_dir = os.path.join(work_dir, "frames")
    frames = extract_frames(filepath, frame_dir, fps=0.5)

    if len(frames) > 20:
        step = len(frames) // 20
        frames = frames[::step][:20]

    transcript = extract_audio_transcript(filepath, work_dir)

    content_parts = []
    for i, frame_path in enumerate(frames):
        with open(frame_path, "rb") as f:
            img_b64 = base64.standard_b64encode(f.read()).decode()
        content_parts.append({
            "type": "image",
            "source": {"type": "base64", "media_type": "image/jpeg", "data": img_b64},
        })
        timestamp_sec = int(i * 2)
        content_parts.append({
            "type": "text",
            "text": f"[Frame at {timestamp_sec // 60:02d}:{timestamp_sec % 60:02d}]",
        })

    if transcript:
        content_parts.append({"type": "text", "text": f"\n\nAudio transcript:\n{transcript}\n"})

    content_parts.append({"type": "text", "text": ANALYSIS_PROMPT})

    response = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=4096,
        messages=[{"role": "user", "content": content_parts}],
    )

    text = response.content[0].text
    text = text.replace("```json", "").replace("```", "").strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return {"raw_analysis": text, "parse_error": True}


def analyze_image_with_claude(filepath: str, api_key: str) -> dict:
    """Analyze a single image using Claude's vision capabilities."""
    import anthropic
    import base64

    client = anthropic.Anthropic(api_key=api_key)

    ext = Path(filepath).suffix.lower()
    mime_map = {
        ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
        ".png": "image/png", ".webp": "image/webp",
        ".gif": "image/gif",
    }
    media_type = mime_map.get(ext, "image/jpeg")

    with open(filepath, "rb") as f:
        img_b64 = base64.standard_b64encode(f.read()).decode()

    response = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=4096,
        messages=[{
            "role": "user",
            "content": [
                {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": img_b64}},
                {"type": "text", "text": IMAGE_ANALYSIS_PROMPT},
            ],
        }],
    )

    text = response.content[0].text
    text = text.replace("```json", "").replace("```", "").strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return {"raw_analysis": text, "parse_error": True}


# --- Main Pipeline ---

def process_media(filepath: str, method: str, api_key: str, work_dir: str) -> dict:
    """Process a single video or image and return its catalog entry."""
    media_type = "image" if is_image(filepath) else "video"

    print(f"\n{'='*60}", file=sys.stderr)
    print(f"Processing [{media_type.upper()}]: {os.path.basename(filepath)}", file=sys.stderr)
    print(f"Method: {method}", file=sys.stderr)
    print(f"{'='*60}", file=sys.stderr)

    if media_type == "image":
        tech_meta = get_image_metadata(filepath)
    else:
        tech_meta = get_video_metadata(filepath)

    if method == "gemini":
        ai_analysis = analyze_with_gemini(filepath, api_key)
    elif method == "twelvelabs":
        if media_type == "image":
            gemini_key = os.environ.get("GEMINI_API_KEY", "")
            if gemini_key:
                ai_analysis = analyze_with_gemini(filepath, gemini_key)
            else:
                ai_analysis = {"error": "Twelve Labs doesn't support images. Set GEMINI_API_KEY for image fallback."}
        else:
            ai_analysis = analyze_with_twelvelabs(filepath, api_key)
    elif method == "claude":
        if media_type == "image":
            ai_analysis = analyze_image_with_claude(filepath, api_key)
        else:
            vid_work_dir = os.path.join(work_dir, file_hash(filepath))
            os.makedirs(vid_work_dir, exist_ok=True)
            ai_analysis = analyze_with_claude(filepath, api_key, vid_work_dir)
    else:
        raise ValueError(f"Unknown method: {method}")

    entry = {
        "file": {
            "path": os.path.abspath(filepath),
            "name": os.path.basename(filepath),
            "hash": file_hash(filepath),
        },
        "media_type": media_type,
        "technical": tech_meta,
        "ai_analysis": ai_analysis,
        "indexed_at": datetime.now().isoformat(),
        "method": method,
    }

    print(f"  Done: {os.path.basename(filepath)}", file=sys.stderr)
    return entry


def build_catalog(
    source_dir: str,
    method: str,
    api_key: str,
    output_path: str,
    work_dir: str = "/tmp/video_contextualizer",
) -> dict:
    """Scan a directory of videos and images and build a full metadata catalog."""
    os.makedirs(work_dir, exist_ok=True)

    media_files = []
    for root, dirs, files in os.walk(source_dir):
        for f in sorted(files):
            if Path(f).suffix.lower() in SUPPORTED_FORMATS:
                media_files.append(os.path.join(root, f))

    if not media_files:
        print(f"No video or image files found in {source_dir}", file=sys.stderr)
        return {"error": f"No media files found in {source_dir}"}

    video_count = sum(1 for f in media_files if is_video(f))
    image_count = sum(1 for f in media_files if is_image(f))

    print(f"\nFound {len(media_files)} media files ({video_count} videos, {image_count} images)", file=sys.stderr)

    # Load existing catalog for incremental updates
    existing = {}
    if os.path.exists(output_path):
        with open(output_path) as f:
            existing_catalog = json.load(f)
            for entry in existing_catalog.get("media", existing_catalog.get("videos", [])):
                existing[entry["file"]["hash"]] = entry
        print(f"Loaded {len(existing)} existing entries (will skip already-analyzed files)", file=sys.stderr)

    catalog_entries = []
    errors = []
    for i, mf in enumerate(media_files, 1):
        fh = file_hash(mf)
        if fh in existing:
            print(f"[{i}/{len(media_files)}] Skipping {os.path.basename(mf)} (already cataloged)", file=sys.stderr)
            catalog_entries.append(existing[fh])
            continue

        try:
            print(f"[{i}/{len(media_files)}]", end="", file=sys.stderr)
            entry = process_media(mf, method, api_key, work_dir)
            catalog_entries.append(entry)

            # Save incrementally
            catalog = {
                "project": "Team Blue Rising",
                "total_media": len(catalog_entries),
                "total_videos": sum(1 for e in catalog_entries if e.get("media_type") == "video"),
                "total_images": sum(1 for e in catalog_entries if e.get("media_type") == "image"),
                "last_updated": datetime.now().isoformat(),
                "analysis_method": method,
                "media": catalog_entries,
            }
            with open(output_path, "w") as f:
                json.dump(catalog, f, indent=2)

        except Exception as e:
            error_msg = f"Error processing {os.path.basename(mf)}: {e}"
            print(f"  {error_msg}", file=sys.stderr)
            errors.append(error_msg)
            catalog_entries.append({
                "file": {"path": os.path.abspath(mf), "name": os.path.basename(mf), "hash": fh},
                "media_type": "image" if is_image(mf) else "video",
                "error": str(e),
                "indexed_at": datetime.now().isoformat(),
            })

    # Final save
    catalog = {
        "project": "Team Blue Rising",
        "total_media": len(catalog_entries),
        "total_videos": sum(1 for e in catalog_entries if e.get("media_type") == "video"),
        "total_images": sum(1 for e in catalog_entries if e.get("media_type") == "image"),
        "total_duration_seconds": sum(
            e.get("technical", {}).get("duration_seconds", 0) for e in catalog_entries
            if e.get("media_type") == "video"
        ),
        "last_updated": datetime.now().isoformat(),
        "analysis_method": method,
        "media": catalog_entries,
    }

    with open(output_path, "w") as f:
        json.dump(catalog, f, indent=2)

    print(f"\nCatalog saved to {output_path}", file=sys.stderr)

    # Output final result as JSON to stdout (for MCP tool consumption)
    result = {
        "catalog_path": os.path.abspath(output_path),
        "total_media": len(catalog_entries),
        "total_videos": catalog["total_videos"],
        "total_images": catalog["total_images"],
        "total_duration_seconds": catalog.get("total_duration_seconds", 0),
        "new_files_processed": len(catalog_entries) - len(existing),
        "skipped_existing": len(existing),
        "errors": errors,
    }
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Video & Image Contextualizer")
    parser.add_argument("--source", required=True, help="Directory containing media files")
    parser.add_argument("--method", choices=["gemini", "twelvelabs", "claude"], default="gemini")
    parser.add_argument("--output", default="catalog.json", help="Output catalog JSON path")
    parser.add_argument("--api-key", help="API key (or set GEMINI_API_KEY / TWELVELABS_API_KEY / ANTHROPIC_API_KEY)")
    parser.add_argument("--work-dir", default="/tmp/video_contextualizer")

    args = parser.parse_args()

    api_key = args.api_key
    if not api_key:
        env_map = {
            "gemini": "GEMINI_API_KEY",
            "twelvelabs": "TWELVELABS_API_KEY",
            "claude": "ANTHROPIC_API_KEY",
        }
        env_var = env_map[args.method]
        api_key = os.environ.get(env_var, "")
        if not api_key:
            print(f"Error: Set --api-key or {env_var} environment variable", file=sys.stderr)
            sys.exit(1)

    result = build_catalog(args.source, args.method, api_key, args.output, args.work_dir)
    print(json.dumps(result, indent=2))
