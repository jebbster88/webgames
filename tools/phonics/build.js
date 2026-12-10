// Rebuild the Chase the Face word list from the reference (ref.json, made by refs.py).
// Reads the rules from ../../chase-the-face/index.html, scores them, and writes
// PHON_FIX (words the rules get wrong) and PHON_TRICKY (no sound buttons) back into the page.
//   node build.js          score and rewrite the word list
//   node build.js 40       also list the first 40 words the rules get wrong
const fs=require('fs'),path=require('path');
const PAGE=path.join(__dirname,'../../chase-the-face/index.html');
const html=fs.readFileSync(PAGE,'utf8');
const A='/* ---- sound buttons (phonics) ----',B='/* Word list from';
eval(html.slice(html.indexOf(A),html.indexOf(B)).replace(/^const /gm,'var ').replace(/^function (\w+)/gm,'var $1=function'));
const {words,ref}=JSON.parse(fs.readFileSync(path.join(__dirname,'ref.json'),'utf8'));
const EXTRA_TRICKY='said says was the of what any many again who whole does pretty busy once friend friends'.split(' ');
const fmt=(w,s,p)=>{const parts=s.map(([a,b])=>w.slice(a,b));for(const [x,y] of p){parts[x]+='*';parts[y]+='*'}return parts.join('-')};
const enc=(w,r)=>{const parts=r.s.map(([a,b])=>w.slice(a,b));for(const [x,y] of r.p){parts[x]=parts[x].toUpperCase();parts[y]=parts[y].toUpperCase()}return parts.join('.')};
const fix=[],tricky=new Set(EXTRA_TRICKY),bad=[];let ok=0,tot=0,ok2=0,tot2=0;
words.forEach((w,i)=>{
  const r=ref[w];
  if(!/[aeiouy]/.test(w)||w.length<2)return;
  if(!r){tricky.add(w);return}
  if(EXTRA_TRICKY.includes(w))return;
  const m=seg(w.toUpperCase()),good=fmt(w,m.g,m.sp)===fmt(w,r.s,r.p);
  tot++;if(i<2000)tot2++;if(good){ok++;if(i<2000)ok2++}else{fix.push(enc(w,r));bad.push([i,w,fmt(w,m.g,m.sp),fmt(w,r.s,r.p)])}
});
console.log(`rules alone: ${(100*ok/tot).toFixed(1)}% of ${tot} words, ${(100*ok2/tot2).toFixed(1)}% of the top 2000`);
for(const [i,w,m,t] of bad.slice(0,+(process.argv[2]||0)))console.log(String(i).padStart(5),w.padEnd(14),'rules:',m.padEnd(22),'reference:',t);
const data=`const PHON_FIX='${fix.join(' ')}';\nconst PHON_TRICKY='${[...tricky].join(' ')}';\n`;
const out=html.replace(/const PHON_FIX='[^']*';\nconst PHON_TRICKY='[^']*';\n/,()=>data);
if(out===html&&!html.includes(data))throw new Error('word list markers not found in the page');
fs.writeFileSync(PAGE,out);
console.log(`wrote ${fix.length} corrections and ${tricky.size} tricky words (${(data.length/1024).toFixed(1)} KB)`);
