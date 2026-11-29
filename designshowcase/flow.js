const get = (id) => document.getElementById(id);
const amount = get('amount');
const from = get('from');
const to = get('to');
const quotes = { USDC: 1, ETH: 3200, WBTC: 88000 };
const format = new Intl.NumberFormat('zh-TW', { maximumSignificantDigits: 8 });
const cards = [...get('results').querySelectorAll('article')];
const warning = document.createElement('p');
warning.hidden = true;
get('results').append(warning);

function showQuote() {
  const value = amount.valueAsNumber;
  const base = from.value;
  const end = to.value;
  const issue = !amount.validity.valid ? '輸入 0.01 至 1,000,000 之間的數量。'
    : base === end ? '請選擇兩種不同的代幣。' : '';
  warning.textContent = issue;
  warning.hidden = !issue;
  cards.forEach((card) => { card.hidden = Boolean(issue); });
  if (issue) return;

  const conversion = value * quotes[base] / quotes[end];
  const bridge = Object.keys(quotes).find((token) => token !== base && token !== end);
  get('direct-route').textContent = [base, end].join(' → ');
  get('bridge-route').textContent = [base, bridge, end].join(' → ');
  get('direct-value').textContent = format.format(conversion * .9955) + ' ' + end;
  get('bridge-value').textContent = format.format(conversion * .9974) + ' ' + end;
}

get('trade').addEventListener('submit', (event) => { event.preventDefault(); showQuote(); });
get('trade').addEventListener('input', showQuote);
get('reverse').addEventListener('click', () => {
  [from.value, to.value] = [to.value, from.value];
  showQuote();
});
showQuote();

const art = get('flow-art');
const ctx = art.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pointer = { x: 0, y: 0 };
art.addEventListener('pointermove', (event) => {
  const bounds = art.getBoundingClientRect();
  pointer.x = (event.clientX - bounds.left) / bounds.width - .5;
  pointer.y = (event.clientY - bounds.top) / bounds.height - .5;
});
art.addEventListener('pointerleave', () => { pointer.x = 0; pointer.y = 0; });

function draw(ms) {
  const time = motion.matches ? 0 : ms / 1000;
  const { width, height } = art;
  const ox = width * .5 + pointer.x * 30;
  const oy = height * .505 + pointer.y * 26;
  ctx.clearRect(0, 0, width, height);

  const light = ctx.createRadialGradient(ox, oy, 20, ox, oy, 318);
  light.addColorStop(0, '#407d5863');
  light.addColorStop(.6, '#3164553c');
  light.addColorStop(1, '#0e171a00');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  for (let r = 0; r < 17; r++) {
    const depth = r / 16;
    const radius = 98 + r * 14;
    const x = ox + (depth - .5) * 58 + Math.sin(time * .52 + depth * 2) * 19;
    const y = oy - (depth - .5) * 84;
    const slant = -.47 + .18 * Math.sin(time * .6 + depth * 3);
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * (.39 + depth * .13), slant, 0, Math.PI * 2);
    ctx.strokeStyle = r % 4 === 0 ? '#b8ffb8' : '#55c9a4';
    ctx.globalAlpha = .1 + (1 - depth) * .47;
    ctx.lineWidth = r % 4 === 0 ? 2.3 : 1;
    ctx.stroke();

    const angle = time * (.8 + depth) + r * 2.17;
    const px = radius * Math.cos(angle);
    const py = radius * (.39 + depth * .13) * Math.sin(angle);
    ctx.beginPath();
    ctx.arc(x + px * Math.cos(slant) - py * Math.sin(slant), y + px * Math.sin(slant) + py * Math.cos(slant), r % 4 === 0 ? 4 : 2.1, 0, Math.PI * 2);
    ctx.fillStyle = '#d4ffe1';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!motion.matches) animation = requestAnimationFrame(draw);
}

let animation = 0;
if (ctx) {
  draw(0);
  motion.addEventListener('change', () => {
    cancelAnimationFrame(animation);
    draw(performance.now());
  });
}
