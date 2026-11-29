import { THREE, $, studio, notify, clamp } from '../shared/immersive.js';
const s = studio({ background: '#e54d3d', position: [0, .15, 9.2], target: [0, .1, 0], orbit: false, environment: true, exposure: 1.2 });
const { scene, camera, renderer } = s;
scene.add(new THREE.HemisphereLight('#fff5d7', '#8d211d', 2));
const key = new THREE.DirectionalLight('#fff8dd', 3.5); key.position.set(-4, 6, 6); scene.add(key);
const fill = new THREE.DirectionalLight('#ffd49c', 1.3); fill.position.set(5, 0, 3); scene.add(fill);
const nx = 30, ny = 38, width = 3.3, height = 4.2, center = .55;
const geometry = new THREE.PlaneGeometry(width, height, nx, ny), pos = geometry.attributes.position;
const initial = new Float32Array(pos.array), previous = new Float32Array(pos.array.length), links = [];
for (let i = 0; i < pos.count; i++) initial[i * 3] += center;
function resetCloth() { pos.array.set(initial); previous.set(initial); pos.needsUpdate = true; geometry.computeVertexNormals(); }
resetCloth();
for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) {
  const i = y * (nx + 1) + x;
  if (x < nx) links.push([i, i + 1, width / nx]);
  if (y < ny) links.push([i, i + nx + 1, height / ny]);
  if (x < nx && y < ny) { links.push([i, i + nx + 2, Math.hypot(width / nx, height / ny)]); links.push([i + 1, i + nx + 1, Math.hypot(width / nx, height / ny)]); }
}
const pinned = new Set([0, nx]);
const artwork = document.createElement('canvas'); artwork.width = 1024; artwork.height = 1304;
const ctx = artwork.getContext('2d');
const texture = new THREE.CanvasTexture(artwork); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const material = new THREE.MeshStandardMaterial({ map: texture, roughness: .8, metalness: 0, side: THREE.DoubleSide });
const cloth = new THREE.Mesh(geometry, material); cloth.frustumCulled = false; scene.add(cloth);
function poster() {
  ctx.fillStyle = '#eff0b2'; ctx.fillRect(0, 0, 1024, 1304);
  ctx.strokeStyle = '#262b26'; ctx.lineWidth = 3; ctx.strokeRect(32, 32, 960, 1240);
  ctx.fillStyle = '#262b26'; ctx.textAlign = 'left'; ctx.font = '23px Consolas,monospace'; ctx.fillText('A SMALL EXPERIMENT IN FEELING', 62, 85);
  ctx.fillText('TOUCH / STRETCH / LET GO', 62, 122);
  ctx.font = '900 223px Arial,sans-serif'; ctx.fillText('STAY', 50, 350); ctx.fillText('SOFT.', 50, 553);
  ctx.save(); ctx.translate(514, 811);
  for (let i = 0; i < 11; i++) { ctx.rotate(Math.PI / 11); ctx.fillStyle = i % 2 ? '#e65a3e' : '#262b26'; ctx.fillRect(-230, -28, 460, 56); }
  ctx.fillStyle = '#eff0b2'; ctx.beginPath(); ctx.arc(0, 0, 72, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#262b26'; ctx.font = '700 76px "Microsoft JhengHei",sans-serif'; ctx.fillText($('headline').value || '保持柔軟', 62, 1160, 900);
  ctx.font = '23px Consolas,monospace'; ctx.fillText('NOT EVERYTHING NEEDS TO BE RIGID.', 62, 1230);
  texture.needsUpdate = true;
}
poster();
const metal = new THREE.MeshStandardMaterial({ color: '#dadbd2', roughness: .25, metalness: 1 });
for (const x of [-width / 2 + center, width / 2 + center]) {
  const clip = new THREE.Mesh(new THREE.BoxGeometry(.17, .2, .08), metal); clip.position.set(x, height / 2 + .02, .02); scene.add(clip);
  const hole = new THREE.Mesh(new THREE.TorusGeometry(.05, .01, 8, 24), metal); hole.position.set(x, height / 2 + .18, 0); scene.add(hole);
}
const ray = new THREE.Raycaster(), cursor = new THREE.Vector2(), hit = new THREE.Vector3(), dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
let grabbed = -1, gust = 0, accumulator = 0;
function rayFromEvent(e) { const r = renderer.domElement.getBoundingClientRect(); cursor.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(cursor, camera); }
renderer.domElement.style.cursor = 'grab';
renderer.domElement.addEventListener('pointerdown', e => {
  rayFromEvent(e); const intersections = ray.intersectObject(cloth);
  if (!intersections.length) return;
  const point = intersections[0].point; let distance = Infinity;
  for (let i = 0; i < pos.count; i++) { if (pinned.has(i)) continue; const d = (pos.getX(i) - point.x) ** 2 + (pos.getY(i) - point.y) ** 2 + (pos.getZ(i) - point.z) ** 2; if (d < distance) { distance = d; grabbed = i; } }
  dragPlane.constant = -point.z; hit.copy(point); renderer.domElement.setPointerCapture(e.pointerId); renderer.domElement.style.cursor = 'grabbing';
});
renderer.domElement.addEventListener('pointermove', e => { if (grabbed < 0) return; rayFromEvent(e); ray.ray.intersectPlane(dragPlane, hit); hit.x = clamp(hit.x, -3, 4); hit.y = clamp(hit.y, -3, 3); });
function release() { grabbed = -1; renderer.domElement.style.cursor = 'grab'; }
renderer.domElement.addEventListener('pointerup', release); renderer.domElement.addEventListener('pointercancel', release); renderer.domElement.addEventListener('lostpointercapture', release);
$('headline').oninput = poster;
$('wind').oninput = () => { $('wind-value').textContent = (+$('wind').value).toFixed(1); };
$('wire').onchange = () => { material.wireframe = $('wire').checked; };
$('gust').onclick = () => { gust = 7; };
$('reset').onclick = () => { release(); resetCloth(); gust = 0; s.resetCamera(); notify('海報重新掛好了'); };
let imageRequest = 0;
$('file').onchange = async () => {
  const file = $('file').files[0]; if (!file) return; const request = ++imageRequest, url = URL.createObjectURL(file), image = new Image(); image.src = url;
  try { await image.decode(); if (request !== imageRequest) return; ctx.fillStyle = '#eff0b2'; ctx.fillRect(0, 0, artwork.width, artwork.height); const scale = Math.min(1024 / image.width, 1304 / image.height); ctx.drawImage(image, (1024 - image.width * scale) / 2, (1304 - image.height * scale) / 2, image.width * scale, image.height * scale); texture.needsUpdate = true; notify('你的作品已掛上，抓起來試試'); }
  catch { notify('無法讀取圖片，請換一張試試'); } finally { URL.revokeObjectURL(url); }
};
function simulate(t) {
  const step = 1 / 60, wind = +$('wind').value;
  for (let i = 0; i < pos.count; i++) {
    if (pinned.has(i) || i === grabbed) continue;
    const k = i * 3, x = pos.array[k], y = pos.array[k + 1], z = pos.array[k + 2];
    pos.array[k] += (x - previous[k]) * .98 + Math.sin(t * 1.3 + y) * wind * .00012;
    pos.array[k + 1] += (y - previous[k + 1]) * .98 - 2.1 * step * step;
    pos.array[k + 2] += (z - previous[k + 2]) * .975 + (Math.sin(t * 2 + x * 1.6 + y * .8) * wind * 2 + gust) * step * step;
    previous[k] = x; previous[k + 1] = y; previous[k + 2] = z;
  }
  for (let iter = 0; iter < 5; iter++) {
    for (const [a, b, rest] of links) {
      const ai = a * 3, bi = b * 3, dx = pos.array[bi] - pos.array[ai], dy = pos.array[bi + 1] - pos.array[ai + 1], dz = pos.array[bi + 2] - pos.array[ai + 2];
      const len = Math.hypot(dx, dy, dz); if (len < .00001) continue;
      const ap = pinned.has(a) || a === grabbed, bp = pinned.has(b) || b === grabbed, factor = (len - rest) / len * (ap || bp ? 1 : .5) * .8;
      if (!ap) { pos.array[ai] += dx * factor; pos.array[ai + 1] += dy * factor; pos.array[ai + 2] += dz * factor; }
      if (!bp) { pos.array[bi] -= dx * factor; pos.array[bi + 1] -= dy * factor; pos.array[bi + 2] -= dz * factor; }
    }
    if (grabbed >= 0) { const k = grabbed * 3; pos.array[k] = hit.x; pos.array[k + 1] = hit.y; pos.array[k + 2] = hit.z + .15; previous[k] = hit.x; previous[k + 1] = hit.y; previous[k + 2] = hit.z; }
    for (const i of pinned) for (let j = 0; j < 3; j++) pos.array[i * 3 + j] = initial[i * 3 + j];
  }
}
s.run((t, dt) => { gust *= Math.exp(-dt * 1.5); accumulator += dt; while (accumulator >= 1 / 60) { simulate(t); accumulator -= 1 / 60; } pos.needsUpdate = true; geometry.computeVertexNormals(); });
