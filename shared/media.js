/* Shared media helpers: load image / video / webcam, sample art, export, record.
   Plain script (no modules) so pages also work when opened straight from disk. */
(function () {
  const Media = {};

  /* Procedural sample image so every tool has something to chew on immediately. */
  Media.sample = function (w = 720, h = 900, seed = 7) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1b2a6b');
    bg.addColorStop(0.55, '#e0567a');
    bg.addColorStop(1, '#ffb347');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);

    // sun
    const sun = g.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.42, w * 0.33);
    sun.addColorStop(0, '#fff6c9'); sun.addColorStop(0.6, '#ffd36b'); sun.addColorStop(1, 'rgba(255,200,90,0)');
    g.fillStyle = sun; g.beginPath(); g.arc(w * 0.5, h * 0.42, w * 0.33, 0, Math.PI * 2); g.fill();

    // mountain layers
    const layers = ['#5b2a6e', '#3a1d55', '#1f1238'];
    layers.forEach((col, i) => {
      g.fillStyle = col; g.beginPath();
      const base = h * (0.58 + i * 0.12);
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += w / 24) {
        g.lineTo(x, base - Math.sin(x * 0.01 + i * 2) * 40 - rnd() * 50);
      }
      g.lineTo(w, h); g.closePath(); g.fill();
    });

    // figure silhouette (head + shoulders)
    g.fillStyle = '#0d0a1a';
    g.beginPath(); g.ellipse(w * 0.5, h * 0.66, w * 0.11, w * 0.13, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(w * 0.5, h * 0.98, w * 0.3, h * 0.2, 0, Math.PI, 0); g.fill();

    // sparkles / texture
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${rnd() * 0.6})`;
      const r = rnd() * 2.2;
      g.beginPath(); g.arc(rnd() * w, rnd() * h * 0.5, r, 0, Math.PI * 2); g.fill();
    }
    return c;
  };

  /* Size of any drawable source. */
  Media.size = function (src) {
    if (!src) return [0, 0];
    if (src.videoWidth !== undefined && src.tagName === 'VIDEO') return [src.videoWidth, src.videoHeight];
    if (src.naturalWidth !== undefined && src.tagName === 'IMG') return [src.naturalWidth, src.naturalHeight];
    return [src.width, src.height];
  };

  Media.isLive = (src) => !!src && src.tagName === 'VIDEO';

  let currentStream = null;
  function stopStream() {
    if (currentStream) { currentStream.getTracks().forEach(t => t.stop()); currentStream = null; }
  }

  function loadFile(file, cb) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    stopStream();
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video');
      v.src = url; v.loop = true; v.muted = true; v.playsInline = true;
      v.addEventListener('loadeddata', () => { v.play(); cb(v); }, { once: true });
    } else if (file.type.startsWith('image/')) {
      const img = new Image();
      img.onload = () => cb(img);
      img.src = url;
    }
  }

  /* Wire up file input, drag & drop and a webcam button. cb(source) on every new source. */
  Media.bind = function ({ fileInput, dropTarget, camButton, onSource }) {
    if (fileInput) fileInput.addEventListener('change', e => loadFile(e.target.files[0], onSource));
    if (dropTarget) {
      ['dragenter', 'dragover'].forEach(ev => dropTarget.addEventListener(ev, e => {
        e.preventDefault(); dropTarget.classList.add('dragging');
      }));
      ['dragleave', 'drop'].forEach(ev => dropTarget.addEventListener(ev, e => {
        e.preventDefault(); dropTarget.classList.remove('dragging');
      }));
      dropTarget.addEventListener('drop', e => loadFile(e.dataTransfer.files[0], onSource));
    }
    window.addEventListener('paste', e => {
      const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
      if (item) loadFile(item.getAsFile(), onSource);
    });
    if (camButton) camButton.addEventListener('click', async () => {
      try {
        stopStream();
        currentStream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
        const v = document.createElement('video');
        v.srcObject = currentStream; v.muted = true; v.playsInline = true;
        v.dataset.mirror = '1';
        await v.play();
        onSource(v);
      } catch (err) {
        alert('無法開啟攝影機：' + err.message + '\n（攝影機需要在 https 或 localhost 下使用）');
      }
    });
  };

  Media.download = function (canvas, name = 'export.png') {
    canvas.toBlob(b => Media.saveBlob(b, name), 'image/png');
  };

  Media.saveBlob = function (blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  /* Toggle-record a canvas to .webm. Returns a function to call on button click. */
  Media.recorder = function (canvas, button, name = 'recording.webm') {
    let rec = null, chunks = [];
    const label = button.textContent;
    return function toggle() {
      if (rec) { rec.stop(); return; }
      if (!canvas.captureStream || !window.MediaRecorder) { alert('這個瀏覽器不支援錄影。'); return; }
      const stream = canvas.captureStream(30);
      const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
      rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8e6 } : undefined);
      chunks = [];
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        Media.saveBlob(new Blob(chunks, { type: 'video/webm' }), name);
        rec = null; button.textContent = label; button.classList.remove('recording');
      };
      rec.start();
      button.textContent = '■ 停止'; button.classList.add('recording');
    };
  };

  /* Draw a source into a working canvas, capped to maxSide, returns ImageData. */
  Media.grab = function (src, work, maxSide = 900) {
    const [sw, sh] = Media.size(src);
    if (!sw || !sh) return null;
    const k = Math.min(1, maxSide / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    if (work.width !== w || work.height !== h) { work.width = w; work.height = h; }
    const g = work.getContext('2d', { willReadFrequently: true });
    g.save();
    if (src.dataset && src.dataset.mirror) { g.translate(w, 0); g.scale(-1, 1); }
    g.drawImage(src, 0, 0, w, h);
    g.restore();
    return g.getImageData(0, 0, w, h);
  };

  Media.hex = function (hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  window.Media = Media;
})();
