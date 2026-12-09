window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  SWBOT.resources.FAQList = {
    render(root) {
      const items = SWBOT.api.faq();
      root.innerHTML = `
        <h2 class="${cls.h2}">שאלות נפוצות</h2>
        <input id="faq-search" type="search" placeholder="חיפוש בשאלות" aria-label="חיפוש בשאלות" class="${cls.input} mb-3" />
        <div id="faq-items" class="space-y-2"></div>`;
      const paint = (q) => {
        const list = items.filter((i) => i.q.includes(q) || i.a.includes(q));
        root.querySelector('#faq-items').innerHTML = list.length
          ? list.map((i) => SWBOT.resources.FAQItem.render(i)).join('')
          : `<p class="${cls.muted}">לא נמצאו תוצאות</p>`;
      };
      paint('');
      root.querySelector('#faq-search').oninput = (e) => paint(e.target.value.trim());
    },
  };
})();
