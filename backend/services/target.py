import asyncio
import random
from services.http_client import get_json

TARGET_API_KEY = "9f36aeafbe60771e321a7cc95a78140772ab3e96"
BASE_URL = "https://redsky.target.com/redsky_aggregations/v1/web"

# Max 2 concurrent Target requests
_semaphore = asyncio.Semaphore(2)


async def find_stores(zip_code: str, radius: int = 25, limit: int = 10) -> list[dict]:
    params = {
        "key": TARGET_API_KEY,
        "limit": limit,
        "within": radius,
        "place": zip_code,
    }
    data = await get_json(
        f"{BASE_URL}/nearby_stores_v1",
        params=params,
        origin="https://www.target.com",
        referer="https://www.target.com/",
    )
    if not data:
        return []

    stores = []
    try:
        raw_stores = data["data"]["nearby_stores"]["stores"]
    except (KeyError, TypeError):
        raw_stores = data.get("stores", data.get("data", {}).get("stores", []))

    for s in raw_stores:
        addr = s.get("mailing_address", s.get("address", {}))
        stores.append({
            "store_id": str(s.get("store_id", "")),
            "name": s.get("location_name", s.get("store_name", "Target")),
            "address": addr.get("address_line1", ""),
            "city": addr.get("city", ""),
            "state": addr.get("region", addr.get("state", "")),
            "zip": addr.get("postal_code", addr.get("zip_code", "")),
            "distance": s.get("distance", 0),
            "phone": s.get("main_voice_phone_number", ""),
        })
    return stores


async def check_availability(tcin: str, store_id: str, zip_code: str) -> dict:
    async with _semaphore:
        await asyncio.sleep(random.uniform(0.5, 2.0))

        params = {
            "key": TARGET_API_KEY,
            "tcin": tcin,
            "store_id": store_id,
            "zip": zip_code,
        }
        data = await get_json(
            f"{BASE_URL}/product_fulfillment_v1",
            params=params,
            origin="https://www.target.com",
            referer="https://www.target.com/",
        )
        if not data:
            return {"status": "ERROR", "quantity": 0}

        return _parse_availability(data)


def _parse_availability(data: dict) -> dict:
    result = {
        "status": "UNKNOWN",
        "quantity": 0,
        "pickup": "UNKNOWN",
        "in_store": "UNKNOWN",
        "shipping": "UNKNOWN",
        "sold_out_everywhere": False,
    }
    try:
        product = data["data"]["product"]
        fulfillment = product.get("fulfillment", {})

        result["sold_out_everywhere"] = fulfillment.get(
            "is_out_of_stock_in_all_store_locations", False
        )

        store_options = fulfillment.get("store_options", [])
        if store_options:
            opt = store_options[0]
            qty = opt.get("location_available_to_promise_quantity", 0)
            result["quantity"] = int(qty)

            pickup = opt.get("order_pickup", {})
            result["pickup"] = pickup.get("availability_status", "UNKNOWN")

            in_store = opt.get("in_store_only", {})
            result["in_store"] = in_store.get("availability_status", "UNKNOWN")

            if result["in_store"] == "IN_STOCK" or result["pickup"] == "IN_STOCK":
                result["status"] = "IN_STOCK"
            elif result["in_store"] == "LIMITED_STOCK" or result["pickup"] == "LIMITED_STOCK":
                result["status"] = "LIMITED_STOCK"
            elif qty > 0:
                result["status"] = "IN_STOCK"
            else:
                result["status"] = "OUT_OF_STOCK"

        shipping = fulfillment.get("shipping_options", {})
        result["shipping"] = shipping.get("availability_status", "UNKNOWN")

        if result["status"] == "OUT_OF_STOCK" and result["shipping"] == "IN_STOCK":
            result["status"] = "ONLINE_ONLY"

    except (KeyError, TypeError, IndexError):
        pass

    return result


async def scan_all(
    zip_code: str, products: list[dict], radius: int = 25, max_stores: int = 5
) -> list[dict]:
    stores = await find_stores(zip_code, radius, limit=max_stores)
    if not stores:
        return []

    target_products = [p for p in products if p.get("target", {}).get("tcin")]

    tasks = []
    for store in stores:
        for product in target_products:
            tasks.append(_check_one(store, product, zip_code))

    results = await asyncio.gather(*tasks, return_exceptions=True)
    return [r for r in results if isinstance(r, dict)]


async def _check_one(store: dict, product: dict, zip_code: str) -> dict:
    tcin = product["target"]["tcin"]
    availability = await check_availability(tcin, store["store_id"], zip_code)
    return {
        "retailer": "Target",
        "store": store,
        "product": {
            "id": product["id"],
            "name": product["name"],
            "tcin": tcin,
            "retail_price": product["retail_price"],
            "resale_low": product["resale_low"],
            "resale_high": product["resale_high"],
        },
        "availability": availability,
    }
