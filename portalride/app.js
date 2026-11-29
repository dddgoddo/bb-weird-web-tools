import { THREE, $, studio, clamp } from '../shared/immersive.js';
const s = studio({ background: '#080b0a', position: [0, 0, 7], target: [0, 0, -20], orbit: false, exposure: 1.5 });
const { scene, camera, renderer } = s;
scene.fog = new THREE.FogExp2('#080b0a', .022);
const count = 65, spacing = 2.8, portals = [], tunnel = new THREE.Group(); scene.add(tunnel);
const ringGeometry = new THREE.TorusGeometry(3.1, .035, 6, 96), squareGeometry = new THREE.TorusGeometry(3.1, .035, 6, 4);
const palettes = { acid: ['#d3ff5d', '#497c4a'], pink: ['#ff6dca', '#72e9f8'], chrome: ['#f4f5eb', '#626d77'] };
let travel = 0, pulse = -100, palette = 'acid';
for (let i = 0; i < count; i++) {
  const material = new THREE.MeshBasicMaterial({ color: '#d3ff5d', transparent: true, opacity: .7 });
  const mesh = new THREE.Mesh(ringGeometry, material); tunnel.add(mesh); portals.push(mesh);
}
const starPos = new Float32Array(700 * 3);
for (let i = 0; i < 700; i++) { const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 10; starPos[i * 3] = Math.cos(a) * r; starPos[i * 3 + 1] = Math.sin(a) * r; starPos[i * 3 + 2] = -Math.random() * 180; }
const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: .035, color: '#b6c6b5', transparent: true, opacity: .6 })));
const aim = new THREE.Vector2(0, 0); let start = null;
renderer.domElement.addEventListener('pointerdown', e => { start = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => { if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) pulse = 0; start = null; });
renderer.domElement.addEventListener('wheel', e => { e.preventDefault(); $('speed').value = String(clamp(+$('speed').value - Math.sign(e.deltaY) * .1, .1, 3)); $('speed').oninput(); }, { passive: false });
$('speed').oninput = () => { $('speed-value').textContent = (+$('speed').value).toFixed(1); };
$('palette').onchange = () => { palette = $('palette').value; };
$('shape').onchange = () => { for (const p of portals) p.geometry = $('shape').value === 'square' ? squareGeometry : ringGeometry; };
$('wave').onclick = () => { pulse = 0; };
$('reset').onclick = () => { travel = 0; pulse = -100; aim.set(0, 0); s.pointer.set(0, 0); camera.position.set(0, 0, 7); };
if (matchMedia('(prefers-reduced-motion: reduce)').matches) $('calm').checked = true;
s.run((t, dt) => {
  const calm = $('calm').checked, speed = +$('speed').value * (calm ? .35 : 1), shape = $('shape').value;
  travel += dt * speed * 8; if (pulse >= 0) { pulse += dt * 38; if (pulse > count * spacing + 12) pulse = -100; }
  aim.lerp(s.pointer, 1 - Math.exp(-dt * 3)); camera.position.x = aim.x * .65; camera.position.y = aim.y * .65;
  camera.lookAt(aim.x * 1.9, aim.y * 1.9, -22);
  for (let i = 0; i < count; i++) {
    const p = portals[i], d = ((i * spacing - travel) % (count * spacing) + count * spacing) % (count * spacing);
    p.position.set(Math.sin(d * .018 + t * .07) * Math.min(d * .025, 1.8), Math.cos(d * .02 + t * .09) * Math.min(d * .017, 1.2), 5 - d);
    p.rotation.z = shape === 'twist' ? d * .075 + t * .1 : shape === 'square' ? Math.PI / 4 + (calm ? 0 : Math.sin(d * .02 + t * .1) * .15) : 0;
    const wave = pulse >= 0 && !calm ? Math.exp(-(((d - pulse) / 4) ** 2)) : 0;
    const scale = 1 + wave * .22 + (shape === 'twist' ? Math.sin(d * .11 + t) * .08 : 0); p.scale.setScalar(scale);
    p.material.color.set(palettes[palette][i % 4 === 0 ? 1 : 0]); p.material.color.multiplyScalar(1 + wave * 1.8);
    p.material.opacity = clamp(d / 6, 0, 1) * (.4 + wave * .6 + (i % 4 === 0 ? .1 : 0));
  }
});
