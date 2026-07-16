import * as THREE from 'three';

const MIN_SIDES = 4;
const MAX_SIDES = 12;

function getBaseGeometry(sides) {
  switch (sides) {
    case 4:
      return new THREE.TetrahedronGeometry(1).toNonIndexed();
    case 6:
      return new THREE.BoxGeometry(1.3, 1.3, 1.3).toNonIndexed();
    case 8:
      return new THREE.OctahedronGeometry(1).toNonIndexed();
    case 12:
      return new THREE.DodecahedronGeometry(1).toNonIndexed();
    case 10:
      return createD10Geometry();
    default:
      return createPrismGeometry(sides);
  }
}

function createPrismGeometry(sides) {
  const radialSegments = Math.max(sides - 2, 3);
  return new THREE.CylinderGeometry(1, 1, 1.6, radialSegments, 1, false).toNonIndexed();
}

// poleHeight is solved so each kite's 4 vertices are coplanar (a proper
// pentagonal trapezohedron): with ringRadius=0.9 and ringOffset=0.15, a
// pole at z=1.0 leaves adjacent kite triangles ~10.7 degrees off-plane,
// which breaks per-triangle face detection. 1.4208... makes them exactly flat.
function createD10Geometry(ringRadius = 0.9, ringOffset = 0.15, poleHeight = 1.4208203932499366) {
  const vertices = [];
  for (let k = 0; k < 10; k++) {
    const angle = (k * Math.PI * 2) / 10;
    const z = k % 2 === 0 ? ringOffset : -ringOffset;
    vertices.push(new THREE.Vector3(Math.cos(angle) * ringRadius, Math.sin(angle) * ringRadius, z));
  }
  vertices.push(new THREE.Vector3(0, 0, poleHeight)); // index 10: pole for even-i faces
  vertices.push(new THREE.Vector3(0, 0, -poleHeight)); // index 11: pole for odd-i faces

  const EVEN_POLE = 10;
  const ODD_POLE = 11;
  const faces = [];
  for (let i = 0; i < 10; i++) {
    const pole = i % 2 === 0 ? EVEN_POLE : ODD_POLE;
    faces.push([pole, i, (i + 1) % 10, (i + 2) % 10]);
  }

  return buildGeometryFromFaces(vertices, faces);
}

function buildGeometryFromFaces(vertices, faces) {
  const positions = [];
  const normals = [];

  faces.forEach((faceIndices) => {
    const faceVerts = faceIndices.map((i) => vertices[i]);
    const center = new THREE.Vector3();
    faceVerts.forEach((v) => center.add(v));
    center.divideScalar(faceVerts.length);

    const normal = new THREE.Vector3()
      .subVectors(faceVerts[1], faceVerts[0])
      .cross(new THREE.Vector3().subVectors(faceVerts[2], faceVerts[0]))
      .normalize();
    if (normal.dot(center) < 0) normal.negate();

    for (let i = 1; i < faceVerts.length - 1; i++) {
      positions.push(faceVerts[0].x, faceVerts[0].y, faceVerts[0].z);
      positions.push(faceVerts[i].x, faceVerts[i].y, faceVerts[i].z);
      positions.push(faceVerts[i + 1].x, faceVerts[i + 1].y, faceVerts[i + 1].z);
      for (let v = 0; v < 3; v++) normals.push(normal.x, normal.y, normal.z);
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

function computeFaceGroups(geometry) {
  // Derive each triangle's normal from its own raw positions rather than
  // trusting the geometry's stored normal attribute: library geometries like
  // DodecahedronGeometry store smooth per-vertex (spherical) normals, not
  // flat per-face ones, which would fragment a single pentagon into many
  // buckets. Recomputing from positions is reliable because every face here
  // is a genuinely planar polygon, so any triangulation of it yields the
  // same flat normal for every triangle belonging to that face.
  const pos = geometry.attributes.position;
  const groups = new Map();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);

    const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (normal.lengthSq() === 0) continue;
    normal.normalize();
    const center = new THREE.Vector3().add(a).add(b).add(c).divideScalar(3);
    if (normal.dot(center) < 0) normal.negate();

    // Round to numbers (not toFixed strings) so -0 and 0 collapse to the
    // same key - toFixed preserves the sign of zero ("-0.00" vs "0.00"),
    // which would otherwise split one real face into two buckets whenever a
    // component lands exactly on a rounding boundary.
    const round = (v) => {
      const r = Math.round(v * 100) / 100;
      return r === 0 ? 0 : r;
    };
    const key = `${round(normal.x)},${round(normal.y)},${round(normal.z)}`;
    if (!groups.has(key)) {
      groups.set(key, { normal: normal.clone(), centerSum: center.clone(), count: 1, triangleStarts: [i] });
    } else {
      const g = groups.get(key);
      g.centerSum.add(center);
      g.count += 1;
      g.triangleStarts.push(i);
    }
  }

  return Array.from(groups.values()).map((g, index) => ({
    normal: g.normal,
    center: g.centerSum.clone().divideScalar(g.count),
    number: index + 1,
    triangleStarts: g.triangleStarts,
  }));
}

// Rebuilds the geometry's vertex-color attribute from scratch: every face
// gets defaultColorHex, except faces whose number is a key in
// colorsByNumber (a Map<number, hex>), which get that override instead.
// Rebuilding fully (rather than patching) means "clear the highlight" is
// just calling this with an empty map, with no separate reset path to keep
// in sync.
function paintFaces(geometry, faceGroups, colorsByNumber, defaultColorHex) {
  const vertexCount = geometry.attributes.position.count;
  const colors = new Float32Array(vertexCount * 3);
  const defaultColor = new THREE.Color(defaultColorHex);
  for (let v = 0; v < vertexCount; v++) {
    colors[v * 3] = defaultColor.r;
    colors[v * 3 + 1] = defaultColor.g;
    colors[v * 3 + 2] = defaultColor.b;
  }

  faceGroups.forEach((face) => {
    const overrideHex = colorsByNumber.get(face.number);
    if (overrideHex === undefined) return;
    const color = new THREE.Color(overrideHex);
    face.triangleStarts.forEach((start) => {
      for (let v = start; v < start + 3; v++) {
        colors[v * 3] = color.r;
        colors[v * 3 + 1] = color.g;
        colors[v * 3 + 2] = color.b;
      }
    });
  });

  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

export { MIN_SIDES, MAX_SIDES, getBaseGeometry, computeFaceGroups, paintFaces };
