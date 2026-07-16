#!/usr/bin/env bash
set -e

cd "$(dirname "${BASH_SOURCE[0]}")"

./setup.sh
venv/bin/uvicorn main:app --port 8010
