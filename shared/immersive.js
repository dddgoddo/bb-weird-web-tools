import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
export { THREE };
export const $ = id => document.getElementById(id);
export const clamp = THREE.MathUtils.clamp;
export function notify(message, persistent = false) {
  clearTimeout(notify.timer); $('status').textContent = message;
  if (!persistent) notify.timer = setTimeout(() => { $('status').textContent = ''; }, 3600);
}
export function studio({ background = '#e9ece7', position = [0, 1, 7], target = [0, 0, 0], orbit = true, environment = false, exposure = 1 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  const stage = $('stage');
  const size = () => ({ width: stage.clientWidth, height: stage.clientHeight });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7)); renderer.setSize(size().width, size().height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = exposure;
  stage.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(background);
  const camera = new THREE.PerspectiveCamera(42, size().width / size().height, .05, 250);
  camera.position.set(...position); camera.lookAt(...target);
  const home = camera.position.clone();
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = orbit; controls.enableDamping = true; controls.enablePan = false;
  controls.target.set(...target); controls.minDistance = 2; controls.maxDistance = 20;
  if (environment) {
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
    const env = pmrem.fromScene(room, .04); scene.environment = env.texture;
    room.dispose(); pmrem.dispose();
  }
  const pointer = new THREE.Vector2(0, 0); let down = false;
  function updatePointer(e) { const r = stage.getBoundingClientRect(); pointer.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); }
  renderer.domElement.addEventListener('pointermove', updatePointer);
  renderer.domElement.addEventListener('pointerdown', e => { down = true; updatePointer(e); });
  window.addEventListener('pointerup', () => { down = false; }); window.addEventListener('pointercancel', () => { down = false; });
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches, last = performance.now(), elapsed = 0;
  const pause = $('pause');
  const updatePause = () => { if (pause) { pause.textContent = paused ? '繼續' : '暫停'; pause.setAttribute('aria-pressed', String(paused)); } };
  updatePause(); if (pause) pause.onclick = () => { paused = !paused; updatePause(); };
  $('png').onclick = () => { renderer.render(scene, camera); window.Media.download(renderer.domElement, document.body.dataset.tool + '.png'); notify('已儲存目前的畫面'); };
  addEventListener('resize', () => { camera.aspect = size().width / size().height; camera.updateProjectionMatrix(); renderer.setSize(size().width, size().height); });
  if (innerWidth < 600) document.querySelector('.controls')?.removeAttribute('open');
  const api = { renderer, scene, camera, controls, pointer, get down() { return down; }, get paused() { return paused; }, resetCamera() { camera.position.copy(home); controls.target.set(...target); controls.update(); },
    run(update) { renderer.setAnimationLoop(now => { const dt = Math.min((now - last) / 1000, .035); last = now; if (!document.hidden && !paused) { elapsed += dt; update(elapsed, dt); } controls.update(); renderer.render(scene, camera); });
      requestAnimationFrame(() => { $('loading').classList.add('done'); document.body.dataset.ready = 'true'; });
    }
  }; return api;
}

// Kept separate from the existing Media.bind so the new camera toys can stop their own stream.
export function cameraSource({ canvas, onChange = () => {} }) {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  let source = null, stream = null, url = null, image = false, busy = false, generation = 0;
  const cameraButton = $('camera'), fileInput = $('file');
  function clear() {
    generation++;
    stream?.getTracks().forEach(track => track.stop()); stream = null;
    if (source?.tagName === 'VIDEO') { source.pause(); source.srcObject = null; source.removeAttribute('src'); source.load(); }
    if (url) URL.revokeObjectURL(url); url = null; source = null; image = false;
    cameraButton.textContent = '開啟鏡頭'; cameraButton.classList.remove('active');
  }
  function stop() { clear(); onChange('範例播放中'); }
  cameraButton.onclick = async () => {
    if (busy) return; if (stream) { stop(); notify('攝影機已關閉'); return; }
    clear(); busy = true; cameraButton.disabled = true; const request = generation;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('請使用 localhost 或 HTTPS 開啟');
      const acquired = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      if (request !== generation) { acquired.getTracks().forEach(t => t.stop()); return; }
      stream = acquired; source = document.createElement('video'); source.muted = true; source.playsInline = true; source.srcObject = stream;
      await source.play(); cameraButton.textContent = '關閉鏡頭'; cameraButton.classList.add('active'); onChange('鏡頭已開啟 · 本機處理');
      notify('鏡頭已開啟，試著移動一下');
    } catch (error) { clear(); notify(error.name === 'NotAllowedError' ? '未取得鏡頭權限，仍可使用範例或上傳檔案。' : '無法啟動鏡頭：' + error.message); onChange('範例播放中'); }
    finally { busy = false; cameraButton.disabled = false; }
  };
  if (fileInput) fileInput.onchange = async () => {
    const file = fileInput.files[0]; if (!file) return; clear(); const request = generation;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) { notify('請選擇圖片或影片'); return; }
    url = URL.createObjectURL(file);
    source = file.type.startsWith('image/') ? new Image() : document.createElement('video'); image = source.tagName === 'IMG';
    const current = source;
    try {
      if (image) { source.src = url; await source.decode(); }
      else { source.muted = true; source.loop = true; source.playsInline = true; source.src = url; await source.play(); }
      if (request === generation) { onChange('已載入 · ' + file.name); notify('已載入你的檔案'); }
    } catch { if (request === generation && source === current) { stop(); notify('無法讀取這個檔案，請換一個格式'); } }
  };
  addEventListener('pagehide', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden && stream) stop(); });
  return { stop, draw(time) {
    const w = canvas.width, h = canvas.height;
    if (source && (image ? source.complete && source.naturalWidth : source.readyState >= 2)) {
      const sw = image ? source.naturalWidth : source.videoWidth, sh = image ? source.naturalHeight : source.videoHeight;
      if (!sw || !sh) return false;
      const scale = Math.max(w / sw, h / sh);
      context.save(); if (stream) { context.translate(w, 0); context.scale(-1, 1); }
      context.drawImage(source, (w - sw * scale) / 2, (h - sh * scale) / 2, sw * scale, sh * scale); context.restore();
    } else {
      const gradient = context.createLinearGradient(0, 0, w, h);
      gradient.addColorStop(0, '#242758'); gradient.addColorStop(.45, '#ec5d7d'); gradient.addColorStop(1, '#ffa842'); context.fillStyle = gradient; context.fillRect(0, 0, w, h);
      const x = w * (.5 + Math.sin(time * .7) * .14), y = h * .45;
      context.fillStyle = '#ffd7a7'; context.beginPath(); context.ellipse(x, y, w * .16, h * .22, Math.sin(time) * .1, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#61cdc2'; context.beginPath(); context.ellipse(x, h * .99, w * .33, h * .35, 0, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#17182d';
      for (const dx of [-.055, .055]) { context.beginPath(); context.arc(x + w * dx, y - h * .015, w * .016, 0, Math.PI * 2); context.fill(); }
      context.strokeStyle = '#ad4a4d'; context.lineWidth = w * .012; context.beginPath(); context.arc(x, y + h * .055, w * .045, 0, Math.PI); context.stroke();
      context.fillStyle = '#f2e9ff'; context.beginPath(); context.arc(w * (.5 + .37 * Math.sin(time)), h * (.45 + .3 * Math.cos(time * 1.2)), w * .07, 0, Math.PI * 2); context.fill();
    } return true;
  }, pixels() { return context.getImageData(0, 0, canvas.width, canvas.height).data; } };
}
