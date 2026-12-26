// Checks the puzzle makers without a browser.
// Run from anywhere:   node tools/puzzles/check.js [folder ...] [--times=8]
// For each level it makes some puzzles. It checks that a new puzzle is not already solved,
// that the stored answer wins, and that nothing is drawn with a missing number.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.resolve(__dirname, '../..');
global.window = global;
require(root + '/shared/puzzle.js');
require(root + '/shared/logic.js');

const args = process.argv.slice(2), times = +(args.find(a => a.startsWith('--times=')) || '--times=8').slice(8);
let names = args.filter(a => !a.startsWith('--'));
if (!names.length) names = fs.readdirSync(root).filter(d => fs.existsSync(`${root}/${d}/index.html`) && fs.readFileSync(`${root}/${d}/index.html`, 'utf8').includes('shared/puzzle.js'));

let bad = 0;
const drawn = (spec, P, st, ui) => { const s = spec.draw(P, st, ui) + (spec.info ? spec.info(P, st, ui) : ''); if (/NaN|undefined/.test(s)) throw Error('bad drawing: ' + s.match(/.{0,80}(NaN|undefined).{0,20}/)[0]); };
for (const name of names) {
  try {
    const html = fs.readFileSync(`${root}/${name}/index.html`, 'utf8');
    let spec; global.Puzzle = s => spec = s;
    vm.runInThisContext(html.match(/<body>\s*<script>([\s\S]*)<\/script>/)[1], { filename: name });
    const h = spec.hero(); drawn(spec, h.P, h.st, h.ui || {});
    for (const L of spec.levels) {
      const ms = [];
      for (let k = 0; k < times; k++) {
        const t = performance.now(), m = spec.make(L); ms.push(performance.now() - t);
        const { P, st, sol } = JSON.parse(JSON.stringify(m)), ui = spec.ui ? spec.ui(P) : {};
        drawn(spec, P, st, ui);
        if (spec.won(P, st)) throw Error('a new puzzle is already solved');
        if (sol) { drawn(spec, P, sol, ui); if (!spec.won(P, sol)) throw Error('the stored answer does not win'); }
      }
      ms.sort((a, b) => a - b);
      console.log(name.padEnd(12), `${L.n} ${L.s || ''}`.padEnd(30), `usual ${ms[ms.length >> 1].toFixed(0)} ms, longest ${ms[ms.length - 1].toFixed(0)} ms`);
    }
  } catch (e) { bad++; console.log(name, 'FAILED:', e.message); }
}
process.exit(bad ? 1 : 0);
