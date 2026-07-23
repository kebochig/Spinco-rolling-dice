import base64
from pathlib import Path

import streamlit as st

from dice import MAX_SIDES, MIN_SIDES, roll

STATIC_DIR = Path(__file__).resolve().parent / "static"


def _read_text(relative_path: str) -> str:
    return (STATIC_DIR / relative_path).read_text()


def _data_uri(relative_path: str, mime_type: str) -> str:
    data = (STATIC_DIR / relative_path).read_bytes()
    return f"data:{mime_type};base64,{base64.b64encode(data).decode('ascii')}"


def _build_frontend_script() -> str:
    # shapes.js and dice_embed.js are ES modules on disk (so static/app.js,
    # used by the standalone FastAPI app, can `import` from shapes.js). Here
    # they're inlined into one plain script instead, so strip the
    # import/export lines that only make sense as separate module files.
    shapes_src = _read_text("shapes.js").replace("import * as THREE from 'three';\n", "")
    shapes_src = shapes_src.split("\nexport {")[0]
    embed_src = _read_text("dice_embed.js")
    return f"{shapes_src}\n\n{embed_src}"


def render_dice_html(sides: int, result: int | None, roll_id: int) -> str:
    roll_sound_uri = _data_uri("sounds/roll.wav", "audio/wav")
    land_sound_uri = _data_uri("sounds/land.wav", "audio/wav")
    result_literal = "null" if result is None else str(result)

    return f"""<!DOCTYPE html>
<!-- roll_id={roll_id}: forces this markup to differ between rolls even when
     the outcome repeats, so the embedded iframe always reloads and replays
     the animation instead of Streamlit reusing an unchanged srcdoc. -->
<html>
<head>
<meta charset="UTF-8">
<style>
  body {{
    margin: 0;
    font-family: system-ui, sans-serif;
    background: #ffffff;
    display: flex;
    flex-direction: column;
    align-items: center;
  }}
  #canvas-container {{
    width: 480px;
    height: 480px;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
  }}
  #sound-toggle {{
    margin-top: 0.75rem;
    background: #eeeeee;
    color: #1a1a2e;
    border: none;
    border-radius: 6px;
    padding: 0.4rem 0.6rem;
    cursor: pointer;
  }}
  #sound-toggle[aria-pressed="true"] {{
    background: #d0d0d0;
  }}
  #result-badge {{
    margin-top: 0.75rem;
    font-size: 2rem;
    font-weight: bold;
    color: #1a1a2e;
  }}
  .hidden {{
    display: none;
  }}
</style>
</head>
<body>
  <div id="canvas-container"></div>
  <button id="sound-toggle" type="button" aria-pressed="false" title="Mute sound">🔊</button>
  <div id="result-badge" class="hidden"></div>

  <script type="importmap">
  {{ "imports": {{ "three": "https://unpkg.com/three@0.160.0/build/three.module.js" }} }}
  </script>
  <script type="module">
    import * as THREE from 'three';
    window.__DICE_SIDES__ = {sides};
    window.__DICE_RESULT__ = {result_literal};
    window.__ROLL_SOUND_URI__ = "{roll_sound_uri}";
    window.__LAND_SOUND_URI__ = "{land_sound_uri}";
    {_build_frontend_script()}
  </script>
</body>
</html>"""


def _clear_result_on_sides_change() -> None:
    st.session_state.roll_result = None


st.set_page_config(page_title="SPINCO Stand-up Dice Roller", layout="centered")
st.image(str(STATIC_DIR / "spinco-logo.jpeg"), width=320)
st.title("Stand-up Dice Roller")

if "roll_result" not in st.session_state:
    st.session_state.roll_result = None
if "roll_id" not in st.session_state:
    st.session_state.roll_id = 0

sides = st.selectbox(
    "Sides",
    options=list(range(MIN_SIDES, MAX_SIDES + 1)),
    index=2,
    key="sides",
    on_change=_clear_result_on_sides_change,
)

if st.button("Roll"):
    st.session_state.roll_result = roll(sides)
    st.session_state.roll_id += 1

st.iframe(render_dice_html(sides, st.session_state.roll_result, st.session_state.roll_id), height=650)
