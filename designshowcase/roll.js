const menu = {
  chicken: { name: '香檸脆雞', price: 145 },
  beef: { name: '椒香烤牛', price: 165 },
  mushroom: { name: '芝麻烤菇', price: 135 }
};
const quantities = { chicken: 0, beef: 0, mushroom: 0 };
const orders = document.getElementById('orders');
const items = new Map();
const currency = new Intl.NumberFormat('zh-TW', { style: 'currency', currency: 'TWD', maximumFractionDigits: 0 });

function makeItem(id, name) {
  const item = document.createElement('li');
  const title = document.createElement('strong');
  title.textContent = name;
  const controls = document.createElement('span');
  const quantity = document.createElement('output');
  quantity.setAttribute('aria-label', name + '數量');
  for (const [delta, label] of [[-1, '減少'], [1, '增加']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = delta < 0 ? '−' : '+';
    button.setAttribute('aria-label', label + name);
    button.addEventListener('click', () => {
      change(id, delta);
      if (!quantities[id]) document.querySelector('[data-add="' + id + '"]').focus();
    });
    if (delta > 0) controls.append(quantity);
    controls.append(button);
  }
  item.append(title, controls);
  orders.append(item);
  return { item, quantity };
}

function change(id, delta) {
  quantities[id] = Math.max(0, quantities[id] + delta);
  const value = quantities[id];
  if (value && !items.has(id)) items.set(id, makeItem(id, menu[id].name));
  const row = items.get(id);
  if (row) {
    row.item.hidden = !value;
    row.quantity.textContent = value;
  }
  let count = 0;
  let subtotal = 0;
  for (const [key, entry] of Object.entries(menu)) {
    count += quantities[key];
    subtotal += entry.price * quantities[key];
  }
  document.getElementById('quantity').textContent = count;
  document.getElementById('empty').hidden = count > 0;
  document.getElementById('total').textContent = currency.format(subtotal);
}

document.querySelectorAll('[data-add]').forEach((button) => {
  button.addEventListener('click', () => change(button.dataset.add, 1));
});
