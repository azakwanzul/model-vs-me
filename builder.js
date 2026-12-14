/* Build a team: pick a 15-player squad under FPL rules and see what the model expects.
   Uses D.players (xp, xpg, pplay), D.sims (400 joint draws of next-gameweek points per player, one char each: chr(51 + points))
   and D.squads (start-from presets). The model chooses the best XI and captain unless the user picks a captain. */
const BQ = {GK: 2, DEF: 5, MID: 5, FWD: 3};
const BMIN = {GK: 1, DEF: 3, MID: 2, FWD: 1}, BMAX = {GK: 1, DEF: 5, MID: 5, FWD: 3};
const B = {squad: [], cap: null, budget: 100, q: '', pos: 'ALL', club: 'ALL', sort: 'xp'};
let PBY = null, DRAWS = {};

function bSave() { try { localStorage.setItem('mvm_build', JSON.stringify({squad: B.squad, cap: B.cap, budget: B.budget})); } catch (e) { /* private mode */ } }
function bLoad() { try { const s = JSON.parse(localStorage.getItem('mvm_build') || 'null'); if (s) Object.assign(B, s); } catch (e) { /* ignore */ } }
const draws = id => {
  if (DRAWS[id] !== undefined) return DRAWS[id];
  const s = D.sims && D.sims[id];
  return DRAWS[id] = s ? Float32Array.from(s, c => c.charCodeAt(0) - 51) : null;
};
const fxOf = (team, gw) => { const c = D.clubs.find(c => c.short === team); return c ? c.next.filter(n => n.gw === gw) : []; };
const fxTxt = (team, gw) => { const f = fxOf(team, gw); return f.length ? f.map(n => `${n.opp} (${n.home ? 'H' : 'A'})`).join(', ') : 'no match'; };

function squadCheck(sq) {
  const P = sq.map(id => PBY[id]);
  const cost = P.reduce((a, p) => a + p.price, 0);
  const cnt = {GK: 0, DEF: 0, MID: 0, FWD: 0}, club = {};
  P.forEach(p => { cnt[p.pos]++; club[p.team] = (club[p.team] || 0) + 1; });
  const issues = [];
  for (const k in BQ) if (cnt[k] !== BQ[k]) issues.push(`${cnt[k]} of ${BQ[k]} ${k}`);
  for (const t in club) if (club[t] > 3) issues.push(`${club[t]} from ${t} (max 3)`);
  if (cost > B.budget + 1e-9) issues.push(`£${(cost - B.budget).toFixed(1)}m over budget`);
  return {cost, cnt, club, issues};
}

function canAdd(p) {
  if (B.squad.includes(p.id)) return 'Already in your squad';
  const c = squadCheck(B.squad);
  if (c.cnt[p.pos] >= BQ[p.pos]) return `You already have ${BQ[p.pos]} ${p.pos}`;
  if ((c.club[p.team] || 0) >= 3) return `Already 3 players from ${p.team}`;
  if (c.cost + p.price > B.budget + 1e-9) return `£${(c.cost + p.price - B.budget).toFixed(1)}m over budget`;
  return '';
}

/* Best XI by expected points for one gameweek: try every legal formation (relaxed while the squad is incomplete). */
function bestXI(sq, xpOf) {
  const by = {GK: [], DEF: [], MID: [], FWD: []};
  sq.forEach(id => by[PBY[id].pos].push(id));
  for (const k in by) by[k].sort((a, b) => xpOf(b) - xpOf(a));
  let best = null;
  const rng = k => { const n = by[k].length, lo = Math.min(BMIN[k], n), hi = Math.min(BMAX[k], n); const r = []; for (let i = lo; i <= hi; i++) r.push(i); return r; };
  const target = Math.min(11, rng('GK').slice(-1)[0] + rng('DEF').slice(-1)[0] + rng('MID').slice(-1)[0] + rng('FWD').slice(-1)[0]);
  for (const g of rng('GK')) for (const d of rng('DEF')) for (const m of rng('MID')) for (const f of rng('FWD')) {
    if (g + d + m + f !== target) continue;
    const xi = [...by.GK.slice(0, g), ...by.DEF.slice(0, d), ...by.MID.slice(0, m), ...by.FWD.slice(0, f)];
    const s = xi.reduce((a, id) => a + xpOf(id), 0);
    if (!best || s > best.s) best = {xi, s, form: `${d}-${m}-${f}`};
  }
  if (!best) return {xi: [], bench: sq.slice(), s: 0, form: ''};
  const bench = sq.filter(id => !best.xi.includes(id));
  const bgk = bench.filter(id => PBY[id].pos === 'GK'), bout = bench.filter(id => PBY[id].pos !== 'GK').sort((a, b) => xpOf(b) - xpOf(a));
  best.bench = [...bgk, ...bout];
  return best;
}

function renderBuild() {
  PBY = Object.fromEntries(D.players.map(p => [p.id, p]));
  bLoad();
  B.squad = B.squad.filter(id => PBY[id]);
  const gw = D.next_gws[0];
  $('#bgw').textContent = gw; $('#bgw2').textContent = `${D.next_gws[0]} to ${D.next_gws[D.next_gws.length - 1]}`;
  const presets = Object.keys(D.squads || {});
  $('#bstart').innerHTML = presets.map(k => `<button data-k="${k}">${k}</button>`).join('') + '<button data-k="">Empty</button>';
  $('#bstart').onclick = e => {
    const k = e.target.dataset && e.target.dataset.k; if (k === undefined) return;
    B.squad = k ? D.squads[k].filter(id => PBY[id]) : []; B.cap = null;
    // a real squad's value rises with prices: allow at least its current value (FPL budgets use selling prices plus the bank)
    const cost = squadCheck(B.squad).cost;
    B.budget = Math.max(100, Math.ceil(cost * 10 - 1e-6) / 10); $('#bbudget').value = B.budget.toFixed(1);
    bSave(); drawBuild();
  };
  const clubs = [...new Set(D.players.map(p => p.team))].sort();
  $('#bclub').innerHTML = '<option value="ALL">All clubs</option>' + clubs.map(c => `<option>${c}</option>`).join('');
  $('#bbudget').value = B.budget.toFixed(1);
  $('#bbudget').oninput = e => { const v = parseFloat(e.target.value); if (v > 0) { B.budget = v; bSave(); drawBuild(); } };
  $('#bq').oninput = e => { B.q = e.target.value; drawPicker(); };
  $('#bpos').onchange = e => { B.pos = e.target.value; drawPicker(); };
  $('#bclub').onchange = e => { B.club = e.target.value; drawPicker(); };
  $('#bsort').onchange = e => { B.sort = e.target.value; drawPicker(); };
  $('#bpitch').onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    const id = +t.dataset.id;
    if (t.dataset.act === 'rm') { B.squad = B.squad.filter(x => x !== id); if (B.cap === id) B.cap = null; }
    else if (t.dataset.act === 'cap') B.cap = B.cap === id ? null : id;
    else if (t.dataset.act === 'slot') { B.pos = t.dataset.pos; $('#bpos').value = B.pos; drawPicker(); $('#bq').focus(); return; }
    bSave(); drawBuild();
  };
  $('#blist').onclick = e => {
    const t = e.target.closest('button[data-add]'); if (!t) return;
    B.squad.push(+t.dataset.add); bSave(); drawBuild();
  };
  drawBuild();
}

function drawBuild() { drawPitch(); drawPicker(); drawResult(); }

function drawPitch() {
  const gw = D.next_gws[0], c = squadCheck(B.squad);
  const {xi} = bestXI(B.squad, id => PBY[id].xp);
  const cap = B.cap && xi.includes(B.cap) ? B.cap : xi.slice().sort((a, b) => PBY[b].xp - PBY[a].xp)[0];
  let h = '';
  for (const pos of ['GK', 'DEF', 'MID', 'FWD']) {
    const ids = B.squad.filter(id => PBY[id].pos === pos);
    h += `<div class="brow">`;
    ids.forEach(id => {
      const p = PBY[id], on = xi.includes(id), warn = p.status !== 'a' || p.pplay < 0.75;
      h += `<div class="bcard${on ? '' : ' bench'}" style="border-top-color:${POSC[pos]}">
        <b>${p.name}${id === cap ? ' <span class="cbadge">C</span>' : ''}</b>
        <span>${p.team} · £${p.price.toFixed(1)}</span>
        <span>${fxTxt(p.team, gw)}</span>
        <span class="bxp">${p.xp.toFixed(1)} pts${warn ? ` <em title="Chance of playing ${Math.round(100 * p.pplay)}%">⚠ ${Math.round(100 * p.pplay)}%</em>` : ''}</span>
        <div class="bact"><button data-act="cap" data-id="${id}" aria-pressed="${B.cap === id}" aria-label="Make ${p.name} captain">C</button><button data-act="rm" data-id="${id}" aria-label="Remove ${p.name}">✕</button></div>
      </div>`;
    });
    for (let i = ids.length; i < BQ[pos]; i++) h += `<button class="bcard empty" data-act="slot" data-pos="${pos}">+ ${pos}</button>`;
    h += '</div>';
  }
  $('#bpitch').innerHTML = h;
  const left = B.budget - c.cost;
  $('#bstatus').innerHTML = `<div class="stat"><span>Players</span><b>${B.squad.length} / 15</b></div>
    <div class="stat"><span>Cost</span><b>£${c.cost.toFixed(1)}m</b></div>
    <div class="stat"><span>Money left</span><b class="${left < 0 ? 'neg' : ''}">£${left.toFixed(1)}m</b></div>` +
    (c.issues.length && B.squad.length ? `<p class="note">Still needed: ${c.issues.join(', ')}.</p>` : B.squad.length === 15 ? '<p class="note ok">Legal squad.</p>' : '');
}

function drawPicker() {
  const q = B.q.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const key = {xp: p => p.xp, xp3: p => p.xp3, price: p => p.price, value: p => p.xp / p.price, own: p => p.own}[B.sort];
  const rows = D.players.filter(p => (B.pos === 'ALL' || p.pos === B.pos) && (B.club === 'ALL' || p.team === B.club) &&
    (!q || p.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q))).sort((a, b) => key(b) - key(a)).slice(0, 40);
  const gws = D.next_gws;
  let h = `<thead><tr><th class="l">Player</th><th>Pos</th><th>Price</th><th>Next</th>${gws.map(g => `<th>GW${g}</th>`).join('')}<th>Plays</th><th></th></tr></thead><tbody>`;
  rows.forEach(p => {
    const why = canAdd(p);
    h += `<tr><td class="l">${p.name} <span class="mute">${p.team}</span></td><td>${p.pos}</td><td>£${p.price.toFixed(1)}</td><td>${fxTxt(p.team, gws[0])}</td>
      ${(p.xpg || [p.xp]).map(v => `<td>${(+v).toFixed(1)}</td>`).join('')}<td>${Math.round(100 * p.pplay)}%</td>
      <td><button data-add="${p.id}" ${why ? `disabled title="${why}"` : ''} aria-label="Add ${p.name}">Add</button></td></tr>`;
  });
  $('#blist').innerHTML = h + '</tbody>';
}

function drawResult() {
  const gws = D.next_gws, gw = gws[0];
  if (!B.squad.length) { $('#bres').innerHTML = '<p class="mute">Pick players, or start from one of the teams above, to see the forecast.</p>'; $('#bhist').innerHTML = ''; $('#bxi').innerHTML = ''; return; }
  const r = bestXI(B.squad, id => PBY[id].xp);
  const sorted = r.xi.slice().sort((a, b) => PBY[b].xp - PBY[a].xp);
  const cap = B.cap && r.xi.includes(B.cap) ? B.cap : sorted[0];
  const vice = sorted.find(id => id !== cap);
  const exp = r.s + (cap ? PBY[cap].xp : 0);
  // simulated totals (same draw index across players = same simulated matches)
  let tot = null;
  [...r.xi, cap].forEach(id => { const d = draws(id); if (!d) return; if (!tot) tot = new Float32Array(d.length); for (let i = 0; i < d.length; i++) tot[i] += d[i]; });
  const s = tot ? Array.from(tot).sort((a, b) => a - b) : [];
  const q = f => s.length ? s[Math.min(s.length - 1, Math.floor(f * s.length))] : 0;
  const avg = D.avg.reduce((a, b) => a + b, 0) / D.avg.length;
  const pAvg = s.length ? s.filter(v => v > avg).length / s.length : null;
  const p60 = s.length ? s.filter(v => v >= 60).length / s.length : null;
  // next three gameweeks: re-pick the XI and captain each week
  let three = 0;
  gws.forEach((g, j) => { const xpj = id => +((PBY[id].xpg || [])[j] || 0); const w = bestXI(B.squad, xpj); three += w.s + Math.max(0, ...w.xi.map(xpj)); });
  const full = B.squad.length === 15;
  $('#bres').innerHTML = `<div class="kpis bk">
    <div class="kpi"><div class="v">${exp.toFixed(1)}</div><div class="l">Expected points, GW${gw}${full ? '' : ' (partial squad)'}</div></div>
    <div class="kpi"><div class="v">${q(0.1).toFixed(0)}–${q(0.9).toFixed(0)}</div><div class="l">80% range (model simulation)</div></div>
    <div class="kpi"><div class="v">${pAvg == null ? '–' : Math.round(100 * pAvg) + '%'}</div><div class="l">Chance to beat a typical average week (${avg.toFixed(0)})</div></div>
    <div class="kpi"><div class="v">${three.toFixed(0)}</div><div class="l">Expected over GW${gws[0]}–${gws[gws.length - 1]}, best XI each week</div></div>
  </div>
  <p class="note">Formation ${r.form}. Captain ${cap ? PBY[cap].name : '–'}${B.cap && B.cap === cap ? ' (your choice)' : ' (model choice)'}, vice ${vice ? PBY[vice].name : '–'}. Chance of 60+: ${p60 == null ? '–' : Math.round(100 * p60) + '%'}.
  The range assumes no autosubs and does not include transfer costs.</p>`;
  // histogram
  if (s.length) {
    const W = Math.min(640, $('#bres').clientWidth || 640), H = 170, p = {l: 36, r: 12, t: 12, b: 30};
    const lo = Math.floor(s[0] / 5) * 5, hi = Math.ceil(s[s.length - 1] / 5) * 5 + 5, bins = [];
    for (let x = lo; x < hi; x += 5) bins.push({x, n: s.filter(v => v >= x && v < x + 5).length});
    const mx = Math.max(...bins.map(b => b.n)), xs = v => p.l + (v - lo) / (hi - lo) * (W - p.l - p.r), ys = n => H - p.b - n / mx * (H - p.t - p.b);
    let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Distribution of simulated points">`;
    bins.forEach(b => { const x0 = xs(b.x) + 1, x1 = xs(b.x + 5) - 1; svg += `<rect x="${x0}" y="${ys(b.n)}" width="${Math.max(1, x1 - x0)}" height="${H - p.b - ys(b.n)}" rx="2" fill="${col('--acc')}" opacity="${b.x + 5 <= avg ? 0.45 : 0.9}" data-i="${bins.indexOf(b)}"/>`; });
    svg += `<line x1="${xs(avg)}" x2="${xs(avg)}" y1="${p.t}" y2="${H - p.b}" stroke="${col('--ink')}" stroke-dasharray="3 3"/><text x="${xs(avg) + 4}" y="${p.t + 10}" font-size="12" fill="${col('--ink')}" stroke="${col('--bg')}" stroke-width="3" paint-order="stroke">typical average ${avg.toFixed(0)}</text>`;
    for (let x = lo; x <= hi; x += 10) svg += `<text x="${xs(x)}" y="${H - 10}" font-size="11" text-anchor="middle" fill="${col('--ink3')}">${x}</text>`;
    svg += `<line x1="${p.l}" x2="${W - p.r}" y1="${H - p.b}" y2="${H - p.b}" stroke="${col('--rule')}"/></svg>`;
    $('#bhist').innerHTML = svg;
    bindHover($('#bhist'), i => `${bins[i].x} to ${bins[i].x + 4} points: <b>${Math.round(100 * bins[i].n / s.length)}%</b> of simulations`);
  }
  // XI table
  const row = (id, tag) => { const p = PBY[id]; return `<tr><td class="l">${p.name}${id === cap ? ' (C)' : id === vice ? ' (V)' : ''}</td><td>${tag}</td><td>${p.pos}</td><td>${fxTxt(p.team, gw)}</td>${gws.map((g, j) => `<td>${(+((p.xpg || [])[j] || 0)).toFixed(1)}</td>`).join('')}<td>${Math.round(100 * p.pplay)}%</td></tr>`; };
  $('#bxi').innerHTML = `<thead><tr><th class="l">Player</th><th>Role</th><th>Pos</th><th>Fixture</th>${gws.map(g => `<th>xP GW${g}</th>`).join('')}<th>Plays</th></tr></thead><tbody>` +
    r.xi.map(id => row(id, 'Starts')).join('') + r.bench.map((id, i) => row(id, `Bench ${i + 1}`)).join('') + '</tbody>';
}

RENDER.build = renderBuild;
