import asyncio
import os
import httpx

BASE_URL = "https://api.bestbuy.com/v1"

# Free API key from developer.bestbuy.com (needs business email)
API_KEY = os.environ.get("BESTBUY_API_KEY", "")


def is_configured() -> bool:
    return bool(API_KEY)


def generate_product_url(search_term: str) -> str:
    return f"https://www.bestbuy.com/site/searchpage.jsp?st={search_term.replace(' ', '+')}"


def get_bestbuy_links(products: list[dict]) -> list[dict]:
    """Generate Best Buy links for products that are sold there."""
    links = []
    for p in products:
        bb = p.get("bestbuy", {})
        search = bb.get("search", "")
        sku = bb.get("sku")

        if not search and not sku and not p.get("upc"):
            continue

        url = generate_product_url(search or p["name"])

        links.append({
            "product_id": p["id"],
            "product_name": p["name"],
            "retail_price": p["retail_price"],
            "resale_low": p["resale_low"],
            "resale_high": p["resale_high"],
            "url": url,
            "type": "search",
        })
    return links


# ── API-based scanning (requires BESTBUY_API_KEY) ────────────────

async def check_store_availability(sku: int, zip_code: str) -> list[dict]:
    if not API_KEY:
        return []
    url = f"{BASE_URL}/products/{sku}/stores.json"
    params = {"postalCode": zip_code, "apiKey": API_KEY}
    async with httpx.AsyncClient(timeout=15) as client:
        try:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()
            return [
                {
                    "store_id": str(s.get("storeId", "")),
                    "name": s.get("name", "Best Buy"),
                    "address": s.get("address", ""),
                    "city": s.get("city", ""),
                    "state": s.get("region", ""),
                    "zip": s.get("postalCode", ""),
                    "distance": s.get("distance", 0),
                    "phone": s.get("phone", ""),
                    "low_stock": s.get("lowStock", False),
                }
                for s in data.get("stores", [])
            ]
        except Exception as e:
            print(f"[BestBuy] Store availability failed for SKU {sku}: {e}")
    return []


async def find_sku_by_upc(upc: str) -> int | None:
    if not API_KEY:
        return None
    url = f"{BASE_URL}/products(upc={upc})"
    params = {"apiKey": API_KEY, "format": "json", "show": "sku,name"}
    async with httpx.AsyncClient(timeout=15) as client:
        try:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            products = resp.json().get("products", [])
            if products:
                return products[0].get("sku")
        except Exception as e:
            print(f"[BestBuy] UPC lookup failed: {e}")
    return None


_sku_cache: dict[str, int | None] = {}


async def scan_all(
    zip_code: str, products: list[dict], max_results: int = 5
) -> list[dict]:
    """Scan Best Buy stores. Only works with API key configured."""
    if not API_KEY:
        return []

    results = []
    for p in products:
        upc = p.get("upc")
        if not upc:
            continue

        if upc in _sku_cache:
            sku = _sku_cache[upc]
        else:
            sku = await find_sku_by_upc(upc)
            _sku_cache[upc] = sku

        if not sku:
            continue

        stores = await check_store_availability(sku, zip_code)
        for store in stores[:max_results]:
            results.append({
                "retailer": "Best Buy",
                "store": store,
                "product": {
                    "id": p["id"],
                    "name": p["name"],
                    "tcin": None,
                    "retail_price": p["retail_price"],
                    "resale_low": p["resale_low"],
                    "resale_high": p["resale_high"],
                },
                "availability": {
                    "status": "LIMITED_STOCK" if store.get("low_stock") else "IN_STOCK",
                    "quantity": 0,
                    "pickup": "IN_STOCK",
                    "in_store": "IN_STOCK",
                    "shipping": "UNKNOWN",
                    "sold_out_everywhere": False,
                },
            })
        await asyncio.sleep(0.3)

    return results
