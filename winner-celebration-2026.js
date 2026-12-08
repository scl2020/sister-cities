/* SCL welcome overlay: commissioner-declared 2026 regular-season winner.
   Presentation only. No modification of playoff/championship or standings data.
   A fresh document load shows it again; tab navigation never calls this code. */
(function(){
  "use strict";
  if (document.getElementById("scl-winner-celebration")) return;
  const dialog=document.createElement("dialog");
  if(typeof dialog.showModal!=="function") return;
  dialog.id="scl-winner-celebration";
  dialog.setAttribute("aria-labelledby","scl-winner-heading");
  dialog.setAttribute("aria-describedby","scl-winner-description");
  const crest="./assets/invincibles-crest-2026.png?v=20260824e";
  dialog.innerHTML=`
    <canvas class="scl-celebration-fireworks" aria-hidden="true"></canvas>
    <button type="button" class="scl-winner-close" aria-label="Close championship celebration" autofocus>×</button>
    <section class="scl-winner-poster">
      <svg class="scl-winner-art" viewBox="0 0 600 600" aria-hidden="true">
        <defs>
          <linearGradient id="scl-winner-metal" x1="0" y1="0" x2="1" y2="1">
            <stop stop-color="#79551b"/><stop offset=".35" stop-color="#ffe5a0"/>
            <stop offset=".65" stop-color="#b18a00"/><stop offset="1" stop-color="#f9d877"/>
          </linearGradient>
          <radialGradient id="scl-winner-halo"><stop stop-color="#eac669" stop-opacity=".23"/><stop offset="1" stop-color="#eac669" stop-opacity="0"/></radialGradient>
          <g id="scl-winner-burst" stroke-linecap="round">
            ${Array.from({length:24},(_,i)=>{const a=i*Math.PI/12, r1=24+(i%3)*9,r2=64+(i%4)*12;return '<path d="M '+(Math.cos(a)*r1).toFixed(1)+' '+(Math.sin(a)*r1).toFixed(1)+' L '+(Math.cos(a)*r2).toFixed(1)+' '+(Math.sin(a)*r2).toFixed(1)+'" stroke="'+(i%3===0?'#fff0b9':'#d4a947')+'" stroke-width="'+(i%3===0?1.7:1)+'" opacity="'+(i%3===0?.86:.48)+'"/>';}).join("")}
          </g>
        </defs>
        <circle cx="300" cy="270" r="255" fill="url(#scl-winner-halo)"/>
        <circle cx="300" cy="263" r="178" fill="none" stroke="#e5bf62" stroke-opacity=".13"/>
        <circle cx="300" cy="263" r="162" fill="none" stroke="#e5bf62" stroke-opacity=".18" stroke-dasharray="2 8"/>
        <path d="M18 90V18H90 M510 18H582V90 M582 510V582H510 M90 582H18V510" fill="none" stroke="url(#scl-winner-metal)" stroke-width="2"/>
        <use href="#scl-winner-burst" transform="translate(77 156) scale(.84)"/>
        <use href="#scl-winner-burst" transform="translate(532 127) scale(1.05)"/>
        <use href="#scl-winner-burst" transform="translate(91 360) scale(.53)" opacity=".6"/>
        <use href="#scl-winner-burst" transform="translate(531 365) scale(.64)" opacity=".65"/>
        ${Array.from({length:76},(_,i)=>{const x=18+(i*97%564),y=18+(i*173%564);return '<rect x="'+x+'" y="'+y+'" width="'+(i%3+1)+'" height="'+(i%5+2)+'" rx=".6" fill="'+(i%4===0?'#ffffff':'#f1c75f')+'" opacity="'+(.22+(i%5)*.11)+'" transform="rotate('+(i*37%180)+' '+x+' '+y+')"/>';}).join("")}
        <path d="M65 477H535 M120 485H480" stroke="#d9b356" stroke-opacity=".22"/>
      </svg>
      <div class="scl-winner-content">
        <div class="scl-winner-brand"><img src="./assets/league-logo.png" alt="Sister Cities League crest"><img class="scl-lettermark" src="./assets/scl-wordmark.svg?v=20261208a" alt="SCL"></div>
        <div class="scl-winner-year">2026</div>
        <img class="scl-winner-crest" src="${crest}" alt="Invincibles team crest">
        <h1 class="scl-winner-name" id="scl-winner-heading">Invincibles</h1>
        <div class="scl-winner-title" id="scl-winner-description">Regular Season Champion</div>
        <div class="scl-winner-footer" aria-hidden="true"></div>
      </div>
    </section>`;
  document.body.appendChild(dialog);
  const closeButton=dialog.querySelector(".scl-winner-close");
  const canvas=dialog.querySelector("canvas");
  let ctx=null, raf=0, timeout=0, playing=false, start=0, width=0, height=0, fired=0;
  try { ctx=canvas.getContext("2d"); } catch (_) {}
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  const colors=["#e8bc55","#fff0b6","#f6d47c","#ffffff","#b18a00"];
  const bursts=[[.11,.24,120],[.88,.19,500],[.18,.77,900],[.82,.72,1320],[.47,.10,1780],[.06,.49,2260],[.94,.45,2700],[.20,.12,3200],[.78,.87,3550]];
  let particles=[];
  function resize(){
    if(!ctx)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    width=dialog.clientWidth;height=dialog.clientHeight;
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  function spawn(x,y,now){
    for(let i=0;i<42;i++){
      const a=i/42*Math.PI*2+Math.random()*.13,speed=45+Math.random()*110;
      particles.push({x:x*width,y:y*height,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,born:now,life:850+Math.random()*600,color:colors[i%colors.length],size:1+Math.random()*1.5});
    }
  }
  function finish(){
    playing=false;cancelAnimationFrame(raf);clearTimeout(timeout);
    window.removeEventListener("resize",resize);
    particles=[];if(ctx)ctx.clearRect(0,0,width,height);
    dialog.classList.remove("scl-celebration-playing");
  }
  function tick(now){
    if(!playing||!dialog.open)return;
    const elapsed=now-start;
    if(elapsed>=5000){finish();return;}
    while(fired<bursts.length&&elapsed>=bursts[fired][2]){const b=bursts[fired++];spawn(b[0],b[1],now);}
    if(ctx){
      ctx.clearRect(0,0,width,height);
      particles=particles.filter(p=>now-p.born<p.life);
      for(const p of particles){
        const t=(now-p.born)/1000,alpha=Math.max(0,1-(now-p.born)/p.life);
        const x=p.x+p.vx*t,y=p.y+p.vy*t+32*t*t;
        ctx.globalAlpha=alpha*.85;ctx.strokeStyle=p.color;ctx.lineWidth=p.size;ctx.beginPath();
        ctx.moveTo(x-p.vx*.045,y-p.vy*.045);ctx.lineTo(x,y);ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
    raf=requestAnimationFrame(tick);
  }
  function cleanup(){
    finish(); document.documentElement.classList.remove("scl-celebration-open");
    dialog.remove();
  }
  closeButton.addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",cleanup,{once:true});
  // Escape uses native dialog cancellation and the same close cleanup.
  // No session/local storage: reload and each new website opening replay.
  try { dialog.showModal(); } catch (_) {dialog.remove();return;}
  document.documentElement.classList.add("scl-celebration-open");
  if(!motion.matches){
    dialog.classList.add("scl-celebration-playing");
    playing=true;start=performance.now();resize();
    window.addEventListener("resize",resize);
    raf=requestAnimationFrame(tick);
    timeout=setTimeout(finish,5000);
  }
})();
