#!/bin/bash
# FlipRadar — Start and run 24/7
# Usage: ./start.sh

cd "$(dirname "$0")"

echo "Starting FlipRadar..."

# Stop any existing instances
pm2 delete flipradar-backend flipradar-frontend 2>/dev/null

# Start both servers via pm2
pm2 start ecosystem.config.cjs

# Prevent Mac from sleeping (keeps running even with lid closed if plugged in)
# Remove the existing caffeinate if any
pkill -f "caffeinate.*flipradar" 2>/dev/null
caffeinate -s -w $(pm2 pid flipradar-backend) &

echo ""
echo "FlipRadar is running!"
echo "  Frontend: http://localhost:5173"
echo "  Backend:  http://localhost:8000"
echo ""
echo "Commands:"
echo "  pm2 logs          — view live logs"
echo "  pm2 status        — check process status"
echo "  pm2 restart all   — restart both servers"
echo "  pm2 stop all      — stop everything"
echo ""
