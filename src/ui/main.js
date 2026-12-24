/* Start-up. Extra scripts added by build.js --extra run just before this file. */
Book.build();
Store.load();
App.applyLang();
App.render();
Engine.init();

/* The built site works offline and can be installed; the development page has no service worker. */
if (document.documentElement.dataset.build && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
