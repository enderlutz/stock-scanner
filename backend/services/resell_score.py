"""
Resell Score Engine

Computes a 1-10 weighted score for each product based on:
  - Margin (30%): profit potential vs retail price
  - Velocity (25%): how fast items sell on eBay
  - Volume (20%): total market demand / liquidity
  - Acquisition (25%): how easy the item is to find and buy

Higher score = better flip opportunity.
"""

import asyncio
import math
from services.ebay import search_sold

# ── Score weights ────────────────────────────────────────────────
W_MARGIN = 0.30
W_VELOCITY = 0.25
W_VOLUME = 0.20
W_ACQUISITION = 0.25


def _margin_score(margin_pct: float) -> float:
    """Score 1-10 based on profit margin percentage."""
    if margin_pct < 20:
        return 1.0
    elif margin_pct < 50:
        return 2.0 + (margin_pct - 20) / 30 * 1.0  # 2-3
    elif margin_pct < 100:
        return 3.0 + (margin_pct - 50) / 50 * 2.0  # 3-5
    elif margin_pct < 200:
        return 5.0 + (margin_pct - 100) / 100 * 2.0  # 5-7
    elif margin_pct < 400:
        return 7.0 + (margin_pct - 200) / 200 * 2.0  # 7-9
    else:
        return min(10.0, 9.0 + (margin_pct - 400) / 200)  # 9-10


def _velocity_score(sales_per_day: float) -> float:
    """Score 1-10 based on sales velocity (items sold per day)."""
    if sales_per_day <= 0:
        return 1.0
    # Logarithmic scale: 1/day=3, 5/day=5.6, 10/day=7, 30/day=9, 60/day=10
    return min(10.0, max(1.0, math.log2(sales_per_day + 1) * 2.5))


def _volume_score(total_sold: int) -> float:
    """Score 1-10 based on total listings found (max 60 from eBay)."""
    if total_sold <= 0:
        return 1.0
    # Linear with cap: 6=1, 15=2.5, 30=5, 45=7.5, 60=10
    return min(10.0, max(1.0, total_sold / 6.0))


def _acquisition_score(product: dict) -> float:
    """Score 1-10 based on how easy the item is to find and buy.

    Factors:
    - Number of retailers carrying it (Target, Best Buy, Walmart)
    - Price point (cheaper = easier to buy in bulk)
    - Scarcity signals from tags
    """
    score = 5.0  # Start neutral

    # Retailer coverage: more retailers = easier to find
    retailers = 0
    if product.get("target", {}).get("tcin"):
        retailers += 1
    if product.get("upc") or product.get("bestbuy", {}).get("search"):
        retailers += 1
    if product.get("walmart", {}).get("item_id") or product.get("walmart", {}).get("search"):
        retailers += 1

    score += (retailers - 1) * 1.5  # 0 retailers = 3.5, 3 retailers = 8

    # Price point: cheaper items are easier to buy in volume
    price = product.get("retail_price", 50)
    if price < 10:
        score += 1.5  # Cheap, can buy lots
    elif price < 25:
        score += 0.5
    elif price < 60:
        score += 0
    else:
        score -= 1.0  # Expensive, fewer units with limited capital

    # Scarcity signals
    tags = product.get("tags", [])
    if "sold_out_everywhere" in tags or "most_hyped" in tags:
        score -= 2.0  # Very hard to find
    if "chase_variant" in tags:
        score -= 1.5  # Luck-dependent
    if "target_exclusive" in tags:
        score -= 0.5  # Limited to one retailer

    return min(10.0, max(1.0, score))


def compute_score(product: dict, ebay_data: dict) -> dict:
    """Compute the full resell score for a product."""
    stats = ebay_data.get("stats", {})
    listings = ebay_data.get("listings", [])

    retail = product.get("retail_price", 0)
    avg_sold = stats.get("avg_price", 0)
    median_sold = stats.get("median_price", 0)
    total_sold = stats.get("total_sold", 0)

    # Use median for margin (more resistant to outliers)
    price_for_margin = median_sold if median_sold > 0 else avg_sold
    margin_pct = ((price_for_margin - retail) / retail * 100) if retail > 0 else 0
    margin_dollar = price_for_margin - retail

    # Velocity: estimate from dates
    # eBay returns recent sold items, typically within last 30 days
    # If all dates are today, velocity is very high
    dates = [l.get("date", "") for l in listings]
    unique_dates = len(set(dates))
    if unique_dates <= 1 and total_sold > 0:
        # All sold on same day = high velocity
        sales_per_day = float(total_sold)
    elif unique_dates > 1:
        sales_per_day = total_sold / max(unique_dates, 1)
    else:
        sales_per_day = 0

    # Compute sub-scores
    m_score = _margin_score(margin_pct)
    v_score = _velocity_score(sales_per_day)
    vol_score = _volume_score(total_sold)
    a_score = _acquisition_score(product)

    # Weighted total
    total = (
        m_score * W_MARGIN
        + v_score * W_VELOCITY
        + vol_score * W_VOLUME
        + a_score * W_ACQUISITION
    )
    total = round(total, 1)

    # Determine grade
    if total >= 8:
        grade = "A"
    elif total >= 6:
        grade = "B"
    elif total >= 4:
        grade = "C"
    else:
        grade = "D"

    return {
        "product_id": product["id"],
        "product_name": product["name"],
        "category": product.get("category", ""),
        "retail_price": retail,
        "avg_sold_price": avg_sold,
        "median_sold_price": median_sold,
        "margin_pct": round(margin_pct, 1),
        "margin_dollar": round(margin_dollar, 2),
        "sales_per_day": round(sales_per_day, 1),
        "total_sold": total_sold,
        "scores": {
            "margin": round(m_score, 1),
            "velocity": round(v_score, 1),
            "volume": round(vol_score, 1),
            "acquisition": round(a_score, 1),
            "total": total,
            "grade": grade,
        },
        "top_listings": listings[:5],
    }


# ── eBay search queries per product ─────────────────────────────
_EBAY_QUERIES = {
    1: "needoh nice cube glitter glow",
    2: "needoh fuzz ball",
    3: "needoh mello mallo",
    4: "needoh teenie funky pups",
    5: "needoh nice cream cone",
    6: "needoh glow dark",
    7: "needoh cool cats",
    8: "needoh color change",
    9: "needoh chicka deedo",
    10: "needoh marble egg",
    11: "needoh nice cube",
    12: "needoh gumdrop",
    13: "pokemon day 2026 collection",
    14: "pokemon ascended heroes elite trainer box",
    15: "pokemon ascended heroes booster bundle",
    16: "pokemon day 2026 collection 2 pack",
    17: "pokemon ascended heroes poster collection",
    18: "one piece tcg booster box",
    19: "labubu blind box",
    20: "hot wheels collector 2026",
    21: "squishmallows limited edition",
}


async def analyze_all(products: list[dict]) -> list[dict]:
    """Run resell analysis on all products. Returns sorted by score."""
    results = []
    for product in products:
        query = _EBAY_QUERIES.get(product["id"], product["name"])
        ebay_data = await search_sold(query, max_results=30)
        score_data = compute_score(product, ebay_data)
        results.append(score_data)

    # Sort by total score descending
    results.sort(key=lambda x: x["scores"]["total"], reverse=True)
    return results


async def analyze_one(product: dict) -> dict:
    """Run resell analysis on a single product."""
    query = _EBAY_QUERIES.get(product["id"], product["name"])
    ebay_data = await search_sold(query, max_results=30)
    return compute_score(product, ebay_data)
