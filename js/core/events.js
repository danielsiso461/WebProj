window.SWBOT = window.SWBOT || {};

(function () {
  const listeners = {};
  SWBOT.bus = {
    on(evt, fn) {
      (listeners[evt] = listeners[evt] || []).push(fn);
    },
    emit(evt, payload) {
      (listeners[evt] || []).forEach((fn) => fn(payload));
    },
  };
})();
