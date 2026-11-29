function startArcade(spec) {
  const get = (id) => document.getElementById(id);
  const canvas = get('game');
  const ctx = canvas.getContext('2d');
  const play = get('play');
  const restart = get('restart');
  const notice = get('notice');
  if (!ctx) {
    notice.textContent = '這個瀏覽器無法啟動畫面。';
    return;
  }
  const { width, height } = canvas;
  const actions = new Map();
  const buttons = new Map();
  const fields = new Map();
  let game;
  let phase = 'ready';
  let activePointer = null;
  let previous = performance.now();

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const held = (action) => [...actions.values()].includes(action);
  const hud = (values) => {
    for (const [label, value] of Object.entries(values)) {
      let output = fields.get(label);
      if (!output) {
        const row = document.createElement('div');
        const name = document.createElement('dt');
        name.textContent = label;
        output = document.createElement('dd');
        row.append(name, output);
        fields.set(label, output);
        get('stats').append(row);
      }
      if (output.textContent !== String(value)) output.textContent = value;
    }
  };
  function sync(message) {
    play.textContent = { ready: '開始', playing: '暫停', paused: '繼續', ended: '再玩一次' }[phase];
    restart.disabled = phase === 'ready';
    for (const button of buttons.values()) button.disabled = phase !== 'playing';
    notice.textContent = message;
  }
  function clearInputs() {
    actions.clear();
    activePointer = null;
    for (const button of buttons.values()) button.dataset.active = 'false';
    game?.cancel?.();
  }
  function finish(message) {
    phase = 'ended';
    clearInputs();
    sync(message);
    game.draw();
  }
  function drawCircle(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function polygon(vertices, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    vertices.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fill();
  }
  function line(x1,y1,x2,y2,color,size=2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.beginPath();
    ctx.moveTo(x1,y1);
    ctx.lineTo(x2,y2);
    ctx.stroke();
  }
  function label(text,x,y,color='#fff',size=19, align='left') {
    ctx.fillStyle = color;
    ctx.font = '700 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align;
    ctx.fillText(text,x,y);
  }
  function sky(top,bottom) {
    const gradient = ctx.createLinearGradient(0,0,0,height);
    gradient.addColorStop(0,top);
    gradient.addColorStop(1,bottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,width,height);
  }

  const api = { ctx, width, height, clamp, held, hud, finish, circle:drawCircle, polygon, line, label, sky };
  function reset(phaseAfter) {
    clearInputs();
    phase = phaseAfter;
    game = spec.create(api);
    sync(spec.hint);
    game.draw();
  }
  function press(source, action) {
    if (phase !== 'playing' || actions.has(source)) return;
    const first = !held(action);
    actions.set(source,action);
    if (buttons.has(action)) buttons.get(action).dataset.active = 'true';
    if (first) game.down?.(action);
  }
  function release(source) {
    const action = actions.get(source);
    actions.delete(source);
    if (!action || held(action)) return;
    if (buttons.has(action)) buttons.get(action).dataset.active = 'false';
    if (phase === 'playing') game.up?.(action);
  }
  for (const [action,keyLabel] of spec.controls) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = keyLabel;
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || button.disabled) return;
      button.setPointerCapture(event.pointerId);
      press(event.pointerId,action);
    });
    button.addEventListener('lostpointercapture', event => release(event.pointerId));
    button.addEventListener('click', event => {
      if (event.detail === 0) {
        press(button,action);
        release(button);
      }
    });
    buttons.set(action,button);
    get('keys').append(button);
  }

  const pointerAt = (event) => {
    const rect = canvas.getBoundingClientRect();
    return [clamp((event.clientX-rect.left)*width/rect.width,0,width),clamp((event.clientY-rect.top)*height/rect.height,0,height)];
  };
  canvas.addEventListener('pointerdown', event => {
    if (phase !== 'playing' || event.button !== 0 || activePointer !== null) return;
    activePointer = event.pointerId;
    canvas.setPointerCapture(activePointer);
    game.point?.(...pointerAt(event), 'down');
  });
  canvas.addEventListener('pointermove', event => {
    if (phase === 'playing' && event.pointerId === activePointer) game.point?.(...pointerAt(event), 'move');
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== activePointer) return;
    activePointer = null;
    if (phase === 'playing') game.point?.(...pointerAt(event), 'up');
  });

  addEventListener('keydown', event => {
    const key = event.code || event.key;
    const action = spec.keys[key];
    if (!action || phase !== 'playing' || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (!event.repeat) press(key,action);
  });
  addEventListener('keyup', event => release(event.code || event.key));
  addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase === 'playing') {
      phase = 'paused';
      clearInputs();
      sync('已暫停');
    }
  });
  play.addEventListener('click', () => {
    if (phase === 'ready' || phase === 'ended') reset('playing');
    else if (phase === 'playing') {
      phase = 'paused';
      clearInputs();
      sync('已暫停');
    } else {
      phase = 'playing';
      sync(spec.hint);
    }
  });
  restart.addEventListener('click', () => reset('playing'));
  function tick(now) {
    const dt = Math.min(.05, Math.max(0,(now-previous)/1000));
    previous = now;
    if (phase === 'playing') {
      game.update(dt);
      game.draw();
    }
    requestAnimationFrame(tick);
  }
  reset('ready');
  play.disabled = false;
  requestAnimationFrame(tick);
}
