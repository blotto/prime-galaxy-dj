#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <GCP_PROJECT_ID> [REGION=us-east1] [SERVICE_NAME=prime-galaxy-dj]" >&2
  exit 1
fi

PROJECT_ID="$1"
REGION="${2:-us-east1}"
SERVICE_NAME="${3:-prime-galaxy-dj}"

if ! command -v gcloud >/dev/null 2>&1; then
  echo "Error: gcloud CLI is not installed. Install it from https://cloud.google.com/sdk/docs/install" >&2
  exit 1
fi

echo "Deploying ${SERVICE_NAME} to Google Cloud Run..."
echo "  Project : ${PROJECT_ID}"
echo "  Region  : ${REGION}"

gcloud run deploy "${SERVICE_NAME}" \
  --source . \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --memory 512Mi \
  --cpu 1 \
  --quiet

SERVICE_URL="$(gcloud run services describe "${SERVICE_NAME}" \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --format 'value(status.url)' \
  --quiet)"

echo ""
echo "Live URL : ${SERVICE_URL}"
echo "Health   : ${SERVICE_URL}/api/health"
