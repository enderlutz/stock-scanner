import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const RETAILER_STYLES = {
  bestbuy: { label: "BEST BUY", color: "text-yellow-500", dot: "bg-yellow-500" },
  walmart: { label: "WALMART", color: "text-blue-500", dot: "bg-blue-500" },
};

export default function WalmartLinks() {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch("/api/retailer-links")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) return null;
  const retailers = Object.entries(data).filter(([, links]) => links.length > 0);
  if (retailers.length === 0) return null;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">Quick Links</h2>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Best Buy & Walmart block automated scanning — click to check
          stock directly
        </p>
      </div>

      {retailers.map(([retailer, links]) => {
        const style = RETAILER_STYLES[retailer] || {
          label: retailer.toUpperCase(),
          color: "text-foreground",
          dot: "bg-foreground",
        };
        return (
          <Card key={retailer}>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                <span className={`font-bold text-xs uppercase tracking-wider ${style.color}`}>
                  {style.label}
                </span>
                <span className="text-[11px] text-muted-foreground ml-1">
                  {links.length} products
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {links.map((link) => {
                  const margin = link.resale_low - link.retail_price;
                  return (
                    <a
                      key={`${retailer}-${link.product_id}`}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 rounded-lg bg-secondary/40 hover:bg-secondary/70 border border-transparent hover:border-border/50 transition-all group"
                    >
                      <div className="min-w-0">
                        <div className="text-sm truncate group-hover:text-foreground transition-colors">
                          {link.product_name}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          ${link.retail_price} retail
                          <span className="text-emerald-500 ml-1.5">
                            +${margin.toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="text-muted-foreground/30 group-hover:text-muted-foreground transition-colors shrink-0 ml-2"
                      >
                        <path d="M7 17 17 7M7 7h10v10" />
                      </svg>
                    </a>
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
