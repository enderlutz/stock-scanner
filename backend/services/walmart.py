"""Walmart integration — generates direct links for manual stock checking.

Walmart's APIs are heavily protected by bot detection, so we can't reliably
query their inventory programmatically. Instead, we generate direct URLs
that the user can click to check stock at their local stores.
"""


def generate_product_url(item_id: str) -> str:
    return f"https://www.walmart.com/ip/{item_id}"


def generate_search_url(query: str) -> str:
    return f"https://www.walmart.com/search?q={query.replace(' ', '+')}"


def generate_store_check_url(item_id: str, store_id: str) -> str:
    return f"https://www.walmart.com/ip/{item_id}?store={store_id}"


def get_walmart_links(products: list[dict]) -> list[dict]:
    """Generate Walmart links for all products that have Walmart item IDs."""
    links = []
    for p in products:
        walmart = p.get("walmart", {})
        item_id = walmart.get("item_id")
        search_term = walmart.get("search", p.get("name", ""))

        if item_id:
            links.append({
                "product_id": p["id"],
                "product_name": p["name"],
                "retail_price": p["retail_price"],
                "resale_low": p["resale_low"],
                "resale_high": p["resale_high"],
                "url": generate_product_url(item_id),
                "type": "direct",
            })
        elif search_term:
            links.append({
                "product_id": p["id"],
                "product_name": p["name"],
                "retail_price": p["retail_price"],
                "resale_low": p["resale_low"],
                "resale_high": p["resale_high"],
                "url": generate_search_url(search_term),
                "type": "search",
            })
    return links
