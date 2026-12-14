// =====================
// SISTER CITIES H2H — V2 POLISH
// Stable motion + mobile focus behavior layered over the existing H2H engine.
// =====================

(function polishSisterCitiesH2H(){
  const panel = document.getElementById('tab-h2h');
  if (!panel) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileWidth = window.matchMedia('(max-width: 720px)');

  /* Remove the old explanatory note from the accessibility tree as well as visually. */
  const note = panel.querySelector('[data-note]');
  if (note) {
    note.textContent = '';
    note.setAttribute('aria-hidden', 'true');
  }

  /* Logo fade/scale entrance whenever a new selected logo is written by the core H2H code. */
  panel.querySelectorAll('.h2h-team-logo').forEach(logo => {
    const replay = () => {
      if (logo.hidden || !logo.getAttribute('src')) return;
      logo.classList.remove('h2h-logo-enter');
      void logo.offsetWidth;
      logo.classList.add('h2h-logo-enter');
    };

    new MutationObserver(replay).observe(logo, {
      attributes:true,
      attributeFilter:['src','hidden']
    });
  });

  /* Count win totals up from zero whenever a completed matchup updates.
     Empty-side dash placeholders are suppressed completely. */
  panel.querySelectorAll('.h2h-win-number').forEach(el => {
    let frame = 0;
    let internalValue = null;

    const writeInternal = value => {
      internalValue = String(value);
      el.textContent = internalValue;
    };

    const normalizeEmpty = () => {
      const raw = el.textContent.trim();
      if (raw === '—' || raw === '-') {
        el.textContent = '';
        return true;
      }
      return false;
    };

    normalizeEmpty();

    const observer = new MutationObserver(() => {
      if (normalizeEmpty()) return;

      const raw = el.textContent.trim();

      /* Ignore mutations created by this animation itself while still allowing
         a new external H2H selection to interrupt and start a fresh count-up. */
      if (internalValue !== null && raw === internalValue) {
        internalValue = null;
        return;
      }

      if (!/^\d+$/.test(raw)) return;

      const target = Number(raw);
      cancelAnimationFrame(frame);

      if (reduceMotion.matches || target <= 0) return;

      const duration = 380;
      const started = performance.now();
      writeInternal(0);

      const tick = now => {
        const progress = Math.min(1, (now - started) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        writeInternal(Math.round(target * eased));

        if (progress < 1) {
          frame = requestAnimationFrame(tick);
        } else {
          writeInternal(target);
        }
      };

      frame = requestAnimationFrame(tick);
    });

    observer.observe(el, { childList:true, characterData:true, subtree:true });
  });

  /* Mobile search: center the focused field in the visible viewport, reserve
     usable space below it for the actual scrollable list, and never refocus
     programmatically (iOS requires a genuine user gesture to open its keyboard).
     VisualViewport resize is the keyboard signal; scrolling only remeasures
     the menu, rather than fighting the user's pan gesture. */
  let focusTimer = 0;
  let fitFrame = 0;
  const viewport = window.visualViewport;
  const narrow = () => mobileWidth.matches;
  const openInput = () => panel.querySelector('.h2h-search[aria-expanded="true"]');
  const visible = () => ({
    top: viewport ? viewport.offsetTop : 0,
    height: viewport ? viewport.height : window.innerHeight
  });

  const fitMenu = () => {
    fitFrame = 0;
    const input = openInput();
    if (!narrow() || !input || !panel.classList.contains('active')) return;
    const list = panel.querySelector('[data-options="' + input.dataset.search + '"]');
    if (!list) return;
    const v = visible();
    const rect = input.getBoundingClientRect();
    const available = Math.floor(v.top + v.height - rect.bottom - 18);
    list.style.setProperty('--h2h-visible-list-height', Math.max(64, Math.min(285, available)) + 'px');
  };

  const queueFit = () => {
    if (!fitFrame) fitFrame = requestAnimationFrame(fitMenu);
  };

  const centerSearch = () => {
    const input = openInput();
    if (!narrow() || !input || document.activeElement !== input || !panel.classList.contains('active')) return;
    const v = visible();
    const rect = input.getBoundingClientRect();
    // Slightly above center so the keyboard and at least several team rows
    // can coexist; no change to horizontal position or browser zoom.
    const delta = rect.top + rect.height / 2 - (v.top + v.height * .31);
    if (Math.abs(delta) > 10) window.scrollBy({ top:delta, left:0, behavior:'instant' });
    queueFit();
  };

  const scheduleCenter = (delay = 100) => {
    clearTimeout(focusTimer);
    focusTimer = window.setTimeout(centerSearch, delay);
    queueFit();
  };

  panel.querySelectorAll('.h2h-search').forEach(input => {
    input.addEventListener('focus', () => {
      if (narrow()) scheduleCenter(380);
    });
    input.addEventListener('click', () => {
      if (narrow()) scheduleCenter(380);
    });
    input.addEventListener('input', queueFit);
    input.addEventListener('blur', () => {
      clearTimeout(focusTimer);
      queueFit();
    });
  });

  const onViewportResize = () => {
    if (!narrow() || !openInput()) return;
    queueFit();
    // Keyboard appearance can produce several resize events. Recenter once
    // they settle, rather than repeatedly moving the page mid-gesture.
    if (document.activeElement === openInput()) scheduleCenter(120);
  };
  if (viewport) {
    viewport.addEventListener('resize', onViewportResize);
    viewport.addEventListener('scroll', queueFit, {passive:true});
  }
  window.addEventListener('resize', onViewportResize, {passive:true});
  window.addEventListener('scroll', queueFit, {passive:true});
})();
