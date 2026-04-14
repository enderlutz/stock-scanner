import re
import time
import random
import asyncio
from services.http_client import get_html

# ── Global rate limiter ──────────────────────────────────────────
_lock = asyncio.Lock()
_last_request_time = 0.0
_MIN_DELAY = 4.0

# ── Response cache (5 min TTL) ───────────────────────────────────
_cache: dict[str, tuple[float, dict]] = {}
_CACHE_TTL = 300


async def search_sold(query: str, max_results: int = 30) -> dict:
    """Search eBay sold/completed listings with Chrome TLS impersonation."""
    cache_key = f"{query}:{max_results}"
    now = time.time()

    if cache_key in _cache:
        cached_time, cached_data = _cache[cache_key]
        if now - cached_time < _CACHE_TTL:
            return cached_data

    async with _lock:
        # Re-check cache after lock
        if cache_key in _cache:
            cached_time, cached_data = _cache[cache_key]
            if now - cached_time < _CACHE_TTL:
                return cached_data

        # Enforce min delay
        global _last_request_time
        elapsed = time.time() - _last_request_time
        if elapsed < _MIN_DELAY:
            await asyncio.sleep(_MIN_DELAY - elapsed + random.uniform(0.5, 1.5))

        _last_request_time = time.time()

        params = {
            "_nkw": query,
            "LH_Complete": "1",
            "LH_Sold": "1",
            "_sop": "13",
            "_ipg": "60",
        }

        html = await get_html(
            "https://www.ebay.com/sch/i.html",
            params=params,
            referer="https://www.ebay.com/",
        )

        if not html or "Pardon Our Interruption" in html or len(html) < 30000:
            return {
                "error": "rate_limited",
                "query": query,
                "listings": [],
                "stats": {},
            }

        result = _parse_sold_listings(html, query, max_results)

        if result.get("listings"):
            _cache[cache_key] = (time.time(), result)

        return result


def _parse_sold_listings(html: str, query: str, max_results: int) -> dict:
    prices_raw = re.findall(r">\$(\d+(?:,\d{3})*\.\d{2})<", html)
    sold_dates = re.findall(r"Sold\s+(\w+\s+\d+,?\s*\d*)", html)

    keywords = query.lower().split()
    all_text = re.findall(r">([^<]{20,120})<", html)
    seen = set()
    titles = []
    skip_starts = (
        "Shop on", "New Listing", "Results matching",
        "Buy It Now", "Free shipping", "Brand New", "Pre-Owned",
        "Top Rated", "Returns accepted",
    )
    skip_phrases = (
        "for sale | eBay", "Brain Teasers", "Stress Balls",
        "Action Figures", "Building Toys", "results for",
    )
    for t in all_text:
        t_clean = t.strip()
        t_lower = t_clean.lower()
        if (
            t_clean
            and t_clean not in seen
            and any(kw in t_lower for kw in keywords)
            and not t_clean.startswith(skip_starts)
            and not any(sp.lower() in t_lower for sp in skip_phrases)
            and len(t_clean) > 20
        ):
            seen.add(t_clean)
            titles.append(t_clean)

    count = min(len(titles), len(prices_raw), len(sold_dates), max_results)
    listings = []
    for i in range(count):
        try:
            price = float(prices_raw[i].replace(",", ""))
        except ValueError:
            continue
        listings.append({
            "title": titles[i].replace("&amp;", "&"),
            "price": price,
            "date": sold_dates[i].strip(),
        })

    if listings:
        prices = [l["price"] for l in listings]
        stats = {
            "avg_price": round(sum(prices) / len(prices), 2),
            "min_price": min(prices),
            "max_price": max(prices),
            "median_price": round(sorted(prices)[len(prices) // 2], 2),
            "total_sold": len(listings),
        }
    else:
        stats = {}

    return {
        "query": query,
        "listings": listings,
        "stats": stats,
    }
