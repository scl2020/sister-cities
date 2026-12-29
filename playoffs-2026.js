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
  const poster = document.getElementById('scl-playoffs-launch');
  if (poster?.showModal && typeof TEAMS !== 'undefined') {
    poster.querySelectorAll('[data-cup-logo]').forEach(image => {
      image.setAttribute('href', TEAMS[image.dataset.cupLogo].logo);
    });
    poster.querySelector('button').addEventListener('click', () => poster.close());
    poster.addEventListener('click', event => {
      if (event.target === poster) poster.close();
    });
    poster.addEventListener('close', () => {
      if (!poster.open && root.classList.contains('active')) tabButton.focus({preventScroll:true});
    });
  }
  // Real tab visits always open the matchup. Preserve explicit archive links
  // and let a pull-to-refresh go directly back to the score.
  let followingLink = false;
  let restoring = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  document.querySelectorAll('.site-tab-nav [data-tab]').forEach(tab => {
    tab.addEventListener('click',() => {
      close();
      if (tab === tabButton && !followingLink) select(0);
      syncLocation();
      if (tab !== tabButton || selected !== 0) {
        if (poster?.open) poster.close();
        return;
      }
      if (!restoring && poster?.showModal && !poster.open) poster.showModal();
    });
  });
  function openLinkedYear(){
    const index = linkedYear();
    if(index < 0) return;
    select(index);
    followingLink = true;
    try { tabButton?.click(); } finally { followingLink = false; }
  }
  select(0);
  openLinkedYear();
  restoring = false;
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
