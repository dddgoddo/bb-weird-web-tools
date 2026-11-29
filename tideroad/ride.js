const get = (id) => document.getElementById(id);
const view = get('view');
const message = get('message');

import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js')
  .then(start)
  .catch((error) => {
    message.textContent = '無法啟動畫面。請確認瀏覽器支援 WebGL，並檢查 Three.js 是否載入成功。';
    console.error(error);
  });

function start(T) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  view.append(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(50, 1, .09, 390);
  const sun = new T.DirectionalLight();
  sun.position.set(-45, 30, -55);
  const ambient = new T.HemisphereLight('#e1efff', '#6c5040', 1);
  const fog = new T.FogExp2('#e5a580', .008);
  scene.fog = fog;
  scene.add(sun, ambient);

  const themes = {
    day: ['#3282b7', '#dfd6b7', '#fff2bf', '#2b7884', '#e6efff', 1.85, 1.2, .009, .43],
    dusk: ['#4f739c', '#ef9f75', '#ffd18b', '#315968', '#ffb578', 2.4, .95, .008, .16],
    night: ['#111928', '#394568', '#c5dcff', '#172d44', '#a0bcff', .7, .68, .009, .38]
  };

  const sky = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new T.Color() }, horizon: { value: new T.Color() },
      star: { value: new T.Color() }, elevation: { value: .16 },
      time: { value: 0 }, darkness: { value: 0 }
    },
    vertexShader: `
      varying vec3 ray;
      void main() { ray = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 zenith, horizon, star;
      uniform float elevation, time, darkness;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.37,289.19))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
      }
      void main() {
        vec3 d=normalize(ray), light=normalize(vec3(-.69,elevation,-.86));
        float rise=smoothstep(-.04,.65,d.y), sunAngle=max(dot(light,d),0.0);
        vec3 c=mix(horizon,zenith,rise) + star * (.44*pow(sunAngle,22.0)+4.0*smoothstep(.99965,.99985,sunAngle));
        vec2 p=d.xz/max(.12,d.y+.24)*3.0 + vec2(time*.016,0.0);
        float n=noise(p)*.6+noise(p*2.03)*.28+noise(p*4.09)*.12;
        float cloud=smoothstep(.5,.77,n)*smoothstep(-.02,.19,d.y);
        vec3 cloudColor=mix(horizon*.69, mix(horizon,star,.32)*1.26, smoothstep(.52,.8,n));
        c=mix(c,cloudColor,cloud*.85);
        vec2 grid=vec2(atan(d.z,d.x),d.y)*240.0;
        float stars=step(.997,hash(floor(grid)))*(1.0-smoothstep(.02,.31,length(fract(grid)-.5)));
        c+=star*stars*darkness*rise*(1.0-cloud);
        gl_FragColor=vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const dome = new T.Mesh(new T.SphereGeometry(340, 32, 16), sky);
  scene.add(dome);

  const water = new T.ShaderMaterial({
    uniforms: { color: { value: new T.Color() }, mist: { value: new T.Color() }, flash: { value: new T.Color() }, time: { value: 0 } },
    vertexShader: `
      varying vec3 surface;
      void main() {
        surface = (modelMatrix * vec4(position,1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(surface,1.0);
      }
    `,
    fragmentShader: `
      varying vec3 surface;
      uniform vec3 color, mist, flash;
      uniform float time;
      void main() {
        vec2 p=surface.xz;
        float dist=length(surface-cameraPosition);
        float waves=sin(p.x*.35 + p.y*.63 + time*.7 + sin(p.y*.21)*2.0)*.6
          + sin(p.x*.67-p.y*1.3+time*1.4)*.25 + sin(p.y*2.44+time*2.1)*.15;
        float ripple=smoothstep(.25,.9,waves) * (1.0-smoothstep(20.0,190.0,dist));
        vec3 c=color*(.94+waves*.12) + flash*ripple*.18;
        gl_FragColor=vec4(mix(c,mist,smoothstep(35.0,265.0,dist)*.94),1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const ocean = new T.Mesh(new T.PlaneGeometry(710, 770), water);
  const seaLevel = -12.5;
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(-188, seaLevel, 0);
  scene.add(ocean);

  const splash = new T.Group();
  const rings = Array.from({ length: 3 }, () => {
    const ring = new T.Mesh(new T.RingGeometry(.86, 1, 40),
      new T.MeshBasicMaterial({ color: '#d8f5f0', transparent: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    splash.add(ring);
    return ring;
  });
  const sprayCount = 36;
  const sprayPositions = new T.BufferAttribute(new Float32Array(sprayCount * 3), 3);
  const sprayGeometry = new T.BufferGeometry();
  sprayGeometry.setAttribute('position', sprayPositions);
  const spray = new T.Points(sprayGeometry,
    new T.PointsMaterial({ color: '#d8f5f0', size: .17, transparent: true, depthWrite: false }));
  spray.frustumCulled = false;
  splash.add(spray);
  splash.visible = false;
  scene.add(splash);

  function light(mode) {
    const [top, bottom, star, sea, key, power, fill, density, elevation] = themes[mode];
    sky.uniforms.zenith.value.set(top);
    sky.uniforms.horizon.value.set(bottom);
    sky.uniforms.star.value.set(star);
    sky.uniforms.elevation.value = elevation;
    sky.uniforms.darkness.value = Number(mode === 'night');
    water.uniforms.color.value.set(sea);
    water.uniforms.mist.value.set(bottom);
    water.uniforms.flash.value.set(star);
    sun.color.set(key);
    sun.intensity = power;
    sun.position.y = 75 * elevation;
    ambient.intensity = fill;
    fog.color.set(bottom);
    fog.density = density;
    document.querySelectorAll('[data-light]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.light === mode));
    });
  }

  const period = 480;
  const angle = (distance) => distance / period * Math.PI * 2;
  const center = (distance) => {
    const a = angle(distance);
    return 9 * Math.sin(2 * a + .1) + 5 * Math.sin(4 * a - .7);
  };
  const grade = (distance) => .95 * Math.sin(angle(distance) * 3 + .5);
  const shoulder = (u, distance) => {
    const a = angle(distance);
    const left = Math.max(0, -u - 5.4);
    const right = Math.max(0, u - 5.4);
    return grade(distance) - Math.pow(left, .73) * 2.1
      + Math.min(right, 88) * (.27 + .17 * Math.sin(a * 5) + .09 * Math.sin(a * 9 + u * .17))
      + Math.min(right * .05, 1) * Math.sin(u * .23 + a * 13) * 1.8;
  };

  let seed = 1661;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const roadWorld = new T.Group();
  const terrainOffsets = [-65, -31, -22, -17, -13, -10, -7, -5.6, -4.3, -3.65, -2.9, -1.35, 0, 1.35, 2.9, 3.65, 4.3, 5.6, 8, 11, 16, 23, 30, 41, 58, 86, 120, 180];
  const surface = [];
  const colors = [];
  const faces = [];
  for (let row = 0; row <= period; row++) {
    for (let i = 0; i < terrainOffsets.length; i++) {
      const u = terrainOffsets[i];
      const edge = Math.abs(u);
      surface.push(center(row) + u, shoulder(u, row), -row);
      const base = edge <= 3.65 ? '#3d4244' : edge <= 5.6 ? '#8d7158' : u < 0 ? '#6d5d53' : '#635e53';
      const shade = .91 + .14 * Math.sin(row * .47 + i * 5.7) + .14 * Math.cos(row * .18 + i * 2);
      const color = new T.Color(base).multiplyScalar(shade);
      colors.push(color.r, color.g, color.b);
      if (row < period && i < terrainOffsets.length - 1) {
        const a = row * terrainOffsets.length + i;
        const next = a + terrainOffsets.length;
        faces.push(a, a + 1, next, a + 1, next + 1, next);
      }
    }
  }
  const ground = new T.BufferGeometry();
  ground.setAttribute('position', new T.Float32BufferAttribute(surface, 3));
  ground.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  ground.setIndex(faces);
  ground.computeVertexNormals();
  roadWorld.add(new T.Mesh(ground, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));

  const surfaceMark = [];
  function paint(x, width, begin, end) {
    const point = (u, d) => [center(d) + u, grade(d) + .022, -d];
    const a = point(x - width / 2, begin);
    const b = point(x + width / 2, begin);
    const c = point(x - width / 2, end);
    const d = point(x + width / 2, end);
    surfaceMark.push(...a, ...b, ...c, ...b, ...d, ...c);
  }
  for (let row = 0; row < period; row++) {
    paint(-3.28, .105, row, row + 1);
    paint(3.28, .105, row, row + 1);
    if (row % 8 < 3) paint(0, .14, row, row + 1);
  }
  const marks = new T.BufferGeometry();
  marks.setAttribute('position', new T.Float32BufferAttribute(surfaceMark, 3));
  marks.computeVertexNormals();
  roadWorld.add(new T.Mesh(marks, new T.MeshStandardMaterial({ color: '#e2c9a2', roughness: .93 })));

  const material = (color, roughness = .8, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const cube = new T.BoxGeometry(1, 1, 1);
  const sphere = new T.SphereGeometry(1, 16, 10);
  const rock = new T.IcosahedronGeometry(1, 0);
  const pillar = new T.CylinderGeometry(1, 1, 1, 16);
  function part(parent, geometry, mat, x, y, z, w, h, depth) {
    const mesh = new T.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, depth);
    parent.add(mesh);
    return mesh;
  }

  const dummy = new T.Object3D();
  const rocks = new T.InstancedMesh(rock, material('#817160'), 490);
  for (let i = 0; i < rocks.count; i++) {
    const d = rand() * period;
    const u = rand() < .68 ? 7 + rand() * 93 : -6 - rand() * 13;
    const size = .18 + Math.pow(rand(), 3) * 5.8;
    dummy.position.set(center(d) + u, shoulder(u, d) + size * .14, -d);
    dummy.rotation.set(rand(), rand() * 6, rand());
    dummy.scale.set(size * 1.35, size, size * (.6 + rand() * .6));
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    rocks.setColorAt(i, new T.Color().setRGB(.63 + rand() * .35, .62 + rand() * .34, .59 + rand() * .4));
  }
  roadWorld.add(rocks);

  const posts = new T.InstancedMesh(cube, material('#d5c4a6'), period / 4);
  const reflectors = new T.InstancedMesh(cube, material('#ec974e'), posts.count);
  for (let i = 0; i < posts.count; i++) {
    const d = i * 4;
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(center(d) - 4.25, grade(d) + .43, -d);
    dummy.scale.set(.15, .86, .19);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    dummy.position.y += .29;
    dummy.scale.set(.165, .14, .203);
    dummy.updateMatrix();
    reflectors.setMatrixAt(i, dummy.matrix);
  }
  roadWorld.add(posts, reflectors);

  const lighthouse = new T.Group();
  lighthouse.position.set(-33, -7, -102);
  roadWorld.add(lighthouse);
  const basalt = material('#615f62');
  for (let i = 0; i < 13; i++) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 9;
    const base = part(lighthouse, rock, basalt, Math.cos(a) * r, -4 + rand() * 2, Math.sin(a) * r, 4 + rand() * 7, 2.5 + rand() * 3, 4 + rand() * 6);
    base.rotation.set(rand() * .3, a, rand() * .3);
  }
  const chalk = material('#e2ceaf');
  const red = material('#9d5145');
  part(lighthouse, new T.CylinderGeometry(1.35, 2.25, 14, 16), chalk, 0, 6, 0, 1, 1, 1);
  part(lighthouse, new T.CylinderGeometry(1.52, 1.73, 3.3, 16), red, 0, 10.75, 0, 1, 1, 1);
  part(lighthouse, pillar, chalk, 0, 13.6, 0, 1.78, .5, 1.78);
  part(lighthouse, pillar, new T.MeshBasicMaterial({ color: '#ffd887' }), 0, 14.5, 0, .93, 1.35, .93);
  part(lighthouse, new T.ConeGeometry(1.72, 1.65, 16), red, 0, 16.02, 0, 1, 1, 1);
  const tiles = [roadWorld.clone(), roadWorld, roadWorld.clone()];
  scene.add(...tiles);

  const bike = new T.Group();
  scene.add(bike);
  const rubber = material('#171b21');
  const metal = material('#a6b2b5', .29, .68);
  const frame = material('#282f36', .47, .32);
  const enamel = material('#268879', .34, .24);
  const leather = material('#a35e41');
  const coat = material('#b07546');
  const trousers = material('#303845');
  const ivory = material('#e7ba77', .42);
  const redLight = new T.MeshBasicMaterial({ color: '#ff4450' });
  const headLight = new T.MeshBasicMaterial({ color: '#fff4bb' });
  const vertical = new T.Vector3(0, 1, 0);
  function bar(parent, a, b, radius, mat) {
    const from = new T.Vector3(...a), to = new T.Vector3(...b);
    const mid = from.clone().add(to).multiplyScalar(.5);
    const mesh = part(parent, pillar, mat, mid.x, mid.y, mid.z, radius, from.distanceTo(to), radius);
    mesh.quaternion.setFromUnitVectors(vertical, to.sub(from).normalize());
    return mesh;
  }
  const wheels = [];
  for (const z of [-.83, .79]) {
    const axle = new T.Group();
    axle.position.set(0, .34, z);
    bike.add(axle);
    wheels.push(axle);
    const tire = part(axle, new T.TorusGeometry(.272, .075, 10, 36), rubber, 0, 0, 0, 1, 1, 1);
    const rim = part(axle, new T.TorusGeometry(.228, .022, 8, 28), metal, 0, 0, 0, 1, 1, 1);
    tire.rotation.y = rim.rotation.y = Math.PI / 2;
    const hub = part(axle, pillar, metal, 0, 0, 0, .058, .24, .058);
    hub.rotation.z = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      bar(axle, [0, 0, 0], [0, Math.sin(a) * .23, Math.cos(a) * .23], .009, metal);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * .13;
    bar(bike, [x,.34,-.83], [x,.96,-.58], .033, metal);
    bar(bike, [x,.34,.79], [x,.6,.11], .048, frame);
    bar(bike, [x,.37,.92], [x,.35,-.17], .053, metal);
    bar(bike, [x,.58,.05], [x,.96,-.56], .049, frame);
  }
  part(bike, sphere, enamel, 0,.83,-.24,.25,.17,.38);
  part(bike, sphere, leather, 0,.79,.34,.215,.09,.34);
  part(bike, sphere, enamel, 0,.67,.73,.18,.075,.29);
  part(bike, cube, frame, 0,.46,-.15,.32,.38,.42);
  part(bike, cube, redLight, 0,.675,.96,.17,.063,.055);
  part(bike, sphere, headLight, 0,.89,-.75,.137,.11,.075);
  bar(bike, [-.33,1.03,-.49], [.33,1.03,-.49], .025, metal);

  const rider = new T.Group();
  bike.add(rider);
  const torso = part(rider, sphere, coat, 0,1.1,.16,.22,.335,.16);
  torso.rotation.x = -.33;
  part(rider, sphere, ivory, 0,1.46,.03,.164,.18,.167);
  part(rider, sphere, frame, 0,1.46,-.082,.143,.087,.074);
  part(rider, sphere, trousers, 0,.87,.33,.209,.115,.17);
  for (const side of [-1, 1]) {
    bar(rider,[side*.18,1.26,.12],[side*.28,1.08,-.12],.073,coat);
    bar(rider,[side*.28,1.08,-.12],[side*.32,1.03,-.49],.052,coat);
    part(rider,sphere,frame,side*.32,1.03,-.49,.06,.05,.065);
    bar(rider,[side*.16,.89,.30],[side*.26,.65,-.03],.087,trousers);
    bar(rider,[side*.26,.65,-.03],[side*.24,.40,.20],.061,trousers);
    part(rider,sphere,frame,side*.24,.41,.165,.076,.06,.12);
  }
  const shadow = part(scene, new T.CircleGeometry(1, 36),
    new T.MeshBasicMaterial({ color: '#151719', transparent: true, opacity: .28, depthWrite: false }),
    0,0,0,.38,1.02,1);
  shadow.rotation.x = -Math.PI / 2;

  const output = new T.WebGLRenderTarget(1, 1, { depthBuffer: true });
  const display = new T.Scene();
  const screenCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const optic = new T.ShaderMaterial({
    uniforms: { frame: { value: output.texture }, lens: { value: 0 } },
    depthTest: false,
    vertexShader: `
      varying vec2 pixel;
      void main() { pixel = uv; gl_Position = vec4(position.xy,0.0,1.0); }
    `,
    fragmentShader: `
      varying vec2 pixel;
      uniform sampler2D frame;
      uniform float lens;
      void main() {
        vec2 p=pixel-.5;
        vec2 uv=.5+p/(1.0+dot(p,p)*lens*.46);
        gl_FragColor=texture2D(frame,uv);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  display.add(new T.Mesh(new T.PlaneGeometry(2, 2), optic));

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lens = get('lens');
  const pause = get('pause');
  const diveStatus = get('dive-status');
  const controls = document.querySelector('.controls');
  const steeringButtons = document.querySelectorAll('[data-steer]');
  const steeringKeys = new Map([['ArrowLeft', -1], ['ArrowRight', 1], ['KeyA', -1], ['KeyD', 1]]);
  const steeringInputs = new Map();
  const clamp = T.MathUtils.clamp;
  const rideSpeed = 13.5;
  const startingLane = 1.48;
  const laneLimit = 2.65;
  let distance = 18;
  let lane = startingLane, laneGoal = lane;
  let leadIn = 0, dive = null;
  let paused = reducedMotion;
  let yawGoal = -.53, pitchGoal = .2;
  let yaw = yawGoal, pitch = pitchGoal, focal = .2;
  let activePointer = null;
  let prevX, prevY;
  function syncPause() {
    pause.textContent = paused ? '繼續騎行' : '暫停';
    steeringButtons.forEach((button) => { button.disabled = paused || !!dive; });
  }
  function steerBy(delta) {
    laneGoal = clamp(laneGoal + delta, -laneLimit, laneLimit);
  }
  function beginSteering(input, direction) {
    if (paused || dive || steeringInputs.has(input)) return;
    steeringInputs.set(input, direction);
    steerBy(direction * .35);
  }
  function changeZoom(delta) {
    lens.value = clamp(Number(lens.value) + delta, 0, 100);
  }
  function reset() {
    yawGoal = -.53;
    pitchGoal = .2;
    lens.value = 20;
  }
  function orbit(dx, dy) {
    yawGoal -= dx * .007;
    pitchGoal = clamp(pitchGoal + dy * .005, .08, .9);
  }
  view.addEventListener('pointerdown', (event) => {
    if (activePointer !== null || event.button !== 0) return;
    activePointer = event.pointerId;
    prevX = event.clientX;
    prevY = event.clientY;
    view.setPointerCapture(activePointer);
  });
  view.addEventListener('pointermove', (event) => {
    if (event.pointerId !== activePointer) return;
    orbit(event.clientX - prevX, event.clientY - prevY);
    prevX = event.clientX;
    prevY = event.clientY;
  });
  view.addEventListener('lostpointercapture', (event) => {
    if (event.pointerId === activePointer) activePointer = null;
  });
  view.addEventListener('wheel', (event) => {
    if (event.ctrlKey) return;
    event.preventDefault();
    const scale = event.deltaMode === 0 ? .1 : event.deltaMode === 1 ? 1.6 : 14;
    changeZoom(clamp(event.deltaY * scale, -18, 18));
  }, { passive: false });
  const keys = {
    ArrowUp: () => orbit(0, 25), ArrowDown: () => orbit(0, -25),
    '+': () => changeZoom(10), '=': () => changeZoom(10), '-': () => changeZoom(-10), Home: reset
  };
  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    const editable = event.target.closest('input,textarea,select,[contenteditable]');
    const steeringKey = event.code || event.key;
    if (steeringKeys.has(steeringKey) && !editable) {
      event.preventDefault();
      if (!event.repeat) beginSteering(steeringKey, steeringKeys.get(steeringKey));
      return;
    }
    if (editable || event.target.closest('button,a')) return;
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });
  addEventListener('keyup', (event) => steeringInputs.delete(event.code || event.key));
  addEventListener('blur', () => steeringInputs.clear());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) steeringInputs.clear();
  });
  steeringButtons.forEach((button) => {
    const direction = Number(button.dataset.steer);
    button.addEventListener('pointerdown', (event) => {
      if (paused || dive || event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      beginSteering(event.pointerId, direction);
    });
    button.addEventListener('lostpointercapture', (event) => steeringInputs.delete(event.pointerId));
    button.addEventListener('click', (event) => {
      if (!paused && !dive && event.detail === 0) steerBy(direction * .35);
    });
  });
  pause.addEventListener('click', () => {
    paused = !paused;
    steeringInputs.clear();
    leadIn = 0;
    laneGoal = lane;
    syncPause();
  });
  get('reset').addEventListener('click', reset);
  document.querySelectorAll('[data-light]').forEach((button) => {
    button.addEventListener('click', () => light(button.dataset.light));
  });
  renderer.domElement.addEventListener('webglcontextlost', () => {
    renderer.setAnimationLoop(null);
    controls.hidden = true;
    message.hidden = false;
    message.textContent = '3D 畫面已中斷。重新整理頁面可繼續騎行。';
  });

  const renderSize = new T.Vector2();
  function resize() {
    renderer.setSize(view.clientWidth, view.clientHeight);
    renderer.getDrawingBufferSize(renderSize);
    output.setSize(renderSize.x, renderSize.y);
    camera.aspect = view.clientWidth / view.clientHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  syncPause();
  light('dusk');

  let last = performance.now();
  let elapsed = 0;
  const target = new T.Vector3();
  function updateSplash(time, x) {
    splash.position.set(x, seaLevel + .035, 0);
    for (let i = 0; i < rings.length; i++) {
      const age = Math.max(0, time - i * .12);
      rings[i].scale.setScalar(.4 + age * 5.3);
      rings[i].material.opacity = age ? Math.max(0, .78 - age * .73) : 0;
    }
    for (let i = 0; i < sprayCount; i++) {
      const angle = i * 2.39996;
      const speed = 2.6 + ((i * 13) % 19) * .16;
      const height = Math.max(0, time * (4 + (i % 8) * .45 - 8 * time));
      sprayPositions.setXYZ(i, Math.cos(angle) * speed * time, height, Math.sin(angle) * speed * time);
    }
    sprayPositions.needsUpdate = true;
    spray.material.opacity = Math.max(0, .86 - time * 1.15);
  }
  function updateDive(dt, ground) {
    dive.time += dt;
    if (dive.impact !== null) {
      const age = dive.time - dive.impact;
      if (age >= 1.12) {
        dive = null;
        lane = laneGoal = startingLane;
        leadIn = 0;
        diveStatus.textContent = '已回到公路，可再按住左轉';
        syncPause();
        return ground;
      }
      return seaLevel;
    }
    const flight = Math.max(0, dive.time - .37);
    if (!flight) {
      lane = T.MathUtils.lerp(dive.start, -5.7, dive.time / .37);
      return ground;
    }
    lane = -5.7 - flight * 13;
    const height = ground + flight * (2.9 - 7.4 * flight);
    if (height > seaLevel) return height;
    dive.impact = dive.time;
    diveStatus.textContent = '落水了，準備回到公路';
    return seaLevel;
  }
  function render(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    let lateralSpeed = 0;
    if (!paused && (!dive || dive.impact === null)) {
      distance = (distance + dt * rideSpeed) % period;
      elapsed += dt;
      wheels.forEach((wheel) => { wheel.rotation.x -= dt * rideSpeed / .34; });
    }
    const ground = grade(distance);
    let y = ground;
    if (dive) {
      const previous = lane;
      y = updateDive(paused ? 0 : dt, ground);
      if (dive && !paused && dt > 0) lateralSpeed = (lane - previous) / dt;
    } else if (!paused) {
      let steering = 0;
      for (const direction of steeringInputs.values()) steering += direction;
      steerBy(Math.sign(steering) * dt * 3);
      const lateralStep = (laneGoal - lane) * (1 - Math.exp(-dt * 9));
      lane += lateralStep;
      if (dt > 0) lateralSpeed = lateralStep / dt;
      leadIn = steering < 0 && lane < -laneLimit + .08 ? leadIn + dt : 0;
      if (leadIn >= .56) {
        dive = { time: 0, impact: null, start: lane };
        steeringInputs.clear();
        diveStatus.textContent = '衝出海側';
        syncPause();
      }
    }
    const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 12);
    yaw += (yawGoal - yaw) * ease;
    pitch += (pitchGoal - pitch) * ease;
    focal += (Number(lens.value) / 100 - focal) * ease;
    tiles.forEach((tile, i) => { tile.position.z = distance + (i - 1) * period; });
    const roadX = center(distance);
    const x = roadX + lane;
    const direction = -Math.atan((center(distance + .1) - center(distance - .1)) / .2);
    bike.position.set(x, y + Math.sin(elapsed * 20) * .008, 0);
    bike.rotation.y = direction - Math.atan(lateralSpeed / rideSpeed);
    bike.rotation.z = (center(distance + 4) + center(distance - 4) - 2 * roadX) * .12 - clamp(lateralSpeed, -5, 5) * .08;
    const inWater = !!dive && dive.impact !== null;
    bike.visible = !inWater;
    shadow.visible = !dive || dive.time <= .37;
    shadow.position.set(x, ground + .018, 0);
    shadow.rotation.z = direction;
    splash.visible = inWater;
    if (inWater) updateSplash(dive.time - dive.impact, x);
    const fov = T.MathUtils.lerp(39, 92, focal);
    const widthFactor = camera.aspect < .8 ? 1.18 : 1;
    const radius = Math.max(2.95, 6.7 * Math.tan(.4) / Math.tan(T.MathUtils.degToRad(fov / 2))) * widthFactor;
    const a = yaw + direction;
    const follow = dive ? T.MathUtils.lerp(.55, 1, clamp(dive.time / .55, 0, 1)) : .55;
    const cameraX = roadX + T.MathUtils.lerp(startingLane, lane, follow);
    target.set(cameraX, y + .95, 0);
    camera.position.set(cameraX + Math.sin(a) * Math.cos(pitch) * radius, y + .95 + Math.sin(pitch) * radius, Math.cos(a) * Math.cos(pitch) * radius);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    dome.position.copy(camera.position);
    sky.uniforms.time.value = elapsed;
    water.uniforms.time.value = elapsed;
    optic.uniforms.lens.value = focal;
    renderer.setRenderTarget(output);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(display, screenCamera);
  }
  render(last);
  renderer.setAnimationLoop(render);
  message.hidden = true;
  controls.hidden = false;
}
