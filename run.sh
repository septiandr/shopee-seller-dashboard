#!/bin/bash

# Arahkan direktori kerja ke folder shopee
cd "$(dirname "$0")"

echo "=========================================================="
echo "   🚀 PLATFORM PEMBUKUAN & IKLAN SHOPEE (REACT + BUN)"
echo "=========================================================="
echo ""

export PATH="$HOME/.bun/bin:$PATH"

PORT=$(bun -e "const fs = require('fs'); try { console.log(JSON.parse(fs.readFileSync('config.json','utf8')).port || 8000); } catch { console.log(8000); }" 2>/dev/null || echo 8000)

# Build React + Vite frontend with Bun
echo "⚡ Membangun frontend React dengan Bun + Vite..."
bun run build >/dev/null 2>&1

OLD_PID=$(lsof -ti:$PORT)
if [ ! -z "$OLD_PID" ]; then
  echo "Menghentikan server sebelumnya di port $PORT (PID: $OLD_PID)..."
  kill -9 $OLD_PID 2>/dev/null
  sleep 1
fi

# 1. Buka browser otomatis
BRAVE_BIN="/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"
if [ -f "$BRAVE_BIN" ]; then
  echo "1. Membuka dashboard di Brave Browser (Profile: sdrisanggalih, http://localhost:$PORT)..."
  (sleep 1 && "$BRAVE_BIN" --profile-directory="Profile 9" "http://localhost:$PORT" >/dev/null 2>&1 && open -a "Brave Browser") &
else
  echo "1. Membuka dashboard di browser default (http://localhost:$PORT)..."
  (sleep 1 && open "http://localhost:$PORT") &
fi

# 2. Jalankan server Bun
echo "2. Server Bun aktif di http://127.0.0.1:$PORT"
echo "   [Tekan CTRL + C di terminal ini untuk berhenti]"
echo ""
bun server/index.ts
