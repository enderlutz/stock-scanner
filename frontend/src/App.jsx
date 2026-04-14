import { useState, useEffect, useRef, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import Dashboard from "./components/Dashboard";
import ScanResults from "./components/ScanResults";
import ProductGrid from "./components/ProductGrid";
import WalmartLinks from "./components/WalmartLinks";
import EbaySold from "./components/EbaySold";
import HotFlips from "./components/HotFlips";
import Discovery from "./components/Discovery";

function playAlert() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.2, 0.4].forEach((delay) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 880;
      osc.type = "square";
      gain.gain.value = 0.15;
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.12);
    });
  } catch {}
}

function sendNotification(inStockItems) {
  if (Notification.permission !== "granted") return;
  const stores = [...new Set(inStockItems.map((i) => i.store.name))];
  const products = [...new Set(inStockItems.map((i) => i.product.name))];
  new Notification("Stock Alert!", {
    body: `${inStockItems.length} item(s) found at ${stores.join(", ")}.\n${products.join(", ")}`,
    requireInteraction: true,
  });
}

const TABS = [
  { id: "scanner", label: "Stock Scanner" },
  { id: "leaderboard", label: "Resell Scores" },
  { id: "discover", label: "Discovery" },
  { id: "ebay", label: "eBay Intel" },
  { id: "links", label: "Quick Links" },
  { id: "catalog", label: "Catalog" },
];

export default function App() {
  const [products, setProducts] = useState([]);
  const [scanData, setScanData] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("scanner");
  const [zipCode, setZipCode] = useState(
    () => localStorage.getItem("scanner_zip") || ""
  );
  const [radius, setRadius] = useState(
    () => Number(localStorage.getItem("scanner_radius")) || 25
  );

  const [autoScan, setAutoScan] = useState(false);
  const [interval, setIntervalMin] = useState(5);
  const [lastScan, setLastScan] = useState(null);
  const [nextScan, setNextScan] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [scanCount, setScanCount] = useState(0);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    typeof Notification !== "undefined" && Notification.permission === "granted"
  );

  const autoScanRef = useRef(null);
  const countdownRef = useRef(null);
  const prevInStockRef = useRef(new Set());

  useEffect(() => {
    if (zipCode.length === 5) localStorage.setItem("scanner_zip", zipCode);
  }, [zipCode]);
  useEffect(() => {
    localStorage.setItem("scanner_radius", String(radius));
  }, [radius]);

  useEffect(() => {
    fetch("/api/products")
      .then((r) => r.json())
      .then(setProducts)
      .catch(() => {});
  }, []);

  const runScan = useCallback(
    async (isAuto = false) => {
      if (zipCode.length !== 5) return;
      setScanning(true);
      setError(null);
      if (!isAuto) setScanData(null);
      try {
        const res = await fetch(
          `/api/scan?zip_code=${zipCode}&radius=${radius}&max_stores=5`
        );
        if (!res.ok) throw new Error(`Scan failed (${res.status})`);
        const data = await res.json();
        setScanData(data);
        setLastScan(new Date());
        setScanCount((c) => c + 1);

        const inStockItems = data.results.filter(
          (r) =>
            r.availability.status === "IN_STOCK" ||
            r.availability.status === "LIMITED_STOCK"
        );

        if (inStockItems.length > 0) {
          const newKeys = inStockItems.map(
            (i) => `${i.store.store_id}-${i.product.tcin}`
          );
          const prevKeys = prevInStockRef.current;
          const newFinds = newKeys.filter((k) => !prevKeys.has(k));
          if (newFinds.length > 0 || !isAuto) {
            playAlert();
            sendNotification(inStockItems);
          }
          prevInStockRef.current = new Set(newKeys);
        }
      } catch (e) {
        setError(e.message);
      } finally {
        setScanning(false);
      }
    },
    [zipCode, radius]
  );

  useEffect(() => {
    if (autoScanRef.current) clearInterval(autoScanRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    autoScanRef.current = null;
    countdownRef.current = null;

    if (autoScan && zipCode.length === 5) {
      const ms = interval * 60 * 1000;
      const scheduleNext = () => setNextScan(new Date(Date.now() + ms));
      runScan(true).then(scheduleNext);
      autoScanRef.current = setInterval(() => {
        runScan(true).then(scheduleNext);
      }, ms);
      countdownRef.current = setInterval(() => {
        setNextScan((next) => {
          if (!next) return null;
          setCountdown(Math.max(0, Math.floor((next - Date.now()) / 1000)));
          return next;
        });
      }, 1000);
    } else {
      setNextScan(null);
      setCountdown(null);
    }
    return () => {
      if (autoScanRef.current) clearInterval(autoScanRef.current);
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [autoScan, interval, zipCode, radius, runScan]);

  const enableNotifications = async () => {
    if (typeof Notification === "undefined") return;
    const perm = await Notification.requestPermission();
    setNotificationsEnabled(perm === "granted");
  };

  const inStock = scanData
    ? scanData.results.filter(
        (r) =>
          r.availability.status === "IN_STOCK" ||
          r.availability.status === "LIMITED_STOCK"
      )
    : [];

  const formatCountdown = (s) => {
    if (s == null) return "--:--";
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen bg-background">
      {/* ── Header ── */}
      <header className="relative border-b border-border/50 sticky top-0 z-20">
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/40 via-background to-blue-950/30" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shadow-lg shadow-emerald-900/30">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/>
                <path d="m21 21-4.3-4.3"/>
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent">
                FlipRadar
              </h1>
              <p className="text-[11px] text-muted-foreground -mt-0.5">
                Stock scanner & resale intelligence
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {autoScan && (
              <div className="text-right hidden sm:block">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 bg-emerald-400 rounded-full animate-pulse" />
                  <span className="text-[11px] text-emerald-400 font-medium">
                    Live
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground font-mono">
                  {formatCountdown(countdown)}
                </div>
              </div>
            )}
            {scanData && (
              <div className="flex gap-1">
                <StatPill
                  value={scanData.summary.in_stock}
                  label="In Stock"
                  color="emerald"
                />
                <StatPill
                  value={scanData.summary.out_of_stock}
                  label="Out"
                  color="red"
                />
                <StatPill
                  value={scanData.total_stores_checked}
                  label="Stores"
                  color="default"
                />
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Tab Navigation ── */}
      <nav className="border-b border-border/50 bg-card/30 backdrop-blur-sm sticky top-[73px] z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex gap-1 overflow-x-auto py-1 -mb-px scrollbar-none">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? "text-emerald-400 bg-emerald-500/10 border-b-2 border-emerald-400"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* ── Content ── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Scanner Tab */}
        {activeTab === "scanner" && (
          <>
            <Dashboard
              zipCode={zipCode}
              setZipCode={setZipCode}
              radius={radius}
              setRadius={setRadius}
              onScan={() => runScan(false)}
              scanning={scanning}
              autoScan={autoScan}
              setAutoScan={setAutoScan}
              interval={interval}
              setIntervalMin={setIntervalMin}
              lastScan={lastScan}
              scanCount={scanCount}
              notificationsEnabled={notificationsEnabled}
              enableNotifications={enableNotifications}
            />

            {error && (
              <Card className="border-red-900/50 bg-red-950/20">
                <CardContent className="p-4 text-red-400 text-sm">
                  {error}
                </CardContent>
              </Card>
            )}

            {scanning && !scanData && (
              <Card className="animate-shimmer">
                <CardContent className="p-10 text-center">
                  <div className="inline-block h-10 w-10 border-[3px] border-muted border-t-emerald-500 rounded-full animate-spin mb-4" />
                  <p className="text-foreground font-medium">
                    Scanning stores near {zipCode}...
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Checking {products.filter((p) => p.target?.tcin).length}{" "}
                    products across up to 5 Target stores
                  </p>
                </CardContent>
              </Card>
            )}

            {scanData && !scanning && (
              <ScanResults
                results={scanData.results}
                inStockCount={inStock.length}
              />
            )}

            {scanning && scanData && (
              <div className="fixed bottom-4 right-4 bg-card border rounded-lg px-4 py-2.5 flex items-center gap-2.5 shadow-xl z-20">
                <div className="h-4 w-4 border-2 border-muted border-t-emerald-500 rounded-full animate-spin" />
                <span className="text-sm text-muted-foreground">
                  Rescanning...
                </span>
              </div>
            )}

            {inStock.length > 0 && (
              <Card className="border-emerald-800/50 bg-gradient-to-br from-emerald-950/30 to-background animate-glow">
                <CardContent className="p-5">
                  <h3 className="text-emerald-400 font-semibold mb-4 text-sm uppercase tracking-wider">
                    Profit Potential
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <ProfitStat
                      label="Units Available"
                      value={inStock.length}
                    />
                    <ProfitStat
                      label="Total Cost"
                      value={`$${inStock.reduce((s, r) => s + r.product.retail_price, 0).toFixed(2)}`}
                    />
                    <ProfitStat
                      label="Resale Value"
                      value={`$${inStock.reduce((s, r) => s + r.product.resale_low, 0).toFixed(2)}`}
                      highlight
                    />
                    <ProfitStat
                      label="Est. Profit"
                      value={`$${inStock.reduce((s, r) => s + (r.product.resale_low - r.product.retail_price), 0).toFixed(2)}`}
                      highlight
                    />
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {/* Leaderboard Tab */}
        {activeTab === "leaderboard" && <HotFlips />}

        {/* Discovery Tab */}
        {activeTab === "discover" && <Discovery />}

        {/* eBay Tab */}
        {activeTab === "ebay" && <EbaySold />}

        {/* Quick Links Tab */}
        {activeTab === "links" && <WalmartLinks />}

        {/* Catalog Tab */}
        {activeTab === "catalog" && <ProductGrid products={products} />}
      </main>
    </div>
  );
}

function StatPill({ value, label, color }) {
  const colors = {
    emerald: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    red: "bg-red-500/15 text-red-400 border-red-500/20",
    default: "bg-secondary text-foreground border-border",
  };
  return (
    <div
      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${colors[color]}`}
    >
      <span className="font-bold">{value}</span>
      <span className="opacity-70 hidden sm:inline">{label}</span>
    </div>
  );
}

function ProfitStat({ label, value, highlight }) {
  return (
    <div className="bg-secondary/50 rounded-lg p-3 text-center">
      <div className="text-[11px] text-muted-foreground uppercase tracking-wide mb-1">
        {label}
      </div>
      <div
        className={`text-xl font-bold ${highlight ? "text-emerald-400" : "text-foreground"}`}
      >
        {value}
      </div>
    </div>
  );
}
