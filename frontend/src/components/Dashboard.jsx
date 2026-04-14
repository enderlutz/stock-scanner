import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function Dashboard({
  zipCode,
  setZipCode,
  radius,
  setRadius,
  onScan,
  scanning,
  autoScan,
  setAutoScan,
  interval,
  setIntervalMin,
  lastScan,
  scanCount,
  notificationsEnabled,
  enableNotifications,
}) {
  const handleKeyDown = (e) => {
    if (e.key === "Enter") onScan();
  };

  return (
    <Card className="overflow-hidden">
      <div className="bg-gradient-to-r from-blue-600/10 via-transparent to-emerald-600/10 p-[1px]">
        <CardContent className="bg-card rounded-[inherit] p-6 space-y-5">
          {/* Main controls */}
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1 w-full space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Zip Code
              </label>
              <Input
                maxLength={5}
                value={zipCode}
                onChange={(e) =>
                  setZipCode(e.target.value.replace(/\D/g, "").slice(0, 5))
                }
                onKeyDown={handleKeyDown}
                placeholder="Enter zip"
                className="text-xl tracking-[0.3em] h-12 bg-secondary/50 border-border/50 font-mono text-center sm:text-left"
              />
            </div>

            <div className="w-full sm:w-44 space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Radius
              </label>
              <Select
                value={String(radius)}
                onValueChange={(v) => setRadius(Number(v))}
              >
                <SelectTrigger className="h-12 bg-secondary/50 border-border/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10 miles</SelectItem>
                  <SelectItem value="25">25 miles</SelectItem>
                  <SelectItem value="50">50 miles</SelectItem>
                  <SelectItem value="100">100 miles</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              onClick={onScan}
              disabled={scanning || zipCode.length !== 5}
              size="lg"
              className="w-full sm:w-auto h-12 px-10 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 shadow-lg shadow-emerald-900/25 text-white font-semibold"
            >
              {scanning ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Scanning
                </span>
              ) : (
                "Scan Stores"
              )}
            </Button>
          </div>

          <Separator className="opacity-50" />

          {/* Auto-scan controls */}
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <div className="flex items-center gap-3">
              <Switch
                checked={autoScan}
                onCheckedChange={(checked) => {
                  if (checked && !notificationsEnabled) enableNotifications();
                  setAutoScan(checked);
                }}
                disabled={zipCode.length !== 5}
                className="data-[state=checked]:bg-emerald-600"
              />
              <div>
                <div className="text-sm font-medium">Auto-Scan</div>
                <div className="text-[11px] text-muted-foreground">
                  {autoScan
                    ? "Monitoring for restocks..."
                    : "Continuously check for new stock"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground">Every</span>
                <Select
                  value={String(interval)}
                  onValueChange={(v) => setIntervalMin(Number(v))}
                >
                  <SelectTrigger className="w-24 h-8 text-xs bg-secondary/50 border-border/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 min</SelectItem>
                    <SelectItem value="2">2 min</SelectItem>
                    <SelectItem value="5">5 min</SelectItem>
                    <SelectItem value="10">10 min</SelectItem>
                    <SelectItem value="15">15 min</SelectItem>
                    <SelectItem value="30">30 min</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={enableNotifications}
                className={
                  notificationsEnabled
                    ? "border-emerald-800 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/30 text-[11px]"
                    : "text-[11px]"
                }
              >
                {notificationsEnabled ? "Alerts ON" : "Enable Alerts"}
              </Button>
            </div>
          </div>

          {/* Status bar */}
          {(lastScan || scanCount > 0) && (
            <div className="flex items-center gap-3 pt-1">
              {lastScan && (
                <span className="text-[11px] text-muted-foreground">
                  Last:{" "}
                  {lastScan.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
              )}
              {scanCount > 0 && (
                <span className="text-[11px] text-muted-foreground">
                  Scans: {scanCount}
                </span>
              )}
              {autoScan && (
                <Badge
                  variant="outline"
                  className="border-emerald-800/50 text-emerald-400 text-[10px]"
                >
                  Sound + desktop alerts active
                </Badge>
              )}
            </div>
          )}
        </CardContent>
      </div>
    </Card>
  );
}
