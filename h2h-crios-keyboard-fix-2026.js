// Preserve the approved narrow-screen geometry across iOS WebKit browsers
// (including Chrome and in-app Safari), even during keyboard orientation changes.
// Keep the legacy scl-crios class name so existing scoped CSS remains compatible.
(function initIOSH2HKeyboardFix(){
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) document.documentElement.classList.add('scl-crios');
})();
