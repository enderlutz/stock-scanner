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

const GRADE_STYLES = {
  A: "from-emerald-600 to-emerald-500",
  B: "from-blue-600 to-blue-500",
  C: "from-amber-600 to-amber-500",
  D: "from-red-600 to-red-500",
};

function playAlert() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.15, 0.3, 0.45].forEach((delay) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 1200;
      osc.type = "sine";
      gain.gain.value = 0.1;
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.08);
    });
  } catch {}
}

function ScoreBar({ label, value, max = 10 }) {
  const pct = (value / max) * 100;
  const color =
    value >= 7
      ? "from-emerald-500 to-emerald-400"
      : value >= 4
        ? "from-amber-500 to-amber-400"
        : "from-red-500 to-red-400";
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-[11px] text-muted-foreground w-16 shrink-0 text-right">
        {label}
      </span>
      <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${color} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-[11px] font-mono w-7 text-right text-muted-foreground">
        {value}
      </span>
    </div>
  );
}

function DeltaArrow({ delta }) {
  if (!delta || Math.abs(delta) < 0.1) return null;
  const up = delta > 0;
  return (
    <span
      className={`text-[10px] font-semibold ${up ? "text-emerald-400" : "text-red-400"}`}
    >
      {up ? "+" : ""}
      {delta.toFixed(1)}
    </span>
  );
}

function FlipCard({ item, rank, prevScore }) {
  const [expanded, setExpanded] = useState(false);
  const s = item.scores;
  const delta = prevScore != null ? s.total - prevScore : null;
  const isNew = prevScore == null && rank > 0;

  return (
    <div
      className={`border rounded-xl overflow-hidden cursor-pointer transition-all duration-200 ${
        expanded ? "bg-secondary/30" : "hover:bg-secondary/20"
      } ${
        rank <= 3
          ? "border-emerald-800/40 shadow-sm shadow-emerald-900/10"
          : "border-border/50"
      }`}
      onClick={() => setExpanded(!expanded)}
    >
      <div className="p-4 flex items-center gap-4">
        <div
          className={`text-base font-bold w-6 text-center shrink-0 ${
            rank === 1
              ? "text-amber-400"
              : rank === 2
                ? "text-slate-300"
                : rank === 3
                  ? "text-amber-600"
                  : "text-muted-foreground/50"
          }`}
        >
          {rank}
        </div>

        <div
          className={`h-12 w-12 rounded-xl bg-gradient-to-br ${GRADE_STYLES[s.grade]} flex flex-col items-center justify-center shrink-0 shadow-lg`}
        >
          <span className="text-white font-bold text-sm leading-none">
            {s.total}
          </span>
          <span className="text-white/70 text-[9px] font-medium">/10</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold truncate">
              {item.product_name}
            </span>
            <Badge
              className={`text-[10px] shrink-0 bg-gradient-to-r ${GRADE_STYLES[s.grade]} text-white border-0 shadow-sm`}
            >
              {s.grade}
            </Badge>
            <DeltaArrow delta={delta} />
          </div>
          <div className="flex items-center gap-2.5 mt-1 text-[11px]">
            <span className="text-muted-foreground">${item.retail_price}</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted-foreground/50">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
            <span className="text-foreground font-medium">
              ${item.median_sold_price}
            </span>
            <span className="text-emerald-400 font-semibold">
              +{item.margin_pct}%
            </span>
            <Separator orientation="vertical" className="h-3 mx-0.5" />
            <span className="text-muted-foreground">
              {item.sales_per_day}/day
            </span>
            <span className="text-muted-foreground">
              {item.total_sold} sold
            </span>
          </div>
        </div>

        <div className="text-right shrink-0 hidden sm:block">
          <div className="text-emerald-400 font-bold text-base">
            +${item.margin_dollar}
          </div>
          <div className="text-[10px] text-muted-foreground">per unit</div>
        </div>

        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`text-muted-foreground/40 transition-transform shrink-0 ${expanded ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>

      {expanded && (
        <div className="px-4 pb-4 pt-0 space-y-3">
          <Separator className="opacity-30" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">
                Score Breakdown
              </div>
              <ScoreBar label="Margin" value={s.margin} />
              <ScoreBar label="Velocity" value={s.velocity} />
              <ScoreBar label="Volume" value={s.volume} />
              <ScoreBar label="Acquire" value={s.acquisition} />
            </div>
            {item.top_listings?.length > 0 && (
              <div>
                <div className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium mb-2">
                  Recent eBay Sales
                </div>
                <div className="space-y-1.5">
                  {item.top_listings.map((l, i) => (
                    <div
                      key={i}
                      className="flex justify-between text-xs bg-secondary/40 rounded-lg px-3 py-1.5"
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
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function HotFlips() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Auto-refresh state
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [intervalMin, setIntervalMin] = useState(15);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [nextRefresh, setNextRefresh] = useState(null);
  const [refreshCount, setRefreshCount] = useState(0);

  // Track previous scores for delta arrows
  const prevScoresRef = useRef({});
  const timerRef = useRef(null);
  const countdownRef = useRef(null);

  const runAnalysis = useCallback(async (isAuto = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/hot-flips");
      if (!res.ok) throw new Error(`Failed (${res.status})`);
      const results = await res.json();

      // Check for new high-scorers
      if (isAuto && results.length > 0) {
        const prev = prevScoresRef.current;
        const newHighScorers = results.filter(
          (r) =>
            r.scores.total >= 7 &&
            (prev[r.product_id] == null || prev[r.product_id] < 7)
        );
        if (newHighScorers.length > 0) {
          playAlert();
          if (Notification.permission === "granted") {
            new Notification("Hot Flip Alert!", {
              body: newHighScorers
                .map(
                  (r) =>
                    `${r.product_name}: ${r.scores.total}/10 (+${r.margin_pct}% margin)`
                )
                .join("\n"),
              requireInteraction: true,
            });
          }
        }
      }

      // Save current scores as previous for next run
      const newPrev = {};
      if (data) {
        for (const item of data) {
          newPrev[item.product_id] = item.scores.total;
        }
      }
      prevScoresRef.current = newPrev;

      setData(results);
      setLastRefresh(new Date());
      setRefreshCount((c) => c + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [data]);

  // Auto-refresh timer
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    timerRef.current = null;
    countdownRef.current = null;

    if (autoRefresh) {
      const ms = intervalMin * 60 * 1000;
      const scheduleNext = () => setNextRefresh(new Date(Date.now() + ms));

      // Run immediately if no data yet
      if (!data) {
        runAnalysis(false).then(scheduleNext);
      } else {
        scheduleNext();
      }

      timerRef.current = setInterval(() => {
        runAnalysis(true).then(scheduleNext);
      }, ms);

      countdownRef.current = setInterval(() => {
        setNextRefresh((next) => {
          if (!next) return null;
          setCountdown(Math.max(0, Math.floor((next - Date.now()) / 1000)));
          return next;
        });
      }, 1000);
    } else {
      setNextRefresh(null);
      setCountdown(null);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [autoRefresh, intervalMin]);

  const formatCountdown = (s) => {
    if (s == null) return "--:--";
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Resell Score Leaderboard</h2>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Products ranked by flip potential — auto-updates to catch trends
          </p>
        </div>
        <div className="flex items-center gap-2">
          {autoRefresh && (
            <div className="text-right mr-2 hidden sm:block">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 bg-emerald-400 rounded-full animate-pulse" />
                <span className="text-[11px] text-emerald-400 font-medium">
                  Monitoring
                </span>
              </div>
              <div className="text-[11px] text-muted-foreground font-mono">
                {formatCountdown(countdown)}
              </div>
            </div>
          )}
          <Button
            onClick={() => runAnalysis(false)}
            disabled={loading}
            className="bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 shadow-lg shadow-emerald-900/20 text-white"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Analyzing
              </span>
            ) : data ? (
              "Refresh"
            ) : (
              "Analyze Market"
            )}
          </Button>
        </div>
      </div>

      {/* Auto-refresh controls */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Switch
                checked={autoRefresh}
                onCheckedChange={setAutoRefresh}
                className="data-[state=checked]:bg-emerald-600"
              />
              <div>
                <div className="text-sm font-medium">Auto-Monitor eBay</div>
                <div className="text-[11px] text-muted-foreground">
                  {autoRefresh
                    ? "Continuously scanning for hot flips..."
                    : "Automatically re-scan eBay sold prices"}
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
                    <SelectItem value="5">5 min</SelectItem>
                    <SelectItem value="10">10 min</SelectItem>
                    <SelectItem value="15">15 min</SelectItem>
                    <SelectItem value="30">30 min</SelectItem>
                    <SelectItem value="60">1 hour</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(lastRefresh || refreshCount > 0) && (
                <div className="text-[11px] text-muted-foreground">
                  {lastRefresh && (
                    <span>
                      Last:{" "}
                      {lastRefresh.toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  )}
                  {refreshCount > 1 && (
                    <span className="ml-2">Runs: {refreshCount}</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {autoRefresh && (
            <div className="mt-3 text-[11px] text-emerald-500 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full animate-pulse" />
              Will alert you with sound + notification when a product scores 7+
            </div>
          )}
        </CardContent>
      </Card>

      {/* Error */}
      {error && (
        <Card className="border-red-900/50 bg-red-950/20">
          <CardContent className="p-3 text-red-400 text-sm">{error}</CardContent>
        </Card>
      )}

      {/* Loading */}
      {loading && !data && (
        <Card className="animate-shimmer">
          <CardContent className="p-10 text-center">
            <div className="inline-block h-10 w-10 border-[3px] border-muted border-t-emerald-500 rounded-full animate-spin mb-4" />
            <p className="text-foreground font-medium">
              Scanning eBay sold data...
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Analyzing 21 products (~30 seconds)
            </p>
          </CardContent>
        </Card>
      )}

      {/* Loading overlay for refreshes */}
      {loading && data && (
        <div className="fixed bottom-4 left-4 bg-card border rounded-lg px-4 py-2.5 flex items-center gap-2.5 shadow-xl z-20">
          <div className="h-4 w-4 border-2 border-muted border-t-emerald-500 rounded-full animate-spin" />
          <span className="text-sm text-muted-foreground">
            Refreshing scores...
          </span>
        </div>
      )}

      {/* Leaderboard */}
      {data && !loading && (
        <div className="space-y-2">
          <div className="flex items-center gap-5 text-[11px] text-muted-foreground px-1">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-emerald-500" />
              7+ Great flip
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-amber-600 to-amber-500" />
              5-7 Decent
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-red-600 to-red-500" />
              &lt;5 Skip
            </span>
          </div>

          {data.map((item, i) => (
            <FlipCard
              key={item.product_id}
              item={item}
              rank={i + 1}
              prevScore={prevScoresRef.current[item.product_id]}
            />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!data && !loading && (
        <Card>
          <CardContent className="p-10 text-center">
            <div className="text-3xl mb-3 opacity-30">$</div>
            <p className="text-muted-foreground text-sm">
              Click "Analyze Market" or enable Auto-Monitor to start scanning
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
