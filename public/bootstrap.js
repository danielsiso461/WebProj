// A classic script can explain missing modules/file:// instead of leaving inert controls.
(() => {
  let started = false;
  document.addEventListener('academic-assistant:ready', () => { started = true; });
  const show = message => {
    const error = document.getElementById('startup-error');
    if (error) { error.hidden = false; error.querySelector('p').textContent = message; }
  };
  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('reload-app')?.addEventListener('click', () => location.reload());
    if (location.protocol === 'file:') show('יש לפתוח את היישום דרך שרת HTTP. הפעילו npm start מתוך תיקיית הפרויקט, או השתמשו בתצוגת HTTP של המאגר.');
  });
  window.addEventListener('error', event => {
    if (event.target?.tagName === 'SCRIPT' && event.target.src.includes('app.js')) show('קוד היישום לא נטען. בדקו שהשרת מציג גם את קובצי public, ואז נסו טעינה מחדש.');
  }, true);
  setTimeout(() => { if (!started) show('היישום לא הצליח להתחיל. בדקו את החיבור ונסו טעינה מחדש, או הפעילו את הפרויקט באמצעות npm start.'); }, 10000);
})();
