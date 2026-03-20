import catalogData from "@/data/catalog.json";

export interface CatalogEntry {
  file: { path: string; name: string; hash: string };
  media_type: "video" | "image";
  technical: Record<string, unknown>;
  ai_analysis: Record<string, unknown>;
  indexed_at: string;
  method: string;
  error?: string;
}

export interface Catalog {
  project: string;
  total_media: number;
  total_videos: number;
  total_images: number;
  total_duration_seconds: number;
  last_updated: string;
  analysis_method: string;
  media: CatalogEntry[];
}

export function getCatalog(): Catalog {
  return catalogData as unknown as Catalog;
}

export function getCatalogEntry(hash: string): CatalogEntry | null {
  const catalog = getCatalog();
  return catalog.media.find((m) => m.file.hash === hash) ?? null;
}
