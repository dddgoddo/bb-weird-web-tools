/* 瀏覽人數紀錄（GoatCounter：免費、不用 cookie）。
   把註冊時取的代碼填在下面；留空就完全不啟用。本機預覽不會被計入。 */
(function () {
  const CODE = 'dddgoddo'; // 例如網址是 https://abc.goatcounter.com 就填 'abc'
  if (!CODE) return;
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = 'https://' + CODE + '.goatcounter.com/count';
  document.head.appendChild(s);
})();
