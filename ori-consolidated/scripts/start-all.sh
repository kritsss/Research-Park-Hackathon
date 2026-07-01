#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OCR_PORT="${OCR_PORT:-8000}"
export OCR_INTERNAL_URL="${OCR_INTERNAL_URL:-http://127.0.0.1:${OCR_PORT}}"
export NEXT_PUBLIC_OCR_API_URL="${NEXT_PUBLIC_OCR_API_URL:-${OCR_INTERNAL_URL}}"

cd "${ROOT_DIR}"

echo "Starting Ori OCR service on ${OCR_INTERNAL_URL}"
(
  cd "${ROOT_DIR}/services/ocr-api"
  uvicorn main:app --host 127.0.0.1 --port "${OCR_PORT}"
) &
OCR_PID=$!

cleanup() {
  kill "${OCR_PID}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "Starting Ori web app on port ${PORT:-3000}"
npm start
