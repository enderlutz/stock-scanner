# FlipRadar

Stock scanner & resale intelligence dashboard for retail arbitrage.

## Features

- **Target stock scanner** — Automated real-time inventory checks across Target stores near you
- **Auto-scan with alerts** — Desktop notifications + sound when products restock
- **Resell Score Leaderboard** — Products ranked by flip potential (margin, velocity, volume, acquisition)
- **eBay Market Intel** — Real sold-listing prices for any product
- **Flip Discovery Engine** — Scans eBay categories to find opportunities you're not tracking
- **Quick Links** — Direct links to check Walmart & Best Buy stock
- **Product Catalog** — 21+ pre-loaded products across fidget toys, TCG, and collectibles

## Stack

- **Backend**: FastAPI + Python, `curl_cffi` for browser TLS fingerprint impersonation
- **Frontend**: React + Vite + Tailwind + shadcn/ui
- **Process manager**: pm2 for 24/7 operation

## Quick Start

```bash
# Install root dependencies (concurrently)
npm install

# Install backend dependencies
cd backend && pip install -r requirements.txt && cd ..

# Install frontend dependencies
cd frontend && npm install && cd ..

# Run both servers
npm run dev
```

Open http://localhost:5173

## Run 24/7 with pm2

```bash
sudo npm install -g pm2
./start.sh
pm2 startup
pm2 save
```

## Project Structure

```
stock-scanner/
├── backend/
│   ├── main.py                 # FastAPI app
│   └── services/
│       ├── target.py           # Target RedSky API integration
│       ├── ebay.py             # eBay sold listings scraper
│       ├── bestbuy.py          # Best Buy link generator
│       ├── walmart.py          # Walmart link generator
│       ├── discovery.py        # eBay discovery engine
│       ├── resell_score.py     # Weighted flip scoring
│       ├── products.py         # Product catalog
│       └── http_client.py      # Shared curl_cffi client
├── frontend/
│   └── src/
│       ├── App.jsx
│       └── components/
│           ├── Dashboard.jsx
│           ├── ScanResults.jsx
│           ├── HotFlips.jsx
│           ├── Discovery.jsx
│           ├── EbaySold.jsx
│           ├── WalmartLinks.jsx
│           └── ProductGrid.jsx
├── ecosystem.config.cjs        # pm2 config
└── start.sh                    # 24/7 startup script
```
