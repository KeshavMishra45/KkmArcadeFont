/* KKM Games: PWA glue. Registers the service worker and powers the "Install app" button. */
(() => {
  // Service worker (needs https or localhost)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW registration failed', err));
    });
  }

  const btn = document.getElementById('installBtn');
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  let deferred = null;

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    if (btn && !standalone()) btn.hidden = false;
  });

  if (btn) btn.addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice.catch(() => {});
    deferred = null;
    btn.hidden = true;
  });

  window.addEventListener('appinstalled', () => { deferred = null; if (btn) btn.hidden = true; });
})();
