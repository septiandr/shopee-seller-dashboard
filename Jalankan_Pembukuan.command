#!/bin/bash
cd "$(dirname "$0")"
export PATH="$HOME/.bun/bin:$PATH"

clear
echo "=========================================================="
echo "   SISTEM PEMBUKUAN SHOPEE - REACT + BUN"
echo "=========================================================="
echo ""
echo "Sinkronisasi otomatis dengan folder:"
echo "-> /Users/risanggalih/Downloads/penjualan"
echo ""

bun run build >/dev/null 2>&1

sleep 1 && open "http://localhost:8000" &

bun server/index.ts
