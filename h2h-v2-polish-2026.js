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

  /* Mobile search: one alignment per open menu, after keyboard geometry
     settles. Never chase WebKit's native scrolling with repeated corrections. */
  const viewport = window.visualViewport;
  const narrow = () => mobileWidth.matches;
  const openInput = () => panel.querySelector('.h2h-search[aria-expanded="true"]');
  const visible = () => ({
    top: viewport ? viewport.offsetTop : 0,
    height: viewport ? viewport.height : window.innerHeight
  });
  const spacer = document.createElement('div');
  spacer.setAttribute('aria-hidden', 'true');
  spacer.style.cssText = 'display:none;height:0;width:1px;flex:none;pointer-events:none;overflow-anchor:none;';
  document.body.appendChild(spacer);
  let timer = 0;
  let activeInput = null;
  let aligned = false;

  const stop = () => {
    clearTimeout(timer);
    timer = 0;
    activeInput = null;
    aligned = false;
    spacer.style.display = 'none';
    spacer.style.height = '0px';
  };

  const usable = input => narrow() && panel.classList.contains('active') &&
    input && input === openInput();

  const measureGroup = input => {
    const list = panel.querySelector('[data-options="' + input.dataset.search + '"]');
    if (!list) return null;
    const v = visible();
    const field = input.getBoundingClientRect();
    const bottomBuffer = 60, topBuffer = 14, gap = 8;
    const room = Math.max(64, Math.min(285,
      Math.floor(v.height - field.height - gap - topBuffer - bottomBuffer)));
    list.style.setProperty('--h2h-visible-list-height', room + 'px');
    const dropdown = list.getBoundingClientRect();
    const groupHeight = Math.max(field.height, dropdown.bottom - field.top);
    const top = v.top + topBuffer + Math.max(0,
      (v.height - topBuffer - bottomBuffer - groupHeight) / 2);
    return {field, top};
  };

  const alignOnce = () => {
    timer = 0;
    if (aligned || !usable(activeInput) || document.activeElement !== activeInput) return;
    // Lock before scrolling: viewport events from this movement cannot rearm it.
    aligned = true;
    const group = measureGroup(activeInput);
    if (!group) return;
    const delta = group.field.top - group.top;
    if (Math.abs(delta) > 8) {
      const scroller = document.scrollingElement || document.documentElement;
      const current = window.scrollY || scroller.scrollTop || 0;
      window.scrollTo({top:Math.max(0,current + delta),left:window.scrollX || 0,
        behavior:'instant'});
    }
  };

  const schedule = (delay) => {
    if (aligned || !usable(activeInput)) return;
    clearTimeout(timer);
    timer = window.setTimeout(alignOnce, delay);
  };

  const begin = input => {
    // Focus and click commonly fire together on iOS. Treat them as one opening.
    if (!usable(input) || activeInput === input) return;
    clearTimeout(timer);
    activeInput = input;
    aligned = false;
    // Reserve scroll room once, not on each keyboard resize or alignment.
    spacer.style.height = Math.ceil(Math.max(document.documentElement.clientHeight,
      window.innerHeight, viewport ? viewport.height : 0, 480)) + 'px';
    spacer.style.display = 'block';
    measureGroup(input);
    schedule(650);
  };

  panel.querySelectorAll('.h2h-search').forEach(input => {
    input.addEventListener('focus', () => begin(input));
    input.addEventListener('click', () => begin(input));
    input.addEventListener('input', () => {
      if (usable(input)) measureGroup(input);
    });
  });

  // A user gesture takes priority over any pending automatic scroll.
  panel.addEventListener('touchstart', event => {
    if (activeInput && !event.target.closest('.h2h-search')) {
      clearTimeout(timer);
      timer = 0;
      aligned = true;
    }
  }, {passive:true});

  const viewportChanged = () => {
    if (!usable(activeInput)) return;
    measureGroup(activeInput);
    // Debounce keyboard animation; after the single scroll, only resize the list.
    if (!aligned && document.activeElement === activeInput) schedule(400);
  };
  if (viewport) viewport.addEventListener('resize', viewportChanged);
  window.addEventListener('resize', viewportChanged, {passive:true});

  const watch = new MutationObserver(() => {
    if (!narrow() || !panel.classList.contains('active') || !openInput()) {
      if (activeInput) stop();
    } else if (openInput() !== activeInput && document.activeElement === openInput()) begin(openInput());
  });
  watch.observe(panel, {subtree:true, attributes:true, attributeFilter:['aria-expanded']});
  watch.observe(panel, {attributes:true, attributeFilter:['class']});
})();
