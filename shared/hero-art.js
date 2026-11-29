(() => {
  const canvas = document.querySelector('#feature-art');
  const context = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const rings = 128;
  const sides = 14;
  const turn = Math.PI * 2;
  let visible = false;
  let frame = 0;
  let previous = 0;

  function spine(t) {
    const radius = 1.37 + .56 * Math.cos(3 * t);
    return [radius * Math.cos(2 * t), radius * Math.sin(2 * t), .64 * Math.sin(3 * t)];
  }

  function cross([ax, ay, az], [bx, by, bz]) {
    return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  }

  function unit(vector) {
    const size = Math.hypot(...vector);
    return vector.map(value => value / size);
  }

  const mesh = Array.from({ length: rings }, (_, index) => {
    const t = index / rings * turn;
    const center = spine(t);
    const ahead = spine(t + .01);
    const tangent = unit(ahead.map((value, axis) => value - center[axis]));
    const normal = unit(cross(tangent, [0, 0, 1]));
    const binormal = cross(tangent, normal);
    return Array.from({ length: sides }, (_, side) => {
      const angle = side / sides * turn;
      const n = normal.map((value, axis) => value * Math.cos(angle) + binormal[axis] * Math.sin(angle));
      return { n, point: center.map((value, axis) => value + n[axis] * .265) };
    });
  });

  function paint(time) {
    const { width, height } = canvas;
    if (!width || !height) return;
    const yaw = -.32 + Math.sin(time * .55) * .25;
    const roll = -.41 + Math.sin(time * .38) * .12;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
    const scale = Math.min(width / 5.2, height / 4.55);
    function rotate([x, y, z]) {
      const rx = x * cy + z * sy;
      const rz = z * cy - x * sy;
      return [rx * cr - y * sr, rx * sr + y * cr, rz];
    }

    context.clearRect(0, 0, width, height);
    context.save();
    context.translate(width * .51, height * .88);
    context.scale(1, .22);
    const shadow = context.createRadialGradient(0, 0, 0, 0, 0, scale * 1.9);
    shadow.addColorStop(0, '#27378a52');
    shadow.addColorStop(1, '#27378a00');
    context.fillStyle = shadow;
    context.fillRect(-scale * 2, -scale * 2, scale * 4, scale * 4);
    context.restore();

    const points = mesh.map(row => row.map(({ n, point }) => {
      const [x, y, z] = rotate(point);
      const perspective = 7.8 / (7.8 - z);
      return { x: width * .5 + x * scale * perspective, y: height * .485 - y * scale * perspective, z, n: rotate(n) };
    }));
    const faces = [];
    points.forEach((row, index) => {
      const nextRow = points[(index + 1) % rings];
      row.forEach((a, side) => {
        const next = (side + 1) % sides;
        const b = nextRow[side], c = nextRow[next], d = row[next];
        const nx = (a.n[0] + c.n[0]) * .5;
        const ny = (a.n[1] + c.n[1]) * .5;
        const nz = (a.n[2] + c.n[2]) * .5;
        if (nz < -.21) return;
        const shine = Math.max(0, -.36 * nx + .51 * ny + .78 * nz) ** 8;
        const rim = Math.max(0, .8 * nx - .44 * ny + .37 * nz) ** 5;
        const reflection = Math.exp(-((ny - .27) ** 2) / .018) * Math.max(0, nz + .2);
        const light = Math.round(15 + 47 * Math.max(0, nz) + 123 * shine + 41 * rim + 55 * reflection);
        faces.push({ a, b, c, d, z: a.z + b.z + c.z + d.z, light: Math.min(231, light) });
      });
    });

    faces.sort((a, b) => a.z - b.z);
    context.lineJoin = 'round';
    context.lineWidth = .8;
    for (const { a, b, c, d, light } of faces) {
      context.fillStyle = context.strokeStyle = `rgb(${light}, ${Math.min(246, light + 13)}, ${Math.min(255, 95 + light)})`;
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.lineTo(c.x, c.y);
      context.lineTo(d.x, d.y);
      context.closePath();
      context.fill();
      context.stroke();
    }
  }

  function animate(now) {
    frame = 0;
    if (!visible || motion.matches || document.hidden) return;
    if (now - previous >= 42) {
      paint(now / 1000);
      previous = now;
    }
    frame = requestAnimationFrame(animate);
  }

  function resume() {
    if (!frame && visible && !motion.matches && !document.hidden) frame = requestAnimationFrame(animate);
  }

  new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    paint(0);
  }).observe(canvas.parentElement);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  }).observe(canvas);
  motion.addEventListener('change', () => { if (motion.matches) paint(0); else resume(); });
  document.addEventListener('visibilitychange', resume);
})();
