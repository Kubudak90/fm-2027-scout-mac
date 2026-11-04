#!/bin/bash
# ==============================================================================
# FM 2027 Scout Mac - Başlatıcı Script
# ==============================================================================

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

echo "======================================================="
echo "   ⚽ FM 2027 SCOUT MAC - BAŞLATILIYOR...             "
echo "======================================================="

# Sanal ortam kontrolü
if [ ! -d ".venv" ]; then
    echo "Python sanal ortamı kuruluyor..."
    python3 -m venv .venv
    source .venv/bin/activate
    pip install -r backend/requirements.txt
else
    source .venv/bin/activate
fi

# Port kontrolü ve temizliği (7890)
PORT=7890
PID_OCCUPIED=$(lsof -ti :$PORT)
if [ ! -z "$PID_OCCUPIED" ]; then
    echo "Port $PORT kullanımda, temizleniyor (PID: $PID_OCCUPIED)..."
    kill -9 $PID_OCCUPIED 2>/dev/null || true
fi

echo "🚀 Scout Sunucusu başlatılıyor: http://127.0.0.1:$PORT"
echo "Tarayıcınız otomatik olarak açılacaktır..."

# Tarayıcıyı 2 saniye sonra otomatik aç
(sleep 2 && open "http://127.0.0.1:$PORT") &

# Sunucuyu başlat
python -m uvicorn backend.app:app --host 127.0.0.1 --port $PORT
