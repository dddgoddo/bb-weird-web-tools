import { THREE, $, studio, notify, clamp } from '../shared/immersive.js';

const s = studio({ background: '#e9ece7', position: [5.2, 6.1, 7.6], target: [.1, .05, 0], orbit: false, environment: true, exposure: 1.15 });
const { scene, camera, renderer, pointer } = s;
scene.add(new THREE.HemisphereLight('#ffffff', '#62685e', 2));
const light = new THREE.DirectionalLight('#ffffff', 4); light.position.set(-3, 8, 3); scene.add(light);
const rim = new THREE.DirectionalLight('#b8d4fd', 3); rim.position.set(4, 2, -4); scene.add(rim);
const group = new THREE.Group(); group.position.set(.45, -.38, 0); scene.add(group);
const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.48, .2, 128), new THREE.MeshStandardMaterial({ color: '#b8c0b4', metalness: .65, roughness: .28 }));
plate.position.y = -.14; group.add(plate);
const lip = new THREE.Mesh(new THREE.TorusGeometry(2.53, .055, 12, 160), new THREE.MeshStandardMaterial({ color: '#717a6d', roughness: .2, metalness: .9 }));
lip.rotation.x = Math.PI / 2; lip.position.y = -.015; group.add(lip);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: '#e9ece7', toneMapped: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.66; scene.add(floor);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(2.8, 96), new THREE.MeshBasicMaterial({ color: '#77816f', transparent: true, opacity: .12, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.set(.45, -.65, 0); scene.add(shadow);

const rings = 88, sectors = 176, positions = [], indices = [], uv = [];
for (let i = 0; i <= rings; i++) for (let j = 0; j <= sectors; j++) {
  const r = i / rings * 2.4, a = j / sectors * Math.PI * 2;
  positions.push(Math.cos(a) * r, .05, Math.sin(a) * r); uv.push(j / sectors, i / rings);
  if (i < rings && j < sectors) { const n = i * (sectors + 1) + j; indices.push(n, n + sectors + 1, n + 1, n + 1, n + sectors + 1, n + sectors + 2); }
}
const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
const material = new THREE.MeshPhysicalMaterial({ color: '#202725', roughness: .23, metalness: 1, clearcoat: 1, clearcoatRoughness: .13, side: THREE.DoubleSide });
const fluid = new THREE.Mesh(geometry, material); group.add(fluid);
const magnet = new THREE.Vector3(0, 0, 0), aim = new THREE.Vector3(0, 0, 0), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), .33);
const fixed = [], marks = new THREE.Group(); group.add(marks);
function pin() {
  if (fixed.length >= 3) { fixed.shift(); const old = marks.children[0]; marks.remove(old); old.geometry.dispose(); old.material.dispose(); }
  fixed.push({ x: magnet.x, z: magnet.z });
  const mark = new THREE.Mesh(new THREE.TorusGeometry(.11, .016, 8, 32), new THREE.MeshBasicMaterial({ color: '#e74c2b' })); mark.rotation.x = Math.PI / 2; mark.position.set(magnet.x, .12, magnet.z); marks.add(mark);
  notify('已固定磁鐵 · ' + fixed.length + ' / 3');
}
$('pin').onclick = pin;
let start = null;
renderer.domElement.addEventListener('pointerdown', e => { start = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => { if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) pin(); start = null; });
$('power').oninput = () => { $('power-value').textContent = (+$('power').value).toFixed(1); };
$('finish').onchange = () => { material.color.set({ black: '#202725', silver: '#d5d9d7', copper: '#b85b35' }[$('finish').value]); material.roughness = $('finish').value === 'black' ? .23 : .17; };
$('reset').onclick = () => { fixed.length = 0; for (const mark of [...marks.children]) { marks.remove(mark); mark.geometry.dispose(); mark.material.dispose(); } $('power').value = '1.2'; $('power').oninput(); magnet.set(0, 0, 0); s.resetCamera(); notify('磁場已重設'); };
let frame = 0, force = 1;
s.run((t, dt) => {
  ray.setFromCamera(pointer, camera); if (ray.ray.intersectPlane(plane, aim)) { aim.sub(group.position); const length = Math.hypot(aim.x, aim.z); if (length > 2.1) { aim.x *= 2.1 / length; aim.z *= 2.1 / length; } magnet.lerp(aim, 1 - Math.exp(-dt * 7)); }
  force = THREE.MathUtils.lerp(force, s.down ? 1.7 : 1, 1 - Math.exp(-dt * 5));
  if (++frame % 2) return;
  const pos = geometry.attributes.position, power = +$('power').value * force;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z), edge = Math.pow(clamp((2.4 - r) / .45, 0, 1), 1.8);
    let field = Math.exp(-((x - magnet.x) ** 2 + (z - magnet.z) ** 2) * 1.9);
    for (const m of fixed) field += .8 * Math.exp(-((x - m.x) ** 2 + (z - m.z) ** 2) * 2.4);
    field = Math.min(field, 2);
    const lattice = (Math.cos(x * 15) + Math.cos(x * 7.5 + z * 13) + Math.cos(x * 7.5 - z * 13) + 3) / 6;
    const spike = Math.pow(lattice, 7);
    const target = .025 + edge * (.045 + .035 * Math.sin(x * 3 + t * .5) * Math.cos(z * 3 - t * .4) + power * field * (.15 + spike * .85));
    pos.setY(i, THREE.MathUtils.lerp(pos.getY(i), target, .28));
  }
  pos.needsUpdate = true; geometry.computeVertexNormals();
});
