import * as THREE from 'three';

export function curveFor(stroke) {
  return new THREE.CatmullRomCurve3(stroke.points.map(p => new THREE.Vector3(...p)), stroke.closed, 'centripetal', .5);
}

function finishGeometry(geometry, stroke) {
  const colors = new Float32Array(geometry.attributes.position.count * 3), uv = geometry.attributes.uv;
  const a = new THREE.Color(stroke.colorA), b = new THREE.Color(stroke.colorB), color = new THREE.Color();
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const t = uv ? uv.getX(i) : .5;
    color.copy(a).lerp(b, stroke.closed ? .5 - .5 * Math.cos(t * Math.PI * 2) : t).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals(); return geometry;
}

export function makeMaterial(stroke) {
  const base = { color: '#ffffff', vertexColors: true, side: THREE.DoubleSide };
  if (stroke.material === 'chrome') return new THREE.MeshPhysicalMaterial({ ...base, metalness: 1, roughness: .16, clearcoat: 1, envMapIntensity: 1.45 });
  if (stroke.material === 'glass') return new THREE.MeshPhysicalMaterial({ ...base, metalness: 0, transmission: .93, roughness: .08, thickness: .55, ior: 1.46, clearcoat: 1, envMapIntensity: 1.5 });
  return new THREE.MeshPhysicalMaterial({ ...base, metalness: 0, roughness: .34, clearcoat: .4, clearcoatRoughness: .2 });
}

function ribbonGeometry(curve, stroke, segments) {
  const frames = curve.computeFrenetFrames(segments, stroke.closed), vertices = [], uv = [], indices = [];
  const normal = new THREE.Vector3(), binormal = new THREE.Vector3(), point = new THREE.Vector3();
  const width = stroke.radius * 4.2, thickness = Math.max(.018, stroke.radius * .22);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, angle = stroke.twist * Math.PI * 2 * t;
    curve.getPointAt(t, point); normal.copy(frames.normals[i]).applyAxisAngle(frames.tangents[i], angle);
    binormal.crossVectors(frames.tangents[i], normal).normalize();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      vertices.push(point.x + normal.x * width * x / 2 + binormal.x * thickness * y / 2, point.y + normal.y * width * x / 2 + binormal.y * thickness * y / 2, point.z + normal.z * width * x / 2 + binormal.z * thickness * y / 2); uv.push(t, (x + 1) / 2);
    }
    if (i < segments) for (let face = 0; face < 4; face++) { const a = i * 4 + face, b = i * 4 + (face + 1) % 4; indices.push(a, b, a + 4, b, b + 4, a + 4); }
  }
  if (!stroke.closed) { indices.push(0, 2, 1, 0, 3, 2); const e = segments * 4; indices.push(e, e + 1, e + 2, e, e + 2, e + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(indices); return finishGeometry(geo, stroke);
}

export function buildStroke(stroke) {
  const group = new THREE.Group(), curve = curveFor(stroke), material = makeMaterial(stroke);
  const segments = Math.max(64, Math.min(220, stroke.points.length * 7));
  if (stroke.kind === 'beads') {
    const count = Math.min(110, Math.max(6, Math.floor(curve.getLength() / (stroke.radius * 2.22)))), geo = new THREE.SphereGeometry(stroke.radius, 18, 12);
    const a = new THREE.Color(stroke.colorA), b = new THREE.Color(stroke.colorB);
    for (let i = 0; i < count; i++) {
      const t = i / (stroke.closed ? count : count - 1), mat = material.clone(); mat.vertexColors = false; mat.color.copy(a).lerp(b, stroke.closed ? .5 - Math.cos(t * Math.PI * 2) * .5 : t);
      const bead = new THREE.Mesh(geo, mat); bead.position.copy(curve.getPointAt(t)); bead.castShadow = true; bead.receiveShadow = true; group.add(bead);
    } material.dispose();
  } else {
    const geo = stroke.kind === 'ribbon' ? ribbonGeometry(curve, stroke, segments) : finishGeometry(new THREE.TubeGeometry(curve, segments, stroke.radius, 20, stroke.closed), stroke);
    const mesh = new THREE.Mesh(geo, material); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
    if (stroke.kind === 'tube' && !stroke.closed) {
      const capGeo = new THREE.SphereGeometry(stroke.radius, 20, 12);
      for (const t of [0, 1]) { const mat = material.clone(); mat.vertexColors = false; mat.color.set(t ? stroke.colorB : stroke.colorA); const cap = new THREE.Mesh(capGeo, mat); cap.position.copy(curve.getPointAt(t)); cap.castShadow = true; group.add(cap); }
    }
  }
  group.position.fromArray(stroke.position); group.rotation.set(...stroke.rotation); group.scale.fromArray(stroke.scale); group.name = stroke.name; group.userData.strokeId = stroke.id;
  return group;
}

export function disposeObject(object) {
  const geometries = new Set(), materials = new Set();
  object.traverse(child => { if (child.geometry) geometries.add(child.geometry); if (child.material) for (const material of Array.isArray(child.material) ? child.material : [child.material]) materials.add(material); });
  for (const geo of geometries) geo.dispose(); for (const mat of materials) mat.dispose();
}

const base = { kind: 'tube', radius: .18, twist: 1, closed: false, material: 'chrome', colorA: '#c9d2d1', colorB: '#f2f3ee', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] };
export function strokeData(points, overrides = {}) { return { ...structuredClone(base), id: crypto.randomUUID(), name: '自由曲線', points, ...overrides }; }

export function presetData(name) {
  const pts = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * Math.PI * 2));
  if (name === 'knot') return [strokeData(pts(30, t => [(Math.sin(t) + 2 * Math.sin(2 * t)) * .67, (Math.cos(t) - 2 * Math.cos(2 * t)) * .67, -Math.sin(3 * t) * .67]), { name: '連續金屬結', closed: true, radius: .23, rotation: [.15, -.25, -.1] })];
  if (name === 'ribbon') return [strokeData(pts(32, t => [Math.cos(t) * (1.3 + .3 * Math.cos(3 * t)), Math.sin(t) * 1.6, Math.sin(2 * t) * .75]), { name: '翻轉的帶', kind: 'ribbon', closed: true, radius: .31, twist: 2, material: 'ceramic', colorA: '#df5533', colorB: '#f4ac7b', rotation: [.2, -.1, .15] })];
  if (name === 'beads') return [strokeData(pts(32, t => [Math.cos(t) * 1.6, Math.sin(t) * 1.65, Math.sin(t * 3) * .6]), { name: '鈷藍珠鏈', kind: 'beads', closed: true, radius: .19, material: 'ceramic', colorA: '#3157c8', colorB: '#b9c5f1', rotation: [.3, .2, 0] }), strokeData(pts(24, t => [Math.cos(t) * .95, Math.sin(t) * .95, 0]), { name: '內環', kind: 'tube', closed: true, radius: .07, position: [.1, .1, 0], rotation: [1.2, .4, .1] })];
  return [strokeData(pts(24, t => [Math.cos(t) * 1.15, Math.sin(t) * 1.5, 0]), { name: '陶瓷環', closed: true, radius: .27, material: 'ceramic', colorA: '#bfd4b9', colorB: '#e4e9c8', position: [-.8, .05, 0], rotation: [.1, -.5, -.1] }), strokeData(pts(24, t => [Math.cos(t) * 1.2, Math.sin(t) * 1.5, 0]), { name: '紅銅環', closed: true, radius: .23, colorA: '#c8794a', colorB: '#edc09c', position: [.85, -.05, 0], rotation: [.3, .65, .2] })];
}
