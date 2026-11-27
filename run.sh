#!/bin/bash
set -e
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
    PYTHON_BIN="${PYTHON_BIN:-python3}"
    if ! "$PYTHON_BIN" -c 'import sys; sys.exit(sys.version_info < (3, 12))'; then
        echo "Python 3.12 veya üstü seçin (PYTHON_BIN)." >&2
        exit 1
    fi
    "$PYTHON_BIN" -m venv .venv
fi
.venv/bin/python -m pip install -r backend/requirements.txt
(cd frontend && pnpm install --frozen-lockfile && pnpm build)

PORT=7890
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null; then
    echo "$PORT portu kullanımda. Açık Scout penceresini veya bu porttaki sunucuyu kapatın." >&2
    exit 1
fi

echo "🚀 Scout Sunucusu başlatılıyor: http://127.0.0.1:$PORT"
echo "Tarayıcınız otomatik olarak açılacaktır..."

# Tarayıcıyı 2 saniye sonra otomatik aç
(sleep 2 && open "http://127.0.0.1:$PORT") &

# Sunucuyu başlat
exec .venv/bin/python -m uvicorn backend.app:app --host 127.0.0.1 --port $PORT
