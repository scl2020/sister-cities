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

  /* Mobile search: center the field AND its scrollable dropdown within the
     visual viewport. A temporary end-of-document spacer prevents iOS from
     clamping the requested scroll to the short page's normal scroll limit.
     Native input focus/keyboard and normal touch scrolling are preserved. */
  const viewport = window.visualViewport;
  const narrow = () => mobileWidth.matches;
  const openInput = () => panel.querySelector('.h2h-search[aria-expanded="true"]');
  const visible = () => ({
    top: viewport ? viewport.offsetTop : 0,
    height: viewport ? viewport.height : window.innerHeight
  });
  const spacer = document.createElement('div');
  spacer.setAttribute('aria-hidden', 'true');
  spacer.style.cssText = 'display:none;height:0;width:1px;flex:none;pointer-events:none;';
  document.body.appendChild(spacer);
  let timer = 0;
  let generation = 0;
  let activeInput = null;
  let userPanning = false;
  let lastHeight = 0;

  const stop = () => {
    clearTimeout(timer);
    generation++;
    activeInput = null;
    userPanning = false;
    spacer.style.height = '0px';
    spacer.style.display = 'none';
  };

  const usable = input => narrow() && panel.classList.contains('active') &&
    input && input === openInput();

  const reserveSpace = () => {
    spacer.style.display = 'block';
    spacer.style.height = Math.ceil(Math.max(
      document.documentElement.clientHeight, window.innerHeight,
      viewport ? viewport.height : 0, 480
    )) + 'px';
  };

  const measureGroup = input => {
    const list = panel.querySelector('[data-options="' + input.dataset.search + '"]');
    if (!list) return null;
    const v = visible();
    const field = input.getBoundingClientRect();
    // Keep a buffer for iOS's floating keyboard accessory/autofill controls.
    const bottomBuffer = 60;
    const topBuffer = 14;
    const gap = 8;
    const room = Math.max(64, Math.min(285,
      Math.floor(v.height - field.height - gap - topBuffer - bottomBuffer)));
    list.style.setProperty('--h2h-visible-list-height', room + 'px');
    const dropdown = list.getBoundingClientRect();
    const groupHeight = Math.max(field.height, dropdown.bottom - field.top);
    const top = v.top + topBuffer + Math.max(0,
      (v.height - topBuffer - bottomBuffer - groupHeight) / 2);
    return {field, top, v};
  };

  const align = (token, attempt = 0) => {
    const input = activeInput;
    if (token !== generation || userPanning || !usable(input)) return;
    if (document.activeElement !== input) return;
    reserveSpace();
    const group = measureGroup(input);
    if (!group) return;
    const delta = group.field.top - group.top;
    if (Math.abs(delta) > 6) {
      const scroller = document.scrollingElement || document.documentElement;
      const current = window.scrollY || scroller.scrollTop || 0;
      const target = Math.max(0, current + delta);
      // Numeric scrollTo is supported by older iOS WebKit too.
      window.scrollTo(window.scrollX || 0, target);
    }
    // WebKit can finish keyboard panning after our first scroll. Retry only
    // during the initial settling window, never during a user's list gesture.
    if (attempt < 4) {
      clearTimeout(timer);
      timer = window.setTimeout(() => align(token, attempt + 1),
        [100, 180, 260, 400][attempt]);
    }
  };

  const schedule = (delay = 0) => {
    clearTimeout(timer);
    const token = ++generation;
    timer = window.setTimeout(() => align(token), delay);
  };

  const begin = input => {
    if (!usable(input)) return;
    activeInput = input;
    userPanning = false;
    lastHeight = visible().height;
    reserveSpace();
    measureGroup(input);
    schedule(80);
  };

  panel.querySelectorAll('.h2h-search').forEach(input => {
    input.addEventListener('focus', () => begin(input));
    input.addEventListener('click', () => begin(input));
    input.addEventListener('input', () => {
      if (usable(input)) measureGroup(input);
    });
  });

  // Don't fight a finger scrolling the list or page. Do not cancel the gesture
  // or blur the native input; option selection remains a completed tap.
  panel.addEventListener('touchstart', event => {
    if (activeInput && !event.target.closest('.h2h-search')) {
      userPanning = true;
      clearTimeout(timer);
      generation++;
    }
  }, {passive:true});

  const viewportChanged = () => {
    if (!usable(activeInput)) return;
    const height = visible().height;
    measureGroup(activeInput);
    if (Math.abs(height - lastHeight) > 12) {
      lastHeight = height;
      if (!userPanning && document.activeElement === activeInput) schedule(140);
    }
  };
  if (viewport) viewport.addEventListener('resize', viewportChanged);
  window.addEventListener('resize', viewportChanged, {passive:true});

  // Core H2H closes the menu on selection, Escape, or an outside tap.
  // Restore ordinary document height as soon as that happens or the tab hides.
  const watch = new MutationObserver(() => {
    if (!narrow() || !panel.classList.contains('active') || !openInput()) stop();
    else if (openInput() !== activeInput && document.activeElement === openInput()) begin(openInput());
  });
  watch.observe(panel, {subtree:true, attributes:true, attributeFilter:['aria-expanded']});
  watch.observe(panel, {attributes:true, attributeFilter:['class']});
})();
