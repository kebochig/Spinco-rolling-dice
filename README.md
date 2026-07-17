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

## Quick start

```bash
./runner.sh
```

Runs setup (see below) and starts the server in one step. Open
http://localhost:8010 in a browser, pick a side count, and click Roll.

## Streamlit entry point

```bash
streamlit run streamlit_app.py
```

`streamlit_app.py` generates the sound effects, launches the existing
FastAPI/uvicorn server as a background process, and embeds the dice roller
(unchanged - same 3D dice, animation, and sound) in an iframe. This is the
entry point for platforms like Streamlit Community Cloud, which auto-installs
`requirements.txt` and runs whatever file you point it at - no separate build
step needed, unlike Render.

## Setup

```bash
./setup.sh
```

Creates the venv, installs dependencies, and generates the sound effects
(`static/sounds/{roll,land}.wav`). Safe to re-run any time.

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

## Deploy

`render.yaml` is a [Render](https://render.com) Blueprint - connect this repo
on Render and it picks up the build command (install deps, generate sound
effects) and start command (`uvicorn` bound to Render's assigned `$PORT`)
automatically. `setup.sh`/`runner.sh` are for local development only; Render
doesn't use them.
