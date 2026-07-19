import * as THREE from 'three';
import { getBaseGeometry, computeFaceGroups, paintFaces } from './shapes.js';

const container = document.getElementById('canvas-container');
const sidesSelect = document.getElementById('sides');
const rollButton = document.getElementById('roll-button');
const soundToggle = document.getElementById('sound-toggle');
const resultBadge = document.getElementById('result-badge');
const errorMessage = document.getElementById('error-message');

const BASE_COLOR = 0xe94560;
const HIGHLIGHT_COLOR = 0x3b82f6;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);

const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
camera.position.set(0, 1.5, 4);
camera.lookAt(0, 0, 0);

// The direction (in world space) a face's normal must point to face the
// viewer. Used to compute the die's final resting orientation once we know
// which face won.
const CAMERA_DIRECTION = camera.position.clone().normalize();

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(container.clientWidth, container.clientHeight);
container.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(3, 5, 2);
scene.add(directionalLight);

const rollSound = new Audio('/sounds/roll.wav'); // a 3s drumroll matching the spin's duration/deceleration
const landSound = new Audio('/sounds/land.wav');
let soundEnabled = true;

function playSound(audio) {
  if (!soundEnabled) return;
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

function setSoundEnabled(enabled) {
  soundEnabled = enabled;
  soundToggle.textContent = enabled ? '🔊' : '🔇';
  soundToggle.setAttribute('aria-pressed', String(!enabled));
  soundToggle.title = enabled ? 'Mute sound' : 'Unmute sound';
  if (!enabled) {
    rollSound.pause();
    landSound.pause();
  } else if (isRolling) {
    playSound(rollSound);
  }
}

let dieMesh = null;
let currentFaceGroups = [];
let isRolling = false;
// True once a result is showing and the die has settled on it - suppresses
// the idle ambient spin so the winning face stays put instead of drifting
// out of view right after landing.
let showingResult = false;

function makeNumberSprite(number) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.font = 'bold 72px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.35, 0.35, 0.35);
  return sprite;
}

function buildDie(sides) {
  const geometry = getBaseGeometry(sides);
  currentFaceGroups = computeFaceGroups(geometry);
  paintFaces(geometry, currentFaceGroups, new Map(), BASE_COLOR);

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);

  currentFaceGroups.forEach((face) => {
    const sprite = makeNumberSprite(face.number);
    const labelPosition = face.center.clone().add(face.normal.clone().multiplyScalar(0.15));
    sprite.position.copy(labelPosition);
    mesh.add(sprite);
  });

  return mesh;
}

function setDie(sides) {
  if (dieMesh) {
    scene.remove(dieMesh);
    dieMesh.geometry.dispose();
    dieMesh.material.dispose();
  }
  dieMesh = buildDie(sides);
  scene.add(dieMesh);
  showingResult = false;
  resultBadge.classList.add('hidden');
  errorMessage.classList.add('hidden');
}

function animate() {
  requestAnimationFrame(animate);
  if (!isRolling && !showingResult && dieMesh) {
    dieMesh.rotation.y += 0.003;
  }
  renderer.render(scene, camera);
}

async function requestRoll(sides) {
  const response = await fetch('/api/roll', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sides }),
  });
  if (!response.ok) {
    throw new Error(`Roll request failed with status ${response.status}`);
  }
  return response.json();
}

// Spins from the die's current orientation to the exact orientation where
// targetNormal (a face normal in local space) points at the camera, adding
// a few extra full turns around the way there so it reads as a roll rather
// than a snap. Speed is highest at the start and eases toward zero
// continuously across the whole duration (a single curve, not two blended
// phases), so there's no jump in speed partway through - it just gradually
// slows to a stop exactly on the winning face.
function spinToFace(targetNormal, durationMs, extraSpins = 2 + Math.floor(Math.random() * 3)) {
  return new Promise((resolve) => {
    const startQuaternion = dieMesh.quaternion.clone();
    const targetQuaternion = new THREE.Quaternion().setFromUnitVectors(
      targetNormal.clone().normalize(),
      CAMERA_DIRECTION
    );

    // deltaQuaternion is the single world-space rotation that takes
    // startQuaternion to targetQuaternion; its axis/angle (angle in [0, pi])
    // is what we spin around, just with extra full turns added to the angle.
    const deltaQuaternion = targetQuaternion.clone().multiply(startQuaternion.clone().invert());
    const w = Math.min(1, Math.max(-1, deltaQuaternion.w));
    const angle = 2 * Math.acos(w);
    const sinHalfAngle = Math.sqrt(1 - w * w);
    const axis =
      sinHalfAngle < 1e-6
        ? new THREE.Vector3(0, 1, 0)
        : new THREE.Vector3(deltaQuaternion.x, deltaQuaternion.y, deltaQuaternion.z).divideScalar(sinHalfAngle);
    const totalAngle = angle + extraSpins * Math.PI * 2;

    const spinDelta = new THREE.Quaternion();
    const start = performance.now();
    const step = () => {
      const elapsed = performance.now() - start;
      const t = Math.min(elapsed / durationMs, 1);
      const eased = 1 - (1 - t) ** 3; // ease-out cubic: high speed early, gradually slows to 0
      spinDelta.setFromAxisAngle(axis, totalAngle * eased);
      dieMesh.quaternion.multiplyQuaternions(spinDelta, startQuaternion);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        dieMesh.quaternion.copy(targetQuaternion); // exact final pose, no float drift
        resolve();
      }
    };
    step();
  });
}

async function handleRoll() {
  if (isRolling) return;
  isRolling = true;
  showingResult = false;
  rollButton.disabled = true;
  resultBadge.classList.add('hidden');
  errorMessage.classList.add('hidden');
  paintFaces(dieMesh.geometry, currentFaceGroups, new Map(), BASE_COLOR);

  const sides = Number(sidesSelect.value);
  const rollOutcome = await requestRoll(sides).catch((error) => ({ error }));

  if (rollOutcome.error) {
    isRolling = false;
    rollButton.disabled = false;
    errorMessage.textContent = "Couldn't roll — try again";
    errorMessage.classList.remove('hidden');
    return;
  }

  const targetFace = currentFaceGroups.find((face) => face.number === rollOutcome.result);
  playSound(rollSound); // starts exactly as the spin begins, so the drumroll's deceleration lines up with the die's
  await spinToFace(targetFace.normal, 3000);

  rollSound.pause();
  isRolling = false;
  rollButton.disabled = false;
  showingResult = true;

  paintFaces(dieMesh.geometry, currentFaceGroups, new Map([[targetFace.number, HIGHLIGHT_COLOR]]), BASE_COLOR);
  playSound(landSound);
  resultBadge.textContent = `Result: ${rollOutcome.result}`;
  resultBadge.classList.remove('hidden');
}

sidesSelect.addEventListener('change', () => setDie(Number(sidesSelect.value)));
rollButton.addEventListener('click', handleRoll);
soundToggle.addEventListener('click', () => setSoundEnabled(!soundEnabled));

setDie(Number(sidesSelect.value));
animate();
