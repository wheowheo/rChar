#!/bin/bash
set -e

RESULTS_DIR="./results"
mkdir -p "$RESULTS_DIR"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

echo "============================================"
echo "rChar 벤치마크 - MacBook Air M1"
echo "시작: $(date)"
echo "============================================"

echo ""
echo "[1/3] HTTP API 부하 테스트"
echo "--------------------------------------------"
k6 run --out json="$RESULTS_DIR/http-api-${TIMESTAMP}.json" \
  --summary-export="$RESULTS_DIR/http-api-summary-${TIMESTAMP}.json" \
  http-api.js 2>&1 | tee "$RESULTS_DIR/http-api-${TIMESTAMP}.log"

echo ""
echo "[2/3] WebSocket 연결 부하 테스트"
echo "--------------------------------------------"
k6 run --out json="$RESULTS_DIR/ws-signaling-${TIMESTAMP}.json" \
  --summary-export="$RESULTS_DIR/ws-signaling-summary-${TIMESTAMP}.json" \
  websocket-signaling.js 2>&1 | tee "$RESULTS_DIR/ws-signaling-${TIMESTAMP}.log"

echo ""
echo "[3/3] 동시 방 생성/참여 부하 테스트"
echo "--------------------------------------------"
k6 run --out json="$RESULTS_DIR/concurrent-rooms-${TIMESTAMP}.json" \
  --summary-export="$RESULTS_DIR/concurrent-rooms-summary-${TIMESTAMP}.json" \
  concurrent-rooms.js 2>&1 | tee "$RESULTS_DIR/concurrent-rooms-${TIMESTAMP}.log"

echo ""
echo "============================================"
echo "벤치마크 완료: $(date)"
echo "결과: $RESULTS_DIR/"
echo "============================================"
