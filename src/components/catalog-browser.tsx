"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Grid3X3,
  List,
  Search,
  Film,
  Image,
  Clock,
  Zap,
  Heart,
  Eye,
  Tag,
  Users,
  Palette,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { CatalogEntry } from "@/lib/catalog";

type ViewMode = "grid" | "list";

const MOOD_COLORS: Record<string, string> = {
  energetic: "bg-orange-500/20 text-orange-300 border-orange-500/30",
  dramatic: "bg-red-500/20 text-red-300 border-red-500/30",
  calm: "bg-sky-500/20 text-sky-300 border-sky-500/30",
  positive: "bg-green-500/20 text-green-300 border-green-500/30",
  tense: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  celebratory: "bg-pink-500/20 text-pink-300 border-pink-500/30",
  inspirational: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  focused: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  humorous: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
  immersive: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
};

const ENERGY_COLORS: Record<string, string> = {
  low: "bg-gray-500/20 text-gray-300",
  medium: "bg-blue-500/20 text-blue-300",
  high: "bg-orange-500/20 text-orange-300",
  "very-high": "bg-red-500/20 text-red-300",
};

const ENERGY_BARS: Record<string, number> = {
  low: 1,
  medium: 2,
  high: 3,
  "very-high": 4,
};

function EnergyMeter({ level }: { level: string }) {
  const bars = ENERGY_BARS[level] ?? 0;
  return (
    <div className="flex items-center gap-0.5" title={`Energy: ${level}`}>
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className={cn(
            "w-1 rounded-full transition-all",
            i <= bars
              ? i <= 2
                ? "bg-tbr-cyan h-2"
                : i === 3
                  ? "bg-orange-400 h-2.5"
                  : "bg-red-400 h-3"
              : "bg-white/10 h-2"
          )}
        />
      ))}
    </div>
  );
}

function ColorDots({ colors }: { colors: string[] }) {
  const colorMap: Record<string, string> = {
    blue: "bg-blue-500",
    white: "bg-white",
    orange: "bg-orange-500",
    black: "bg-gray-900 border border-white/20",
    gold: "bg-yellow-500",
    green: "bg-green-500",
    red: "bg-red-500",
    grey: "bg-gray-400",
    gray: "bg-gray-400",
    brown: "bg-amber-700",
    yellow: "bg-yellow-400",
    pink: "bg-pink-400",
    cyan: "bg-cyan-400",
    purple: "bg-purple-500",
  };
  return (
    <div className="flex items-center gap-1">
      {colors.slice(0, 5).map((c, i) => (
        <div
          key={i}
          className={cn("w-2.5 h-2.5 rounded-full", colorMap[c.toLowerCase()] ?? "bg-gray-500")}
          title={c}
        />
      ))}
    </div>
  );
}

function MoodBadge({ mood }: { mood: string }) {
  const style = MOOD_COLORS[mood.toLowerCase()] ?? "bg-white/10 text-tbr-gray border-white/10";
  return (
    <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-medium border", style)}>
      {mood}
    </span>
  );
}

function StatusBadge({ entry }: { entry: CatalogEntry }) {
  if (entry.error) {
    return (
      <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-500/20 text-red-300 border border-red-500/30">
        <AlertCircle size={10} /> Error
      </span>
    );
  }
  if (entry.ai_analysis && !("parse_error" in entry.ai_analysis)) {
    return (
      <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-green-500/20 text-green-300 border border-green-500/30">
        <CheckCircle2 size={10} /> Analyzed
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/20 text-amber-300 border border-amber-500/30">
      <AlertCircle size={10} /> Partial
    </span>
  );
}

function ThumbnailPlaceholder({ entry }: { entry: CatalogEntry }) {
  const colors = (entry.ai_analysis?.dominant_colors as string[]) ?? [];
  const gradientColors = colors.slice(0, 3).map((c) => {
    const map: Record<string, string> = {
      blue: "#3b82f6", white: "#f0f4f8", orange: "#f97316", black: "#1a1a2e",
      gold: "#eab308", green: "#22c55e", red: "#ef4444", grey: "#9ca3af",
      gray: "#9ca3af", brown: "#92400e", yellow: "#facc15", pink: "#ec4899",
      cyan: "#06b6d4", purple: "#a855f7",
    };
    return map[c.toLowerCase()] ?? "#4a5568";
  });

  const bg =
    gradientColors.length >= 2
      ? `linear-gradient(135deg, ${gradientColors[0]} 0%, ${gradientColors[1]} 50%${gradientColors[2] ? `, ${gradientColors[2]} 100%` : ""})`
      : gradientColors[0] ?? "#1a1a2e";

  return (
    <div
      className="w-full aspect-video rounded-lg flex items-center justify-center relative overflow-hidden"
      style={{ background: bg }}
    >
      <div className="absolute inset-0 bg-black/30" />
      {entry.media_type === "video" ? (
        <Film size={28} className="text-white/60 relative z-10" />
      ) : (
        <Image size={28} className="text-white/60 relative z-10" />
      )}
      <div className="absolute bottom-2 left-2 z-10">
        <StatusBadge entry={entry} />
      </div>
      <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
        <span className="px-1.5 py-0.5 rounded bg-black/50 text-[9px] font-medium text-white/80 uppercase">
          {entry.media_type}
        </span>
        <span className="px-1.5 py-0.5 rounded bg-black/50 text-[9px] font-medium text-white/80 uppercase">
          {entry.method}
        </span>
      </div>
    </div>
  );
}

// --- Grid Card ---
function GridCard({ entry }: { entry: CatalogEntry }) {
  const analysis = entry.ai_analysis ?? {};
  const summary = (analysis.summary as string) ?? "";
  const mood = (analysis.overall_mood as string) ?? "";
  const energy = (analysis.energy_level as string) ?? "";
  const scenes = (analysis.scenes as unknown[]) ?? [];
  const people = (analysis.people as string[]) ?? [];
  const suggestedUse = (analysis.suggested_use as string[]) ?? [];
  const colors = (analysis.dominant_colors as string[]) ?? [];

  return (
    <Link href={`/clip/${entry.file.hash}`}>
      <div className="glass-card rounded-xl overflow-hidden group hover:border-tbr-border-hover transition-all duration-300 cursor-pointer">
        <ThumbnailPlaceholder entry={entry} />
        <div className="p-4 space-y-3">
          {/* Filename */}
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-tbr-white truncate flex-1 group-hover:text-tbr-cyan transition-colors">
              {entry.file.name}
            </h3>
          </div>

          {/* Summary */}
          {summary && (
            <p className="text-[11px] text-tbr-gray leading-relaxed line-clamp-2">
              {summary}
            </p>
          )}

          {/* Mood + Energy row */}
          <div className="flex items-center gap-2 flex-wrap">
            {mood && <MoodBadge mood={mood} />}
            {energy && <EnergyMeter level={energy} />}
            {scenes.length > 0 && (
              <span className="text-[10px] text-tbr-gray-muted flex items-center gap-1">
                <Eye size={10} /> {scenes.length} scene{scenes.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          {/* People */}
          {people.length > 0 && (
            <div className="flex items-center gap-1 text-[10px] text-tbr-gray-muted">
              <Users size={10} className="shrink-0" />
              <span className="truncate">{people.length} person{people.length !== 1 ? "s" : ""} detected</span>
            </div>
          )}

          {/* Tags */}
          {suggestedUse.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {suggestedUse.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 rounded bg-tbr-surface text-[9px] text-tbr-gray-muted border border-tbr-border"
                >
                  {tag}
                </span>
              ))}
              {suggestedUse.length > 3 && (
                <span className="text-[9px] text-tbr-gray-muted">+{suggestedUse.length - 3}</span>
              )}
            </div>
          )}

          {/* Colors + Date */}
          <div className="flex items-center justify-between pt-1 border-t border-tbr-border">
            <ColorDots colors={colors} />
            <span className="text-[9px] text-tbr-gray-muted">
              {new Date(entry.indexed_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

// --- List Row ---
function ListRow({ entry }: { entry: CatalogEntry }) {
  const analysis = entry.ai_analysis ?? {};
  const summary = (analysis.summary as string) ?? "";
  const mood = (analysis.overall_mood as string) ?? "";
  const energy = (analysis.energy_level as string) ?? "";
  const scenes = (analysis.scenes as unknown[]) ?? [];
  const people = (analysis.people as string[]) ?? [];
  const suggestedUse = (analysis.suggested_use as string[]) ?? [];
  const colors = (analysis.dominant_colors as string[]) ?? [];

  return (
    <Link href={`/clip/${entry.file.hash}`}>
      <div className="glass-card rounded-lg p-4 flex items-center gap-4 group hover:border-tbr-border-hover transition-all duration-200 cursor-pointer">
        {/* Mini thumbnail */}
        <div className="shrink-0 w-20 h-12 rounded-md overflow-hidden relative">
          <ThumbnailPlaceholder entry={entry} />
        </div>

        {/* Main info */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-tbr-white truncate group-hover:text-tbr-cyan transition-colors">
              {entry.file.name}
            </h3>
            <StatusBadge entry={entry} />
          </div>
          <p className="text-[11px] text-tbr-gray truncate">{summary}</p>
        </div>

        {/* Mood */}
        <div className="shrink-0 w-24 hidden md:block">
          {mood && <MoodBadge mood={mood} />}
        </div>

        {/* Energy */}
        <div className="shrink-0 w-16 hidden md:flex justify-center">
          {energy && <EnergyMeter level={energy} />}
        </div>

        {/* Scenes */}
        <div className="shrink-0 w-16 hidden lg:flex items-center gap-1 text-[11px] text-tbr-gray-muted justify-center">
          <Eye size={11} /> {scenes.length}
        </div>

        {/* People */}
        <div className="shrink-0 w-14 hidden lg:flex items-center gap-1 text-[11px] text-tbr-gray-muted justify-center">
          <Users size={11} /> {people.length}
        </div>

        {/* Colors */}
        <div className="shrink-0 hidden xl:block">
          <ColorDots colors={colors} />
        </div>

        {/* Tags */}
        <div className="shrink-0 w-32 hidden xl:flex flex-wrap gap-1">
          {suggestedUse.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="px-1.5 py-0.5 rounded bg-tbr-surface text-[9px] text-tbr-gray-muted border border-tbr-border"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Method + Date */}
        <div className="shrink-0 text-right hidden sm:block">
          <div className="text-[10px] text-tbr-gray-muted uppercase">{entry.method}</div>
          <div className="text-[9px] text-tbr-gray-muted/60">
            {new Date(entry.indexed_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </div>
        </div>
      </div>
    </Link>
  );
}

// --- Filter Dropdown ---
function FilterDropdown({
  label,
  options,
  value,
  onChange,
  icon: Icon,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  icon: React.ComponentType<{ size?: number }>;
}) {
  return (
    <div className="relative">
      <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-tbr-surface border border-tbr-border text-[11px] text-tbr-gray cursor-pointer hover:border-tbr-border-hover transition-colors">
        <Icon size={12} />
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="bg-transparent border-none outline-none text-[11px] text-tbr-gray cursor-pointer appearance-none pr-4"
        >
          <option value="">{label}</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <ChevronDown size={10} className="absolute right-2 pointer-events-none text-tbr-gray-muted" />
      </div>
    </div>
  );
}

// --- Main Browser ---
export function CatalogBrowser({ entries }: { entries: CatalogEntry[] }) {
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterMood, setFilterMood] = useState("");
  const [filterEnergy, setFilterEnergy] = useState("");
  const [filterUse, setFilterUse] = useState("");

  // Extract unique filter values
  const allMoods = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      const mood = (e.ai_analysis?.overall_mood as string) ?? "";
      if (mood) set.add(mood.toLowerCase());
    });
    return [...set].sort();
  }, [entries]);

  const allEnergies = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      const energy = (e.ai_analysis?.energy_level as string) ?? "";
      if (energy) set.add(energy.toLowerCase());
    });
    return [...set].sort();
  }, [entries]);

  const allUses = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      ((e.ai_analysis?.suggested_use as string[]) ?? []).forEach((u) => set.add(u));
    });
    return [...set].sort();
  }, [entries]);

  const hasActiveFilters = filterType || filterMood || filterEnergy || filterUse || search;

  // Filter + search
  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (filterType && e.media_type !== filterType) return false;
      if (filterMood && (e.ai_analysis?.overall_mood as string)?.toLowerCase() !== filterMood) return false;
      if (filterEnergy && (e.ai_analysis?.energy_level as string)?.toLowerCase() !== filterEnergy) return false;
      if (filterUse && !((e.ai_analysis?.suggested_use as string[]) ?? []).includes(filterUse)) return false;
      if (search) {
        const q = search.toLowerCase();
        const haystack = JSON.stringify(e.ai_analysis ?? {}).toLowerCase() + " " + e.file.name.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [entries, filterType, filterMood, filterEnergy, filterUse, search]);

  // Stats
  const analyzed = entries.filter((e) => e.ai_analysis && !e.error).length;
  const errors = entries.filter((e) => e.error).length;

  return (
    <div className="space-y-6">
      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Files", value: entries.length, icon: Film, color: "text-tbr-cyan" },
          { label: "Analyzed", value: analyzed, icon: CheckCircle2, color: "text-green-400" },
          { label: "Videos", value: entries.filter((e) => e.media_type === "video").length, icon: Film, color: "text-tbr-blue-light" },
          { label: "Images", value: entries.filter((e) => e.media_type === "image").length, icon: Image, color: "text-purple-400" },
        ].map((stat) => (
          <div key={stat.label} className="glass-card rounded-lg p-3 flex items-center gap-3">
            <stat.icon size={18} className={stat.color} />
            <div>
              <div className={cn("text-lg font-bold", stat.color)}>{stat.value}</div>
              <div className="text-[10px] text-tbr-gray-muted uppercase tracking-wider">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 w-full sm:max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-tbr-gray-muted" />
          <input
            type="text"
            placeholder="Search clips, scenes, people, moods..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 rounded-lg bg-tbr-surface border border-tbr-border text-[12px] text-tbr-white placeholder-tbr-gray-muted focus:outline-none focus:border-tbr-blue/50 transition-colors"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-tbr-gray-muted hover:text-tbr-white"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <FilterDropdown label="Type" options={["video", "image"]} value={filterType} onChange={setFilterType} icon={Film} />
          <FilterDropdown label="Mood" options={allMoods} value={filterMood} onChange={setFilterMood} icon={Heart} />
          <FilterDropdown label="Energy" options={allEnergies} value={filterEnergy} onChange={setFilterEnergy} icon={Zap} />
          <FilterDropdown label="Use" options={allUses} value={filterUse} onChange={setFilterUse} icon={Tag} />
        </div>

        {/* Clear filters */}
        {hasActiveFilters && (
          <button
            onClick={() => {
              setSearch("");
              setFilterType("");
              setFilterMood("");
              setFilterEnergy("");
              setFilterUse("");
            }}
            className="text-[11px] text-tbr-gray hover:text-tbr-white flex items-center gap-1 transition-colors"
          >
            <X size={12} /> Clear
          </button>
        )}

        {/* View toggle */}
        <div className="flex items-center gap-1 ml-auto bg-tbr-surface rounded-lg border border-tbr-border p-0.5">
          <button
            onClick={() => setViewMode("grid")}
            className={cn(
              "p-2 rounded-md transition-colors",
              viewMode === "grid" ? "bg-tbr-blue-glow text-tbr-cyan" : "text-tbr-gray-muted hover:text-tbr-white"
            )}
            title="Thumbnail view"
          >
            <Grid3X3 size={14} />
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={cn(
              "p-2 rounded-md transition-colors",
              viewMode === "list" ? "bg-tbr-blue-glow text-tbr-cyan" : "text-tbr-gray-muted hover:text-tbr-white"
            )}
            title="List view"
          >
            <List size={14} />
          </button>
        </div>
      </div>

      {/* Results count */}
      {hasActiveFilters && (
        <div className="text-[11px] text-tbr-gray-muted">
          Showing {filtered.length} of {entries.length} files
        </div>
      )}

      {/* Content */}
      {filtered.length === 0 ? (
        <div className="glass-card rounded-xl p-12 text-center">
          <Search size={32} className="mx-auto text-tbr-gray-muted mb-3" />
          <h3 className="text-sm font-medium text-tbr-white mb-1">No matches found</h3>
          <p className="text-[11px] text-tbr-gray-muted">
            Try adjusting your search or filters.
          </p>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((entry) => (
            <GridCard key={entry.file.hash} entry={entry} />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {/* List header */}
          <div className="flex items-center gap-4 px-4 py-2 text-[10px] uppercase tracking-wider text-tbr-gray-muted font-medium">
            <div className="shrink-0 w-20" />
            <div className="flex-1">File</div>
            <div className="shrink-0 w-24 hidden md:block">Mood</div>
            <div className="shrink-0 w-16 hidden md:block text-center">Energy</div>
            <div className="shrink-0 w-16 hidden lg:block text-center">Scenes</div>
            <div className="shrink-0 w-14 hidden lg:block text-center">People</div>
            <div className="shrink-0 hidden xl:block">Colors</div>
            <div className="shrink-0 w-32 hidden xl:block">Tags</div>
            <div className="shrink-0 text-right hidden sm:block">Indexed</div>
          </div>
          {filtered.map((entry) => (
            <ListRow key={entry.file.hash} entry={entry} />
          ))}
        </div>
      )}
    </div>
  );
}
