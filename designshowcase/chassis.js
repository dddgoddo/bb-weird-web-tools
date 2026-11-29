const details = {
  body: ['短尾與楔形車身', '低車鼻、長側窗與短尾形成清楚的楔形，銀色鈑件讓腰線在明暗間延伸。'],
  nose: ['低車鼻與水平分割', '將燈具壓在車頭上緣，讓進氣口與車燈以水平線條貫穿前方。'],
  wheel: ['輪拱與接地輪廓', '輪胎置於車身四角，外擴的輪拱把視線拉向地面。']
};
const figure = document.querySelector('.car-detail');
const title = document.getElementById('detail-title');
const body = document.getElementById('detail-body');
const buttons = [...document.querySelectorAll('.car-tabs button')];
buttons.forEach((button) => {
  button.addEventListener('click', () => {
    const view = button.dataset.view;
    figure.dataset.view = view;
    [title.textContent, body.textContent] = details[view];
    buttons.forEach((option) => option.setAttribute('aria-pressed', String(button === option)));
  });
});
