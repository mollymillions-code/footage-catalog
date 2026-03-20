"""
Clip Matcher - Match Script Segments to Video Catalog
======================================================
Once you have a catalog (from video_contextualizer.py), this module lets
an AI agent search for the best clips to match each segment of a script.

This is the bridge between:
  [Video Catalog] -> [Script] -> [Edit Decision List] -> [Remotion MCP]

Usage:
  python clip_matcher.py search --catalog catalog.json --query "team celebrating"
  python clip_matcher.py match --catalog catalog.json --script script.json --output edl.json
  python clip_matcher.py summary --catalog catalog.json
"""

import json
import re
import sys
import argparse
from typing import Optional


class ClipMatcher:
    """Search the video catalog and match clips to script segments."""

    def __init__(self, catalog_path: str):
        with open(catalog_path) as f:
            self.catalog = json.load(f)
        self.videos = self.catalog.get("media", self.catalog.get("videos", []))

    def find_clips(self, query: str, top_k: int = 5) -> list[dict]:
        """Search the catalog for clips matching a natural language query."""
        query_lower = query.lower()
        query_words = set(re.findall(r'\w+', query_lower))

        scored = []
        for video in self.videos:
            analysis = video.get("ai_analysis", {})
            if not analysis or "error" in video:
                continue

            searchable = self._build_searchable_text(analysis)
            searchable_lower = searchable.lower()

            score = sum(1 for w in query_words if w in searchable_lower)

            if "mood" in query_lower or "energy" in query_lower:
                for mood_word in ["energetic", "calm", "dramatic", "inspirational", "tense", "celebratory"]:
                    if mood_word in query_lower and mood_word in searchable_lower:
                        score += 3

            if score > 0:
                scored.append({
                    "score": score,
                    "file": video["file"]["name"],
                    "path": video["file"]["path"],
                    "media_type": video.get("media_type", "video"),
                    "duration": video.get("technical", {}).get("duration_seconds", 0),
                    "summary": analysis.get("summary", ""),
                    "mood": analysis.get("overall_mood", ""),
                    "energy": analysis.get("energy_level", ""),
                    "scenes": analysis.get("scenes", []),
                    "suggested_use": analysis.get("suggested_use", []),
                })

        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[:top_k]

    def find_scene_in_clip(self, video_name: str, description: str) -> Optional[dict]:
        """Find a specific scene within a clip by description."""
        for video in self.videos:
            if video["file"]["name"] == video_name:
                analysis = video.get("ai_analysis", {})
                scenes = analysis.get("scenes", [])
                desc_words = set(re.findall(r'\w+', description.lower()))

                best_scene = None
                best_score = 0
                for scene in scenes:
                    scene_text = json.dumps(scene).lower()
                    score = sum(1 for w in desc_words if w in scene_text)
                    if score > best_score:
                        best_score = score
                        best_scene = scene

                return best_scene
        return None

    def match_script_to_clips(self, script_segments: list[dict]) -> list[dict]:
        """
        Take a list of script segments and find the best clip for each.
        Returns an Edit Decision List (EDL).
        """
        edl = []

        for seg in script_segments:
            query_parts = []
            if seg.get("visual_description"):
                query_parts.append(seg["visual_description"])
            if seg.get("mood"):
                query_parts.append(seg["mood"])
            if seg.get("energy"):
                query_parts.append(f"{seg['energy']} energy")
            if seg.get("narration"):
                query_parts.append(seg["narration"])

            query = " ".join(query_parts)
            matches = self.find_clips(query, top_k=3)

            if matches:
                best = matches[0]
                scene = None
                if seg.get("visual_description"):
                    scene = self.find_scene_in_clip(best["file"], seg["visual_description"])

                edl_entry = {
                    "segment_id": seg.get("segment_id"),
                    "narration": seg.get("narration", ""),
                    "matched_clip": best["file"],
                    "clip_path": best["path"],
                    "clip_start": scene["timestamp_start"] if scene else "00:00",
                    "clip_end": scene["timestamp_end"] if scene else None,
                    "confidence": round(best["score"] / max(len(query_parts) * 3, 1), 2),
                    "mood_match": best["mood"],
                    "alternatives": [
                        {"file": m["file"], "score": m["score"]}
                        for m in matches[1:]
                    ],
                }
                edl.append(edl_entry)
            else:
                edl.append({
                    "segment_id": seg.get("segment_id"),
                    "narration": seg.get("narration", ""),
                    "matched_clip": None,
                    "note": "No matching clip found",
                })

        return edl

    def generate_remotion_composition(self, edl: list[dict], fps: int = 30) -> dict:
        """Convert an EDL into a Remotion-compatible composition structure."""
        clips = []
        current_frame = 0

        for entry in edl:
            if not entry.get("matched_clip"):
                continue

            start_seconds = self._parse_timecode(entry.get("clip_start", "00:00"))
            end_seconds = self._parse_timecode(entry.get("clip_end"))

            duration_seconds = (end_seconds - start_seconds) if end_seconds else 5
            duration_frames = int(duration_seconds * fps)

            clip = {
                "type": "video_clip",
                "src": entry["clip_path"],
                "from_frame": current_frame,
                "duration_in_frames": duration_frames,
                "start_from_seconds": start_seconds,
                "props": {"volume": 0.3},
            }

            if entry.get("narration"):
                clip["text_overlay"] = {
                    "text": entry["narration"],
                    "position": "bottom",
                    "style": "subtitle",
                }

            clips.append(clip)
            current_frame += duration_frames

        return {
            "fps": fps,
            "width": 1920,
            "height": 1080,
            "total_frames": current_frame,
            "duration_seconds": current_frame / fps,
            "clips": clips,
        }

    def get_catalog_summary(self) -> dict:
        """Get a summary of the catalog for context injection into an LLM."""
        summaries = []
        for v in self.videos:
            if "error" in v:
                continue
            analysis = v.get("ai_analysis", {})
            summaries.append({
                "file": v["file"]["name"],
                "media_type": v.get("media_type", "video"),
                "duration": v.get("technical", {}).get("duration_seconds", 0),
                "summary": analysis.get("summary", ""),
                "mood": analysis.get("overall_mood", ""),
                "energy": analysis.get("energy_level", ""),
                "suggested_use": analysis.get("suggested_use", []),
                "people": analysis.get("people", []),
                "scenes_count": len(analysis.get("scenes", [])),
            })

        return {
            "project": self.catalog.get("project", ""),
            "total_clips": len(summaries),
            "total_duration": sum(s["duration"] for s in summaries),
            "clips": summaries,
        }

    def _build_searchable_text(self, analysis: dict) -> str:
        parts = [
            analysis.get("summary", ""),
            analysis.get("overall_mood", ""),
            analysis.get("energy_level", ""),
            analysis.get("audio_description", ""),
            analysis.get("dialogue_or_narration", ""),
        ]
        for scene in analysis.get("scenes", []):
            parts.append(scene.get("description", ""))
            parts.append(scene.get("mood", ""))
            parts.extend(scene.get("visual_elements", []))
        parts.extend(analysis.get("people", []))
        parts.extend(analysis.get("text_on_screen", analysis.get("text_on_image", [])))
        parts.extend(analysis.get("suggested_use", []))
        parts.extend(analysis.get("dominant_colors", []))
        return " ".join(str(p) for p in parts if p)

    def _parse_timecode(self, tc: Optional[str]) -> Optional[float]:
        if not tc:
            return None
        parts = tc.split(":")
        if len(parts) == 2:
            return int(parts[0]) * 60 + int(parts[1])
        elif len(parts) == 3:
            return int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])
        return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Clip Matcher - Search and match clips to scripts")
    subparsers = parser.add_subparsers(dest="command", required=True)

    # Search command
    search_parser = subparsers.add_parser("search", help="Search catalog for matching clips")
    search_parser.add_argument("--catalog", required=True, help="Path to catalog.json")
    search_parser.add_argument("--query", required=True, help="Natural language search query")
    search_parser.add_argument("--top-k", type=int, default=5, help="Number of results")

    # Match command
    match_parser = subparsers.add_parser("match", help="Match script segments to clips")
    match_parser.add_argument("--catalog", required=True, help="Path to catalog.json")
    match_parser.add_argument("--script", required=True, help="Path to script segments JSON")
    match_parser.add_argument("--output", default="edl.json", help="Output EDL path")
    match_parser.add_argument("--remotion", action="store_true", help="Also generate Remotion composition")

    # Summary command
    summary_parser = subparsers.add_parser("summary", help="Get catalog summary")
    summary_parser.add_argument("--catalog", required=True, help="Path to catalog.json")

    args = parser.parse_args()

    if args.command == "search":
        matcher = ClipMatcher(args.catalog)
        results = matcher.find_clips(args.query, top_k=args.top_k)
        print(json.dumps(results, indent=2))

    elif args.command == "match":
        matcher = ClipMatcher(args.catalog)
        with open(args.script) as f:
            script_segments = json.load(f)
        edl = matcher.match_script_to_clips(script_segments)

        with open(args.output, "w") as f:
            json.dump(edl, f, indent=2)
        print(json.dumps({"edl_path": args.output, "segments_matched": len(edl)}, indent=2))

        if args.remotion:
            composition = matcher.generate_remotion_composition(edl)
            remotion_path = args.output.replace(".json", "_remotion.json")
            with open(remotion_path, "w") as f:
                json.dump(composition, f, indent=2)
            print(json.dumps({"remotion_composition_path": remotion_path}, indent=2))

    elif args.command == "summary":
        matcher = ClipMatcher(args.catalog)
        summary = matcher.get_catalog_summary()
        print(json.dumps(summary, indent=2))
