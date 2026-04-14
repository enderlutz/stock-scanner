import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const CATEGORY_LABELS = {
  needoh: "Fidget / Squishy",
  tcg: "Trading Cards",
  collectible: "Collectibles",
};

const CATEGORY_COLORS = {
  needoh: "from-pink-600/20 to-purple-600/20",
  tcg: "from-yellow-600/20 to-orange-600/20",
  collectible: "from-blue-600/20 to-cyan-600/20",
};

export default function ProductGrid({ products }) {
  if (!products || products.length === 0) return null;

  const grouped = {};
  for (const p of products) {
    const cat = p.category || "other";
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(p);
  }

  return (
    <div className="space-y-8">
      {Object.entries(grouped).map(([category, items]) => (
        <div key={category}>
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-lg font-bold">
              {CATEGORY_LABELS[category] || category}
            </h2>
            <Badge variant="secondary" className="text-[10px] font-normal">
              {items.length}
            </Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                gradient={CATEGORY_COLORS[category]}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ProductCard({ product: p, gradient }) {
  const margin = p.resale_low - p.retail_price;
  const marginPct = ((margin / p.retail_price) * 100).toFixed(0);
  const highMargin = p.resale_high - p.retail_price;
  const highMarginPct = ((highMargin / p.retail_price) * 100).toFixed(0);

  const hasTarget = p.target?.tcin;
  const hasBestBuy = p.upc || p.bestbuy?.sku || p.bestbuy?.search;
  const hasWalmart = p.walmart?.item_id || p.walmart?.search;

  return (
    <Card className="group hover:border-muted-foreground/20 transition-all duration-200 overflow-hidden">
      <div className={`h-1 w-full bg-gradient-to-r ${gradient || "from-emerald-600/30 to-blue-600/30"}`} />
      <CardContent className="p-4 pt-3">
        <div className="flex items-start justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold leading-tight">{p.name}</h3>
          <div className="flex gap-1 shrink-0">
            {(p.tags?.includes("most_hyped") || p.tags?.includes("hot")) && (
              <Badge className="bg-gradient-to-r from-orange-600 to-red-600 text-white border-0 text-[10px] px-1.5 shadow-sm">
                HOT
              </Badge>
            )}
            {p.tags?.includes("target_exclusive") && (
              <Badge className="bg-red-600 text-white hover:bg-red-600 text-[10px] px-1.5">
                EXCL
              </Badge>
            )}
            {p.tags?.includes("chase_variant") && (
              <Badge className="bg-purple-600 text-white hover:bg-purple-600 text-[10px] px-1.5">
                CHASE
              </Badge>
            )}
          </div>
        </div>

        <div className="flex items-baseline gap-2 mb-3">
          <span className="text-[11px] text-muted-foreground">Retail</span>
          <span className="text-lg font-bold">${p.retail_price}</span>
        </div>

        <div className="bg-secondary/50 rounded-lg p-3 space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Resale</span>
            <span className="text-emerald-400 font-semibold">
              ${p.resale_low} - ${p.resale_high}
            </span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Profit</span>
            <span className="text-emerald-400 font-semibold">
              +${margin.toFixed(2)} to +${highMargin.toFixed(2)}
            </span>
          </div>
          <div className="w-full bg-secondary rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 rounded-full"
              style={{
                width: `${Math.min(100, Math.max(10, Number(marginPct) / 5))}%`,
              }}
            />
          </div>
          <div className="text-right text-[11px] text-emerald-500 font-medium">
            {marginPct}% - {highMarginPct}% margin
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {hasTarget && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
              Target
            </span>
          )}
          {hasBestBuy && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
              Best Buy
            </span>
          )}
          {hasWalmart && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
              Walmart
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
