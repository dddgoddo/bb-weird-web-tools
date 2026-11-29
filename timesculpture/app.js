import { THREE, $, studio, cameraSource, notify } from '../shared/immersive.js';
const s = studio({ background: '#170f20', position: [6, 2.3, 10.4], target: [.5, 0, 0], exposure: 1.1 });
const { scene, controls } = s; controls.minDistance = 5; controls.maxDistance = 22;
const sourceCanvas = document.createElement('canvas'); sourceCanvas.width = 240; sourceCanvas.height = 180;
let frozen = false, cursor = -1, captured = 0, lastCapture = -1;
const group = new THREE.Group(); group.position.x = .5; scene.add(group);
const history = [], geometry = new THREE.PlaneGeometry(3.6, 2.7);
const vertexShader = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fragmentShader = `uniform sampler2D uMap;uniform float uOpacity;varying vec2 vUv;void main(){vec3 c=texture2D(uMap,vUv).rgb;float l=dot(c,vec3(.2126,.7152,.0722));float a=uOpacity*(.15+smoothstep(.08,.6,l)*.85);gl_FragColor=vec4(c,a);}`;
for (let i = 0; i < 32; i++) {
  const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 180;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.ShaderMaterial({ uniforms: { uMap: { value: texture }, uOpacity: { value: .2 } }, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material); mesh.visible = false; group.add(mesh);
  const borderGeometry = new THREE.EdgesGeometry(geometry);
  const border = new THREE.LineSegments(borderGeometry, new THREE.LineBasicMaterial({ color: '#99e4cd', transparent: true, opacity: .25, depthWrite: false })); border.visible = false; group.add(border);
  history.push({ canvas, context, texture, mesh, border });
}
function clearHistory() { cursor = -1; captured = 0; lastCapture = -1; for (const layer of history) { layer.mesh.visible = false; layer.border.visible = false; } }
const source = cameraSource({ canvas: sourceCanvas, onChange: label => {
  $('source-label').textContent = label; clearHistory(); frozen = false;
  $('freeze').textContent = '凍結時間'; $('freeze').classList.remove('active'); $('freeze').setAttribute('aria-pressed', 'false');
} });
function capture(t) {
  if (!source.draw(t)) return;
  cursor = (cursor + 1) % history.length; const layer = history[cursor]; layer.context.drawImage(sourceCanvas, 0, 0); layer.texture.needsUpdate = true; captured = Math.min(captured + 1, history.length);
}
function arrange() {
  const count = Math.min(+$('slices').value, captured), depth = +$('depth').value;
  for (const layer of history) { layer.mesh.visible = false; layer.border.visible = false; }
  for (let age = count - 1; age >= 0; age--) {
    const layer = history[(cursor - age + history.length) % history.length], f = count > 1 ? age / (count - 1) : 0;
    layer.mesh.visible = true; layer.border.visible = true;
    layer.mesh.position.set(Math.sin(f * .9) * -.5, Math.sin(f * Math.PI) * .15, depth * (.5 - f));
    layer.mesh.rotation.y = f * -.12; layer.border.position.copy(layer.mesh.position); layer.border.rotation.copy(layer.mesh.rotation);
    layer.mesh.material.uniforms.uOpacity.value = age === 0 ? .88 : .13 + (1 - f) * .1;
    layer.border.material.opacity = age === 0 ? .8 : .08 + (1 - f) * .2;
    layer.mesh.renderOrder = count - age; layer.border.renderOrder = count - age + .1;
  }
}
for (const name of ['slices', 'interval', 'depth']) $(name).oninput = () => {
  $(name + '-value').textContent = name === 'interval' ? (+$(name).value).toFixed(2) + ' 秒' : name === 'depth' ? (+$(name).value).toFixed(1) : $(name).value; arrange();
};
$('freeze').onclick = () => { frozen = !frozen; $('freeze').textContent = frozen ? '繼續時間' : '凍結時間'; $('freeze').classList.toggle('active', frozen); $('freeze').setAttribute('aria-pressed', String(frozen)); notify(frozen ? '時間已留下，可以轉到側面看看' : '時間繼續流動'); };
$('reset').onclick = () => { clearHistory(); frozen = false; $('freeze').textContent = '凍結時間'; $('freeze').classList.remove('active'); $('freeze').setAttribute('aria-pressed', 'false'); s.resetCamera(); notify('從這一刻重新開始'); };
// Seed the first view with a complete time sculpture instead of an empty stack.
for (let i = 0; i < 24; i++) capture(i * .16); arrange();
s.run(t => { if (!frozen && t - lastCapture >= +$('interval').value) { capture(t); lastCapture = t; arrange(); } });
