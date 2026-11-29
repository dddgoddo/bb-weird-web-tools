import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildStroke, disposeObject, presetData, strokeData, curveFor } from './geometry.js';

const $ = id => document.getElementById(id), viewport = $('viewport'), canvas = $('canvas');
function toast(text) { clearTimeout(toast.timer); $('status').textContent = text; toast.timer = setTimeout(() => { $('status').textContent = ''; }, 3600); }
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#d8dbd5');
const room = new RoomEnvironment(), pmrem = new THREE.PMREMGenerator(renderer), environment = pmrem.fromScene(room, .04);
scene.environment = environment.texture; room.dispose(); pmrem.dispose();
const camera = new THREE.PerspectiveCamera(37, 1, .05, 200); camera.position.set(5.4, 3.5, 8.6);
const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 3; controls.maxDistance = 35; controls.maxPolarAngle = Math.PI * .88; controls.autoRotateSpeed = .65;
controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
const hemisphere = new THREE.HemisphereLight('#fffdf0', '#59684f', 2.1); scene.add(hemisphere);
const key = new THREE.DirectionalLight('#fff5de', 3.7); key.position.set(-4, 7, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = .035;
Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: .1, far: 30 }); scene.add(key);
const rim = new THREE.DirectionalLight('#dae8fb', 2); rim.position.set(4, 3, -4); scene.add(rim);
const world = new THREE.Group(); scene.add(world);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ color: '#38472b', opacity: .19 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.45; floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(20, 40, '#a3ad97', '#bbc4b1'); grid.position.y = floor.position.y + .005; grid.visible = false; grid.material.transparent = true; grid.material.opacity = .45; scene.add(grid);
const gizmo = new TransformControls(camera, canvas); gizmo.setSize(.78); scene.add(gizmo);
const handles = new THREE.Group(); scene.add(handles);
let strokes = presetData('knot'), selectedId = null, mode = 'select', lightAngle = -.6;
const brush = { kind: 'tube', radius: .18, twist: 1, closed: false, material: 'ceramic', colorA: '#ef663e', colorB: '#f3a66f' };
const meshes = new Map(), history = [], future = [];
let transaction = null, restoring = false;
const selected = () => strokes.find(stroke => stroke.id === selectedId);
const selectedMesh = () => meshes.get(selectedId);

function snapshot() { return JSON.stringify({ format: 'formlab', version: 1, name: $('project-name').value, strokes, background: scene.background ? '#' + scene.background.getHexString() : $('background').value, floor: $('floor').checked, lightAngle }); }
function begin() { if (!transaction && !restoring) transaction = snapshot(); }
function commit() {
  if (transaction && transaction !== snapshot()) { history.push(transaction); if (history.length > 50) history.shift(); future.length = 0; }
  transaction = null; updateHistory();
}
function updateHistory() { $('undo').disabled = !history.length; $('redo').disabled = !future.length; }
function restore(serialized) {
  restoring = true; const state = JSON.parse(serialized); strokes = state.strokes; $('project-name').value = state.name;
  $('background').value = state.background; $('floor').checked = state.floor; lightAngle = state.lightAngle;
  scene.background = new THREE.Color(state.background); viewport.style.background = state.background; floor.visible = state.floor; updateLight();
  selectedId = strokes.some(s => s.id === selectedId) ? selectedId : null; rebuildAll(); restoring = false;
}
$('undo').onclick = () => { if (!history.length) return; future.push(snapshot()); restore(history.pop()); transaction = null; updateHistory(); toast('已復原'); };
$('redo').onclick = () => { if (!future.length) return; history.push(snapshot()); restore(future.pop()); transaction = null; updateHistory(); toast('已重做'); };

function rebuildAll() {
  gizmo.detach(); for (const child of [...world.children]) { world.remove(child); disposeObject(child); } meshes.clear();
  for (const stroke of strokes) { const mesh = buildStroke(stroke); world.add(mesh); meshes.set(stroke.id, mesh); }
  syncSelection(); renderList();
}
function rebuildStroke(stroke) {
  const old = meshes.get(stroke.id); if (old) { if (gizmo.object === old) gizmo.detach(); world.remove(old); disposeObject(old); }
  const mesh = buildStroke(stroke); meshes.set(stroke.id, mesh); world.add(mesh); syncSelection(); renderList();
}
function renderList() {
  $('objects').replaceChildren(); $('count').textContent = String(strokes.length);
  for (const stroke of strokes) {
    const button = document.createElement('button'); button.className = 'object-row' + (stroke.id === selectedId ? ' on' : ''); button.dataset.id = stroke.id; button.style.setProperty('--color', stroke.colorA); button.setAttribute('aria-pressed', String(stroke.id === selectedId));
    const dot = document.createElement('i'), name = document.createElement('span'), kind = document.createElement('small'); name.textContent = stroke.name; kind.textContent = { tube: '圓管', ribbon: '扁帶', beads: '串珠' }[stroke.kind];
    button.append(dot, name, kind); button.onclick = () => { select(stroke.id); setMode('select'); }; $('objects').appendChild(button);
  }
}
function select(id) { selectedId = id; syncSelection(); renderList(); }
function clearHandles() { for (const object of [...handles.children]) { handles.remove(object); disposeObject(object); } }
function showHandles() {
  clearHandles(); const stroke = selected(), mesh = selectedMesh(); if (mode !== 'edit' || !stroke || !mesh) return;
  mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < stroke.points.length; i++) {
    const handle = new THREE.Mesh(new THREE.SphereGeometry(.065, 12, 8), new THREE.MeshBasicMaterial({ color: '#fffef3', depthTest: false, transparent: true, opacity: .95 }));
    handle.position.copy(mesh.localToWorld(new THREE.Vector3(...stroke.points[i]))); handle.userData.pointIndex = i; handle.renderOrder = 100; handles.add(handle);
  }
  handles.updateMatrixWorld(true);
}
function syncSelection() {
  const stroke = selected(), object = selectedMesh(), config = stroke || brush;
  if (stroke && mode === 'select') gizmo.attach(object); else gizmo.detach();
  $('transformbar').hidden = !stroke || mode !== 'select'; $('transform-fields').hidden = !stroke;
  $('selection-title').textContent = stroke ? stroke.name : '下一筆的設定'; $('selection-dot').style.background = config.colorA;
  $('selection-note').textContent = stroke ? (mode === 'edit' ? '拖動白色節點，改變這條線的路徑。' : '這些調整只作用在目前選取的物件。') : '選取物件可修改，或切到畫筆開始畫。';
  document.querySelectorAll('[data-kind]').forEach(button => { button.classList.toggle('on', button.dataset.kind === config.kind); button.setAttribute('aria-pressed', String(button.dataset.kind === config.kind)); });
  document.querySelectorAll('[data-material]').forEach(button => { button.classList.toggle('on', button.dataset.material === config.material); button.setAttribute('aria-pressed', String(button.dataset.material === config.material)); });
  $('radius').value = config.radius; $('radius-value').textContent = config.radius.toFixed(2); $('twist').value = config.twist; $('twist-value').textContent = config.twist.toFixed(1) + ' 圈';
  $('twist-field').hidden = config.kind !== 'ribbon'; $('closed').checked = config.closed; $('color-a').value = config.colorA; $('color-b').value = config.colorB;
  if (stroke) ['x', 'y', 'z'].forEach((axis, i) => { if (document.activeElement !== $('pos-' + axis)) $('pos-' + axis).value = stroke.position[i].toFixed(2); });
  showHandles();
}

function setMode(next) {
  if (draggingPoint || drawing) finishPointer(); mode = next;
  document.querySelectorAll('[data-mode]').forEach(button => { button.classList.toggle('on', button.dataset.mode === mode); button.setAttribute('aria-pressed', String(button.dataset.mode === mode)); });
  controls.mouseButtons.LEFT = mode === 'select' ? THREE.MOUSE.ROTATE : null;
  canvas.style.cursor = mode === 'draw' ? 'crosshair' : mode === 'edit' ? 'grab' : 'default';
  const hints = { select: ['選取並組合作品', '點選物件可修改 · 拖曳空白處旋轉 · 滾輪縮放'], draw: ['畫一筆，讓它長成立體', '按住拖曳繪製 · 右鍵轉動視角後，能畫向另一個平面'], edit: ['把線拉進空間裡', '選取一條線，拖動白色節點 · 換個角度，再拉一次'] };
  $('mode-title').textContent = hints[mode][0]; $('mode-hint').textContent = hints[mode][1]; syncSelection();
}
document.querySelectorAll('[data-mode]').forEach(button => { button.onclick = () => setMode(button.dataset.mode); });
document.querySelectorAll('[data-transform]').forEach(button => { button.onclick = () => { gizmo.setMode(button.dataset.transform); document.querySelectorAll('[data-transform]').forEach(b => b.classList.toggle('on', b === button)); }; });
gizmo.addEventListener('dragging-changed', event => { controls.enabled = !event.value; if (event.value) begin(); else { commit(); syncSelection(); } });
gizmo.addEventListener('objectChange', () => {
  const stroke = selected(), mesh = selectedMesh(); if (!stroke || !mesh || restoring) return;
  stroke.position = mesh.position.toArray(); stroke.rotation = [mesh.rotation.x, mesh.rotation.y, mesh.rotation.z]; stroke.scale = mesh.scale.toArray();
  ['x', 'y', 'z'].forEach((axis, i) => { $('pos-' + axis).value = stroke.position[i].toFixed(2); });
});

function changeConfig(change, save = true) {
  if (save) begin(); const config = selected() || brush; Object.assign(config, change);
  if (selected()) rebuildStroke(config); else syncSelection(); if (save) commit();
}
document.querySelectorAll('[data-kind]').forEach(button => { button.onclick = () => changeConfig({ kind: button.dataset.kind }); });
document.querySelectorAll('[data-material]').forEach(button => { button.onclick = () => changeConfig({ material: button.dataset.material }); });
for (const [id, prop] of [['radius', 'radius'], ['twist', 'twist'], ['color-a', 'colorA'], ['color-b', 'colorB']]) {
  $(id).addEventListener('pointerdown', begin); $(id).addEventListener('input', () => { begin(); changeConfig({ [prop]: id.startsWith('color') ? $(id).value : +$(id).value }, false); }); $(id).addEventListener('change', commit);
}
$('closed').onchange = () => changeConfig({ closed: $('closed').checked });
$('solid').onclick = () => { const config = selected() || brush; changeConfig({ colorB: config.colorA }); };
document.querySelectorAll('[data-colors]').forEach(button => { button.onclick = () => { const [colorA, colorB] = button.dataset.colors.split(','); changeConfig({ colorA, colorB }); }; });
for (const [i, axis] of ['x', 'y', 'z'].entries()) $('pos-' + axis).onchange = () => { const stroke = selected(); if (!stroke || !Number.isFinite(+$('pos-' + axis).value)) return; begin(); stroke.position[i] = +$('pos-' + axis).value; selectedMesh().position.fromArray(stroke.position); syncSelection(); commit(); };
$('mirror').onclick = () => { const stroke = selected(); if (!stroke) return; begin(); stroke.scale[0] *= -1; selectedMesh().scale.fromArray(stroke.scale); showHandles(); commit(); };
$('duplicate').onclick = () => { const stroke = selected(); if (!stroke) return; begin(); const copy = structuredClone(stroke); copy.id = crypto.randomUUID(); copy.name += ' 的副本'; copy.position[0] += .45; copy.position[1] += .25; strokes.push(copy); selectedId = copy.id; rebuildAll(); commit(); toast('已複製，拖動座標軸把它放到別處'); };
function removeSelected() { if (!selected()) return; begin(); strokes = strokes.filter(stroke => stroke.id !== selectedId); selectedId = null; rebuildAll(); commit(); }
$('delete').onclick = removeSelected;

const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), plane = new THREE.Plane(), intersection = new THREE.Vector3();
let pointerStart = null, drawing = null, draft = null, draggingPoint = null;
function updateRay(event) { const r = canvas.getBoundingClientRect(); pointer.set((event.clientX - r.left) / r.width * 2 - 1, 1 - (event.clientY - r.top) / r.height * 2); camera.updateMatrixWorld(); ray.setFromCamera(pointer, camera); }
function hitStroke() { const hit = ray.intersectObjects([...meshes.values()], true)[0]; if (!hit) return null; let object = hit.object; while (object && !object.userData.strokeId) object = object.parent; return object?.userData.strokeId || null; }
function drawPreview() {
  if (draft) { scene.remove(draft); disposeObject(draft); draft = null; }
  if (!drawing || drawing.length < 2) return;
  const points = drawing.filter((_, i) => i % Math.max(1, Math.floor(drawing.length / 50)) === 0);
  if (points.length < 2) return;
  draft = buildStroke(strokeData(points, { ...brush, closed: false })); scene.add(draft);
}
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || gizmo.dragging || (mode === 'select' && gizmo.axis)) return;
  updateRay(event); pointerStart = [event.clientX, event.clientY];
  if (mode === 'draw') {
    begin(); controls.autoRotate = false; $('spin').classList.remove('on'); $('spin').setAttribute('aria-pressed', 'false');
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), controls.target);
    if (ray.ray.intersectPlane(plane, intersection)) { drawing = [intersection.toArray()]; controls.enabled = false; canvas.setPointerCapture(event.pointerId); }
  } else if (mode === 'edit') {
    const hit = ray.intersectObjects(handles.children)[0];
    if (hit) { begin(); draggingPoint = { id: selectedId, index: hit.object.userData.pointIndex }; plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), hit.object.position); controls.enabled = false; canvas.setPointerCapture(event.pointerId); canvas.style.cursor = 'grabbing'; }
    else { const id = hitStroke(); if (id) select(id); }
  }
});
canvas.addEventListener('pointermove', event => {
  updateRay(event);
  if (drawing && ray.ray.intersectPlane(plane, intersection)) {
    const previous = new THREE.Vector3(...drawing[drawing.length - 1]); if (previous.distanceToSquared(intersection) > .0035) { drawing.push(intersection.toArray()); drawPreview(); }
  }
  if (draggingPoint && ray.ray.intersectPlane(plane, intersection)) {
    const stroke = strokes.find(s => s.id === draggingPoint.id), mesh = meshes.get(draggingPoint.id); if (!stroke || !mesh) return;
    mesh.updateWorldMatrix(true, false); stroke.points[draggingPoint.index] = mesh.worldToLocal(intersection.clone()).toArray(); rebuildStroke(stroke);
  }
});
function finishPointer(event) {
  if (drawing) {
    if (draft) { scene.remove(draft); disposeObject(draft); draft = null; }
    if (drawing.length >= 3) {
      const curve = new THREE.CatmullRomCurve3(drawing.map(p => new THREE.Vector3(...p)), false, 'centripetal');
      const points = curve.getSpacedPoints(Math.min(24, Math.max(6, Math.round(curve.getLength() * 3)))).map(p => p.toArray());
      const stroke = strokeData(points, { ...brush, name: '手繪曲線 ' + (strokes.length + 1) }); strokes.push(stroke); selectedId = stroke.id; rebuildAll();
      toast('新的一筆已成立體。切到「改路徑」可以繼續塑形。');
    } drawing = null; commit();
  } else if (draggingPoint) { draggingPoint = null; commit(); showHandles(); }
  else if (mode === 'select' && pointerStart && event && Math.hypot(event.clientX - pointerStart[0], event.clientY - pointerStart[1]) < 5 && !gizmo.dragging && !gizmo.axis) { updateRay(event); select(hitStroke()); }
  pointerStart = null; controls.enabled = true; canvas.style.cursor = mode === 'draw' ? 'crosshair' : mode === 'edit' ? 'grab' : 'default';
}
canvas.addEventListener('pointerup', finishPointer); canvas.addEventListener('pointercancel', () => { if (drawing) { drawing = null; if (draft) { scene.remove(draft); disposeObject(draft); draft = null; } transaction = null; } if (draggingPoint) { draggingPoint = null; commit(); } controls.enabled = true; });

function frame() {
  const bounds = new THREE.Box3().setFromObject(world); if (bounds.isEmpty()) { controls.target.set(0, 0, 0); camera.position.set(5, 3, 8); controls.update(); return; }
  const sphere = bounds.getBoundingSphere(new THREE.Sphere()), direction = camera.position.clone().sub(controls.target).normalize();
  const fov = THREE.MathUtils.degToRad(camera.fov), limitingFov = camera.aspect < 1 ? 2 * Math.atan(Math.tan(fov / 2) * camera.aspect) : fov;
  const distance = sphere.radius / Math.sin(limitingFov / 2) * 1.12;
  controls.target.copy(sphere.center); camera.position.copy(sphere.center).addScaledVector(direction, Math.min(34, distance)); controls.update();
}
$('frame').onclick = frame;
document.querySelectorAll('[data-view]').forEach(button => { button.onclick = () => {
  const distance = camera.position.distanceTo(controls.target), direction = { front: [0, 0, 1], top: [0, 1, .0001], perspective: [.48, .29, .83] }[button.dataset.view];
  camera.position.copy(controls.target).add(new THREE.Vector3(...direction).normalize().multiplyScalar(distance)); controls.update();
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b === button));
}; });
document.querySelectorAll('[data-preset]').forEach(button => { button.onclick = () => {
  begin(); strokes = presetData(button.dataset.preset); selectedId = null; rebuildAll(); frame(); commit(); document.querySelector('.library').classList.remove('open'); $('library-toggle').setAttribute('aria-expanded', 'false'); toast('已載入「' + button.querySelector('span').textContent + '」，每條線都可以繼續修改。');
}; });
$('library-toggle').onclick = () => { const open = document.querySelector('.library').classList.toggle('open'); $('library-toggle').setAttribute('aria-expanded', String(open)); };
$('blank').onclick = () => { begin(); strokes = []; selectedId = null; rebuildAll(); frame(); commit(); setMode('draw'); toast('畫布清空了，開始畫第一筆。也可以復原。'); };
$('grid').onclick = () => { grid.visible = !grid.visible; $('grid').classList.toggle('on', grid.visible); $('grid').setAttribute('aria-pressed', String(grid.visible)); };
$('spin').onclick = () => { controls.autoRotate = !controls.autoRotate; $('spin').classList.toggle('on', controls.autoRotate); $('spin').setAttribute('aria-pressed', String(controls.autoRotate)); };
$('help-toggle').onclick = () => { $('help').hidden = !$('help').hidden; $('help-toggle').setAttribute('aria-expanded', String(!$('help').hidden)); };
$('background').oninput = () => { begin(); scene.background.set($('background').value); viewport.style.background = $('background').value; };
$('background').onchange = commit;
$('floor').onchange = () => { const old = !$('floor').checked; const next = $('floor').checked; $('floor').checked = old; begin(); $('floor').checked = next; floor.visible = next; commit(); };
function updateLight() { key.position.set(Math.sin(lightAngle) * 7, 7, Math.cos(lightAngle) * 7); }
$('light').onclick = () => { begin(); lightAngle += Math.PI / 3; updateLight(); commit(); };
$('project-name').onfocus = begin; $('project-name').onchange = commit;

function fileName() { return ($('project-name').value.trim() || '線形作品').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60); }
$('export-toggle').onclick = () => { $('export-panel').hidden = !$('export-panel').hidden; $('export-toggle').setAttribute('aria-expanded', String(!$('export-panel').hidden)); };
addEventListener('pointerdown', event => { if (!event.target.closest('#export-panel') && !event.target.closest('#export-toggle')) { $('export-panel').hidden = true; $('export-toggle').setAttribute('aria-expanded', 'false'); } });
$('save-project').onclick = () => { Media.saveBlob(new Blob([snapshot()], { type: 'application/json' }), fileName() + '.formlab.json'); toast('專案已儲存。下次開啟可以接著編輯。'); };
$('open-project').onclick = () => $('project-file').click();
$('project-file').onchange = async () => {
  const file = $('project-file').files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.format !== 'formlab' || data.version !== 1 || !Array.isArray(data.strokes) || data.strokes.length > 80) throw new Error('這不是線形工作室的專案檔');
    for (const stroke of data.strokes) {
      if (!Array.isArray(stroke.points) || stroke.points.length < 2 || stroke.points.length > 200 || !stroke.points.every(p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))) throw new Error('曲線資料無法讀取');
      if (!['tube', 'ribbon', 'beads'].includes(stroke.kind) || !['chrome', 'ceramic', 'glass'].includes(stroke.material)) throw new Error('物件種類無法讀取');
      if (!['position', 'rotation', 'scale'].every(key => Array.isArray(stroke[key]) && stroke[key].length === 3 && stroke[key].every(Number.isFinite))) throw new Error('物件座標無法讀取');
      if (!Number.isFinite(stroke.radius) || stroke.radius < .01 || stroke.radius > 3 || !Number.isFinite(stroke.twist)) throw new Error('線條粗細無法讀取');
    }
    begin(); selectedId = null; restore(JSON.stringify(data)); commit(); frame(); toast('專案已開啟，繼續創作。');
  } catch (error) { toast('開啟失敗：' + error.message); }
  $('project-file').value = '';
};
$('png').onclick = async () => {
  if (!strokes.length) return toast('先畫一筆，再帶走你的作品。');
  const [width, height] = { square: [2048, 2048], poster: [1600, 2000], wide: [2400, 1600] }[$('export-size').value];
  const originalSize = renderer.getSize(new THREE.Vector2()), originalRatio = renderer.getPixelRatio(), originalAspect = camera.aspect, background = scene.background;
  const oldFloor = floor.visible, oldGrid = grid.visible, oldGizmo = gizmo.visible, oldHandles = handles.visible;
  try {
    gizmo.visible = false; handles.visible = false; grid.visible = false;
    if ($('transparent').checked) { scene.background = null; floor.visible = false; }
    renderer.setPixelRatio(1); renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
    renderer.render(scene, camera); const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')); if (!blob) throw new Error('無法產生圖片'); Media.saveBlob(blob, fileName() + '.png'); toast('PNG 已匯出。');
  } catch (error) { toast('匯出失敗：' + error.message); }
  finally { renderer.setPixelRatio(originalRatio); renderer.setSize(originalSize.x, originalSize.y, false); camera.aspect = originalAspect; camera.updateProjectionMatrix(); scene.background = background; floor.visible = oldFloor; grid.visible = oldGrid; gizmo.visible = oldGizmo; handles.visible = oldHandles; }
};
$('glb').onclick = async () => {
  if (!strokes.length) return toast('先畫一筆，再匯出模型。');
  $('glb').disabled = true;
  try { const exporter = new GLTFExporter(); const result = await exporter.parseAsync(world, { binary: true, onlyVisible: true }); Media.saveBlob(new Blob([result], { type: 'model/gltf-binary' }), fileName() + '.glb'); toast('GLB 已匯出，保留物件幾何與材質。'); }
  catch (error) { toast('模型匯出失敗：' + error.message); } finally { $('glb').disabled = false; }
};
addEventListener('keydown', event => {
  if (event.target.closest('input,textarea,select')) return;
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && key === 'z') { event.preventDefault(); $(event.shiftKey ? 'redo' : 'undo').click(); return; }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (key === 'b') setMode('draw'); if (key === 'v') setMode('select'); if (key === 'e') setMode('edit');
  if (key === 'delete' || key === 'backspace') { event.preventDefault(); removeSelected(); }
  if (key === 'escape') { select(null); $('export-panel').hidden = true; $('help').hidden = true; }
});
function resize() { const width = viewport.clientWidth, height = viewport.clientHeight; renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(viewport); resize();
rebuildAll(); updateLight(); setMode('select'); frame();
renderer.setAnimationLoop(() => { if (document.hidden) return; controls.update(); renderer.render(scene, camera); });
requestAnimationFrame(() => { $('loading').classList.add('done'); document.body.dataset.ready = 'true'; });
