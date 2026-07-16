#!/usr/bin/env bash
set -e

cd "$(dirname "${BASH_SOURCE[0]}")"

if [ ! -d venv ]; then
  python3 -m venv venv
fi

venv/bin/pip install -q --upgrade pip
venv/bin/pip install -q -r requirements.txt
venv/bin/python scripts/generate_sounds.py

echo "Setup complete. Activate the venv with: source venv/bin/activate"
