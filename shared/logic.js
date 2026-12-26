/* Logic solver for the puzzle games on this site.
   A game uses it when it makes a puzzle, to be sure the puzzle has exactly one answer.
   Load it with <script src="../shared/logic.js"></script> after puzzle.js.

   How it works:
   - A puzzle is written as yes/no variables and "between lo and hi of these are true" rules.
     The search is a normal SAT search (it learns a new rule from each dead end).
   - v() makes a variable and returns its "true" literal. The "false" literal is that number ^ 1.
   - A rule can have a guard: the rule only counts when the guard literal is true.
     Each removable clue has a guard, so clues can be switched off without a rebuild.
   - Rules that are hard to write down first, such as "one single loop", are lazy:
     a function looks at each full answer and returns extra rules that the answer breaks. */
class Logic{
  constructor(){
    this.n=0;this.val=[0];this.lev=[0];this.pos=[0];this.why=[null];this.hi=[false];this.act=[0];this.phase=[false];
    this.occ=[[],[]];this.gocc=[[],[]];this.trail=[];this.lim=[];this.q=0;this.inc=1;this.dead=false;
    this.T=this.v();this.clause([this.T]);this.F=this.T^1;
  }
  v(){
    const i=++this.n;
    this.val.push(0);this.lev.push(0);this.pos.push(0);this.why.push(null);this.hi.push(false);this.act.push(0);this.phase.push(false);
    this.occ.push([],[]);this.gocc.push([],[]);return i*2;
  }
  vs(k){return Array.from({length:k},()=>this.v())}
  /* 1 true, -1 false, 0 not known */
  is(l){const x=this.val[l>>1];return l&1?-x:x}
  randomise(){for(let i=1;i<=this.n;i++){this.phase[i]=Math.random()<.5;this.act[i]=Math.random()}}

  /* ---- adding rules ---- */
  card(l,lo,hi,g=0){
    this.undoTo(0);
    const c={l,lo,hi,g,t:0,f:0};
    for(const x of l){this.occ[x].push(c);const s=this.is(x);if(s>0)c.t++;else if(s<0)c.f++}
    if(g)this.gocc[g].push(c);
    if(this.check(c))this.dead=true;
    return c;
  }
  clause(l,g=0){return this.card(l,1,l.length+1,g)}
  exactly(l,k,g=0){return this.card(l,k,k,g)}

  /* ---- working out what must follow ---- */
  set(l,c,hi){
    const i=l>>1;this.val[i]=l&1?-1:1;this.lev[i]=this.lim.length;this.pos[i]=this.trail.length;this.why[i]=c;this.hi[i]=hi;this.trail.push(l);
    for(const k of this.occ[l])k.t++;
    for(const k of this.occ[l^1])k.f++;
  }
  check(c){
    if(c.g&&this.is(c.g)<=0)return null;
    const n=c.l.length;
    if(c.t>c.hi||n-c.f<c.lo)return c;
    if(c.t+c.f<n){
      if(c.t===c.hi){for(const x of c.l)if(!this.val[x>>1])this.set(x^1,c,true)}
      else if(n-c.f===c.lo){for(const x of c.l)if(!this.val[x>>1])this.set(x,c,false)}
    }
    return null;
  }
  run(){
    while(this.q<this.trail.length){
      const l=this.trail[this.q++];
      for(const c of this.occ[l])if(this.check(c))return c;
      for(const c of this.occ[l^1])if(this.check(c))return c;
      for(const c of this.gocc[l])if(this.check(c))return c;
    }
    return null;
  }
  undoTo(k){
    if(this.lim.length<=k)return;
    const n=this.lim[k];
    for(let j=this.trail.length-1;j>=n;j--){
      const l=this.trail[j],i=l>>1;this.phase[i]=!(l&1);this.val[i]=0;this.why[i]=null;
      for(const c of this.occ[l])c.t--;
      for(const c of this.occ[l^1])c.f--;
    }
    this.trail.length=n;this.lim.length=k;this.q=n;
  }
  /* the literals that made rule c fail, or made it force variable i */
  reason(c,i){
    const out=[],p=i?this.pos[i]:Infinity,hi=i?this.hi[i]:c.t>c.hi;
    for(const x of c.l){const s=this.is(x);if(this.pos[x>>1]<p&&(hi?s>0:s<0))out.push(hi?x^1:x)}
    if(c.g)out.push(c.g^1);
    return out;
  }
  learn(c){
    const seen=new Set(),out=[0],L=this.lim.length;let k=0,j=this.trail.length-1,i=0;
    for(;;){
      for(const x of this.reason(c,i)){
        const y=x>>1;if(seen.has(y)||!this.lev[y])continue;seen.add(y);
        if((this.act[y]+=this.inc)>1e100){for(let z=1;z<=this.n;z++)this.act[z]*=1e-100;this.inc*=1e-100}
        if(this.lev[y]===L)k++;else out.push(x);
      }
      while(!seen.has(this.trail[j]>>1))j--;
      i=this.trail[j]>>1;j--;k--;
      if(!k){out[0]=this.trail[j+1]^1;break}
      c=this.why[i];
    }
    this.inc*=1.05;
    let back=0;for(let z=1;z<out.length;z++)back=Math.max(back,this.lev[out[z]>>1]);
    this.undoTo(back);
    const r={l:out,lo:1,hi:out.length+1,g:0,t:0,f:0};
    for(const x of out){this.occ[x].push(r);const s=this.is(x);if(s>0)r.t++;else if(s<0)r.f++}
    this.set(out[0],back?r:null,false);
  }
  /* true if there is an answer with every literal in 'given' true. The answer is in this.model.
     Returns null if it gives up after 'effort' dead ends. */
  solve(given=[],lazy=null,effort=Infinity){
    this.undoTo(0);if(this.dead)return false;
    let bad=0,limit=150;
    for(;;){
      const c=this.run();
      if(c){
        if(!this.lim.length){this.dead=true;return false}
        this.learn(c);
        if(--effort<0){this.undoTo(0);return null}
        if(++bad>limit){bad=0;limit*=1.3;this.undoTo(0)}
        continue;
      }
      let l=0;
      while(this.lim.length<given.length){
        const g=given[this.lim.length],s=this.is(g);
        if(s<0){this.undoTo(0);return false}
        if(s>0)this.lim.push(this.trail.length);else{l=g;break}
      }
      if(!l){
        let b=-1,bi=0;for(let i=1;i<=this.n;i++)if(!this.val[i]&&this.act[i]>b){b=this.act[i];bi=i}
        if(!bi){
          this.model=this.val.slice();
          const more=lazy?lazy(x=>(x&1?-1:1)*this.model[x>>1]>0,this):[];
          this.undoTo(0);
          if(!more.length)return true;
          for(const m of more)if(typeof m==='function')m(this);else this.clause(m);
          if(this.dead)return false;
          if((effort-=5)<0)return null;
          continue;
        }
        l=bi*2+(this.phase[bi]?0:1);
      }
      this.lim.push(this.trail.length);this.set(l,null,false);
    }
  }
  has(l){return (l&1?-1:1)*this.model[l>>1]>0}
  /* Can a person work it out step by step?
     depth 0: only direct steps. depth 1: also "if this were so, a rule would break at once". */
  deduce(given,main,depth){
    this.undoTo(0);if(this.dead||this.run())return false;
    this.lim.push(this.trail.length);
    for(const g of given){const s=this.is(g);if(s<0)return false;if(!s)this.set(g,null,false)}
    if(this.run())return false;
    for(let again=true;again&&depth;){
      again=false;
      for(const m of main){
        if(this.is(m))continue;
        for(const l of [m,m^1]){
          this.lim.push(this.trail.length);this.set(l,null,false);
          const c=this.run();this.undoTo(1);
          if(c){this.set(l^1,null,false);if(this.run())return false;again=true;break}
        }
      }
    }
    return main.every(m=>this.is(m));
  }

  /* ---- checking and thinning a puzzle ----
     o.build(S) writes the rules and returns {main:[literals of the answer], g:[one guard for each clue]}.
     o.sol: true/false for each of main. o.lazy: see above.
     o.depth: how hard a step may be (see deduce). Leave it out for "any, as long as there is one answer".
     o.strict: refuse a puzzle that cannot be worked out at that depth.
     o.fixed(i): never take out clue i. o.first(i): try these clues first.
     o.ms: stop taking clues out after this time (900 by default). The puzzle still has one answer.
     o.back: put back this share of the clues that were taken out, to make it easier.
     o.effort: how long to look for another answer (see solve).
     Returns {alt} if there is more than one answer (alt is the other one, or null if the search gave up), {keep} (clues to keep) if there is one,
     or null if a strict puzzle is too hard. */
  static make(o){
    const A=new Logic(),{main,g=[]}=o.build(A);
    A.clause(main.map((m,i)=>o.sol[i]?m^1:m));
    const lazy=o.lazy&&(is=>o.lazy(is,A));
    const other=A.solve(g,lazy,o.effort||2500);
    if(other!==false)return {alt:other&&main.map(m=>A.has(m))};
    const keep=g.map(()=>true);let test=null;
    if(o.depth!=null){
      const B=new Logic(),b=o.build(B);
      if(B.deduce(b.g||[],b.main,o.depth))test=()=>B.deduce((b.g||[]).filter((_,i)=>keep[i]),b.main,o.depth);
      else if(o.strict)return null;
    }
    if(!test)test=()=>A.solve(g.map((x,i)=>keep[i]?x:x^1),lazy,200)===false;
    const out=[],end=performance.now()+(o.ms||900);
    const order=PZ.shuffle(g.map((_,i)=>i));if(o.first)order.sort((a,b)=>o.first(b)-o.first(a));
    for(const i of order){
      if(performance.now()>end)break;
      if(o.fixed&&o.fixed(i))continue;
      keep[i]=false;if(test())out.push(i);else keep[i]=true;
    }
    for(const i of out.slice(0,Math.round(out.length*(o.back||0))))keep[i]=true;
    return {keep};
  }
}
if(typeof window!=='undefined')window.Logic=Logic;
