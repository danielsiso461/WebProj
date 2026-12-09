window.SWBOT = window.SWBOT || {};

(function () {
  const { cls } = SWBOT.ui;
  SWBOT.schedule = SWBOT.schedule || {};

  SWBOT.schedule.SchedulePDFExport = {
    render(root) {
      root.innerHTML = `
        <h2 class="${cls.h2}">ייצוא המערכת</h2>
        <p class="mb-3 ${cls.muted}">פתיחת חלון ההדפסה של הדפדפן. בחר "שמירה כ-PDF" כדי לקבל קובץ.</p>
        <button id="pdf-export" class="${cls.btn}">ייצוא ל-PDF</button>`;
      root.querySelector('#pdf-export').onclick = () => window.print();
    },
  };
})();
