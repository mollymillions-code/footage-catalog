import { getCatalog } from "@/lib/catalog";
import { CatalogBrowser } from "@/components/catalog-browser";
import { Clapperboard, AlertCircle, Github } from "lucide-react";

export default function HomePage() {
  const catalog = getCatalog();

  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <header className="border-b border-tbr-border bg-tbr-dark/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-6 lg:px-8 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-tbr-blue to-tbr-blue-light flex items-center justify-center glow-blue">
              <Clapperboard size={14} className="text-white" />
            </div>
            <div>
              <div className="text-sm font-semibold text-tbr-white tracking-tight">Footage Catalog</div>
              <div className="text-[9px] text-tbr-gray leading-tight">AI-Powered Media Intelligence</div>
            </div>
          </div>
          <a
            href="https://github.com/mollymillions-code/footage-catalog"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-tbr-surface border border-tbr-border text-[11px] text-tbr-gray hover:text-tbr-white hover:border-tbr-border-hover transition-colors"
          >
            <Github size={14} /> GitHub
          </a>
        </div>
      </header>

      {/* Main content */}
      <main className="p-6 lg:p-8 max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="w-8 h-0.5 bg-tbr-cyan rounded-full mb-4" />
          <h1 className="text-2xl font-bold text-tbr-white tracking-tight font-heading mb-2">
            Footage Catalog
          </h1>
          <p className="text-sm text-tbr-gray max-w-2xl">
            AI-analyzed footage library. Every video and image is indexed with scenes, moods, energy levels, people, and suggested uses for automated script matching.
          </p>
          <div className="flex items-center gap-4 mt-3 text-[11px] text-tbr-gray-muted flex-wrap">
            <span>
              Project: <span className="text-tbr-white font-medium">{catalog.project}</span>
            </span>
            <span className="w-px h-3 bg-tbr-border" />
            <span>
              Method: <span className="text-tbr-white font-medium uppercase">{catalog.analysis_method}</span>
            </span>
            <span className="w-px h-3 bg-tbr-border" />
            <span>
              Updated:{" "}
              <span className="text-tbr-white font-medium">
                {new Date(catalog.last_updated).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </span>
          </div>
        </div>

        {/* Catalog browser */}
        {catalog.media.length > 0 ? (
          <CatalogBrowser entries={catalog.media} />
        ) : (
          <div className="glass-card rounded-xl p-12 text-center">
            <AlertCircle size={32} className="mx-auto text-tbr-gray-muted mb-3" />
            <h3 className="text-sm font-medium text-tbr-white mb-2">No catalog data</h3>
            <p className="text-[12px] text-tbr-gray-muted max-w-md mx-auto mb-4">
              Run the pipeline to analyze your footage and build the catalog.
            </p>
            <pre className="px-4 py-3 rounded-lg bg-tbr-dark/80 text-[11px] text-tbr-gray inline-block text-left">
              python pipeline/video_contextualizer.py \{"\n"}  --source ./footage/ --method gemini \{"\n"}  --output src/data/catalog.json
            </pre>
          </div>
        )}
      </main>
    </div>
  );
}
