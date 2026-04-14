import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const STATUS_CONFIG = {
  IN_STOCK: {
    label: "IN STOCK",
    badge: "bg-emerald-600 text-white hover:bg-emerald-600 border-0 shadow-sm shadow-emerald-900/30",
  },
  LIMITED_STOCK: {
    label: "LIMITED",
    badge: "bg-amber-600 text-white hover:bg-amber-600 border-0",
  },
  OUT_OF_STOCK: {
    label: "OUT OF STOCK",
    badge: "bg-transparent border-border text-muted-foreground hover:bg-transparent",
  },
  ONLINE_ONLY: {
    label: "ONLINE ONLY",
    badge: "bg-transparent border-blue-900/50 text-blue-400 hover:bg-transparent",
  },
  ERROR: {
    label: "ERROR",
    badge: "bg-transparent border-border text-muted-foreground/50 hover:bg-transparent",
  },
  UNKNOWN: {
    label: "UNKNOWN",
    badge: "bg-transparent border-border text-muted-foreground/50 hover:bg-transparent",
  },
};

export default function ScanResults({ results, inStockCount }) {
  if (!results || results.length === 0) {
    return (
      <Card>
        <CardContent className="p-10 text-center text-muted-foreground">
          No results. Try a different zip code or larger radius.
        </CardContent>
      </Card>
    );
  }

  const byStore = {};
  for (const r of results) {
    const key = `${r.retailer}-${r.store.store_id}`;
    if (!byStore[key])
      byStore[key] = { store: r.store, retailer: r.retailer, items: [] };
    byStore[key].items.push(r);
  }

  const storeGroups = Object.values(byStore).sort((a, b) => {
    const aStock = a.items.some(
      (i) => i.availability.status === "IN_STOCK" || i.availability.status === "LIMITED_STOCK"
    );
    const bStock = b.items.some(
      (i) => i.availability.status === "IN_STOCK" || i.availability.status === "LIMITED_STOCK"
    );
    if (aStock && !bStock) return -1;
    if (!aStock && bStock) return 1;
    return (a.store.distance || 0) - (b.store.distance || 0);
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Scan Results</h2>
        {inStockCount > 0 && (
          <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 animate-pulse-green">
            {inStockCount} found in stock
          </Badge>
        )}
      </div>

      {storeGroups.map(({ store, items, retailer }) => {
        const hasStock = items.some(
          (i) => i.availability.status === "IN_STOCK" || i.availability.status === "LIMITED_STOCK"
        );

        return (
          <Card
            key={`${retailer}-${store.store_id}`}
            className={`overflow-hidden transition-all ${
              hasStock
                ? "border-emerald-800/40 shadow-sm shadow-emerald-900/10"
                : "opacity-60 hover:opacity-80"
            }`}
          >
            {hasStock && (
              <div className="h-0.5 w-full bg-gradient-to-r from-emerald-600 to-emerald-400" />
            )}
            <CardContent className="p-4">
              {/* Store header */}
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="font-semibold flex items-center gap-2">
                    <span
                      className={`font-bold text-[11px] uppercase tracking-wider ${
                        retailer === "Best Buy" ? "text-yellow-500" : "text-red-500"
                      }`}
                    >
                      {retailer}
                    </span>
                    {store.name}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {store.address}, {store.city}, {store.state} {store.zip}
                    {store.distance > 0 && (
                      <span className="ml-1.5 opacity-60">
                        ({store.distance} mi)
                      </span>
                    )}
                  </div>
                </div>
                {hasStock && (
                  <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 border-0 shadow-sm">
                    HAS STOCK
                  </Badge>
                )}
              </div>

              {/* Products */}
              <div className="space-y-0">
                {items
                  .sort((a, b) => {
                    const order = { IN_STOCK: 0, LIMITED_STOCK: 1, ONLINE_ONLY: 2, OUT_OF_STOCK: 3, ERROR: 4, UNKNOWN: 5 };
                    return (order[a.availability.status] ?? 5) - (order[b.availability.status] ?? 5);
                  })
                  .map((item, idx) => {
                    const status = item.availability.status;
                    const config = STATUS_CONFIG[status] || STATUS_CONFIG.UNKNOWN;
                    const margin = item.product.resale_low - item.product.retail_price;
                    const marginPct = ((margin / item.product.retail_price) * 100).toFixed(0);

                    return (
                      <div key={`${item.store.store_id}-${item.product.tcin}`}>
                        {idx > 0 && <Separator className="my-2 opacity-30" />}
                        <div className="flex items-center justify-between py-1">
                          <div className="flex-1 min-w-0">
                            <div className="text-sm">{item.product.name}</div>
                            <div className="text-[11px] text-muted-foreground">
                              ${item.product.retail_price}
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0 ml-3">
                            {item.availability.quantity > 0 && (
                              <Badge variant="secondary" className="font-mono text-[11px]">
                                {item.availability.quantity}x
                              </Badge>
                            )}
                            {(status === "IN_STOCK" || status === "LIMITED_STOCK") && (
                              <span className="text-xs text-emerald-400 font-semibold hidden sm:block">
                                +${margin.toFixed(2)} ({marginPct}%)
                              </span>
                            )}
                            <Badge variant="outline" className={config.badge}>
                              {config.label}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
