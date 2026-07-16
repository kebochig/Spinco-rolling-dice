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

sidesSelect.addEventListener('change', () => setDie(Number(sidesSelect.value)));

setDie(Number(sidesSelect.value));
animate();
