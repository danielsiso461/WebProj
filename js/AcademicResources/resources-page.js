window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.resources = SWBOT.resources || {};

  SWBOT.resources.ResourcesPage = {
    render(root) {
      root.innerHTML = `
        <h1 class="${cls.h1}">משאבים אקדמיים</h1>
        <div class="grid gap-6 lg:grid-cols-2">
          <section id="res-faq" class="${cls.card}"></section>
          <section id="res-forms" class="${cls.card}"></section>
        </div>`;
      SWBOT.resources.FAQList.render(root.querySelector('#res-faq'));
      SWBOT.resources.FormsList.render(root.querySelector('#res-forms'));
    },
  };
})();
