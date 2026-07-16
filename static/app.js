import * as THREE from 'three';
import { getBaseGeometry, computeFaceGroups } from './shapes.js';

const container = document.getElementById('canvas-container');
const sidesSelect = document.getElementById('sides');
const rollButton = document.getElementById('roll-button');
const resultBadge = document.getElementById('result-badge');
const errorMessage = document.getElementById('error-message');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
camera.position.set(0, 1.5, 4);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(container.clientWidth, container.clientHeight);
container.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(3, 5, 2);
scene.add(directionalLight);

const rollSound = new Audio('/sounds/roll.wav');
rollSound.loop = true;
const landSound = new Audio('/sounds/land.wav');

let dieMesh = null;
let isRolling = false;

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
  const material = new THREE.MeshStandardMaterial({ color: 0xe94560, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);

  const faceGroups = computeFaceGroups(geometry);
  faceGroups.forEach((face) => {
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
}

function animate() {
  requestAnimationFrame(animate);
  if (!isRolling && dieMesh) {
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

function tumble(durationMs) {
  return new Promise((resolve) => {
    const start = performance.now();
    const spin = () => {
      const elapsed = performance.now() - start;
      const progress = Math.min(elapsed / durationMs, 1);
      const easedSpeed = 0.35 * (1 - progress);
      dieMesh.rotation.x += easedSpeed;
      dieMesh.rotation.y += easedSpeed * 1.3;
      dieMesh.rotation.z += easedSpeed * 0.7;
      if (progress < 1) {
        requestAnimationFrame(spin);
      } else {
        resolve();
      }
    };
    spin();
  });
}

async function handleRoll() {
  if (isRolling) return;
  isRolling = true;
  rollButton.disabled = true;
  resultBadge.classList.add('hidden');
  errorMessage.classList.add('hidden');

  const sides = Number(sidesSelect.value);
  rollSound.currentTime = 0;
  rollSound.play().catch(() => {});

  const tumblePromise = tumble(1600);
  const rollPromise = requestRoll(sides).catch((error) => ({ error }));

  const [, rollOutcome] = await Promise.all([tumblePromise, rollPromise]);

  rollSound.pause();
  isRolling = false;
  rollButton.disabled = false;

  if (rollOutcome && rollOutcome.error) {
    errorMessage.textContent = "Couldn't roll — try again";
    errorMessage.classList.remove('hidden');
    return;
  }

  landSound.currentTime = 0;
  landSound.play().catch(() => {});
  resultBadge.textContent = `Result: ${rollOutcome.result}`;
  resultBadge.classList.remove('hidden');
}

sidesSelect.addEventListener('change', () => setDie(Number(sidesSelect.value)));
rollButton.addEventListener('click', handleRoll);

setDie(Number(sidesSelect.value));
animate();
