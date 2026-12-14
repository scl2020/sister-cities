/* SCL playoff launch: presentation only. No postseason data or result logic. */
(function initPlayoffsLaunch(){
  "use strict";
  const tab = document.querySelector('.site-tab-nav [data-tab="playoffs"]');
  const panel = document.getElementById('tab-playoffs');
  if(!tab || !panel || typeof TEAMS === 'undefined') return;
  const left = ['maleksexcornflex','sixowls','snorlax'];
  const right = ['drhtown','angolarookie','daddytate'];
  const escape = value => String(value).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const logo = id => '<img class="scl-playoffs-team-logo" src="'+escape(TEAMS[id].logo)+'" alt="'+escape(TEAMS[id].name)+'">';
  const trophy = typeof TROPHY_SRC === 'string' ? TROPHY_SRC : './assets/trophy.png';
  const dialog = document.createElement('dialog');
  if(typeof dialog.showModal !== 'function') return;
  dialog.id = 'scl-playoffs-launch';
  dialog.setAttribute('aria-labelledby','scl-playoffs-heading');
  dialog.innerHTML = `
    <button type="button" class="scl-playoffs-close" aria-label="Close playoffs announcement" autofocus>×</button>
    <section class="scl-playoffs-poster">
      <svg class="scl-playoffs-art" viewBox="0 0 600 600" aria-hidden="true">
        <defs>
          <linearGradient id="scl-playoffs-beam" x1="0" y1="0" x2="0" y2="1">
            <stop stop-color="#cae6ff" stop-opacity=".32"/><stop offset="1" stop-color="#cae6ff" stop-opacity="0"/>
          </linearGradient>
          <radialGradient id="scl-playoffs-light">
            <stop stop-color="#e4f2ff" stop-opacity=".8"/><stop offset="1" stop-color="#7ec8ff" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="scl-playoffs-metal">
            <stop stop-color="#476783"/><stop offset=".5" stop-color="#d6e5f6"/><stop offset="1" stop-color="#476783"/>
          </linearGradient>
        </defs>
        <path d="M30 26L248 535 350 535 91 26Z M570 26L352 535 250 535 509 26Z" fill="url(#scl-playoffs-beam)" opacity=".45"/>
        <path d="M8 100L248 540 M592 100L352 540" stroke="#7ebaff" stroke-opacity=".14" stroke-width="2"/>
        <ellipse cx="55" cy="40" rx="94" ry="54" fill="url(#scl-playoffs-light)"/>
        <ellipse cx="545" cy="40" rx="94" ry="54" fill="url(#scl-playoffs-light)"/>
        <circle cx="300" cy="330" r="174" fill="none" stroke="#b4d9ff" stroke-opacity=".15"/>
        <circle cx="300" cy="330" r="155" fill="none" stroke="#b4d9ff" stroke-opacity=".13" stroke-dasharray="2 10"/>
        <path d="M20 82V20H82 M518 20H580V82 M580 518V580H518 M82 580H20V518" fill="none" stroke="url(#scl-playoffs-metal)" stroke-width="2"/>
        <path d="M18 212H115 M485 212H582 M18 477H115 M485 477H582" stroke="#c52228" stroke-width="2" stroke-opacity=".65"/>
        ${Array.from({length:65},(_,i)=>'<circle cx="'+(20+(i*97%560))+'" cy="'+(20+(i*173%560))+'" r="'+(i%3===0?1.5:.7)+'" fill="'+(i%5===0?'#f6d59a':'#d4e8ff')+'" opacity="'+(.13+(i%4)*.1)+'"/>').join('')}
        <path d="M120 536H480" stroke="url(#scl-playoffs-metal)" stroke-opacity=".35"/>
      </svg>
      <div class="scl-playoffs-composition">
        <img class="scl-playoffs-league-crest" src="./assets/league-logo.png" alt="Sister Cities League crest">
        <h1 class="scl-playoffs-headline" id="scl-playoffs-heading">PLAYOFFS ARE HERE</h1>
        <div class="scl-playoffs-field">
          <div class="scl-playoffs-team-stack">${left.map(logo).join('')}</div>
          <img class="scl-playoffs-trophy" src="${escape(trophy)}" alt="SCL championship trophy">
          <div class="scl-playoffs-team-stack">${right.map(logo).join('')}</div>
        </div>
        <div class="scl-playoffs-year">2026</div>
      </div>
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
  tab.addEventListener('click', () => {
    if(dialog.open) return;
    // Existing wireTabs has already activated the panel. Do not show on site load.
    if(!panel.classList.contains('active')) return;
    finish();
    if(!motion.matches) dialog.classList.add('is-playing');
    try { dialog.showModal(); } catch(_) { finish(); return; }
    document.documentElement.classList.add('scl-playoffs-open');
    if(!motion.matches) timer = window.setTimeout(finish,5000);
  });
})();
