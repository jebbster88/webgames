/* Shared code for every game on this site.
   Load it with a plain <script src="../shared/theme.js"></script> in <head>,
   before any CSS, so the saved colour scheme is applied before the first paint.

   All games are on one origin, so the 'game-scheme' storage key is shared:
   a colour scheme picked in one game is used by every game. */

/* ---- colour schemes ---- */
window.SCHEMES=[
/* id, name, bg, board, board2, hole, accent, ink, muted, card, stock, player colour to skip */
['midnight','Midnight felt','#0b1020','#18223d','#22304f','#070b16','#2ec4b6','#e9eef6','#8e9ab3','#141c33','#eef2f7',0],
['green','Card-room green','#0a1410','#15412d','#1d533a','#06100b','#e9dcb5','#eef2e6','#93a89a','#12261c','#f6f1e3',-1],
['violet','Graphite violet','#0f1013','#1f2129','#2a2d38','#0a0b0d','#8b7cf6','#e7e7ee','#9a9cab','#191a20','#f3f2f8',3],
['ice','Ink and ice','#090e13','#16232e','#1f303e','#060a0e','#7dd3fc','#e2edf3','#8ea3b1','#111b23','#eef5f8',0],
['plum','Plum night','#140c17','#2c1733','#3a2043','#0d070f','#f472b6','#f2e6f0','#ab95a8','#1f1224','#f8f0f6',1],
['mono','Mono','#0d0d0f','#1c1c20','#26262b','#08080a','#f1f1f1','#ececec','#9a9a9f','#17171a','#f5f5f5',-1]];
window.applyScheme=function(id){
  const s=SCHEMES.find(x=>x[0]===id)||SCHEMES[0],r=document.documentElement;
  ['bg','board','board2','hole','acc','ink','muted','card','stock'].forEach((n,i)=>r.style.setProperty('--'+n,s[i+2]));
  r.dataset.scheme=s[0];
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=s[2];
  try{localStorage.setItem('game-scheme',s[0])}catch(e){}
  return s;
};
(function(){let id='midnight';try{id=localStorage.getItem('game-scheme')||id}catch(e){}applyScheme(id)})();

window.GameKit={
  /* Colour picker. Needs <b id="schemeName"></b> and <div class="swatches" id="schemes"></div>.
     Call drawSchemes() whenever the setup screen is drawn.
     bindSchemes(onPick) runs onPick after the player picks a scheme. */
  drawSchemes(){
    const cur=document.documentElement.dataset.scheme,el=document.getElementById('schemes');
    el.innerHTML=SCHEMES.map(s=>`<button class="sw" data-s="${s[0]}" style="--b:${s[3]};--a:${s[6]}" aria-label="${s[1]}" aria-pressed="${s[0]===cur}"></button>`).join('');
    document.getElementById('schemeName').textContent=(SCHEMES.find(s=>s[0]===cur)||SCHEMES[0])[1];
  },
  bindSchemes(onPick){
    document.getElementById('schemes').onclick=e=>{const b=e.target.closest('[data-s]');if(b){applyScheme(b.dataset.s);onPick&&onPick()}};
  },

  /* Installable app. Needs <button id="install" hidden>Install as app</button>,
     plus manifest.webmanifest and sw.js in the game's own folder.
     The service worker's scope is the game's folder, so each game installs as its own app. */
  installable(){
    const btn=document.getElementById('install');let deferred=null;
    addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;btn.hidden=false});
    addEventListener('appinstalled',()=>{deferred=null;btn.hidden=true});
    btn.onclick=async()=>{if(!deferred)return;deferred.prompt();try{await deferred.userChoice}catch(e){}deferred=null;btn.hidden=true};
    if('serviceWorker' in navigator){try{navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}}
  }
};
