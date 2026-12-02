// Usage: node scripts/check-maps.mjs
// BFS: checks that doors, NPCs and objects of each map are reachable from the entrance.
import fs from 'fs';
const src = fs.readFileSync(new URL('../src/game/maps.ts', import.meta.url), 'utf8');
const BLOCK = new Set('#~WHRpcmTkBFxwCPYvKXjQgVA'.split(''));
const re = /\n  (\w+): \{\n[\s\S]*?rows: \[([\s\S]*?)\],([\s\S]*?)\n  \},/g;
const starts = { riverbank: [8,18], factory: [13,16], basement: [1,2] };
let m;
while ((m = re.exec(src))) {
  const id = m[1]; const rows = [...m[2].matchAll(/^\s*'([^']*)',?/gm)].map(x => x[1]); // map rows only (comments may contain quotes)
  const marks = {}; rows.forEach((r, y) => [...r].forEach((c, x) => { if (/\d/.test(c)) marks[c] = [x, y]; }));
  const body = m[3];
  const targets = [];
  for (const t of body.matchAll(/(id: '(\w+)', )?at: (?:'(\d)'|\[(\d+), (\d+)\])/g)) {
    const p = t[3] ? marks[t[3]] : [+t[4], +t[5]]; targets.push([t[2] || 'warp', p]);
  }
  const solid = new Set(targets.filter(t => t[0] !== 'warp').map(t => t[1].join(',')));
  const gateOpen = true;
  const pass = (x, y) => { const c = rows[y]?.[x]; if (!c) return false; if (c === 'Q') return gateOpen; if (/\d/.test(c)) return !solid.has(x+','+y); return !BLOCK.has(c) && !solid.has(x+','+y); };
  const seen = new Set(); const q = [starts[id]]; seen.add(starts[id].join(','));
  while (q.length) { const [x, y] = q.shift(); const c = rows[y][x]; if ((c === 'D' || c === 'S') && !(x === starts[id][0] && y === starts[id][1])) {} for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const k = (x+dx)+','+(y+dy); if (!seen.has(k) && pass(x+dx, y+dy)) { seen.add(k); q.push([x+dx, y+dy]); } } }
  const bad = targets.filter(([name, [x, y]]) => name === 'warp' ? !seen.has(x+','+y) : ![[1,0],[-1,0],[0,1],[0,-1],[2,0],[-2,0],[0,2],[0,-2]].some(([dx,dy]) => seen.has((x+dx)+','+(y+dy))));
  console.log(id.padEnd(9), bad.length ? 'UNREACHABLE: ' + bad.map(b => b[0] + '@' + b[1]).join(' ') : 'ok');
}
