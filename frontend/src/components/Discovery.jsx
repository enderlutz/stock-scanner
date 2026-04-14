import { useState, useEffect, useRef, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function Discovery() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Auto-discover
  const [autoDiscover, setAutoDiscover] = useState(false);
  const [intervalMin, setIntervalMin] = useState(15);
  const [lastRun, setLastRun] = useState(null);
  const [runCount, setRunCount] = useState(0);
  const [countdown, setCountdown] = useState(null);
  const [nextRun, setNextRun] = useState(null);

  // Track previously seen items to highlight new discoveries
  const prevKeysRef = useRef(new Set());
  const timerRef = useRef(null);
  const countdownRef = useRef(null);

  const runDiscovery = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/discover?queries=4");
      if (!res.ok) throw new Error(`Failed (${res.status})`);
      const result = await res.json();

      // Mark new discoveries
      const prevKeys = prevKeysRef.current;
      if (result.discoveries) {
        for (const d of result.discoveries) {
          d._isNew = !prevKeys.has(d.group_key);
        }
        // Update prev keys
        const newKeys = new Set(result.discoveries.map((d) => d.group_key));
        prevKeysRef.current = newKeys;
      }

      // Alert on new high-value finds
      if (runCount > 0 && result.discoveries?.length > 0) {
        const newHighValue = result.discoveries.filter(
          (d) => d._isNew && d.avg_price >= 25 && d.total_sold >= 3
        );
        if (newHighValue.length > 0 && Notification.permission === "granted") {
          new Notification("New Flip Discovered!", {
            body: newHighValue
              .slice(0, 3)
              .map((d) => `${d.product.slice(0, 50)} — avg $${d.avg_price}`)
              .join("\n"),
          });
        }
      }

      setData(result);
      setLastRun(new Date());
      setRunCount((c) => c + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [runCount]);

  // Auto-discover timer
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    timerRef.current = null;
    countdownRef.current = null;

    if (autoDiscover) {
      const ms = intervalMin * 60 * 1000;
      const scheduleNext = () => setNextRun(new Date(Date.now() + ms));

      if (!data) runDiscovery().then(scheduleNext);
      else scheduleNext();

      timerRef.current = setInterval(() => {
        runDiscovery().then(scheduleNext);
      }, ms);

      countdownRef.current = setInterval(() => {
        setNextRun((next) => {
          if (!next) return null;
          setCountdown(Math.max(0, Math.floor((next - Date.now()) / 1000)));
          return next;
        });
      }, 1000);
    } else {
      setNextRun(null);
      setCountdown(null);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [autoDiscover, intervalMin]);

  const formatCountdown = (s) => {
    if (s == null) return "--:--";
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Flip Discovery</h2>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Scans eBay across 22 search categories to find flips you're not
            tracking yet
          </p>
        </div>
        <div className="flex items-center gap-2">
          {autoDiscover && (
            <div className="text-right mr-2 hidden sm:block">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 bg-purple-400 rounded-full animate-pulse" />
                <span className="text-[11px] text-purple-400 font-medium">
                  Hunting
                </span>
              </div>
              <div className="text-[11px] text-muted-foreground font-mono">
                {formatCountdown(countdown)}
              </div>
            </div>
          )}
          <Button
            onClick={runDiscovery}
            disabled={loading}
            className="bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 shadow-lg shadow-purple-900/20 text-white"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Scanning
              </span>
            ) : data ? (
              "Scan Again"
            ) : (
              "Discover Flips"
            )}
          </Button>
        </div>
      </div>

      {/* Auto-discover controls */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Switch
                checked={autoDiscover}
                onCheckedChange={setAutoDiscover}
                className="data-[state=checked]:bg-purple-600"
              />
              <div>
                <div className="text-sm font-medium">Auto-Discover</div>
                <div className="text-[11px] text-muted-foreground">
                  {autoDiscover
                    ? "Hunting for new opportunities..."
                    : "Continuously scan eBay for new flips"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground">Every</span>
                <Select
                  value={String(intervalMin)}
                  onValueChange={(v) => setIntervalMin(Number(v))}
                >
                  <SelectTrigger className="w-24 h-8 text-xs bg-secondary/50 border-border/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10 min</SelectItem>
                    <SelectItem value="15">15 min</SelectItem>
                    <SelectItem value="30">30 min</SelectItem>
                    <SelectItem value="60">1 hour</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {lastRun && (
                <span className="text-[11px] text-muted-foreground">
                  Last:{" "}
                  {lastRun.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  {runCount > 1 && <span className="ml-2">Runs: {runCount}</span>}
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-red-900/50 bg-red-950/20">
          <CardContent className="p-3 text-red-400 text-sm">{error}</CardContent>
        </Card>
      )}

      {loading && !data && (
        <Card className="animate-shimmer">
          <CardContent className="p-10 text-center">
            <div className="inline-block h-10 w-10 border-[3px] border-muted border-t-purple-500 rounded-full animate-spin mb-4" />
            <p className="text-foreground font-medium">
              Scanning eBay categories...
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Searching 4 random categories per cycle (~15 seconds)
            </p>
          </CardContent>
        </Card>
      )}

      {loading && data && (
        <div className="fixed bottom-4 left-4 bg-card border rounded-lg px-4 py-2.5 flex items-center gap-2.5 shadow-xl z-20">
          <div className="h-4 w-4 border-2 border-muted border-t-purple-500 rounded-full animate-spin" />
          <span className="text-sm text-muted-foreground">
            Discovering...
          </span>
        </div>
      )}

      {/* Results */}
      {data && !loading && (
        <div className="space-y-3">
          {/* Stats bar */}
          <div className="flex items-center gap-4 text-[11px] text-muted-foreground px-1">
            <span>
              {data.queries_searched} categories searched
            </span>
            <span>{data.total_listings} listings analyzed</span>
            <span>{data.discoveries?.length || 0} opportunities found</span>
            {data.rate_limited && (
              <Badge variant="outline" className="text-amber-400 border-amber-800 text-[10px]">
                Slowed by eBay — will retry next cycle
              </Badge>
            )}
          </div>

          {/* Discovery cards */}
          {data.discoveries?.map((d, i) => (
            <Card
              key={d.group_key}
              className={`overflow-hidden transition-all ${
                d._isNew
                  ? "border-purple-800/50 shadow-sm shadow-purple-900/10"
                  : "border-border/50"
              }`}
            >
              {d._isNew && (
                <div className="h-0.5 w-full bg-gradient-to-r from-purple-600 to-pink-500" />
              )}
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold truncate">
                        {d.product}
                      </span>
                      {d._isNew && (
                        <Badge className="bg-gradient-to-r from-purple-600 to-pink-500 text-white border-0 text-[10px] px-1.5">
                          NEW
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                      <span>
                        Avg <span className="text-emerald-400 font-semibold">${d.avg_price}</span>
                      </span>
                      <span>
                        Median <span className="text-foreground font-medium">${d.median_price}</span>
                      </span>
                      <span>${d.min_price} - ${d.max_price} range</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="font-mono text-[11px]">
                        {d.total_sold} sold
                      </Badge>
                      <Badge variant="secondary" className="font-mono text-[11px]">
                        {d.sales_per_day}/day
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Sample listings */}
                {d.sample_listings?.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {d.sample_listings.map((l, j) => (
                      <div
                        key={j}
                        className="flex justify-between text-xs bg-secondary/30 rounded-lg px-3 py-1.5"
                      >
                        <span className="truncate mr-3 text-muted-foreground">
                          {l.title}
                        </span>
                        <span className="shrink-0 font-mono text-emerald-400 font-medium">
                          ${l.price.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-2 flex flex-wrap gap-1">
                  {d.source_queries?.map((q) => (
                    <span
                      key={q}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20"
                    >
                      {q}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}

          {data.discoveries?.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground text-sm">
                No grouped patterns found this cycle. The next scan will search
                different categories.
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {!data && !loading && (
        <Card>
          <CardContent className="p-10 text-center">
            <div className="text-3xl mb-3 opacity-20">?</div>
            <p className="text-muted-foreground text-sm">
              Click "Discover Flips" to scan eBay for opportunities beyond your
              tracked products
            </p>
            <p className="text-xs text-muted-foreground/60 mt-1">
              Each cycle searches 4 random categories from 22 total — covering
              toys, cards, collectibles, electronics, and hype items
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
