import atexit
import socket
import subprocess
import sys
import time

import streamlit as st
import streamlit.components.v1 as components

from scripts.generate_sounds import main as generate_sounds

BACKEND_PORT = 8010
BACKEND_URL = f"http://localhost:{BACKEND_PORT}"


def _port_open(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        return sock.connect_ex(("localhost", port)) == 0


@st.cache_resource
def start_backend():
    generate_sounds()

    if _port_open(BACKEND_PORT):
        return None  # a previous rerun already started it

    process = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", str(BACKEND_PORT)]
    )
    atexit.register(process.terminate)

    for _ in range(50):
        if _port_open(BACKEND_PORT):
            break
        time.sleep(0.1)

    return process


start_backend()

st.set_page_config(page_title="SPINCO Stand-up Dice Roller", layout="centered")
components.iframe(BACKEND_URL, height=950, scrolling=True)
