/* Full-page snowfall while Playoffs is active. Independent of the Sleeper feed. */
(() => {
  "use strict";
  const tab = document.getElementById("tab-playoffs");
  const shell = tab?.querySelector(".scl-playoffs-shell");
  if (!shell || document.querySelector(".scl-snow")) return;

  const period = 20000;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.className = "scl-snow";
  canvas.setAttribute("aria-hidden", "true");
  // Above the sticky navigation (1000), below the native box score dialog.
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;user-select:none;z-index:1001";
  canvas.hidden = true;
  document.body.append(canvas);

  // Draw the soft distant snow and two six-armed crystals once, at high resolution.
  function sprite(kind) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 64;
    const pen = tile.getContext("2d");
    pen.translate(32, 32);
    // A cool edge keeps white flakes visible on the light margins and footer.
    pen.shadowColor = "#175c9cc4";
    pen.shadowBlur = 5;
    if (kind === 0) {
      const glow = pen.createRadialGradient(0, 0, 3, 0, 0, 32);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(0.5, "#e4f7ffda");
      glow.addColorStop(1, "#c4eaff00");
      pen.fillStyle = glow;
      pen.fillRect(-32, -32, 64, 64);
      return tile;
    }
    pen.strokeStyle = kind === 1 ? "#ffffff" : "#c5ebff";
    pen.lineCap = pen.lineJoin = "round";
    pen.lineWidth = kind === 1 ? 4.8 : 4;
    pen.beginPath();
    for (let arm = 0; arm < 6; arm++) {
      pen.moveTo(0, 0);
      pen.lineTo(0, -29);
      pen.moveTo(-8, -23);
      pen.lineTo(0, -16);
      pen.lineTo(8, -23);
      if (kind === 2) {
        pen.moveTo(-6, -13);
        pen.lineTo(0, -8);
        pen.lineTo(6, -13);
      }
      pen.rotate(Math.PI / 3);
    }
    pen.stroke();
    return tile;
  }

  let sprites, width, height, ratio, flakes = [], textAreas = [];
  let frame, timer, start, lastDraw, running = false, layoutChanged = false;

  function resize() {
    if (canvas.hidden) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    // Bound the backing store on large high-DPI displays.
    ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5000000 / (width * height)));
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const count = Math.min(900, Math.max(120, Math.round(width * height / 1550)));
    flakes.length = Math.min(flakes.length, count);
    while (flakes.length < count) {
      const depth = Math.random();
      const crystal = depth > 0.6;
      flakes.push({
        x: Math.random(), y: Math.random(), phase: Math.random() * Math.PI * 2,
        speed: 36 + 72 * depth + 12 * Math.random(),
        sway: 6 + 14 * depth, spin: (Math.random() - 0.5) * 1.5,
        size: crystal ? 8 + 9 * Math.random() : 2 + 4 * depth,
        alpha: 0.45 + 0.42 * depth,
        image: sprites[crystal ? (Math.random() < 0.55 ? 1 : 2) : 0]
      });
    }
    markLayoutChanged();
  }

  function markLayoutChanged() {
    layoutChanged = true;
  }

  // Track the lettering as it scrolls beneath the fixed snow layer.
  function measureText() {
    // A row can still be moving when the resize notification arrives.
    layoutChanged = shell.getAnimations?.({ subtree: true }).some(animation =>
      animation.playState === "running" && animation.effect?.target?.matches(".scl-ladder-row,.scl-ladder-change")
    );
    textAreas = [];
    const range = document.createRange();
    for (const node of document.querySelectorAll(
      ".header .topbar-center,.site-tab-nav .tab,.footer,#playoffs-year-toggle,#playoffs-year-options," +
      ".scl-playoffs-brand,.scl-ladder-title,.scl-ladder-feed,.scl-ladder-note,.scl-ladder-band h3," +
      ".scl-ladder-team,.scl-ladder-score,.scl-ladder-change,#scl-week15-label," +
      ".scl-bracket-game,.scl-bracket-round,.scl-bracket-champion"
    )) {
      if (!node.getClientRects().length) continue;
      range.selectNodeContents(node);
      const rect = range.getBoundingClientRect();
      if (rect.width && rect.bottom >= 0 && rect.top <= height) textAreas.push(rect);
    }
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - lastDraw < 32) return;
    lastDraw = now;
    if (layoutChanged) measureText();
    const elapsed = Math.max(0, now - start);
    const t = elapsed / 1000;
    const fade = Math.max(0, Math.min(1, elapsed / 400, (period - elapsed) / 650));
    const wind = 12 * Math.sin(t * 0.66);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const f of flakes) {
      const drift = wind + f.sway * Math.sin(f.phase + t * 1.2);
      const x = ((f.x + 1) * (width + 20) + drift) % (width + 20) - 10;
      const y = (f.y * (height + 20) + t * f.speed) % (height + 20) - 10;
      let distance = 12;
      for (const area of textAreas) {
        if (y < area.top - 12 || y > area.bottom + 12) continue;
        distance = Math.min(distance, Math.max(0, area.left - x, x - area.right, area.top - y, y - area.bottom));
      }
      ctx.globalAlpha = fade * f.alpha * (0.22 + 0.78 * distance / 12);
      const angle = f.phase + t * f.spin;
      const c = Math.cos(angle) * ratio, s = Math.sin(angle) * ratio;
      ctx.setTransform(c, s, -s, c, x * ratio, y * ratio);
      ctx.drawImage(f.image, -f.size / 2, -f.size / 2, f.size, f.size);
    }
  }

  const observer = new ResizeObserver(resize);
  function clear() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("scroll", markLayoutChanged);
    canvas.hidden = true;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  function snow() {
    sprites ||= [0, 1, 2].map(sprite);
    flakes.length = 0;
    canvas.hidden = false;
    start = performance.now();
    lastDraw = 0;
    window.addEventListener("scroll", markLayoutChanged, { passive: true });
    observer.observe(canvas);
    observer.observe(shell);
    for (const node of document.querySelectorAll(
      ".header,.site-tab-nav,#playoffs-year-options,.scl-ladder-list,.scl-ladder-change,.scl-ladder-points"
    )) {
      observer.observe(node);
    }
    resize();
    frame = requestAnimationFrame(draw);
    timer = setTimeout(() => {
      clear();
      timer = setTimeout(snow, period);
    }, period);
  }
  function sync() {
    const active = tab.classList.contains("active") && !document.hidden && !motion.matches;
    if (active === running) return;
    running = active;
    if (running) snow();
    else clear();
  }
  new MutationObserver(sync).observe(tab, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  sync();
})();
