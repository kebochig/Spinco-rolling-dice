# SPINCO Stand-up Dice Roller

A local web app for rolling dice from d4 to d12, with a real 3D shape per
die and a tumble animation on each roll.

- **d4** — tetrahedron
- **d5, d7, d9, d11** — n-gonal prisms (the actual physical shape used for
  odd-sided dice)
- **d6** — cube
- **d8** — octahedron
- **d10** — pentagonal trapezohedron
- **d12** — dodecahedron

The server (FastAPI) is the sole source of randomness; the browser
(Three.js) only renders and animates. After the tumble, the die settles
with the winning face oriented toward the viewer and highlighted in blue,
matching the result badge.

## Setup

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python scripts/generate_sounds.py   # generates static/sounds/{roll,land}.wav
```

## Run

```bash
source venv/bin/activate
uvicorn main:app --port 8010
```

Open http://localhost:8010 in a browser, pick a side count, and click Roll.

## Test

```bash
source venv/bin/activate
python -m pytest tests/ -v
```
