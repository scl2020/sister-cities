/* Keep the selected playoff year in the URL, including across pull-to-refresh. */
(function initPlayoffsYears(){
  "use strict";
  const root = document.getElementById('tab-playoffs');
  if(!root) return;
  const picker = root.querySelector('.scl-playoffs-year-picker');
  const toggle = root.querySelector('#playoffs-year-toggle');
  const value = root.querySelector('#playoffs-year-value');
  const menu = root.querySelector('#playoffs-year-options');
  if(!picker || !toggle || !value || !menu) return;
  const options = Array.from(menu.querySelectorAll('[data-playoffs-year]'));
  const panels = options.map(option => document.getElementById('playoffs-panel-' + option.dataset.playoffsYear));
  if(!options.length || panels.some(panel => !panel)) return;
  let selected = 0;
  const tabButton = document.querySelector('.site-tab-nav [data-tab="playoffs"]');
  const seasonHash = i => i === 0 ? '#playoffs' : '#playoffs-' + options[i].dataset.playoffsYear;
  const linkedYear = () => options.findIndex((option,i) => seasonHash(i) === location.hash);
  function syncLocation(){
    const active = root.classList.contains('active');
    if(!active && linkedYear() === -1) return;
    const hash = active ? seasonHash(selected) : '';
    if(hash !== location.hash){
      history.replaceState(history.state, '', location.pathname + location.search + hash);
    }
  }
  function close(restoreFocus = false){
    menu.hidden = true;
    toggle.setAttribute('aria-expanded','false');
    if(restoreFocus) toggle.focus({preventScroll:true});
  }
  function open(){
    menu.hidden = false;
    toggle.setAttribute('aria-expanded','true');
    options[selected].focus({preventScroll:true});
  }
  function select(index){
    selected = index;
    const year = options[index].dataset.playoffsYear;
    value.textContent = year;
    toggle.setAttribute('aria-label','Playoff year: ' + year);
    options.forEach((option,i) => {
      if(i === index) option.setAttribute('aria-current','true');
      else option.removeAttribute('aria-current');
      panels[i].hidden = i !== index;
    });
  }
  toggle.addEventListener('click',() => menu.hidden ? open() : close());
  toggle.addEventListener('keydown',event => {
    if(event.key === 'ArrowDown' || event.key === 'ArrowUp'){
      event.preventDefault();
      open();
    }
  });
  options.forEach((option,index) => {
    option.addEventListener('click',() => { select(index); syncLocation(); close(true); });
    option.addEventListener('keydown',event => {
      let next;
      switch(event.key){
        case 'ArrowDown': next = (index+1)%options.length; break;
        case 'ArrowUp': next = (index+options.length-1)%options.length; break;
        case 'Home': next = 0; break;
        case 'End': next = options.length-1; break;
        default: return;
      }
      event.preventDefault();
      options[next].focus({preventScroll:true});
    });
  });
  picker.addEventListener('keydown',event => {
    if(event.key === 'Escape' && !menu.hidden){ event.preventDefault(); close(true); }
  });
  picker.addEventListener('focusout',event => {
    if(event.relatedTarget && !picker.contains(event.relatedTarget)) close();
  });
  document.addEventListener('pointerdown',event => {
    if(!picker.contains(event.target)) close();
  });
  document.querySelectorAll('.site-tab-nav [data-tab]').forEach(tab => {
    tab.addEventListener('click',() => { close(); syncLocation(); });
  });
  // Reuse the site's normal tab selection without replaying either welcome.
  function openLinkedYear(){
    const index = linkedYear();
    if(index < 0) return;
    select(index);
    document.querySelectorAll('#scl-winner-celebration[open], #scl-playoffs-launch[open]')
      .forEach(dialog => dialog.close());
    tabButton?.click();
  }
  select(0);
  openLinkedYear();
  window.addEventListener('hashchange',openLinkedYear);
})();

/* Historical bracket identity: use the same logo renderer as Season. */
(function initPlayoffsArchive(){
  "use strict";
  if(typeof teamPill !== 'function') return;
  document.querySelectorAll('#tab-playoffs [data-bracket-team]').forEach(slot => {
    slot.innerHTML = teamPill(slot.dataset.bracketTeam,'scl-bracket-pill');
  });
})();

/* SCL playoff launch: presentation only. No postseason data or result logic. */
(function initPlayoffsLaunch(){
  "use strict";
  const tab = document.querySelector('.site-tab-nav [data-tab="playoffs"]');
  const panel = document.getElementById('tab-playoffs');
  if(!tab || !panel || typeof TEAMS === 'undefined') return;
  const left = ['maleksexcornflex','sixowls','snorlax'];
  const right = ['drhtown','angolarookie','daddytate'];
  const escape = value => String(value).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  // Fixed viewBox coordinates, isolated from the site's global HTML image rules.
  // Circular badges use individual clip paths; free-form crests stay unframed.
  const teamArt = (id, x, y) => {
    const circular = !['maleksexcornflex','snorlax'].includes(id);
    const size = id === 'daddytate' ? 100 : id === 'drhtown' ? 94 : circular ? 92 : 112;
    const height = circular ? size : 98;
    const clip = circular ? ' clip-path="url(#playoff-clip-'+id+')"' : '';
    return '<g><title>'+escape(TEAMS[id].name)+'</title>'+
      (circular ? '<defs><clipPath id="playoff-clip-'+id+'"><circle cx="'+x+'" cy="'+y+'" r="44"/></clipPath></defs>' : '')+
      '<image href="'+escape(TEAMS[id].logo)+'" x="'+(x-size/2)+'" y="'+(y-height/2)+'" width="'+size+'" height="'+height+'" preserveAspectRatio="xMidYMid '+(circular?'slice':'meet')+'"'+clip+'/></g>';
  };
  const trophy = typeof TROPHY_SRC === 'string' ? TROPHY_SRC : './assets/trophy.png';
  const dialog = document.createElement('dialog');
  if(typeof dialog.showModal !== 'function') return;
  dialog.id = 'scl-playoffs-launch';
  dialog.setAttribute('aria-labelledby','scl-playoffs-heading');
  dialog.innerHTML = `
    <button type="button" class="scl-playoffs-close" aria-label="Close playoffs announcement" autofocus>×</button>
    <section class="scl-playoffs-poster">
      <svg class="scl-playoffs-art" viewBox="0 0 600 600" role="img" aria-labelledby="scl-playoffs-art-title scl-playoffs-art-desc">
        <title id="scl-playoffs-art-title">2026 SCL playoffs are here</title>
        <desc id="scl-playoffs-art-desc">League crest above the title. SCL trophy centered between Invincibles, 6ixOwls, Snorlax on the left and Dr. H-Town, Angola Rookie, Spidey on the right.</desc>
        <defs>
          <radialGradient id="po-bg" cx=".5" cy=".54" r=".69">
            <stop stop-color="#165686"/><stop offset=".45" stop-color="#003b70"/><stop offset="1" stop-color="#050d1b"/>
          </radialGradient>
          <radialGradient id="po-gold">
            <stop stop-color="#f3cf8c" stop-opacity=".36"/><stop offset="1" stop-color="#f3cf8c" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="po-beam" x1="0" y1="0" x2="0" y2="1">
            <stop stop-color="#c4e5ff" stop-opacity=".26"/><stop offset="1" stop-color="#c4e5ff" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="po-silver" x1="0" y1="0" x2="0" y2="1">
            <stop stop-color="#fff"/><stop offset=".5" stop-color="#e8f1fa"/><stop offset="1" stop-color="#a6bfd6"/>
          </linearGradient>
          <linearGradient id="po-frame"><stop stop-color="#345d86"/><stop offset=".5" stop-color="#a6c6df"/><stop offset="1" stop-color="#345d86"/></linearGradient>
          <filter id="po-shadow" x="-.35" y="-.35" width="1.7" height="1.7"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#000915" flood-opacity=".75"/></filter>
        </defs>
        <rect width="600" height="600" fill="url(#po-bg)"/>
        <!-- Two independent floodlight beams pivot at their fixed upper-corner sources. -->
        <g aria-hidden="true" fill="url(#po-beam)">
          <path class="scl-playoffs-beam scl-playoffs-beam-left" d="M24 40L230 510H405L88 40Z"/>
          <path class="scl-playoffs-beam scl-playoffs-beam-right" d="M576 40L370 510H195L512 40Z"/>
        </g>
        <ellipse cx="300" cy="349" rx="154" ry="213" fill="url(#po-gold)"/>
        <g fill="none" stroke="#b5d8f6" opacity=".11">
          <circle cx="300" cy="350" r="175"/><circle cx="300" cy="350" r="160" stroke-dasharray="2 9"/>
          <path d="M32 514H568 M63 524H537 M112 534H488"/>
        </g>
        <path d="M20 66V20H66 M534 20H580V66 M580 534V580H534 M66 580H20V534" fill="none" stroke="url(#po-frame)" stroke-width="1.5"/>
        <path d="M25 174H575" stroke="#99b9d5" stroke-opacity=".26"/>
        <path d="M25 174H145 M455 174H575" stroke="#c52228" stroke-width="2.5"/>
        <!-- 88×88 maximum crest box, separated from the headline by 12 units. -->
        <image href="./assets/league-logo.png" x="256" y="22" width="88" height="88" preserveAspectRatio="xMidYMid meet"/>
        <text id="scl-playoffs-heading" x="300" y="155" text-anchor="middle"
          font-family="Barlow Condensed, Impact, sans-serif" font-size="53" font-weight="900"
          letter-spacing=".8" textLength="508" lengthAdjust="spacingAndGlyphs" fill="url(#po-silver)">PLAYOFFS ARE HERE</text>
        <!-- Separate center trophy zone and six non-overlapping logo slots. -->
        <g filter="url(#po-shadow)">
          <image href="${escape(trophy)}" x="177" y="190" width="246" height="332" preserveAspectRatio="xMidYMid meet"/>
          ${left.map((id,index)=>teamArt(id,102,234+113*index)).join('')}
          ${right.map((id,index)=>teamArt(id,498,234+113*index)).join('')}
        </g>
        <path d="M140 557H222 M378 557H460" stroke="#c52228" stroke-width="3"/>
        <text x="300" y="571" text-anchor="middle" font-family="Barlow Condensed, Impact, sans-serif" font-size="44" font-weight="800" letter-spacing="5" fill="#f4f7fc">2026</text>
      </svg>
    </section>`;
  document.body.appendChild(dialog);
  const closeButton = dialog.querySelector('.scl-playoffs-close');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0;
  const finish = () => {
    clearTimeout(timer); timer = 0;
    dialog.classList.remove('is-playing');
  };
  const close = () => { if(dialog.open) dialog.close(); };
  closeButton.addEventListener('click',close);
  dialog.addEventListener('close', () => {
    finish();
    document.documentElement.classList.remove('scl-playoffs-open');
    tab.focus({preventScroll:true});
  });
  tab.addEventListener('click', event => {
    if(!event.isTrusted || dialog.open) return;
    // Existing wireTabs has already activated the panel. Do not show on site load.
    if(!panel.classList.contains('active')) return;
    finish();
    if(!motion.matches) dialog.classList.add('is-playing');
    try { dialog.showModal(); } catch(_) { finish(); return; }
    document.documentElement.classList.add('scl-playoffs-open');
    if(!motion.matches) timer = window.setTimeout(finish,5000);
  });
})();
