# Dice Rolling App — Design Spec

Date: 2026-07-14

## Summary

A local web app where the user selects a die side count from 4 to 12 (inclusive: d4, d5, d6, d7, d8, d9, d10, d11, d12), clicks "Roll," and watches a 3D die tumble and land on a number. Python (FastAPI) owns the dice logic and randomness; the browser (Three.js/WebGL) renders and animates a distinct 3D shape per side count.

## Goals

- Support all side counts 4–12 in v1.
- Each side count gets its own 3D shape:
  - **Standard polyhedra** (real geometry): d4 (tetrahedron), d6 (cube), d8 (octahedron), d10 (pentagonal trapezohedron), d12 (dodecahedron).
  - **Non-standard counts** (no real-world fair polyhedron exists): d5, d7, d9, d11 get a generic faceted "gem" stand-in shape. These are placeholders to be refined later, not geometrically authoritative.
- Rich tumble animation (~1.5-2s) on roll, distinct rolling and landing sound effects.
- The server is the sole source of truth for the roll result — the animation is a visual flourish, not a physics simulation. A clear number badge displays the authoritative result; we do not attempt to physically land a specific polyhedron face toward the camera.

## Non-goals (v1)

- No true rigid-body physics simulation (no cannon-es/ammo.js).
- No roll history log.
- No multiplayer / multiple simultaneous dice.
- No exact geometric accuracy for d5/d7/d9/d11 (no real fair polyhedra exist for these face counts).

## Architecture

```
Browser (templates/index.html + static/app.js + static/shapes.js + Three.js)
   |  GET /                    -> page load
   |  POST /api/roll {sides}   -> {sides, result}
   v
FastAPI app (Python)
   - dice.py: roll(sides) -> int, validation
   - main.py: routes, static/template serving
```

- **Backend**: FastAPI. Single POST endpoint `/api/roll` accepting a Pydantic-validated `sides` field (int, 4–12 inclusive). Computes result via `random.randint(1, sides)`. Returns JSON `{sides, result}`.
- **Frontend**: One HTML page. Three.js renders a WebGL scene with the die mesh for the currently selected side count. On roll, the frontend runs a randomized rotation animation on the mesh while concurrently calling the API; when both the animation timer and the API response are ready, the die settles and a result badge displays the number.

## Components

| File | Responsibility |
|---|---|
| `main.py` | FastAPI app setup, page route, `/api/roll` endpoint |
| `dice.py` | Pure roll logic: `roll(sides: int) -> int`, side-count validation (4–12) |
| `templates/index.html` | Page layout: side-count selector, Roll button, canvas, result badge, error area |
| `static/app.js` | UI event wiring, API calls, animation timeline orchestration, sound triggers |
| `static/shapes.js` | Geometry factory: side count -> Three.js geometry + numbered face materials |
| `static/sounds/roll.mp3` | Looping rolling/clatter sound during tumble |
| `static/sounds/land.mp3` | One-shot landing thud sound on settle |
| `tests/test_dice.py` | Unit tests for `dice.roll()` |
| `tests/test_api.py` | API tests via FastAPI `TestClient` |

## Data flow

1. User selects side count (4–12) via a dropdown/buttons and clicks **Roll**.
2. `app.js` disables the Roll button, starts the tumble animation (randomized rotation deltas applied over ~1.5–2s via `requestAnimationFrame`), and plays the rolling sound.
3. Concurrently, `app.js` sends `POST /api/roll {sides}`.
4. FastAPI validates `sides` is in [4, 12]. If valid, computes `random.randint(1, sides)` and returns `{sides, result}` (200). If invalid, returns 422.
5. When the animation timer completes, `app.js` waits for the API response if not yet received, then: stops the tumble, plays the landing sound, fades in the result badge with the returned number, and re-enables the Roll button.
6. On API failure (network error or non-200), the animation still completes visually, but instead of a result badge, an inline error message appears ("Couldn't roll — try again") and the Roll button re-enables. No client-side fallback random number is ever displayed as a result.

## Shape strategy detail

- d4 → `THREE.TetrahedronGeometry`
- d6 → `THREE.BoxGeometry`
- d8 → `THREE.OctahedronGeometry`
- d12 → `THREE.DodecahedronGeometry`
- d10 → custom `BufferGeometry` implementing a pentagonal trapezohedron (standard d10 die shape; well-documented vertex/face math)
- d5, d7, d9, d11 → shared generic faceted stand-in geometry (e.g., a faceted barrel/prism approximating the requested face count), visually distinguished as a placeholder style; face-count-accurate polyhedra do not exist for these counts in real dice, so this is intentionally approximate and may be revisited later per die.

Each shape's faces are numbered 1..N via canvas-generated textures or sprites, one number per face, so the shape reads as "a die" even though the number badge (not the physical face orientation) delivers the actual result.

## Error handling

- **Invalid side count from client**: FastAPI/Pydantic rejects values outside 4–12 with 422; frontend should never send these (the selector only offers 4–12), but the check exists at the API boundary regardless.
- **Network/API failure during roll**: handled as described in Data Flow step 6 — visual animation completes, error shown, no fabricated result.
- **Unsupported side count in shapes.js**: should not occur since the selector is constrained to 4–12, but `shapes.js` falls back to the generic stand-in shape for any count it doesn't have an explicit case for, rather than throwing.

## Testing

- **Backend unit tests** (`tests/test_dice.py`): `roll()` returns values within `[1, sides]` for all sides 4–12; rejects out-of-range side counts.
- **Backend API tests** (`tests/test_api.py`, via FastAPI `TestClient`): valid `sides` → 200 with `result` in range; invalid `sides` (e.g. 3, 13, non-integer) → 422.
- **Frontend**: manual verification in-browser for each of the 9 side counts — confirms shape renders, animates, and displays a result in the correct range. No automated JS test framework in v1.

## Tech stack

- Python 3.11+, FastAPI, Uvicorn (ASGI server), Pydantic (built into FastAPI)
- Jinja2 (template rendering) or plain static HTML served via FastAPI's `StaticFiles`
- Three.js (via CDN or bundled) for WebGL 3D rendering
- Vanilla JS for animation/orchestration (no frontend framework needed for this scope)
- pytest + httpx (FastAPI `TestClient` dependency) for backend tests
