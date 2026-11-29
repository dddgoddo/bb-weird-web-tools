import { THREE, $, studio, cameraSource, notify } from '../shared/immersive.js';
const s = studio({ background: '#152eb4', position: [3.1, 1.8, 8.8], target: [.45, 0, .1], environment: true, exposure: 1.1 });
const { scene, renderer, controls } = s; controls.minDistance = 4; controls.maxDistance = 14;
scene.add(new THREE.HemisphereLight('#ffffff', '#1f2174', 3));
const light = new THREE.DirectionalLight('#ffffff', 2.5); light.position.set(-3, 5, 6); scene.add(light);
const group = new THREE.Group(); group.position.x = .5; scene.add(group);
const backing = new THREE.Mesh(new THREE.BoxGeometry(5.08, 3.83, .1), new THREE.MeshStandardMaterial({ color: '#253d96', roughness: .5, metalness: .3 })); backing.position.z = -.1; group.add(backing);
const cornerMat = new THREE.MeshBasicMaterial({ color: '#c4ff7d' });
for (const x of [-1, 1]) for (const y of [-1, 1]) {
  const horizontal = new THREE.Mesh(new THREE.BoxGeometry(.25, .025, .025), cornerMat); horizontal.position.set(x * 2.51, y * 1.94, .01); group.add(horizontal);
  const vertical = new THREE.Mesh(new THREE.BoxGeometry(.025, .25, .025), cornerMat); vertical.position.set(x * 2.64, y * 1.82, .01); group.add(vertical);
}
const canvas = document.createElement('canvas');
const input = cameraSource({ canvas, onChange: label => { $('source-label').textContent = label; } });
let blocks = null, cols = 64, rows = 48;
const boxGeometry = new THREE.BoxGeometry(1, 1, 1), material = new THREE.MeshStandardMaterial({ roughness: .52, metalness: .05 });
const matrix = new THREE.Object3D(), color = new THREE.Color();
function build() {
  cols = +$('resolution').value; rows = Math.round(cols * .75); canvas.width = cols; canvas.height = rows;
  if (blocks) { group.remove(blocks); blocks.dispose(); }
  blocks = new THREE.InstancedMesh(boxGeometry, material, cols * rows); blocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); blocks.frustumCulled = false; group.add(blocks);
}
build();
$('resolution').onchange = build;
$('depth').oninput = () => { $('depth-value').textContent = (+$('depth').value).toFixed(1); };
$('gap').oninput = () => { $('gap-value').textContent = (+$('gap').value).toFixed(2); };
$('reset').onclick = () => { input.stop(); $('depth').value = '1.6'; $('depth').oninput(); $('gap').value = '.15'; $('gap').oninput(); $('invert').checked = false; s.resetCamera(); notify('已回到範例鏡子'); };
let lastUpdate = -1;
s.run(t => {
  if (t - lastUpdate < 1 / 24) return; lastUpdate = t;
  if (!input.draw(t)) return;
  const pixels = input.pixels(), cell = 4.8 / cols, gap = +$('gap').value, depth = +$('depth').value, invert = $('invert').checked;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x, p = i * 4, r = pixels[p] / 255, g = pixels[p + 1] / 255, b = pixels[p + 2] / 255;
    const luminance = r * .2126 + g * .7152 + b * .0722;
    const h = .06 + (invert ? 1 - luminance : luminance) * depth;
    matrix.position.set((x - cols / 2 + .5) * cell, (rows / 2 - y - .5) * cell, h / 2);
    matrix.scale.set(cell * (1 - gap), cell * (1 - gap), h); matrix.updateMatrix(); blocks.setMatrixAt(i, matrix.matrix);
    color.setRGB(r, g, b).convertSRGBToLinear(); blocks.setColorAt(i, color);
  }
  blocks.instanceMatrix.needsUpdate = true; if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
});
