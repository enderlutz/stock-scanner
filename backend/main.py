from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from services.products import PRODUCTS, get_target_products, get_bestbuy_products
from services.target import scan_all as target_scan, find_stores as target_stores
from services import bestbuy
from services.walmart import get_walmart_links
from services.ebay import search_sold
from services.resell_score import analyze_all, analyze_one
from services.discovery import discover

app = FastAPI(title="Stock Scanner")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/products")
async def get_products():
    return PRODUCTS


@app.get("/api/status")
async def get_status():
    return {
        "bestbuy_configured": bestbuy.is_configured(),
        "total_products": len(PRODUCTS),
        "target_scannable": len(get_target_products()),
        "bestbuy_scannable": len(get_bestbuy_products()) if bestbuy.is_configured() else 0,
    }


@app.get("/api/scan")
async def scan(
    zip_code: str = Query(..., min_length=5, max_length=5),
    radius: int = Query(default=25, ge=5, le=100),
    max_stores: int = Query(default=5, ge=1, le=15),
):
    # Run Target and Best Buy scans
    target_results = await target_scan(zip_code, PRODUCTS, radius, max_stores)
    bestbuy_results = await bestbuy.scan_all(zip_code, PRODUCTS, max_results=max_stores)

    all_results = target_results + bestbuy_results

    in_stock = [r for r in all_results if r["availability"]["status"] in ("IN_STOCK", "LIMITED_STOCK")]
    out_of_stock = [r for r in all_results if r["availability"]["status"] == "OUT_OF_STOCK"]
    errors = [r for r in all_results if r["availability"]["status"] in ("ERROR", "UNKNOWN")]

    in_stock.sort(key=lambda r: r["store"].get("distance", 999))

    # Unique stores across all retailers
    all_store_ids = set()
    for r in all_results:
        all_store_ids.add(f"{r['retailer']}-{r['store']['store_id']}")

    return {
        "zip_code": zip_code,
        "radius": radius,
        "total_stores_checked": len(all_store_ids),
        "total_products_checked": len(set(r["product"]["id"] for r in all_results)),
        "retailers": {
            "target": len(target_results),
            "bestbuy": len(bestbuy_results),
        },
        "summary": {
            "in_stock": len(in_stock),
            "out_of_stock": len(out_of_stock),
            "errors": len(errors),
        },
        "results": in_stock + out_of_stock + errors,
    }


@app.get("/api/retailer-links")
async def retailer_links():
    return {
        "walmart": get_walmart_links(PRODUCTS),
        "bestbuy": bestbuy.get_bestbuy_links(PRODUCTS),
    }


@app.get("/api/ebay/sold")
async def ebay_sold(
    query: str = Query(..., min_length=2),
    max_results: int = Query(default=30, ge=5, le=60),
):
    return await search_sold(query, max_results)


@app.get("/api/hot-flips")
async def hot_flips():
    """Analyze all products and return ranked by resell score."""
    return await analyze_all(PRODUCTS)


@app.get("/api/hot-flips/{product_id}")
async def hot_flip_single(product_id: int):
    """Analyze a single product."""
    product = next((p for p in PRODUCTS if p["id"] == product_id), None)
    if not product:
        return {"error": "Product not found"}
    return await analyze_one(product)


@app.get("/api/discover")
async def discover_flips(
    queries: int = Query(default=4, ge=1, le=8),
):
    """Discover new flip opportunities by scanning eBay categories."""
    return await discover(queries_per_cycle=queries)


@app.get("/api/stores")
async def get_stores(
    zip_code: str = Query(..., min_length=5, max_length=5),
    radius: int = Query(default=25, ge=5, le=100),
):
    stores = await target_stores(zip_code, radius)
    return {"zip_code": zip_code, "stores": stores}
