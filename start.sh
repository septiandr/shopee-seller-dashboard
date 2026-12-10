#!/bin/bash
cd "$(dirname "$0")"
export PATH="$HOME/.bun/bin:$PATH"

echo "=========================================================="
echo "   SISTEM PEMBUKUAN SHOPEE - REACT + BUN"
echo "=========================================================="
echo ""
echo "Membangun frontend..."
bun run build >/dev/null 2>&1

echo "Membuka browser ke http://localhost:8000 ..."
sleep 1 && open "http://localhost:8000" &

echo "Menjalankan Web Server Bun..."
bun server/index.ts
