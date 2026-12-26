/* Shared shell for the puzzle games. Load it in <head> after theme.js.
   A game calls Puzzle({...}) once. The shell then does everything that is the same in each puzzle:
   setup screen, levels, best times, save and carry on, undo and redo, clock, dialogs,
   the Android back gesture, touch, mouse and keyboard input, and the install button.

   What a game gives to Puzzle():
   id        folder name. Also the localStorage prefix.
   name, intro   text for the setup screen. intro may have HTML.
   levels    [{n:'Easy', s:'7 × 7', ...anything make() needs}]
   make(L)   returns {P, st, sol}. P is the puzzle and never changes. st is the player's work.
             sol is a finished st; leave it out if the game has no single answer to show.
   view(P)   [x, y, width, height] of the picture. One cell is 100 units wide.
   draw(P,st,ui)   returns SVG. ui holds things that are not saved, such as the selected cell.
   won(P,st)       true when the puzzle is finished.
   lost(P,st)      a sentence if the player is stuck, else nothing. (optional)
   info(P,st,ui)   the line above the board. (optional)
   tap(P,st,x,y,alt,ui)   a tap. alt is true for a right-click or a long press.
   down, move, up  (P,st,x,y,alt,ui)   a drag. down returns true to take the drag.
   pad(P,st,ui)    [{k,h,label,on,wide,off}] buttons under the board. key(P,st,ui,k) is called for each.
   arrow(P,st,dx,dy,ui)   arrow keys and swipes, for games where something moves. (optional)
   cells     true if the board is a grid of P.w by P.h cells from 0,0. Gives arrow keys, Enter and Space.
   alt       true if a long press means something different from a tap.
   moves     true to show a move counter. The best result is then the fewest moves.
   hero()    {P,st,ui} for the small picture on the setup screen and the icon.

   Any drawn element with data-k and a CSS translate() slides when its place changes. */
(function(){
/* ---- small helpers for the games ---- */
const rnd=n=>Math.floor(Math.random()*n);
const PZ=window.PZ={
  rnd,pick:a=>a[rnd(a.length)],
  shuffle(a){for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a},
  range:n=>Array.from({length:n},(_,i)=>i),
  fill:(n,v=0)=>Array(n).fill(v),
  D4:[[0,-1],[1,0],[0,1],[-1,0]],
  /* neighbours of cell i in a w by h grid: 4 sides, or all 8 */
  nb(i,w,h,all){
    const x=i%w,y=Math.floor(i/w),o=[];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dy||!all&&dx&&dy)continue;
      const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<w&&Y<h)o.push(Y*w+X);
    }
    return o;
  },
  /* which cell is at a point, or -1 */
  at(P,x,y){x=Math.floor(x/100);y=Math.floor(y/100);return x>=0&&y>=0&&x<P.w&&y<P.h?y*P.w+x:-1},
  /* groups of joined cells. join(i,j) says if two neighbours belong together. Returns {id:[group of each cell], g:[[cells]]} */
  groups(w,h,join,use){
    const id=Array(w*h).fill(-1),g=[];
    for(let s=0;s<w*h;s++){
      if(id[s]>=0||use&&!use(s))continue;
      const c=[s];id[s]=g.length;
      for(let k=0;k<c.length;k++)for(const j of PZ.nb(c[k],w,h))if(id[j]<0&&(!use||use(j))&&join(c[k],j)){id[j]=g.length;c.push(j)}
      g.push(c);
    }
    return {id,g};
  },
  /* sets that can be merged */
  dsu(n){const p=PZ.range(n),f=i=>{while(p[i]!==i)i=p[i]=p[p[i]];return i};return {f,join(a,b){a=f(a);b=f(b);if(a===b)return false;p[a]=b;return true}}},
  /* The lines between neighbouring cells, numbered. Used for walls between cells and for links that join cells. */
  edges(w,h){
    const nV=(w-1)*h,n=nV+w*(h-1);
    const E={n,
      id(i,j){if(i>j)[i,j]=[j,i];const x=i%w,y=Math.floor(i/w);return j===i+1&&x<w-1?y*(w-1)+x:j===i+w&&y<h-1?nV+i:-1},
      ends(e){if(e<nV){const y=Math.floor(e/(w-1)),x=e%(w-1);return [y*w+x,y*w+x+1]}return [e-nV,e-nV+w]},
      /* the line nearest to a point, or -1 at the outside */
      near(px,py){
        const x=Math.floor(px/100),y=Math.floor(py/100);if(x<0||y<0||x>=w||y>=h)return -1;
        const fx=px/100-x,fy=py/100-y,i=y*w+x,d=[[fx,i-1,x>0],[1-fx,i+1,x<w-1],[fy,i-w,y>0],[1-fy,i+w,y<h-1]].sort((a,b)=>a[0]-b[0])[0];
        return d[2]?E.id(i,d[1]):-1;
      },
      seg(e){const [a]=E.ends(e),x=a%w*100,y=Math.floor(a/w)*100;return e<nV?[x+100,y,x+100,y+100]:[x,y+100,x+100,y+100]},
      of:i=>PZ.nb(i,w,h).map(j=>E.id(i,j))
    };
    return E;
  },
  /* a random full tiling of the grid with dominoes. Returns the partner of each cell. */
  dominoes(w,h){
    const p=Array(w*h);
    for(let i=0;i<w*h;i++){const x=i%w,y=Math.floor(i/w);p[i]=w%2===0?(x%2?i-1:i+1):(y%2?i-w:i+w)}
    for(let k=0;k<w*h*40;k++){
      const a=rnd(h-1)*w+rnd(w-1),b=a+1,c=a+w,d=c+1;
      if(p[a]===b&&p[c]===d){p[a]=c;p[c]=a;p[b]=d;p[d]=b}
      else if(p[a]===c&&p[b]===d){p[a]=b;p[b]=a;p[c]=d;p[d]=c}
    }
    return p;
  },
  /* a random split of the grid into connected areas of k cells each. Returns the area of each cell. */
  areas(w,h,k){
    const id=Array(w*h),n=w*h/k;
    /* start with a snake cut into lengths, then keep joining two areas and cutting them somewhere else */
    for(let i=0;i<w*h;i++){const y=Math.floor(i/w),x=y%2?w-1-i%w:i%w;id[y*w+x]=Math.floor(i/k)}
    for(let t=0;t<n*60;t++){
      const a=rnd(w*h),o=PZ.nb(a,w,h).filter(j=>id[j]!==id[a]);if(!o.length)continue;
      const A=id[a],B=id[PZ.pick(o)],cells=PZ.range(w*h).filter(i=>id[i]===A||id[i]===B),S=new Set(cells);
      const par=new Map([[cells[0],-1]]),ord=[],st=[cells[0]],root=PZ.pick(cells);par.clear();par.set(root,-1);st[0]=root;
      while(st.length){const i=st.splice(rnd(2)?st.length-1:rnd(st.length),1)[0];ord.push(i);for(const j of PZ.shuffle(PZ.nb(i,w,h)))if(S.has(j)&&!par.has(j)){par.set(j,i);st.push(j)}}
      const size=new Map();for(const i of ord.slice().reverse()){size.set(i,(size.get(i)||0)+1);const q=par.get(i);if(q>=0)size.set(q,(size.get(q)||0)+size.get(i))}
      const cut=ord.filter(i=>size.get(i)===k&&par.get(i)>=0);if(!cut.length)continue;
      const c=PZ.pick(cut);for(const i of ord){let q=i;while(q>=0&&q!==c)q=par.get(q);id[i]=q===c?A:B}
    }
    return id;
  },
  /* a random blob with one outline that never touches itself. Its edge is one closed loop. */
  blob(w,h,share=.55){
    const N=w*h,s=Array(N).fill(0),at=(x,y)=>x>=0&&y>=0&&x<w&&y<h?s[y*w+x]:0;
    s[Math.floor(h/2)*w+Math.floor(w/2)]=1;let n=1;
    const R=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
    while(n<N*share){
      const c=[];let tot=0;
      for(let i=0;i<N;i++){
        if(s[i])continue;const x=i%w,y=Math.floor(i/w),r=R.map(([a,b])=>at(x+a,y+b));
        let runs=0,side=0;for(let k=0;k<8;k++){if(r[k]&&!r[(k+7)%8])runs++;if(!(k%2)&&r[k])side++}
        if(runs!==1||!side||!r[0]&&!r[2]&&r[1]||!r[2]&&!r[4]&&r[3]||!r[4]&&!r[6]&&r[5]||!r[6]&&!r[0]&&r[7])continue;
        const p=[0,1,.25,.04,0][side];if(p){tot+=p;c.push([i,p])}
      }
      if(!c.length)break;
      let r=Math.random()*tot,k=0;while(k<c.length-1&&r>c[k][1]){r-=c[k][1];k++}
      s[c[k][0]]=1;n++;
    }
    return s;
  },
  /* a random Latin square of 1 to n */
  latin(n){
    for(;;){
      const g=[];let ok=true;
      for(let y=0;y<n&&ok;y++){
        let row=null;
        for(let t=0;t<200&&!row;t++){const r=[];for(let x=0;x<n;x++){const f=PZ.range(n).map(v=>v+1).filter(v=>!r.includes(v)&&!g.some(q=>q[x]===v));if(!f.length)break;r.push(PZ.pick(f))}if(r.length===n)row=r}
        if(row)g.push(row);else ok=false;
      }
      if(ok)return g.flat();
    }
  },
  /* cells that repeat a number inside one of the groups */
  repeats(v,groups){const bad=new Set();for(const g of groups){const s={};for(const i of g)if(v[i]){if(s[v[i]]!=null){bad.add(i);bad.add(s[v[i]])}else s[v[i]]=i}}return bad},
  lines:(w,h)=>[...PZ.range(h).map(y=>PZ.range(w).map(x=>y*w+x)),...PZ.range(w).map(x=>PZ.range(h).map(y=>y*w+x))],

  /* ---- drawing ---- */
  bg:(w,h,m=8)=>`<rect class="bg" x="${-m}" y="${-m}" width="${w*100+2*m}" height="${h*100+2*m}" rx="22"/>`,
  T:(x,y,cls='',st='',w=1,h=1)=>`<rect class="t ${cls}" x="${x*100+3}" y="${y*100+3}" width="${w*100-6}" height="${h*100-6}" rx="13"${st?` style="${st}"`:''}/>`,
  X:(cx,cy,s,size=56,cls='')=>`<text class="x ${cls}" x="${cx}" y="${cy+size*.355}" font-size="${size}">${s}</text>`,
  L:(a,b,c,d,cls='',st='')=>`<path class="ln ${cls}" d="M${a} ${b}L${c} ${d}"${st?` style="${st}"`:''}/>`,
  O:(cx,cy,r,cls='',st='')=>`<circle class="dot ${cls}" cx="${cx}" cy="${cy}" r="${r}"${st?` style="${st}"`:''}/>`,
  cross:(cx,cy,r=14,cls='mu')=>`<path class="ln ${cls}" d="M${cx-r} ${cy-r}L${cx+r} ${cy+r}M${cx+r} ${cy-r}L${cx-r} ${cy+r}" style="stroke-width:6"/>`,
  G:(k,x,y,h)=>`<g data-k="${k}" style="transform:translate(${x}px,${y}px)">${h}</g>`,

  /* ---- ready-made input ---- */
  /* Drag to paint cells. next(old,alt) gives the new value. can(P,st,i) says if a cell may change. st[key] is the list. */
  paint(next,can=()=>true,key='c'){
    const put=(P,st,x,y,ui)=>{const i=PZ.at(P,x,y);if(i>=0&&i!==ui.li&&can(P,st,i)&&(ui.pv===ui.from||st[key][i]===ui.from))st[key][i]=ui.pv;ui.li=i};
    return {
      down(P,st,x,y,alt,ui){const i=PZ.at(P,x,y);if(i<0||!can(P,st,i))return false;ui.from=st[key][i];ui.pv=next(ui.from,alt);ui.li=-1;put(P,st,x,y,ui);return true},
      move(P,st,x,y,ui){put(P,st,x,y,ui)},up(){},
      tap(P,st,x,y,alt){const i=PZ.at(P,x,y);if(i>=0&&can(P,st,i))st[key][i]=next(st[key][i],alt)}
    };
  },
  /* Drag through cells to draw or rub out links (st.e). A tap on the line between two cells goes: link, cross, empty. */
  drawLinks(cellTap){
    return {
      down(P,st,x,y,alt,ui){const i=PZ.at(P,x,y);if(i<0)return false;ui.li=i;ui.pv=null;ui.sx=x;ui.sy=y;ui.alt=alt;ui.far=false;return true},
      move(P,st,x,y,ui){
        const E=PZ.edges(P.w,P.h);let j=PZ.at(P,x,y);if(j<0||j===ui.li)return;
        for(let g=0;g<30&&ui.li!==j;g++){
          const dx=j%P.w-ui.li%P.w,dy=Math.floor(j/P.w)-Math.floor(ui.li/P.w),k=ui.li+(Math.abs(dx)>=Math.abs(dy)?Math.sign(dx):Math.sign(dy)*P.w),e=E.id(ui.li,k);
          if(ui.pv==null)ui.pv=ui.alt?2:st.e[e]===1?0:1;
          st.e[e]=ui.pv;ui.li=k;ui.far=true;
        }
      },
      up(P,st,x,y,ui){
        if(ui.far)return;
        if(cellTap&&cellTap(P,st,x,y,ui.alt))return;
        const e=PZ.edges(P.w,P.h).near(x,y);if(e>=0)st.e[e]=(st.e[e]+(ui.alt?2:1))%3;
      }
    };
  },
  /* Number entry: tap a cell, then a number. st.v has the numbers, st.m the small notes (as bits).
     o.max(P), o.given(P,i), o.label(v): how to show a value (optional), o.skip(P,i): cells that take no number. */
  digits(o){
    const lab=o.label||(v=>v),ok=(P,i)=>i>=0&&!(o.skip&&o.skip(P,i));
    return {
      cells:true,
      tap(P,st,x,y,alt,ui){const i=PZ.at(P,x,y);if(!ok(P,i))return;ui.cur=i;if(alt)ui.note=!ui.note},
      pad(P,st,ui){
        return [...PZ.range(o.max(P)).map(k=>({k:k+1,h:lab(k+1),label:'Enter '+(o.say?o.say(k+1):k+1)})),{k:'x',h:'⌫',label:'Clear the square'},{k:'m',h:'Notes',label:'Write small notes',on:!!ui.note,wide:true}];
      },
      key(P,st,ui,k){
        if(k==='m'){ui.note=!ui.note;return}
        const i=ui.cur;if(i==null||!ok(P,i)||o.given&&o.given(P,i))return;
        if(k==='x'||k===0){st.v[i]=0;st.m[i]=0}
        else if(k>=1&&k<=o.max(P)){if(ui.note){if(!st.v[i])st.m[i]^=1<<k}else{st.v[i]=st.v[i]===k?0:k;st.m[i]=0}}
      },
      /* the number or the notes in a cell */
      face(P,st,i,cls='',size=58,dy=0){
        const x=i%P.w*100+50,y=Math.floor(i/P.w)*100+50+dy;
        if(st.v[i])return o.label?`<g transform="translate(${x} ${y})">${lab(st.v[i],true)}</g>`:PZ.X(x,y,st.v[i],size,cls);
        let h='';const m=o.max(P),c=m>4?3:2,r=Math.ceil(m/c);
        for(let k=1;k<=m;k++)if(st.m[i]>>k&1){const a=(k-1)%c,b=Math.floor((k-1)/c),X=x+(a-(c-1)/2)*28,Y=y+(b-(r-1)/2)*26;h+=o.label?`<g transform="translate(${X} ${Y}) scale(.36)">${lab(k,true)}</g>`:PZ.X(X,Y,k,25,'mu th')}
        return h;
      },
      /* the background of a cell: selected, in line with the selected cell, given, or wrong */
      back(P,st,i,ui,bad,line=true){
        const c=ui.cur,s=c===i?'sel':bad&&bad.has(i)?'bd':line&&c>=0&&(c%P.w===i%P.w||Math.floor(c/P.w)===Math.floor(i/P.w))?'near':o.given&&o.given(P,i)?'dk':'';
        return PZ.T(i%P.w,Math.floor(i/P.w),s);
      }
    };
  },
  /* the ready-made won test for st.v against rows, columns and other groups */
  full:(st,groups)=>st.v.every(v=>v)&&!PZ.repeats(st.v,groups).size
};

/* ---- the shell ---- */
window.Puzzle=function(spec){
  const id=spec.id,LV=spec.levels,K=k=>id+'-'+k;
  const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(K(k))||'null')||d}catch(e){return d}};
  const store=(k,v)=>{try{if(v==null)localStorage.removeItem(K(k));else localStorage.setItem(K(k),JSON.stringify(v))}catch(e){}};
  const $=i=>document.getElementById(i);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let S=Object.assign({lv:0},load('settings',{})),BEST=load('best',{}),G=null,ui={},undo=[],redo=[],tick=null,busy=false;
  if(!LV[S.lv])S.lv=0;
  const loadGame=()=>{const g=load('game',null);return g&&g.P&&!g.over&&LV[g.lv]?g:null};
  const saveGame=()=>store('game',G&&!G.over&&G.moves?G:null);
  const fmt=ms=>{const s=Math.floor(ms/1000);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
  const picture=(o,pad=0)=>{const v=spec.view(o.P);return `<svg viewBox="${v[0]-pad} ${v[1]-pad} ${v[2]+2*pad} ${v[3]+2*pad}" aria-hidden="true">${spec.draw(o.P,o.st,o.ui||{})}</svg>`};
  const lname=l=>LV[l].s?`${LV[l].n} (${LV[l].s})`:LV[l].n;

  const main=document.createElement('main');
  main.innerHTML=`
<section class="screen setup" id="s-setup">
  <h1>${spec.name}</h1>
  <p class="muted">${spec.intro}</p>
  <div class="hero" id="hero" aria-hidden="true"></div>
  <div class="resume" id="resumeBox" hidden><button class="big" id="resume">Carry on last puzzle</button><p class="muted" id="resumeInfo"></p></div>
  <div class="card">
    <div class="field col"><span>Which puzzle?</span><div class="seg levels${LV.length===4?' two':''}" id="levels">${LV.map((l,i)=>`<button data-v="${i}">${l.n}<small>${l.s||''}</small></button>`).join('')}</div></div>
    <div class="field col"><span>Colours: <b id="schemeName" style="font-weight:600"></b></span><div class="swatches" id="schemes"></div></div>
  </div>
  <button class="big" id="go">New puzzle</button>
  <div class="card" id="bestCard" hidden><h2>Best</h2><table class="best"><thead><tr><th>Puzzle</th><th class="num">Time</th>${spec.moves?'<th class="num">Moves</th>':''}${spec.score?'<th class="num">Score</th>':''}</tr></thead><tbody id="bestRows"></tbody></table></div>
  <button class="ghost big" id="install" style="margin-top:8px" hidden>Install as app</button>
  <p class="muted credit" style="margin-top:10px">Settings, best results and a puzzle in progress are remembered on this device. The idea comes from ${spec.from||spec.name} in <a href="https://www.chiark.greenend.org.uk/~sgtatham/puzzles/">Simon Tatham's Portable Puzzle Collection</a>.</p>
</section>
<section class="screen play" id="s-play" hidden>
  <div class="bar">
    <div class="grp"><button id="undo" aria-label="Undo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5L3 10l5 5M3 10h11a6 6 0 0 1 0 12h-3"/></svg></button><button id="redo" aria-label="Redo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 5l5 5-5 5M21 10H10a6 6 0 0 0 0 12h3"/></svg></button></div>
    ${spec.moves?'<div class="count"><span id="moves">0</span><small>moves</small></div>':''}
    <div class="count"><span id="time">0:00</span></div>
  </div>
  <p class="prog" id="prog" aria-live="polite"></p>
  <div class="boardwrap" id="wrap"><span class="wait" id="wait">Making a puzzle…</span><svg id="board" role="application" aria-label="${spec.name} board" preserveAspectRatio="xMidYMid meet"></svg></div>
  <div class="pad" id="pad"></div>
  <div class="dock"><button class="ghost" id="reset">Restart</button><button class="ghost" id="newp">New</button><button class="ghost" id="answer">Answer</button><button class="ghost" id="menu">Settings</button></div>
</section>`;
  document.body.append(main);
  document.body.insertAdjacentHTML('beforeend',`
<div class="modal" id="confirm" hidden role="dialog" aria-modal="true" aria-labelledby="cTitle"><div class="box">
  <h2 id="cTitle"></h2><p id="cText" class="muted"></p>
  <div class="row-btns"><button class="ghost" id="cNo">Keep going</button><button id="cYes"></button></div>
</div></div>
<div class="modal" id="end" hidden role="dialog" aria-modal="true" aria-labelledby="eTitle"><div class="box end" id="endBox"></div></div>`);

  /* ---- confirm, and catch the Android back gesture ---- */
  let onYes=null,ignorePop=false;
  function ask(title,text,yesLabel,yes){$('cTitle').textContent=title;$('cText').textContent=text;$('cYes').textContent=yesLabel;onYes=yes;$('confirm').hidden=false;$('cNo').focus()}
  function closeAsk(){$('confirm').hidden=true;onYes=null}
  $('cNo').onclick=closeAsk;
  $('cYes').onclick=()=>{const f=onYes;closeAsk();if(f)f()};
  $('confirm').onclick=e=>{if(e.target.id==='confirm')closeAsk()};
  function guard(){try{if(!(history.state&&history.state.pr))history.pushState({pr:1},'')}catch(e){}}
  function toSetup(){
    stopClock();saveGame();$('end').hidden=true;drawSetup();show('s-setup');
    try{if(history.state&&history.state.pr){ignorePop=true;history.back()}}catch(e){}
  }
  addEventListener('popstate',()=>{
    if(ignorePop){ignorePop=false;return}
    if(!$('confirm').hidden){closeAsk();guard();return}
    if(!$('s-play').hidden)toSetup();
  });
  function show(s){
    for(const e of document.querySelectorAll('.screen'))e.hidden=e.id!==s;window.scrollTo(0,0);
    document.body.classList.toggle('playing',s==='s-play');
    if(s!=='s-setup')guard();
  }

  /* ---- setup ---- */
  let hero=null;
  function drawSetup(){
    GameKit.drawSchemes();
    for(const b of $('levels').children)b.setAttribute('aria-pressed',String(+b.dataset.v===S.lv));
    $('bestRows').innerHTML=LV.map((l,i)=>BEST[i]?`<tr><td>${lname(i)}</td><td class="num">${fmt(BEST[i].t)}</td>${spec.moves?`<td class="num">${BEST[i].m}</td>`:''}${spec.score?`<td class="num">${BEST[i].s}</td>`:''}</tr>`:'').join('');
    $('bestCard').hidden=!Object.keys(BEST).length;
    const g=loadGame();$('resumeBox').hidden=!g;
    if(g)$('resumeInfo').textContent=`${lname(g.lv)}, ${fmt(g.elapsed)} so far.`;
    $('hero').innerHTML=picture(hero=hero||spec.hero());
  }
  $('levels').onclick=e=>{const b=e.target.closest('button');if(b){S.lv=+b.dataset.v;store('settings',S);drawSetup()}};
  $('go').onclick=()=>{if(loadGame())ask('Start a new puzzle?','Your saved puzzle will be lost.','New puzzle',newPuzzle);else newPuzzle()};
  $('resume').onclick=()=>{const g=loadGame();if(!g)return drawSetup();G=g;enter()};
  GameKit.bindSchemes(()=>drawSetup());

  /* ---- playing ---- */
  function newPuzzle(){
    stopClock();$('end').hidden=true;G=null;busy=true;
    $('board').innerHTML='';$('pad').innerHTML='';$('prog').textContent='';$('time').textContent='0:00';if(spec.moves)$('moves').textContent=0;
    $('wait').hidden=false;show('s-play');
    /* let the page draw "Making a puzzle" before the work starts */
    setTimeout(()=>{
      const m=spec.make(LV[S.lv]);busy=false;
      G={lv:S.lv,P:m.P,st:m.st,start:JSON.stringify(m.st),sol:m.sol||null,moves:0,elapsed:0,over:false,won:false};
      store('game',null);
      if($('s-play').hidden){G=null;return}
      enter();
    },40);
  }
  function enter(){
    ui=spec.ui?spec.ui(G.P):{};undo=[];redo=[];
    $('wait').hidden=true;$('board').classList.remove('won-glow');$('board').innerHTML='';
    $('board').setAttribute('viewBox',spec.view(G.P).join(' '));
    $('answer').hidden=!G.sol;
    show('s-play');render();$('time').textContent=fmt(G.elapsed);
    if(G.moves&&!G.over)startClock();
  }
  function render(){
    if(!G)return;
    const b=$('board'),old=new Map();
    if(!reduce.matches)for(const e of b.querySelectorAll('[data-k]'))old.set(e.dataset.k,e.style.transform);
    let h=spec.draw(G.P,G.st,ui);
    if(spec.cells&&ui.kb&&ui.cur>=0)h+=`<rect class="cur" x="${ui.cur%G.P.w*100+5}" y="${Math.floor(ui.cur/G.P.w)*100+5}" width="90" height="90" rx="12"/>`;
    b.innerHTML=h;
    for(const e of b.querySelectorAll('[data-k]')){
      const was=old.get(e.dataset.k),now=e.style.transform;if(!was||was===now)continue;
      const n=s=>s.match(/-?[\d.]+/g).map(Number),p=n(was),q=n(now);
      if(Math.hypot(p[0]-q[0],(p[1]||0)-(q[1]||0))<=(spec.glide||150))e.animate([{transform:was},{transform:now}],{duration:130,easing:'ease-out'});
    }
    const pad=spec.pad?spec.pad(G.P,G.st,ui):[];
    const ph=pad.map(p=>`<button data-k="${p.k}" class="${p.wide?'wide':''}" aria-label="${p.label||p.h}"${p.on!=null?` aria-pressed="${p.on}"`:''}${p.off||G.over?' disabled':''}>${p.h}</button>`).join('');
    if($('pad').dataset.h!==ph||!$('pad').innerHTML){$('pad').innerHTML=ph;$('pad').dataset.h=ph}
    $('prog').textContent=G.shown?'This is the answer.':spec.info?spec.info(G.P,G.st,ui):'';
    if(spec.moves)$('moves').textContent=G.moves;
    $('undo').disabled=!undo.length||G.over;$('redo').disabled=!redo.length||G.over;
  }
  function commit(was){
    const now=JSON.stringify(G.st);
    if(now!==was){
      undo.push(was);if(undo.length>500)undo.shift();redo=[];
      if(!G.moves)startClock();
      G.moves++;settle();
    }
    render();
  }
  function settle(){
    if(spec.won(G.P,G.st)){win();return}
    saveGame();
    const l=spec.lost&&spec.lost(G.P,G.st);if(l)lose(l);
  }
  const act=f=>{if(!G||G.over)return;const was=JSON.stringify(G.st);f();commit(was)};
  function back(a,b){if(!G||G.over||!a.length)return;b.push(JSON.stringify(G.st));G.st=JSON.parse(a.pop());if(spec.moves)G.moves=Math.max(1,G.moves+(a===undo?-1:1));saveGame();render()}
  $('undo').onclick=()=>back(undo,redo);
  $('redo').onclick=()=>back(redo,undo);
  $('pad').onclick=e=>{const b=e.target.closest('button');if(b)act(()=>{ui.kb=false;spec.key(G.P,G.st,ui,isNaN(b.dataset.k)?b.dataset.k:+b.dataset.k)})};
  function startClock(){stopClock();let last=performance.now();tick=setInterval(()=>{const n=performance.now();G.elapsed+=n-last;last=n;$('time').textContent=fmt(G.elapsed)},250)}
  function stopClock(){clearInterval(tick);tick=null}
  document.addEventListener('visibilitychange',()=>{if(!G||G.over||!G.moves||$('s-play').hidden)return;if(document.hidden){stopClock();saveGame()}else startClock()});

  /* ---- input ---- */
  const B=$('board');let press=null;
  const pt=e=>{const m=B.getScreenCTM().inverse();return [e.clientX*m.a+m.e,e.clientY*m.d+m.f]};
  const drop=()=>{if(press)clearTimeout(press.t)};
  const buzz=p=>{try{if(navigator.vibrate)navigator.vibrate(p)}catch(e){}};
  B.addEventListener('pointerdown',e=>{
    if(!G||G.over||press||e.button===1)return;
    const [x,y]=pt(e),alt=e.button===2;ui.kb=false;
    press={id:e.pointerId,x:e.clientX,y:e.clientY,px:x,py:y,alt,was:JSON.stringify(G.st)};
    try{B.setPointerCapture(e.pointerId)}catch(_){}
    if(spec.down&&spec.down(G.P,G.st,x,y,alt,ui)){press.drag=true;render();return}
    if(spec.alt&&!alt)press.t=setTimeout(()=>{if(!press)return;const p=press;press=null;buzz(20);act(()=>spec.tap(G.P,G.st,p.px,p.py,true,ui))},430);
  });
  B.addEventListener('pointermove',e=>{
    if(!press||e.pointerId!==press.id)return;
    if(press.drag){const [x,y]=pt(e);spec.move(G.P,G.st,x,y,ui);render()}
    else if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>14){drop();press.moved=true}
  });
  B.addEventListener('pointercancel',e=>{if(!press||e.pointerId!==press.id)return;drop();if(press.drag){G.st=JSON.parse(press.was);ui.li=-1;ui.drag=null;render()}press=null});
  B.addEventListener('pointerup',e=>{
    if(!press||e.pointerId!==press.id)return;drop();const p=press,[x,y]=pt(e);press=null;
    if(p.drag){spec.up(G.P,G.st,x,y,ui);commit(p.was);return}
    if(p.moved){
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(spec.arrow&&Math.hypot(dx,dy)>24)act(()=>Math.abs(dx)>Math.abs(dy)?spec.arrow(G.P,G.st,Math.sign(dx),0,ui,p.px,p.py):spec.arrow(G.P,G.st,0,Math.sign(dy),ui,p.px,p.py));
      return;
    }
    if(spec.tap)act(()=>spec.tap(G.P,G.st,p.px,p.py,p.alt,ui));
  });
  B.addEventListener('contextmenu',e=>e.preventDefault());
  /* keyboard: arrows move, Enter taps, Space is the other tap, numbers and letters go to the pad */
  addEventListener('keydown',e=>{
    if(!G||$('s-play').hidden||!$('confirm').hidden||!$('end').hidden)return;
    const k=e.key,A={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[k];
    if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)$('redo').click();else $('undo').click();return}
    if(e.ctrlKey||e.metaKey||e.altKey||G.over)return;
    if(A){
      e.preventDefault();
      if(spec.arrow){act(()=>spec.arrow(G.P,G.st,A[0],A[1],ui));return}
      if(!spec.cells)return;
      ui.kb=true;const {w,h}=G.P;
      if(!(ui.cur>=0))ui.cur=0;
      else{const x=(ui.cur%w+A[0]+w)%w,y=(Math.floor(ui.cur/w)+A[1]+h)%h;ui.cur=y*w+x}
      render();return;
    }
    if(e.target.closest&&e.target.closest('button')&&(k==='Enter'||k===' '))return;
    if((k==='Enter'||k===' ')&&spec.cells&&ui.cur>=0&&spec.tap){e.preventDefault();act(()=>spec.tap(G.P,G.st,ui.cur%G.P.w*100+50,Math.floor(ui.cur/G.P.w)*100+50,k===' ',ui));return}
    if(!spec.key)return;
    const q=/^\d$/.test(k)?+k:k==='Backspace'||k==='Delete'?'x':k.toLowerCase();
    if(q==='x'||q===0||spec.pad(G.P,G.st,ui).some(p=>p.k===q)){e.preventDefault();act(()=>spec.key(G.P,G.st,ui,q))}
  });

  /* ---- end of a puzzle ---- */
  function endBox(good,title,text,extra,btns){
    $('endBox').innerHTML=`<svg class="medal" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="44" style="fill:${good?'var(--acc)':'#d43c3c'}" stroke="rgba(0,0,0,.45)" stroke-width="5"/>${good?'<path d="M-20 2L-6 16L21 -13" fill="none" style="stroke:var(--onacc)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>':'<path d="M-15 -15L15 15M15 -15L-15 15" stroke="#fff" stroke-width="10" stroke-linecap="round"/>'}</svg>
    <h2 id="eTitle">${title}</h2><p class="muted">${text}</p>${extra}<div class="row-btns">${btns}</div>`;
    const g=G;
    setTimeout(()=>{if(G===g&&!$('s-play').hidden){$('end').hidden=false;$('endBox').querySelector('button').focus()}},reduce.matches?0:good?900:450);
  }
  function win(){
    G.over=G.won=true;stopClock();ui.cur=-1;saveGame();
    $('board').classList.add('won-glow');buzz([40,40,80]);
    const r={t:G.elapsed,m:G.moves,s:spec.score?spec.score(G.P,G.st):0},o=BEST[G.lv];
    const nb=!o||(spec.score?r.s>o.s:spec.moves?r.m<o.m||r.m===o.m&&r.t<o.t:r.t<o.t);
    if(nb){BEST[G.lv]=r;store('best',BEST)}
    endBox(true,spec.done||'Solved!',`${lname(G.lv)} in ${fmt(r.t)}${spec.moves?` and ${r.m} moves`:''}${spec.score?`, ${r.s} points`:''}.`,
      nb&&o?'<span class="newbest">New best!</span>':'','<button id="again">Next puzzle</button><button class="ghost" id="look">See the board</button><button class="ghost" id="toMenu">Settings</button>');
  }
  function lose(text){
    endBox(false,'Not this time',text,'','<button id="back1">Undo last move</button><button class="ghost" id="over1">Restart</button><button class="ghost" id="again">New puzzle</button>');
  }
  $('endBox').onclick=e=>{
    const b=e.target.id;if(!b||b==='endBox'||b==='eTitle')return;
    if(b==='again'){S.lv=G.lv;newPuzzle()}
    else if(b==='look')$('end').hidden=true;
    else if(b==='toMenu')toSetup();
    else if(b==='back1'){$('end').hidden=true;back(undo,redo)}
    else if(b==='over1'){$('end').hidden=true;restart()}
  };
  $('end').onclick=e=>{if(e.target.id==='end')$('end').hidden=true};
  function restart(){act(()=>{G.st=JSON.parse(G.start)});if(spec.moves&&!G.over){G.moves=G.moves?1:0;undo=[];redo=[];if(G.moves)G.moves=0;stopClock();G.elapsed=0;$('time').textContent='0:00';saveGame();render()}}
  $('reset').onclick=()=>{if(G&&!G.over&&G.moves)ask('Start this puzzle again?',spec.moves?'The board goes back to how it started.':'The board goes back to how it started. The clock keeps going. You can undo this.','Start again',restart)};
  const fresh=()=>{S.lv=G?G.lv:S.lv;newPuzzle()};
  $('newp').onclick=()=>{if(busy)return;if(G&&G.moves&&!G.over)ask('Start a new puzzle?','This puzzle will be lost.','New puzzle',fresh);else fresh()};
  $('answer').onclick=()=>{if(G&&!G.over&&G.sol)ask('Show the answer?','This ends the puzzle. It does not count as solved.','Show it',()=>{stopClock();G.st=G.sol;G.over=G.shown=true;ui.cur=-1;saveGame();render()})};
  $('menu').onclick=toSetup;

  drawSetup();
  GameKit.installable();
  /* for tools/puzzles: the picture for the icon, and the state for the browser test */
  window.PuzzleDebug={spec,icon:p=>picture(spec.hero(),p),get G(){return G},get ui(){return ui}};
};
})();
