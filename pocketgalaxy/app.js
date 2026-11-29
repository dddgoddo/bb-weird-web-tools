import { THREE, $, studio, notify } from '../shared/immersive.js';
const s = studio({ background: '#080914', position: [0, 3.8, 9.6], target: [0, 0, 0], exposure: 1.3 });
const { scene, camera, renderer, controls } = s;
controls.maxDistance = 17; controls.minDistance = 4;
const uniforms = { uTime: { value: 0 }, uSpeed: { value: 1 }, uFocus: { value: new THREE.Vector2(0, 0) }, uBurst: { value: 0 }, uDpr: { value: renderer.getPixelRatio() } };
const material = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute float aSize;attribute float aPhase;varying vec3 vColor;uniform float uTime,uSpeed,uBurst,uDpr;uniform vec2 uFocus;
  void main(){vColor=color;vec3 p=position;float r=length(p.xz);float angle=uTime*uSpeed*.12/(.4+r*.4);mat2 rot=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));p.xz=rot*p.xz;
  vec2 d=p.xz-uFocus;float fall=exp(-dot(d,d)*.15);p.xz+=uFocus*fall*.42;p.y+=sin(uTime*.5+aPhase+r)*.12;
  p+=normalize(vec3(p.x,p.y+.1,p.z))*(uBurst*(.8+sin(aPhase)*.3));vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uDpr*24./-mv.z,1.,24.);}`,
  fragmentShader: `varying vec3 vColor;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;float glow=pow(1.-r*2.,2.3);gl_FragColor=vec4(vColor,glow*.85);}`,
  vertexColors: true
});
let stars = null;
function build() {
  if (stars) { scene.remove(stars); stars.geometry.dispose(); }
  const count = 22000, points = new Float32Array(count * 3), colors = new Float32Array(count * 3), sizes = new Float32Array(count), phases = new Float32Array(count), arms = +$('arms').value;
  const sets = { peach: ['#ffe5ad', '#e68366', '#5b69c7'], mint: ['#e2ffd5', '#6be3ba', '#426ab6'], rose: ['#ffe2ee', '#ec76b1', '#7056cf'] };
  const [inner, mid, outer] = sets[$('palette').value].map(c => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    const r = Math.pow(Math.random(), 1.45) * 4.2, branch = i % arms / arms * Math.PI * 2, a = branch + r * 1.15;
    const fuzz = Math.pow(Math.random(), 3) * (Math.random() < .5 ? -1 : 1) * (.1 + r * .22);
    points[i * 3] = Math.cos(a) * r + fuzz; points[i * 3 + 1] = (Math.random() - .5) * (.12 + r * .09); points[i * 3 + 2] = Math.sin(a) * r + fuzz * .8;
    const c = r < 1.3 ? inner.clone().lerp(mid, r / 1.3) : mid.clone().lerp(outer, (r - 1.3) / 2.9);
    c.multiplyScalar(.65 + Math.random() * .9); c.toArray(colors, i * 3); sizes[i] = .35 + Math.pow(Math.random(), 5) * 2.2; phases[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(points, 3)); geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1)); geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  stars = new THREE.Points(geo, material); stars.frustumCulled = false; scene.add(stars);
}
// A separate distant field gives orbiting the flat spiral a sense of space.
const farPositions = new Float32Array(1800 * 3);
for (let i = 0; i < farPositions.length; i++) farPositions[i] = (Math.random() - .5) * 65;
const farGeo = new THREE.BufferGeometry(); farGeo.setAttribute('position', new THREE.BufferAttribute(farPositions, 3));
scene.add(new THREE.Points(farGeo, new THREE.PointsMaterial({ color: '#929ab8', size: .018, transparent: true, opacity: .6 })));
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
let start = null, burst = 0;
renderer.domElement.addEventListener('pointerdown', e => { start = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) {
    ray.setFromCamera(s.pointer, camera); if (ray.ray.intersectPlane(plane, hit)) { hit.clampLength(0, 3); uniforms.uFocus.value.set(hit.x, hit.z); notify('引力中心已移動'); }
  } start = null;
});
$('arms').oninput = () => { $('arms-value').textContent = $('arms').value; build(); };
$('speed').oninput = () => { $('speed-value').textContent = (+$('speed').value).toFixed(1); };
$('palette').onchange = build;
$('burst').onclick = () => { burst = 3.6; };
$('reset').onclick = () => { uniforms.uFocus.value.set(0, 0); burst = 0; build(); s.resetCamera(); notify('一座新的星系誕生了'); };
build();
s.run((t, dt) => { uniforms.uTime.value = t; uniforms.uSpeed.value = +$('speed').value; burst *= Math.exp(-dt * 1.7); uniforms.uBurst.value = burst; });
