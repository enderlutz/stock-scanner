"""
Discovery Engine — scans eBay for hot flips you're NOT already tracking.

Uses the shared ebay.search_sold function which has built-in rate limiting
(4s between requests) and caching (5 min TTL). Each cycle picks a few random
queries to avoid hammering eBay.
"""

import random
import re
from collections import Counter
from services.ebay import search_sold

# Broad discovery queries across profitable resale categories
DISCOVERY_QUERIES = [
    # Toys & Fidgets
    "needoh squishy",
    "squishy fidget toy",
    "sensory squeeze toy",
    "dumpling squishy toy",
    # Trading Cards
    "pokemon tcg booster box sealed",
    "pokemon elite trainer box",
    "one piece card game booster",
    "pokemon 2026 sealed",
    # Collectible Figures
    "labubu pop mart",
    "pop mart blind box",
    "funko pop chase exclusive",
    "sonny angel figure",
    # Limited/Hype Items
    "stanley tumbler limited edition",
    "hot wheels super treasure hunt",
    "lego retired sealed",
    "squishmallow rare 2026",
    # Electronics
    "nintendo switch limited edition",
    "ps5 limited edition console",
    # Misc Hype
    "sold out toy 2026",
    "viral tiktok toy",
    "crocs jibbitz limited",
    "disney loungefly exclusive",
]


def _group_listings(listings: list[dict]) -> list[dict]:
    """Group similar listings by product name and compute stats."""
    groups = {}
    for item in listings:
        title = item["title"].lower()
        words = re.findall(r"[a-z]{3,}", title)
        noise = {"new", "lot", "set", "pack", "box", "with", "for", "the",
                 "and", "toy", "toys", "brand", "sealed", "rare", "free",
                 "shipping", "fast", "ship", "colors", "color", "may", "vary",
                 "piece", "pieces", "kids", "ages", "original"}
        sig_words = [w for w in words if w not in noise][:4]
        if len(sig_words) < 2:
            continue
        key = " ".join(sorted(sig_words[:3]))

        if key not in groups:
            groups[key] = {"listings": [], "titles": []}
        groups[key]["listings"].append(item)
        groups[key]["titles"].append(item["title"])

    results = []
    for key, group in groups.items():
        listings_in_group = group["listings"]
        if len(listings_in_group) < 2:
            continue

        prices = [l["price"] for l in listings_in_group]
        avg_price = sum(prices) / len(prices)
        median_price = sorted(prices)[len(prices) // 2]

        title_counts = Counter(l["title"] for l in listings_in_group)
        best_title = title_counts.most_common(1)[0][0]

        unique_dates = len(set(l.get("date", "") for l in listings_in_group))
        sales_per_day = len(listings_in_group) / max(unique_dates, 1)

        results.append({
            "product": best_title,
            "group_key": key,
            "total_sold": len(listings_in_group),
            "avg_price": round(avg_price, 2),
            "median_price": round(median_price, 2),
            "min_price": round(min(prices), 2),
            "max_price": round(max(prices), 2),
            "sales_per_day": round(sales_per_day, 1),
            "source_queries": list(set(l.get("source_query", "") for l in listings_in_group)),
            "sample_listings": listings_in_group[:3],
        })

    results.sort(key=lambda x: x["total_sold"] * x["avg_price"], reverse=True)
    return results


async def discover(queries_per_cycle: int = 3) -> dict:
    """Run a discovery cycle — pick random queries, find hot items.

    Uses shared rate limiter: 4s between requests + 5min cache.
    Default 3 queries per cycle = ~15 seconds total.
    """
    selected = random.sample(
        DISCOVERY_QUERIES, min(queries_per_cycle, len(DISCOVERY_QUERIES))
    )

    all_listings = []
    blocked = False
    queries_completed = 0

    for query in selected:
        result = await search_sold(query, max_results=30)

        if result.get("error") == "rate_limited":
            blocked = True
            break

        # Convert to discovery format (add source_query field)
        for listing in result.get("listings", []):
            listing["source_query"] = query
            all_listings.append(listing)

        queries_completed += 1

    grouped = _group_listings(all_listings)

    return {
        "queries_searched": queries_completed,
        "total_listings": len(all_listings),
        "discoveries": grouped[:20],
        "rate_limited": blocked,
        "queries_used": selected[:queries_completed],
    }
