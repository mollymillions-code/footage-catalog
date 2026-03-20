import { getCatalogEntry, getCatalog } from "@/lib/catalog";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Film,
  Image,
  Eye,
  Users,
  Palette,
  Zap,
  Heart,
  Tag,
  Clock,
  FileText,
  Volume2,
  MessageSquare,
  Camera,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function generateStaticParams() {
  const catalog = getCatalog();
  return catalog.media.map((entry) => ({ hash: entry.file.hash }));
}

export default async function ClipDetailPage({
  params,
}: {
  params: Promise<{ hash: string }>;
}) {
  const { hash } = await params;
  const entry = getCatalogEntry(hash);
  if (!entry) notFound();

  const analysis = entry.ai_analysis ?? {};
  const summary = (analysis.summary as string) ?? "";
  const mood = (analysis.overall_mood as string) ?? "";
  const energy = (analysis.energy_level as string) ?? "";
  const scenes = (analysis.scenes as Array<Record<string, unknown>>) ?? [];
  const people = (analysis.people as string[]) ?? [];
  const suggestedUse = (analysis.suggested_use as string[]) ?? [];
  const colors = (analysis.dominant_colors as string[]) ?? [];
  const dialogue = (analysis.dialogue_or_narration as string) ?? "";
  const textOnScreen = (analysis.text_on_screen as string[]) ?? [];
  const audioDesc = (analysis.audio_description as string) ?? "";
  const qualityNotes = (analysis.quality_notes as string) ?? "";
  const technical = entry.technical ?? {};
  const tokenUsage = (analysis._token_usage as Record<string, number>) ?? null;

  const colorHex: Record<string, string> = {
    blue: "#3b82f6", white: "#f0f4f8", orange: "#f97316", black: "#1a1a2e",
    gold: "#eab308", green: "#22c55e", red: "#ef4444", grey: "#9ca3af",
    gray: "#9ca3af", brown: "#92400e", yellow: "#facc15", pink: "#ec4899",
    cyan: "#06b6d4", purple: "#a855f7",
  };

  const moodColors: Record<string, string> = {
    energetic: "bg-orange-500/20 text-orange-300 border-orange-500/30",
    dramatic: "bg-red-500/20 text-red-300 border-red-500/30",
    calm: "bg-sky-500/20 text-sky-300 border-sky-500/30",
    positive: "bg-green-500/20 text-green-300 border-green-500/30",
    tense: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    focused: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    humorous: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
    immersive: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
  };

  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <header className="border-b border-tbr-border bg-tbr-dark/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 lg:px-8 h-14 flex items-center">
          <Link
            href="/"
            className="flex items-center gap-2 text-[12px] text-tbr-gray hover:text-tbr-white transition-colors"
          >
            <ArrowLeft size={14} /> Back to Catalog
          </Link>
        </div>
      </header>

      <main className="p-6 lg:p-8 max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="w-8 h-0.5 bg-tbr-cyan rounded-full mb-4" />
          <div className="flex items-center gap-3 mb-2">
            {entry.media_type === "video" ? (
              <Film size={20} className="text-tbr-cyan" />
            ) : (
              <Image size={20} className="text-tbr-cyan" />
            )}
            <h1 className="text-xl font-bold text-tbr-white tracking-tight font-heading">
              {entry.file.name}
            </h1>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-tbr-gray-muted flex-wrap">
            <span className="px-2 py-0.5 rounded bg-tbr-surface border border-tbr-border uppercase font-medium">
              {entry.media_type}
            </span>
            <span className="px-2 py-0.5 rounded bg-tbr-surface border border-tbr-border uppercase font-medium">
              {entry.method}
            </span>
            {entry.error ? (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30 font-medium">
                <AlertCircle size={10} /> Error
              </span>
            ) : (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-green-500/20 text-green-300 border border-green-500/30 font-medium">
                <CheckCircle2 size={10} /> Analyzed
              </span>
            )}
            <span>Hash: <code className="text-tbr-cyan">{entry.file.hash}</code></span>
            <span>
              Indexed:{" "}
              {new Date(entry.indexed_at).toLocaleString("en-US", {
                month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
              })}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Summary */}
            {summary && (
              <div className="glass-card rounded-xl p-5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-3 flex items-center gap-2">
                  <FileText size={12} /> Summary
                </div>
                <p className="text-[13px] text-tbr-white leading-relaxed">{summary}</p>
              </div>
            )}

            {/* Scenes */}
            {scenes.length > 0 && (
              <div className="glass-card rounded-xl p-5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-4 flex items-center gap-2">
                  <Eye size={12} /> Scenes ({scenes.length})
                </div>
                <div className="space-y-3">
                  {scenes.map((scene, i) => {
                    const sceneMood = (scene.mood as string) ?? "";
                    const sceneMoodStyle =
                      moodColors[sceneMood.toLowerCase().split(" ")[0]] ??
                      "bg-white/10 text-tbr-gray border-white/10";
                    return (
                      <div
                        key={i}
                        className="relative pl-4 border-l-2 border-tbr-border hover:border-tbr-cyan/50 transition-colors"
                      >
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-tbr-dark text-[10px] font-mono text-tbr-cyan border border-tbr-border">
                            {scene.timestamp_start as string} - {scene.timestamp_end as string}
                          </span>
                          {sceneMood && (
                            <span className={cn("px-2 py-0.5 rounded-full text-[9px] font-medium border", sceneMoodStyle)}>
                              {sceneMood}
                            </span>
                          )}
                          {typeof scene.shot_type === "string" && (
                            <span className="px-1.5 py-0.5 rounded bg-tbr-surface text-[9px] text-tbr-gray-muted border border-tbr-border">
                              {scene.shot_type}
                            </span>
                          )}
                          {typeof scene.camera_movement === "string" && (
                            <span className="px-1.5 py-0.5 rounded bg-tbr-surface text-[9px] text-tbr-gray-muted border border-tbr-border flex items-center gap-1">
                              <Camera size={8} /> {scene.camera_movement}
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] text-tbr-gray leading-relaxed">
                          {scene.description as string}
                        </p>
                        {(scene.visual_elements as string[])?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {(scene.visual_elements as string[]).map((v, vi) => (
                              <span key={vi} className="px-1.5 py-0.5 rounded bg-tbr-surface/50 text-[9px] text-tbr-gray-muted">
                                {v}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Dialogue */}
            {dialogue && dialogue !== "none" && (
              <div className="glass-card rounded-xl p-5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-3 flex items-center gap-2">
                  <MessageSquare size={12} /> Dialogue / Narration
                </div>
                <p className="text-[12px] text-tbr-gray leading-relaxed whitespace-pre-wrap">{dialogue}</p>
              </div>
            )}

            {/* Audio */}
            {audioDesc && (
              <div className="glass-card rounded-xl p-5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-3 flex items-center gap-2">
                  <Volume2 size={12} /> Audio Description
                </div>
                <p className="text-[12px] text-tbr-gray leading-relaxed">{audioDesc}</p>
              </div>
            )}
          </div>

          {/* Right sidebar */}
          <div className="space-y-4">
            {/* Mood + Energy */}
            <div className="glass-card rounded-xl p-5 space-y-4">
              <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted">Mood + Energy</div>
              {mood && (
                <div>
                  <div className="text-[10px] text-tbr-gray-muted mb-1.5 flex items-center gap-1"><Heart size={10} /> Mood</div>
                  <span className={cn("px-3 py-1 rounded-full text-[11px] font-medium border", moodColors[mood.toLowerCase()] ?? "bg-white/10 text-tbr-gray border-white/10")}>
                    {mood}
                  </span>
                </div>
              )}
              {energy && (
                <div>
                  <div className="text-[10px] text-tbr-gray-muted mb-1.5 flex items-center gap-1"><Zap size={10} /> Energy</div>
                  <span className={cn(
                    "px-3 py-1 rounded-full text-[11px] font-medium",
                    energy === "very-high" ? "bg-red-500/20 text-red-300" :
                    energy === "high" ? "bg-orange-500/20 text-orange-300" :
                    energy === "medium" ? "bg-blue-500/20 text-blue-300" :
                    "bg-gray-500/20 text-gray-300"
                  )}>
                    {energy}
                  </span>
                </div>
              )}
            </div>

            {/* People */}
            {people.length > 0 && (
              <div className="glass-card rounded-xl p-5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-3 flex items-center gap-2">
                  <Users size={12} /> People ({people.length})
                </div>
                <div className="space-y-2">
                  {people.map((p, i) => (
                    <div key={i} className="text-[11px] text-tbr-gray leading-relaxed p-2 rounded-lg bg-tbr-surface/50 border border-tbr-border">
                      {p}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Colors */}
            {colors.length > 0 && (
              <div className="glass-card rounded-xl p-5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-3 flex items-center gap-2">
                  <Palette size={12} /> Dominant Colors
                </div>
                <div className="flex flex-wrap gap-2">
                  {colors.map((c, i) => (
                    <div key={i} className="flex items-center gap-2 px-2 py-1 rounded-lg bg-tbr-surface/50 border border-tbr-border">
                      <div
                        className="w-4 h-4 rounded-full border border-white/10"
                        style={{ backgroundColor: colorHex[c.toLowerCase()] ?? "#4a5568" }}
                      />
                      <span className="text-[10px] text-tbr-gray capitalize">{c}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Text on screen */}
            {textOnScreen.length > 0 && (
              <div className="glass-card rounded-xl p-5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-3 flex items-center gap-2">
                  <FileText size={12} /> Text on Screen
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {textOnScreen.map((t, i) => (
                    <span key={i} className="px-2 py-1 rounded bg-tbr-dark text-[10px] text-tbr-white font-mono border border-tbr-border">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Suggested use */}
            {suggestedUse.length > 0 && (
              <div className="glass-card rounded-xl p-5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-3 flex items-center gap-2">
                  <Tag size={12} /> Suggested Use
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {suggestedUse.map((u, i) => (
                    <span key={i} className="px-2 py-1 rounded-full bg-tbr-blue-glow text-[10px] text-tbr-blue-light border border-tbr-blue/20">
                      {u}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Technical */}
            <div className="glass-card rounded-xl p-5">
              <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-3 flex items-center gap-2">
                <Clock size={12} /> Technical
              </div>
              {technical.error ? (
                <div className="text-[11px] text-amber-300/80 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  {technical.error as string}
                </div>
              ) : (
                <div className="space-y-2 text-[11px]">
                  {Object.entries(technical).map(([key, val]) => (
                    <div key={key} className="flex items-center justify-between">
                      <span className="text-tbr-gray-muted">{key.replace(/_/g, " ")}</span>
                      <span className="text-tbr-white font-mono text-[10px]">{String(val)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Token usage */}
            {tokenUsage && (
              <div className="glass-card rounded-xl p-5">
                <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-3">Analysis Cost</div>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-tbr-gray-muted">Prompt tokens</span>
                    <span className="text-tbr-white font-mono text-[10px]">{tokenUsage.prompt_tokens?.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-tbr-gray-muted">Response tokens</span>
                    <span className="text-tbr-white font-mono text-[10px]">{tokenUsage.response_tokens?.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-tbr-border">
                    <span className="text-tbr-gray-muted">Total</span>
                    <span className="text-tbr-cyan font-mono text-[10px] font-bold">{tokenUsage.total_tokens?.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Source path */}
            <div className="glass-card rounded-xl p-5">
              <div className="text-[10px] font-medium uppercase tracking-wider text-tbr-gray-muted mb-3">Source Path</div>
              <p className="text-[10px] text-tbr-gray font-mono break-all leading-relaxed">{entry.file.path}</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
