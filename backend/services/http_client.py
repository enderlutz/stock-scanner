"""
Shared HTTP client using curl_cffi for browser TLS fingerprint impersonation.

This replaces httpx throughout the app. curl_cffi impersonates Chrome's
TLS/JA3/HTTP2 fingerprint, making requests indistinguishable from a real
browser to bot detection systems like:
  - F5 Shape Security (Target)
  - Akamai Bot Manager (eBay)
  - PerimeterX (Walmart)
  - Cloudflare
"""

import random
from curl_cffi.requests import AsyncSession

# Rotate browser versions for the impersonate parameter
_BROWSERS = [
    "chrome",
    "chrome",  # Weight Chrome more heavily
    "chrome",
    "safari",
]

# Full browser-like headers
_CHROME_HEADERS = {
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Sec-Ch-Ua": '"Chromium";v="131", "Not_A Brand";v="24"',
    "Sec-Ch-Ua-Mobile": "?0",
    "Sec-Ch-Ua-Platform": '"macOS"',
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
    "Upgrade-Insecure-Requests": "1",
}

_API_HEADERS = {
    "Accept": "application/json",
    "Accept-Language": "en-US,en;q=0.9",
    "Sec-Ch-Ua": '"Chromium";v="131", "Not_A Brand";v="24"',
    "Sec-Ch-Ua-Mobile": "?0",
    "Sec-Ch-Ua-Platform": '"macOS"',
    "Sec-Fetch-Dest": "empty",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Site": "same-site",
}


def get_browser():
    return random.choice(_BROWSERS)


def html_headers(referer: str = None) -> dict:
    h = dict(_CHROME_HEADERS)
    if referer:
        h["Referer"] = referer
        h["Sec-Fetch-Site"] = "same-origin"
    return h


def api_headers(origin: str = None, referer: str = None) -> dict:
    h = dict(_API_HEADERS)
    if origin:
        h["Origin"] = origin
    if referer:
        h["Referer"] = referer
    return h


async def get_html(url: str, params: dict = None, timeout: int = 20, referer: str = None) -> str | None:
    """Fetch an HTML page with Chrome TLS impersonation."""
    async with AsyncSession(impersonate=get_browser(), timeout=timeout) as session:
        try:
            resp = await session.get(url, params=params, headers=html_headers(referer))
            if resp.status_code == 200:
                return resp.text
        except Exception as e:
            print(f"[HTTP] HTML fetch failed: {e}")
    return None


async def get_json(url: str, params: dict = None, timeout: int = 15,
                   origin: str = None, referer: str = None) -> dict | None:
    """Fetch a JSON API with Chrome TLS impersonation."""
    async with AsyncSession(impersonate=get_browser(), timeout=timeout) as session:
        try:
            resp = await session.get(url, params=params, headers=api_headers(origin, referer))
            if resp.status_code == 200:
                return resp.json()
            elif resp.status_code == 429:
                print(f"[HTTP] Rate limited (429) on {url}")
                return None
        except Exception as e:
            print(f"[HTTP] JSON fetch failed: {e}")
    return None
