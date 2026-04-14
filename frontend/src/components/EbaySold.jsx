import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const PRESETS = [
  "needoh nice cube",
  "needoh",
  "pokemon day 2026 collection",
  "pokemon ascended heroes etb",
  "labubu blind box",
  "one piece tcg booster box",
];

export default function EbaySold() {
  const [query, setQuery] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const doSearch = async (q) => {
    if (!q.trim()) return;
    setQuery(q);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/ebay/sold?query=${encodeURIComponent(q)}&max_results=30`
      );
      if (!res.ok) throw new Error(`Failed (${res.status})`);
      setData(await res.json());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">eBay Sold Listings</h2>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Real sold prices from eBay — know your margins before buying
        </p>
      </div>

      <Card>
        <CardContent className="p-5 space-y-4">
          {/* Search */}
          <div className="flex gap-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && doSearch(query)}
              placeholder="Search any product..."
              className="flex-1 bg-secondary/50 border-border/50"
            />
            <Button
              onClick={() => doSearch(query)}
              disabled={loading || !query.trim()}
              className="bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white shadow-lg shadow-blue-900/20"
            >
              {loading ? "..." : "Search"}
            </Button>
          </div>

          {/* Presets */}
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p}
                onClick={() => doSearch(p)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-secondary/70 hover:bg-secondary text-muted-foreground hover:text-foreground transition-all border border-transparent hover:border-border/50"
              >
                {p}
              </button>
            ))}
          </div>

          {error && (
            <div className="text-sm text-red-400 bg-red-950/20 border border-red-900/30 rounded-lg p-3">
              {error}
            </div>
          )}

          {loading && (
            <div className="text-center py-6">
              <div className="inline-block h-7 w-7 border-[3px] border-muted border-t-blue-500 rounded-full animate-spin" />
            </div>
          )}

          {/* Stats */}
          {data?.stats && Object.keys(data.stats).length > 0 && !loading && (
            <>
              <div className="grid grid-cols-5 gap-2">
                {[
                  {
                    label: "Average",
                    value: `$${data.stats.avg_price}`,
                    hl: true,
                  },
                  {
                    label: "Median",
                    value: `$${data.stats.median_price}`,
                    hl: true,
                  },
                  { label: "Low", value: `$${data.stats.min_price}` },
                  { label: "High", value: `$${data.stats.max_price}` },
                  { label: "Sold", value: data.stats.total_sold },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="text-center p-2.5 rounded-lg bg-secondary/50"
                  >
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                      {s.label}
                    </div>
                    <div
                      className={`text-base font-bold mt-0.5 ${
                        s.hl ? "text-emerald-400" : "text-foreground"
                      }`}
                    >
                      {s.value}
                    </div>
                  </div>
                ))}
              </div>
              <Separator className="opacity-30" />
            </>
          )}

          {/* Listings */}
          {data?.listings?.length > 0 && !loading && (
            <div className="space-y-1 max-h-80 overflow-y-auto pr-1">
              {data.listings.map((item, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-secondary/40 transition-colors"
                >
                  <div className="flex-1 min-w-0 mr-3">
                    <div className="text-sm truncate">{item.title}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {item.date}
                    </div>
                  </div>
                  <Badge className="shrink-0 font-mono bg-emerald-600/15 text-emerald-400 border-emerald-600/20 hover:bg-emerald-600/15">
                    ${item.price.toFixed(2)}
                  </Badge>
                </div>
              ))}
            </div>
          )}

          {data && data.listings?.length === 0 && !loading && (
            <div className="text-center text-muted-foreground text-sm py-6">
              No sold listings found for "{data.query}"
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
