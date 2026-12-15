/* Model vs Me: one-page portfolio app. Plain JS, SVG charts, no libraries. */
const $ = s => document.querySelector(s);
const css = getComputedStyle(document.documentElement), col = v => css.getPropertyValue(v).trim();
const POSC = {GK: col('--gk'), DEF: col('--def'), MID: col('--mid'), FWD: col('--fwd')};
const sign = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v);
const r1 = v => (Math.round(v * 10) / 10).toFixed(1), r2 = v => (Math.round(v * 100) / 100).toFixed(2);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const tip = $('#tip');
function showTip(e, html) { tip.innerHTML = html; tip.style.opacity = 1; const w = tip.offsetWidth; let x = e.clientX + 14; if (x + w > innerWidth - 8) x = e.clientX - w - 14; tip.style.left = x + 'px'; tip.style.top = (e.clientY + 14) + 'px'; }
const hideTip = () => tip.style.opacity = 0;
const posBadge = p => `<span class="posb" style="background:${POSC[p]}${p === 'GK' ? ';color:#141413' : ''}">${p}</span>`;
const width = el => Math.max(280, el.clientWidth || 600);

let D = null; const drawn = {};

/* ---------- derived player fields ---------- */
function prep(p) {
  const m = Math.max(p.min, 1) / 90;
  Object.assign(p, {xgi: +(p.xg + p.xa).toFixed(2), xg90: p.xg / m, xa90: p.xa / m, xgi90: (p.xg + p.xa) / m, pts90: p.pts / m,
    bonus90: p.bonus / m, dc90: p.dc / m, cs90: p.cs / m, saves90: p.saves / m, xgc90: p.xgc / m, thr90: p.thr / m, cre90: p.cre / m,
    ppm: p.pts / p.price, share: p.min / (D.last_gw * 90)});
  const sm = D.sims && D.sims[p.id];
  if (sm) { const v = Array.from(sm, c => c.charCodeAt(0) - 51).sort((a, b) => a - b); p.lo = v[Math.floor(v.length * .1)]; p.hi = v[Math.floor(v.length * .9)]; p.rng = p.hi; }
}

/* ---------- routing ---------- */
const PAGES = ['overview', 'math', 'fpl', 'build', 'players', 'clubs', 'regressions', 'model'];
const MOVED = {phd: 'math', graphs: 'players', radar: 'players', data: 'model', profile: 'overview'}; // old links still work
const RENDER = {overview: renderOverview, fpl: renderFPL, players: renderPlayers, clubs: renderClubs, regressions: renderReg, model: renderModel};
function route() {
  const want = MOVED[location.hash.slice(1)] || location.hash.slice(1), id = PAGES.includes(want) ? want : 'overview';
  document.querySelectorAll('.page').forEach(s => s.classList.toggle('on', s.id === id));
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('nav').classList.remove('open'); $('.menu').setAttribute('aria-expanded', 'false');
  if (D && RENDER[id] && !drawn[id]) { RENDER[id](); drawn[id] = true; }
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
$('.menu').onclick = () => { const o = $('nav').classList.toggle('open'); $('.menu').setAttribute('aria-expanded', o); };
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { for (const k in drawn) delete drawn[k]; route(); }, 200); });

/* ---------- small SVG helpers ---------- */
const scale = (d0, d1, r0, r1_) => v => r0 + (v - d0) * (r1_ - r0) / ((d1 - d0) || 1);
function niceTicks(lo, hi, n = 5) {
  const step0 = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(step0)), err = step0 / mag;
  const step = (err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1) * mag;
  const out = [], end = Math.ceil(hi / step - 1e-9) * step; for (let v = Math.floor(lo / step) * step; v <= end + 1e-9; v += step) out.push(+v.toFixed(10)); return out;
}
const fmtTick = v => Math.abs(v) >= 100 || Number.isInteger(v) ? String(Math.round(v)) : (Math.abs(v) < 1 ? r2(v) : r1(v));
function axes(W, H, p, xs, ys, xt, yt, xl, yl) {
  let s = '';
  yt.forEach(t => s += `<line x1="${p.l}" x2="${W - p.r}" y1="${ys(t)}" y2="${ys(t)}" stroke="${col('--rule')}"/><text x="${p.l - 8}" y="${ys(t) + 4}" font-size="11" text-anchor="end" fill="${col('--ink3')}">${fmtTick(t)}</text>`);
  xt.forEach(t => s += `<text x="${xs(t)}" y="${H - p.b + 18}" font-size="11" text-anchor="middle" fill="${col('--ink3')}">${fmtTick(t)}</text>`);
  s += `<line x1="${p.l}" x2="${W - p.r}" y1="${H - p.b}" y2="${H - p.b}" stroke="${col('--ink3')}"/>`;
  if (xl) s += `<text x="${(p.l + W - p.r) / 2}" y="${H - 4}" font-size="12" text-anchor="middle" fill="${col('--ink2')}">${xl}</text>`;
  if (yl) s += `<text transform="translate(12 ${(p.t + H - p.b) / 2}) rotate(-90)" font-size="12" text-anchor="middle" fill="${col('--ink2')}">${yl}</text>`;
  return s;
}
function bindHover(root, getHtml) {
  root.querySelectorAll('[data-i]').forEach(n => { n.addEventListener('mousemove', e => showTip(e, getHtml(+n.dataset.i))); n.addEventListener('mouseleave', hideTip); });
}

/* ---------- OVERVIEW ---------- */
let T = {}, NAMES = [];
const cum = n => T[n].w.reduce((a, v) => (a.push((a.at(-1) || 0) + v), a), []);
const tot = n => T[n].w.reduce((a, b) => a + b, 0);
let raceMode = 'gap';
function renderOverview() {
  if (typeof renderStory === 'function') renderStory();
  const lead = tot('ClaudePro') - tot('My team'); // the headline follows the season score
  $('#verdict').textContent = lead < 0 ? "It's losing." : lead > 0 ? "It's winning." : "It's level.";
  $('#whyh').textContent = lead < 0 ? 'Why is the model losing?' : lead > 0 ? 'Why is the model winning?' : 'Where do the points come from?';
  document.querySelectorAll('#overview .toggle[aria-label="Chart view"] button').forEach(b => b.onclick = () => {
    raceMode = b.dataset.m; document.querySelectorAll('#overview .toggle[aria-label="Chart view"] button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawRace();
  });
  drawRace();
  document.querySelectorAll('#overview .toggle[aria-label="Breakdown period"] button').forEach(b => b.onclick = () => {
    document.querySelectorAll('#overview .toggle[aria-label="Breakdown period"] button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawWaterfall(b.dataset.p);
  });
  drawWaterfall('all');
  if (typeof mathTeaser === 'function') mathTeaser();
}
const topPct = (k, i) => { const r = D.league[k] && D.league[k][i]; return r && r.rank ? 100 * r.rank / D.total_players : null; };
const fmtTop = v => v == null ? '–' : v < 1 ? `top ${v.toFixed(2)}%` : v < 10 ? `top ${v.toFixed(1)}%` : `top ${Math.round(v)}%`;
const cumAvg = () => D.avg.reduce((a, v) => (a.push((a.at(-1) || 0) + v), a), []);
function drawRace() {
  const el = $('#race'), W = width(el), H = Math.max(260, Math.min(360, W * .42)), p = {l: 46, r: 118, t: 14, b: 28};
  const L = cum('My team'), n = L.length, A = cumAvg(), rank = raceMode === 'rank';
  const series = rank ? [['My team', '', 2], ['ClaudePro', '', 3]] : raceMode === 'gap' ? [['NoLimit', '8 3 2 3', 2], ['FreeHitter', '5 5', 2], ['My team', '', 2], ['ClaudePro', '', 3]] : [['FPL average', '1 4', 1.6], ['NoLimit', '8 3 2 3', 2], ['FreeHitter', '5 5', 2], ['My team', '', 2], ['ClaudePro', '', 3]];
  const vals = k => rank ? D.league[k].map((_, i) => topPct(k, i)) : k === 'FPL average' ? (raceMode === 'gap' ? A.map((v, i) => v - L[i]) : D.avg) : raceMode === 'gap' ? cum(k).map((v, i) => v - L[i]) : T[k].w;
  const colr = k => k === 'FPL average' ? col('--ink3') : col(T[k].c);
  const all = series.flatMap(([k]) => vals(k)).filter(v => v != null);
  let ys, yt, tickLab;
  if (rank) {
    const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100], lo = [...STEPS].reverse().find(t => t <= Math.min(...all)) || 0.1;
    yt = STEPS.filter(t => t >= lo); const L0 = Math.log10(lo), L1 = 2;
    ys = v => p.t + (Math.log10(v) - L0) / (L1 - L0) * (H - p.b - p.t); tickLab = t => `top ${t}%`;
  } else {
    const lo = Math.min(...all, 0), hi = Math.max(...all);
    yt = niceTicks(raceMode === 'gap' ? lo : 20, hi + 5, 5); ys = scale(yt[0], yt.at(-1), H - p.b, p.t); tickLab = t => raceMode === 'gap' ? sign(t) : t;
  }
  const xs = i => p.l + i * (W - p.l - p.r) / (n - 1);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${rank ? 'Weekly rank percentile' : raceMode === 'gap' ? 'Running points gap to My team' : 'Points each gameweek'}">`;
  yt.forEach(t => s += `<line x1="${p.l}" x2="${W - p.r}" y1="${ys(t)}" y2="${ys(t)}" stroke="${(t === 0 && raceMode === 'gap') || (rank && (t === 1 || t === 10)) ? col('--ink3') : col('--rule')}" ${rank && (t === 1 || t === 10) ? 'stroke-dasharray="3 3"' : ''}/><text x="${p.l - 8}" y="${ys(t) + 4}" font-size="11" text-anchor="end" fill="${col('--ink3')}">${tickLab(t)}</text>`);
  for (let i = 0; i < n; i++) if (i % 2 === 0 || i === n - 1) s += `<text x="${xs(i)}" y="${H - 8}" font-size="11" text-anchor="middle" fill="${col('--ink3')}">GW${i + 1}</text>`;
  const ends = [];
  series.forEach(([k, dash, w]) => {
    const v = vals(k), c = colr(k); let seg = [];
    const flush = () => { if (seg.length > 1) s += `<polyline fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${dash ? `stroke-dasharray="${dash}"` : ''} points="${seg.join(' ')}"/>`; else if (seg.length === 1) s += `<circle cx="${seg[0].split(',')[0]}" cy="${seg[0].split(',')[1]}" r="3" fill="${c}"/>`; seg = []; };
    v.forEach((d, i) => d == null ? flush() : seg.push(xs(i) + ',' + ys(d))); flush();
    const last = v.at(-1); if (last != null) ends.push({k, y: ys(last), v: last, c});
  });
  ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  ends.forEach(e => s += `<text x="${W - p.r + 8}" y="${e.y + 4}" font-size="12" fill="${col('--ink2')}"><tspan fill="${e.c}">${e.k === 'FPL average' ? '○' : '●'}</tspan> ${e.k === 'My team' ? 'Me' : e.k === 'FPL average' ? 'FPL average' : e.k} ${rank ? fmtTop(e.v).replace('top ', '') : raceMode === 'gap' ? sign(e.v) : e.v}</text>`);
  s += `<line id="xh" y1="${p.t}" y2="${H - p.b}" stroke="${col('--ink3')}" opacity="0"/>`;
  s += `<rect x="${p.l}" y="${p.t}" width="${W - p.l - p.r}" height="${H - p.t - p.b}" fill="transparent" id="hit"/></svg>`;
  el.innerHTML = s;
  $('#avglegend').hidden = raceMode !== 'week';
  $('#racenote').textContent = rank ? `Share of all ${(D.total_players / 1e6).toFixed(1)} million managers who scored at least as well that week; lower is better. ClaudePro has no official rank before GW9, and FreeHitter and NoLimit are imaginary, so they do not appear for those weeks. Dashed lines mark the top 10% and top 1%.`
    : raceMode === 'gap' ? `ClaudePro's GW1 to 8 replay what the model would have picked, using only what was known before each deadline. The average FPL manager is ${Math.round(tot('My team') - D.avg.reduce((a, b) => a + b, 0))} points behind my team, off this scale: switch to Points each week to see the average.`
    : 'ClaudePro\'s GW1 to 8 replay what the model would have picked, using only what was known before each deadline. The dotted line is the average score of all FPL managers that week.';
  const hit = el.querySelector('#hit'), xh = el.querySelector('#xh');
  hit.addEventListener('mousemove', e => {
    const b = hit.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round((e.clientX - b.left) / b.width * (n - 1))));
    xh.setAttribute('x1', xs(i)); xh.setAttribute('x2', xs(i)); xh.setAttribute('opacity', 1);
    showTip(e, `<b>GW${i + 1}</b>${i < 8 ? ' · ClaudePro replayed' : ''}<br>` + ['ClaudePro', 'My team', 'FreeHitter', 'NoLimit'].map(k => `${k}: ${T[k].w[i]} pts${topPct(k, i) != null ? ` · ${fmtTop(topPct(k, i))}` : ''}${raceMode === 'gap' && k !== 'My team' ? ` (${sign(cum(k)[i] - L[i])} total)` : ''}`).join('<br>') + `<br>FPL average: ${D.avg[i]} pts`);
  });
  hit.addEventListener('mouseleave', () => { xh.setAttribute('opacity', 0); hideTip(); });
}

const PARTS = [['picks', 'Picks'], ['luck', 'Luck'], ['captain', 'Captaincy'], ['chips', 'Chips'], ['hits', 'Hits']];
function sumParts(name, live) { const o = {}; PARTS.forEach(([k]) => o[k] = D.league[name].filter(r => !live || r.gw >= 9).reduce((a, r) => a + r[k], 0)); return o; }
function drawWaterfall(period) {
  const live = period === 'live', a = sumParts('My team', live), b = sumParts('ClaudePro', live);
  const ta = PARTS.reduce((s, [k]) => s + a[k], 0), tb = PARTS.reduce((s, [k]) => s + b[k], 0);
  const steps = [{l: 'My team (me)', v: ta, abs: true}, ...PARTS.map(([k, l]) => ({l, v: b[k] - a[k]})), {l: 'ClaudePro (model)', v: tb, abs: true}];
  let run = 0; steps.forEach(s => { if (s.abs) { s.from = 0; s.to = s.v; run = s.v; } else { s.from = run; s.to = run + s.v; run += s.v; } });
  const el = $('#waterfall'), W = width(el), H = 300, p = {l: 44, r: 10, t: 16, b: 46};
  const lo = Math.min(...steps.flatMap(s => s.abs ? [s.to] : [s.from, s.to])), hi = Math.max(...steps.flatMap(s => [s.from, s.to]));
  const yt = niceTicks(lo - (hi - lo) * .35, hi + (hi - lo) * .12), ys = scale(yt[0], yt.at(-1), H - p.b, p.t), bw = (W - p.l - p.r) / steps.length;
  steps.forEach(s => { if (s.abs) s.from = yt[0]; });
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Points gap broken into picks, luck, captaincy, chips and hits">`;
  yt.forEach(t => s += `<line x1="${p.l}" x2="${W - p.r}" y1="${ys(t)}" y2="${ys(t)}" stroke="${col('--rule')}"/><text x="${p.l - 8}" y="${ys(t) + 4}" font-size="11" text-anchor="end" fill="${col('--ink3')}">${t}</text>`);
  steps.forEach((st, i) => {
    const x = p.l + i * bw + bw * .18, w = bw * .64, y0 = ys(Math.max(st.from, st.to)), h = Math.max(2, Math.abs(ys(st.from) - ys(st.to)));
    const c = st.abs ? (i === 0 ? col('--ink') : col('--cp')) : st.v >= 0 ? col('--cp') : col('--loss');
    s += `<g data-i="${i}"><rect x="${p.l + i * bw}" y="${p.t}" width="${bw}" height="${H - p.t - p.b}" fill="transparent"/><rect x="${x}" y="${y0}" width="${w}" height="${h}" rx="3" fill="${c}" ${st.abs ? '' : 'fill-opacity=".85"'}/>
      <text x="${x + w / 2}" y="${y0 - 6}" font-size="12" text-anchor="middle" fill="${col('--ink')}">${st.abs ? Math.round(st.v) : sign(Math.round(st.v))}</text>
      <text x="${x + w / 2}" y="${H - p.b + 16}" font-size="11.5" text-anchor="middle" fill="${col('--ink2')}">${st.l.split(' (')[0]}</text>${st.abs ? `<text x="${x + w / 2}" y="${H - p.b + 30}" font-size="11" text-anchor="middle" fill="${col('--ink3')}">(${st.l.split(' (')[1]}</text>` : ''}
      ${i < steps.length - 1 ? `<line x1="${x + w}" x2="${p.l + (i + 1) * bw + bw * .18}" y1="${ys(st.to)}" y2="${ys(st.to)}" stroke="${col('--ink3')}" stroke-dasharray="2 2"/>` : ''}</g>`;
  });
  el.innerHTML = s + '</svg>';
  bindHover(el, i => { const st = steps[i]; if (st.abs) return `<b>${st.l}</b><br>${Math.round(st.v)} points`; const k = PARTS[i - 1][0];
    return `<b>${st.l}</b><br>Model: ${r1(b[k])}<br>Me: ${r1(a[k])}<br>Difference: ${sign(+r1(st.v))}`; });
  const d = Object.fromEntries(PARTS.map(([k]) => [k, b[k] - a[k]]));
  const word = v => sign(Math.round(v));
  $('#wfnote').innerHTML = `<div class="stat"><span>Picks</span><b>${word(d.picks)}</b></div><div class="stat"><span>Luck</span><b>${word(d.luck)}</b></div><div class="stat"><span>Captaincy</span><b>${word(d.captain)}</b></div><div class="stat"><span>Chips</span><b>${word(d.chips)}</b></div><div class="stat"><span>Hits</span><b>${word(d.hits)}</b></div>
   <div class="verdict no">${d.picks < 0 ? `My players earned more deserved points (${word(-d.picks)}) and ${d.luck < 0 ? `ran hotter than their chances (${word(-d.luck)})` : 'the model got the luck'}.` : `The model's players earned more deserved points (${word(d.picks)}).`} The model ${d.hits > 0 ? `gains ${Math.round(d.hits)} by taking fewer hits` : 'takes more hits'}${d.captain > 0 ? ` and ${Math.round(d.captain)} on captaincy` : ''}.${live ? '' : ' ClaudePro\'s GW1 to 8 replay uses free transfers only, so its early hit count is zero by design.'}</div>
   <p class="note">The axis is cut to show the gap, so the two end bars do not start at zero. Luck comes from a match simulator: each fixture is replayed from both teams' chances, with goals, assists, clean sheets, goals conceded and bonus redrawn together. Saves, defensive contributions and cards count as picks. The captain's extra points sit in Captaincy.</p>`;
}

/* ---------- FPL ---------- */
function renderFPL() {
  const n = T.ClaudePro.w.length, totals = NAMES.map(k => ({k, t: tot(k)})).sort((a, b) => b.t - a.t);
  const won = Object.fromEntries(NAMES.map(k => [k, 0]));
  for (let i = 0; i < n; i++) { const m = Math.max(...NAMES.map(k => T[k].w[i])); NAMES.forEach(k => T[k].w[i] === m && won[k]++); }
  const avgTot = D.avg.reduce((x, y) => x + y, 0), med = a => { const v = a.filter(x => x != null).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
  const ovr = k => { const r = D.league[k] && D.league[k].at(-1); return k === 'My team' && r && r.orank ? 100 * r.orank / D.total_players : null; };
  $('#league').innerHTML = `<thead><tr><th>#</th><th class="l">Team</th><th class="l">Who picks</th><th>Total</th><th>Per week</th><th>vs FPL avg</th><th>Weeks top</th><th>Typical week</th><th>Overall</th><th>Gap</th></tr></thead><tbody>` +
    totals.map((r, i) => `<tr class="${r.k === 'ClaudePro' ? 'me' : ''}"><td>${i + 1}</td><td class="l"><i class="dot" style="background:${col(T[r.k].c)}"></i>${r.k}</td><td class="l">${T[r.k].who}${T[r.k].note ? ` <span style="color:var(--ink3)">(${T[r.k].note})</span>` : ''}</td><td>${r.t}</td><td>${r1(r.t / n)}</td><td>${sign(+r1((r.t - avgTot) / n))}</td><td>${won[r.k]}</td>
      <td>${fmtTop(med(T[r.k].w.map((_, j) => topPct(r.k, j))))}</td><td>${fmtTop(ovr(r.k))}</td><td>${i ? sign(r.t - totals[0].t) : ''}</td></tr>`).join('') +
    `<tr style="color:var(--ink2)"><td></td><td class="l"><i class="dot" style="background:${col('--ink3')}"></i>FPL average</td><td class="l">All ${(D.total_players / 1e6).toFixed(1)}m managers</td><td>${avgTot}</td><td>${r1(avgTot / n)}</td><td>0.0</td><td></td><td>top 50%</td><td></td><td>${sign(avgTot - totals[0].t)}</td></tr></tbody>`;
  const sw = D.league.ClaudePro.filter(r => r.entered != null).map(r => `GW${r.gw}: the model's line-up scored ${r.total}, the team entered scored ${r.entered}.`);
  $('#swapnote').textContent = sw.length ? `ClaudePro is scored on the line-up the model logged before the deadline. A different one was entered by mistake in ${sw.join(' ')}` : '';
  const wk = mode => {
    let h = '<thead><tr><th>Team</th>' + T.ClaudePro.w.map((_, i) => `<th>GW${i + 1}</th>`).join('') + '</tr></thead><tbody>';
    NAMES.filter(k => mode !== 'top' || !['FreeHitter', 'NoLimit'].includes(k)).forEach(k => { h += `<tr><td>${k}</td>` + T[k].w.map((v, i) => {
      if (mode === 'top') { const t = topPct(k, i); return `<td style="${t != null && t <= 10 ? 'font-weight:600;color:var(--acc)' : ''}">${t == null ? '–' : t < 10 ? t.toFixed(1) : Math.round(t)}</td>`; }
      const m = Math.max(...NAMES.map(q => T[q].w[i])); return `<td style="${v === m ? 'font-weight:600;color:var(--acc)' : v < D.avg[i] ? 'color:var(--loss)' : ''}">${v}</td>`; }).join('') + '</tr>'; });
    if (mode !== 'top') h += `<tr style="color:var(--ink2)"><td>FPL average</td>${D.avg.map(v => `<td>${v}</td>`).join('')}</tr>`;
    $('#weekly').innerHTML = h + '</tbody>';
    $('#weeknote').textContent = mode === 'top' ? 'Weekly rank as top X% of all managers (lower is better). Green: inside the top 10%. A dash means no official rank: ClaudePro did not exist before GW9, and FreeHitter and NoLimit are imaginary so they have none.'
      : 'Green: best team that week. Red: below the FPL average that week.';
  };
  document.querySelectorAll('#wkmode button').forEach(b => b.onclick = () => { document.querySelectorAll('#wkmode button').forEach(x => x.setAttribute('aria-pressed', x === b)); wk(b.dataset.w); });
  wk('pts');
  const lv = D.live && D.live.gw > D.last_gw ? D.live : null; // a gameweek still being played: shown apart from the finished weeks
  $('#livewk').hidden = !lv;
  if (lv) {
    $('#livegw').textContent = lv.gw;
    $('#livetbl').innerHTML = `<thead><tr><th>#</th><th class="l">Team</th><th>GW${lv.gw}</th><th>Season so far</th><th class="l">Still to play</th></tr></thead><tbody>` + lv.rows.map((r, i) =>
      `<tr class="${r.name === 'ClaudePro' ? 'me' : ''}"><td>${i + 1}</td><td class="l"><i class="dot" style="background:${col(T[r.name].c)}"></i>${r.name}</td><td>${r.pts}</td><td>${r.season}</td><td class="l">${r.left.join(', ') || 'Nobody'}</td></tr>`).join('') +
      `<tr style="color:var(--ink2)"><td></td><td class="l"><i class="dot" style="background:${col('--ink3')}"></i>FPL average</td><td>${lv.avg}</td><td>${avgTot + lv.avg}</td><td></td></tr></tbody>`;
    $('#livenote').textContent = `Not final. Scores at ${new Date(lv.asof).toLocaleString('en-US', {weekday: 'short', hour: 'numeric', minute: '2-digit'})}, after transfer costs.${lv.todo.length ? ` Still to play: ${lv.todo.join(', ')}.` : ''} Every other number on this site stops at GW${D.last_gw}.`;
  }
  const sb = lv && lv.subs ? lv.subs : D.subs; // substitutes for the newest gameweek: starters who did not play and who came on
  $('#subsnote').textContent = sb && sb.rows.length ? `GW${sb.gw} substitutes (a starter who did not play is replaced by the first bench player who did; FreeHitter's and NoLimit's benches are in the model's forecast order): ` +
    NAMES.map(k => sb.rows.filter(r => r.team === k).map(r => `${k} ${r.off} → ${r.on} (${r.pts})`).join(', ')).filter(Boolean).join('; ') + '.' : '';
  const P = D.plans, ORD = {GK: 0, DEF: 1, MID: 2, FWD: 3};
  $('#plangw').textContent = P.gw;
  $('#plans').innerHTML = P.teams.map(t => `<div class="card plan"><h4>${t.name}</h4><div class="mv">${t.move}</div>
    ${t.cost ? `<div class="stat"><span>${t.cost}</span><b></b></div>` : ''}${t.ev != null ? `<div class="stat"><span>Expected points</span><b>${t.ev}</b></div>` : ''}${t.keep ? `<div class="stat"><span>If no move</span><b>${t.keep}</b></div>` : ''}
    <ul>${[...t.xi].sort((a, b) => ORD[a[0]] - ORD[b[0]]).map(([p, nm]) => `<li><b style="font-weight:500">${nm}${nm === t.cap ? '<span class="c-tag">C</span>' : nm === t.vice ? '<span class="c-tag" style="color:var(--ink3)">V</span>' : ''}</b><span>${p}</span></li>`).join('')}</ul>
    <p class="note">${t.next}</p></div>`).join('');
}

/* ---------- PLAYERS ---------- */
const COLS = [['name', 'Player', 's'], ['team', 'Club', 's'], ['pos', 'Pos', 's'], ['price', '£m', 1], ['own', 'Own %', 1], ['pts', 'Pts', 0], ['min', 'Min', 0], ['g', 'G', 0], ['a', 'A', 0],
  ['xg', 'xG', 2], ['xa', 'xA', 2], ['xgi90', 'xGI/90', 2], ['cs', 'CS', 0], ['dc', 'DC', 0], ['bonus', 'Bonus', 0], ['form', 'Form', 1], ['ppm', 'Pts/£m', 1], ['xp', 'xP next', 1], ['rng', '80% range', 'r'], ['xp3', 'xP 3 wk', 1]];
const PS = {sort: 'xp', dir: -1, page: 0, per: 25, set: 'forecast'};
const SETS = {forecast: ['price', 'own', 'pts', 'form', 'xp', 'rng', 'xp3'], attack: ['price', 'min', 'g', 'xg', 'a', 'xa', 'xgi90', 'bonus'],
  defence: ['price', 'min', 'cs', 'dc', 'bonus', 'pts'], value: ['price', 'own', 'pts', 'ppm', 'xp3'], all: COLS.slice(3).map(c => c[0])};
const visCols = () => COLS.filter(c => ['name', 'team', 'pos'].includes(c[0]) || SETS[PS.set].includes(c[0]));
function renderPlayers() {
  const clubs = [...new Set(D.players.map(p => p.team))].sort();
  $('#fclub').innerHTML = '<option value="">All clubs</option>' + clubs.map(c => `<option>${c}</option>`).join('');
  ['#q', '#fpos', '#fclub', '#fmin'].forEach(s => $(s).oninput = () => { PS.page = 0; $('#fminv').textContent = $('#fmin').value; drawPlayers(); });
  $('#prev').onclick = () => { PS.page--; drawPlayers(); }; $('#next').onclick = () => { PS.page++; drawPlayers(); };
  document.querySelectorAll('#presets button').forEach(b => b.onclick = () => { PS.set = b.dataset.s; document.querySelectorAll('#presets button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawPlayers(); });
  $('#dclose').onclick = closeDrawer; $('#scrim').onclick = closeDrawer; addEventListener('keydown', e => e.key === 'Escape' && closeDrawer());
  drawPlayers();
  renderRadar();
}
function drawPlayers() {
  const q = $('#q').value.trim().toLowerCase(), pos = $('#fpos').value, club = $('#fclub').value, mn = +$('#fmin').value;
  const rows = D.players.filter(p => p.min >= mn && (!pos || p.pos === pos) && (!club || p.team === club) && (!q || p.name.toLowerCase().includes(q)))
    .sort((a, b) => { const x = a[PS.sort], y = b[PS.sort]; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * PS.dir; });
  const pages = Math.max(1, Math.ceil(rows.length / PS.per)); PS.page = Math.max(0, Math.min(PS.page, pages - 1));
  const seen = rows.slice(PS.page * PS.per, (PS.page + 1) * PS.per);
  const COLV = visCols();
  $('#ptable').innerHTML = '<thead><tr>' + COLV.map(([k, l]) => `<th data-k="${k}" ${PS.sort === k ? `aria-sort="${PS.dir < 0 ? 'descending' : 'ascending'}"` : ''} class="${k === 'name' || k === 'team' || k === 'pos' ? 'l' : ''}">${l}</th>`).join('') + '</tr></thead><tbody>' +
    (seen.map(p => '<tr>' + COLV.map(([k, , d]) => k === 'name' ? `<td><a class="pl" href="#players" data-id="${p.id}">${esc(p.name)}</a>${p.status !== 'a' ? ' <span title="Flagged" style="color:var(--loss)">!</span>' : ''}</td>` :
      k === 'pos' ? `<td class="l">${posBadge(p.pos)}</td>` : k === 'rng' ? `<td>${p.lo == null ? '' : `${p.lo} to ${p.hi}`}</td>` : `<td class="${d === 's' ? 'l' : ''}">${d === 's' ? p[k] : (+p[k]).toFixed(d)}</td>`).join('') + '</tr>').join('') || `<tr><td colspan="${COLV.length}">No players match.</td></tr>`) + '</tbody>';
  $('#ptable').querySelectorAll('th').forEach(th => th.onclick = () => { const k = th.dataset.k; PS.dir = PS.sort === k ? -PS.dir : (['name', 'team', 'pos'].includes(k) ? 1 : -1); PS.sort = k; drawPlayers(); });
  $('#ptable').querySelectorAll('a.pl').forEach(a => a.onclick = e => { e.preventDefault(); openDrawer(+a.dataset.id); });
  $('#pinfo').textContent = `${rows.length} players · page ${PS.page + 1} of ${pages}`;
  $('#prev').disabled = PS.page === 0; $('#next').disabled = PS.page >= pages - 1;
}

/* ---------- PLAYER DRAWER ---------- */
let lastFocus = null;
function closeDrawer() { $('#drawer').classList.remove('on'); $('#drawer').setAttribute('aria-hidden', 'true'); $('#scrim').hidden = true; if (lastFocus) lastFocus.focus(); }
function similar(p) {
  const ax = AXES[p.pos], pool = D.players.filter(q => q.pos === p.pos && q.min >= 450);
  const vec = q => ax.map(([k, , inv]) => pct(pool, k, q[k], inv));
  const v0 = vec(p);
  return pool.filter(q => q.id !== p.id && q.price < p.price).map(q => ({q, d: Math.sqrt(vec(q).reduce((a, v, i) => a + (v - v0[i]) ** 2, 0))}))
    .sort((a, b) => a.d - b.d).slice(0, 3);
}
function openDrawer(id) {
  const p = D.players.find(q => q.id === id), wk = D.weekly[id] || [], fc = D.forecasts[id] || {};
  lastFocus = document.activeElement;
  const el = document.createElement('div'); $('#dbody').innerHTML = `<div class="eyebrow">${posBadge(p.pos)} ${p.team} · £${p.price}m · ${p.own}% owned</div>
   <h2 id="dname">${esc(p.name)}</h2>
   <div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:10px 0"><div class="kpi"><div class="v" style="font-size:38px">${p.pts}</div><div class="l">Season points</div></div><div class="kpi"><div class="v" style="font-size:38px">${r1(p.xp)}</div><div class="l">Forecast GW${D.next_gws[0]}</div></div><div class="kpi"><div class="v" style="font-size:38px">${Math.round(p.pplay * 100)}%</div><div class="l">Chance he plays</div></div></div>
   <h4 style="margin-top:18px">Points each week</h4><div id="dchart"></div>
   <div class="legend" style="margin-top:4px"><span><i class="dot" style="background:${col('--ink3')};border-radius:2px"></i>Points</span><span><i class="dot" style="background:${col('--acc')}"></i>Model forecast (logged before the deadline)</span></div>
   <h4 style="margin-top:22px">Similar but cheaper</h4><div id="dsim"></div>
   <p style="margin-top:18px"><a class="btn" href="#players" id="dradar">Compare with others</a></p>`;
  const box = $('#dchart'), W = Math.min(464, Math.max(280, $('#drawer').clientWidth - 56)), H = 190, pd = {l: 30, r: 8, t: 12, b: 24};
  const n = wk.length, all = [...wk.map(w => w[0]), ...Object.values(fc), p.xp, 2];
  const yt = niceTicks(Math.min(0, ...all), Math.max(...all)), ys = scale(yt[0], yt.at(-1), H - pd.b, pd.t), bw = (W - pd.l - pd.r) / (n + 1);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(p.name)} points each gameweek">`;
  yt.forEach(t => s += `<line x1="${pd.l}" x2="${W - pd.r}" y1="${ys(t)}" y2="${ys(t)}" stroke="${col('--rule')}"/><text x="${pd.l - 6}" y="${ys(t) + 4}" font-size="10" text-anchor="end" fill="${col('--ink3')}">${t}</text>`);
  wk.forEach(([pt, mn], i) => { const x = pd.l + i * bw + bw * .15, y = ys(Math.max(pt, 0)), h = Math.abs(ys(pt) - ys(0));
    s += `<g data-i="${i}"><rect x="${pd.l + i * bw}" y="${pd.t}" width="${bw}" height="${H - pd.t - pd.b}" fill="transparent"/><rect x="${x}" y="${pt >= 0 ? y : ys(0)}" width="${bw * .7}" height="${Math.max(h, mn ? 1.5 : 0)}" rx="2" fill="${mn ? col('--ink3') : col('--rule')}"/>
     ${(i + 1) % 2 === 1 ? `<text x="${x + bw * .35}" y="${H - 8}" font-size="10" text-anchor="middle" fill="${col('--ink3')}">${i + 1}</text>` : ''}
     ${fc[i + 1] != null ? `<circle cx="${x + bw * .35}" cy="${ys(fc[i + 1])}" r="4.5" fill="${col('--acc')}" stroke="${col('--bg')}" stroke-width="1.5"/>` : ''}</g>`; });
  const xn = pd.l + n * bw + bw * .5; s += `<g data-i="${n}"><rect x="${pd.l + n * bw}" y="${pd.t}" width="${bw}" height="${H - pd.t - pd.b}" fill="transparent"/><circle cx="${xn}" cy="${ys(p.xp)}" r="4.5" fill="none" stroke="${col('--acc')}" stroke-width="2"/><text x="${xn}" y="${H - 8}" font-size="10" text-anchor="middle" fill="${col('--acc')}">${n + 1}</text></g>`;
  box.innerHTML = s + '</svg>';
  bindHover(box, i => i === n ? `<b>GW${n + 1} (next)</b><br>Forecast: ${r2(p.xp)}` : `<b>GW${i + 1}</b><br>${wk[i][0]} pts · ${wk[i][1]} min${fc[i + 1] != null ? `<br>Forecast: ${r2(fc[i + 1])}` : ''}`);
  const sim = similar(p);
  $('#dsim').innerHTML = sim.length ? `<table class="tbl small"><tbody>${sim.map(({q}) => `<tr class="click" data-id="${q.id}"><td>${esc(q.name)} <span style="color:var(--ink3)">${q.team}</span></td><td>£${q.price}m</td><td>${q.pts} pts</td><td>xP ${r1(q.xp3)} / 3 wk</td></tr>`).join('')}</tbody></table>
    <p class="note">Closest match on the six radar measures among cheaper ${p.pos === 'GK' ? 'keepers' : p.pos === 'DEF' ? 'defenders' : p.pos === 'MID' ? 'midfielders' : 'forwards'} with 450+ minutes.</p>` : '<p class="mute">No cheaper player with enough minutes in this position.</p>';
  $('#dsim').querySelectorAll('tr.click').forEach(tr => tr.onclick = () => openDrawer(+tr.dataset.id));
  $('#dradar').onclick = e => { e.preventDefault(); RADAR.pick = id; closeDrawer(); if (location.hash !== '#players') { drawn.players = false; addEventListener('hashchange', () => $('#compare').scrollIntoView(), {once: true}); location.hash = 'players'; } else { renderRadar(); $('#compare').scrollIntoView(); } };
  $('#drawer').classList.add('on'); $('#drawer').setAttribute('aria-hidden', 'false'); $('#scrim').hidden = false; $('#dclose').focus();
}

/* ---------- CLUBS ---------- */
const CS = {key: null, dir: -1};
const CCOLS = [['p', 'P'], ['wdl', 'W-D-L'], ['gf', 'GF'], ['ga', 'GA'], ['gfg', 'GF/g'], ['gag', 'GA/g'], ['pts', 'Pts']];
const cpts = r => 3 * r.w + r.d;
function cval(c, key) {
  if (key === 'club') return c.name;
  const [sd, k] = key.split('.'), r = c[sd], g = Math.max(r.p, 1);
  return {p: r.p, wdl: r.w * 1000 + r.d, gf: r.gf, ga: r.ga, gfg: r.gf / g, gag: r.ga / g, pts: cpts(r)}[k];
}
function drawClubs() {
  const cl = [...D.clubs].sort((a, b) => {
    if (!CS.key) return (cpts(b.home) + cpts(b.away)) - (cpts(a.home) + cpts(a.away)) || a.short.localeCompare(b.short);
    const x = cval(a, CS.key), y = cval(b, CS.key);
    return (typeof x === 'string' ? x.localeCompare(y) : (x - y)) * CS.dir || a.name.localeCompare(b.name);
  });
  const side = r => `<td>${r.p}</td><td>${r.w}-${r.d}-${r.l}</td><td>${r.gf}</td><td>${r.ga}</td><td>${r1(r.gf / Math.max(r.p, 1))}</td><td>${r1(r.ga / Math.max(r.p, 1))}</td><td><b style="font-weight:600">${cpts(r)}</b></td>`;
  const th = (key, l, cls = '') => `<th data-k="${key}" class="${cls}" ${CS.key === key ? `aria-sort="${CS.dir < 0 ? 'descending' : 'ascending'}"` : ''} title="Sort by ${l}">${l}</th>`;
  $('#ctable').innerHTML = `<thead><tr><th></th><th class="grp" colspan="7">Home</th><th class="grp" colspan="7">Away</th></tr><tr>${th('club', 'Club', 'l')}${['home', 'away'].map(sd => CCOLS.map(([k, l]) => th(`${sd}.${k}`, l)).join('')).join('')}</tr></thead><tbody>` +
    cl.map(c => `<tr><td>${c.name}</td>${side(c.home)}${side(c.away)}</tr>`).join('') + '</tbody>';
  $('#ctable').querySelectorAll('th[data-k]').forEach(h => h.onclick = () => {
    const k = h.dataset.k, low = /\.(ga|gag)$/.test(k);
    if (CS.key === k) CS.dir = -CS.dir; else { CS.key = k; CS.dir = k === 'club' || low ? 1 : -1; }
    drawClubs();
  });
}
function renderClubs() {
  drawClubs();
  const gws = [...new Set(D.clubs.flatMap(c => c.next.map(f => f.gw)))].sort((a, b) => a - b);
  const shade = {1: '#8ED8B5', 2: '#C9EEDB', 3: '#EFEDE6', 4: '#F8C4BF', 5: '#EF938C'};
  const ease = c => c.next.reduce((a, f) => a + f.fdr, 0) / Math.max(c.next.length, 1);
  $('#fxtable').innerHTML = `<thead><tr><th>Club</th>${gws.map(g => `<th style="text-align:center">GW${g}</th>`).join('')}<th>Avg</th></tr></thead><tbody>` +
    [...D.clubs].sort((a, b) => ease(a) - ease(b)).map(c => `<tr><td style="text-align:left">${c.name}</td>${gws.map(g => {
      const fs = c.next.filter(f => f.gw === g);
      return fs.length ? `<td style="background:${shade[fs[0].fdr]}">${fs.map(f => f.home ? f.opp : f.opp.toLowerCase()).join(' + ')}</td>` : '<td>–</td>';
    }).join('')}<td>${r1(ease(c))}</td></tr>`).join('') + '</tbody>';
}

/* ---------- SCATTER ---------- */
function scatter(el, pts, {x, y, xl, yl, diag = false, label, why = 'outside the filters above', xdom, ydom, h}) {
  const W = width(el), H = h || Math.max(260, Math.min(340, W * .72)), p = {l: 44, r: 14, t: 10, b: 40};
  const xv = pts.map(x), yv = pts.map(y), xt = xdom ? niceTicks(...xdom) : niceTicks(Math.min(0, ...xv), Math.max(...xv)), yt = ydom ? niceTicks(...ydom) : niceTicks(Math.min(0, ...yv), Math.max(...yv));
  const xs = scale(xt[0], xt.at(-1), p.l, W - p.r), ys = scale(yt[0], yt.at(-1), H - p.b, p.t);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${yl} against ${xl}">` + axes(W, H, p, xs, ys, xt, yt, xl, yl);
  if (diag) { const m = Math.min(xt.at(-1), yt.at(-1)), d0 = Math.max(xt[0], yt[0]); s += `<line x1="${xs(d0)}" y1="${ys(d0)}" x2="${xs(m)}" y2="${ys(m)}" stroke="${col('--ink3')}" stroke-dasharray="4 4"/>`; }
  pts.forEach((d, i) => s += `<circle data-i="${i}" data-id="${d.id}" cx="${xs(x(d))}" cy="${ys(y(d))}" r="5" fill="${POSC[d.pos]}" fill-opacity=".75" stroke="${col('--card')}" stroke-width="1.5"/>`);
  const placed = [];
  if (label) label(pts).forEach(d => { const lx = xs(x(d)), ly = ys(y(d)), right = lx > W - 90; if (placed.some(([a, b]) => Math.abs(a - lx) < 70 && Math.abs(b - ly) < 14)) return; placed.push([lx, ly]); s += `<text x="${right ? lx - 8 : lx + 7}" y="${ys(y(d)) + 4}" font-size="11" text-anchor="${right ? 'end' : 'start'}" fill="${col('--ink2')}">${esc(d.name)}</text>`; });
  el.innerHTML = s + '</svg>';
  bindHover(el, i => { const d = pts[i]; return `<b>${esc(d.name)}</b> · ${d.team} · ${d.pos}<br>${xl}: ${fmtTick(x(d))}<br>${yl}: ${fmtTick(y(d))}`; });
  el.dataset.why = why;
  applyHL(el);
}

/* ---------- FIND A PLAYER ---------- */
let HL = null;
const plabel = p => `${p.name} (${p.team})`;
const norm = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function findPlayer(v) {
  const q = norm(v); if (!q) return null;
  const exact = D.players.find(p => norm(plabel(p)) === q) || D.players.find(p => norm(p.name) === q);
  if (exact) return exact;
  const hits = D.players.filter(p => norm(p.name).includes(q) || norm(`${p.name} ${p.team}`).includes(q));
  return hits.length ? hits.sort((a, b) => b.min - a.min)[0] : undefined;
}
function setupFind() {
  $('#pnames').innerHTML = [...D.players].sort((a, b) => b.min - a.min).map(p => `<option value="${esc(plabel(p))}">`).join('');
  document.querySelectorAll('.pfind').forEach(inp => inp.addEventListener('input', () => {
    const p = findPlayer(inp.value);
    HL = p ? p.id : null;
    document.querySelectorAll('.pfind').forEach(o => { if (o !== inp) o.value = p ? plabel(p) : ''; });
    document.querySelectorAll('.pfind-msg').forEach(m => m.textContent = p === undefined ? 'No player matches that name.' : p ? `${plabel(p)} · ${p.pos} · £${p.price}m · ${p.pts} pts` : '');
    document.querySelectorAll('[data-why]').forEach(applyHL);
  }));
  document.querySelectorAll('.pclear').forEach(b => b.onclick = () => { document.querySelectorAll('.pfind').forEach(i => i.value = ''); HL = null; document.querySelectorAll('.pfind-msg').forEach(m => m.textContent = ''); document.querySelectorAll('[data-why]').forEach(applyHL); });
}
function applyHL(root) {
  const marks = root.querySelectorAll('[data-id]'); root.querySelectorAll('.hl-lab').forEach(n => n.remove());
  const old = root.parentElement.querySelector(':scope > .hlnote'); if (old) old.remove();
  const inChart = HL && [...marks].some(m => +m.dataset.id === HL);
  if (!inChart) {
    if (HL) { const p = D.players.find(q => q.id === HL), why = root.dataset.why === 'rank' ? `forecast ${r2(p.xp)}, ranked ${[...D.players].sort((a, b) => b.xp - a.xp).findIndex(q => q.id === HL) + 1} of ${D.players.length}` : root.dataset.why;
      root.insertAdjacentHTML('afterend', `<p class="hlnote">${esc(p.name)} isn't in this chart: ${why}.</p>`); }
    marks.forEach(m => { m.style.opacity = ''; if (m.tagName === 'circle') { m.setAttribute('r', m.dataset.r || m.getAttribute('r')); m.setAttribute('stroke', col('--card')); m.setAttribute('stroke-width', 1.5); } }); return; }
  let found = null;
  marks.forEach(m => {
    const hit = +m.dataset.id === HL;
    if (m.tagName === 'circle') { m.dataset.r = m.dataset.r || m.getAttribute('r'); m.setAttribute('r', hit ? 9 : m.dataset.r); m.setAttribute('stroke', hit ? col('--ink') : col('--card')); m.setAttribute('stroke-width', hit ? 2.5 : 1.5); }
    m.style.opacity = hit ? 1 : .18;
    if (hit) found = m;
  });
  const p = D.players.find(q => q.id === HL);
  if (found && found.tagName === 'circle') {
    found.parentNode.appendChild(found);
    const svg = found.ownerSVGElement, W = +svg.getAttribute('width'), cx = +found.getAttribute('cx'), cy = +found.getAttribute('cy'), right = cx > W - 120;
    found.insertAdjacentHTML('afterend', `<text class="hl-lab" x="${right ? cx - 13 : cx + 13}" y="${cy + 4}" font-size="13" font-weight="600" text-anchor="${right ? 'end' : 'start'}" fill="${col('--ink')}" paint-order="stroke" stroke="${col('--card')}" stroke-width="4">${esc(p.name)}</text>`);
  }
}

/* ---------- RADAR ---------- */
const AXES = {
  GK: [['saves90', 'Saves /90'], ['cs90', 'Clean sheets /90'], ['xgc90', 'Low xGC /90', true], ['bonus90', 'Bonus /90'], ['pts90', 'Points /90'], ['share', 'Minutes share']],
  DEF: [['xg90', 'xG /90'], ['xa90', 'xA /90'], ['cs90', 'Clean sheets /90'], ['dc90', 'Def. contrib. /90'], ['bonus90', 'Bonus /90'], ['pts90', 'Points /90']],
  MID: [['xg90', 'xG /90'], ['xa90', 'xA /90'], ['thr90', 'Threat /90'], ['cre90', 'Creativity /90'], ['bonus90', 'Bonus /90'], ['pts90', 'Points /90']],
  FWD: [['xg90', 'xG /90'], ['xa90', 'xA /90'], ['thr90', 'Threat /90'], ['cre90', 'Creativity /90'], ['bonus90', 'Bonus /90'], ['pts90', 'Points /90']]
};
const RADAR = {pick: null};
const RCOL = () => [col('--cp'), col('--p2'), col('--p3')];
function pct(pool, k, v, inv) { const n = pool.filter(p => inv ? p[k] >= v : p[k] <= v).length; return Math.round(100 * n / pool.length); }
function renderRadar() {
  $('#rpos').onchange = () => { fillRadar(); drawRadar(); };
  ['#r1', '#r2', '#r3'].forEach(s => $(s).onchange = drawRadar);
  const p = RADAR.pick && D.players.find(q => q.id === RADAR.pick); RADAR.pick = null;
  if (p) $('#rpos').value = p.pos;
  fillRadar(p ? p.id : undefined); drawRadar();
}
function pool() { return D.players.filter(p => p.pos === $('#rpos').value && p.min >= 450).sort((a, b) => b.pts - a.pts); }
function fillRadar(first) {
  const pl = pool(), ids = pl.map(p => p.id); if (first && !ids.includes(first)) { const p = D.players.find(q => q.id === first); pl.unshift(p); }
  const opts = pl.map(p => `<option value="${p.id}">${esc(p.name)} (${p.team})</option>`).join('');
  $('#r1').innerHTML = opts; $('#r2').innerHTML = '<option value="">None</option>' + opts; $('#r3').innerHTML = '<option value="">None</option>' + opts;
  $('#r1').value = first || pl[0].id; $('#r2').value = pl.find(p => p.id != $('#r1').value).id; $('#r3').value = '';
  $('#rpos').onchange = () => { fillRadar(); drawRadar(); }; ['#r1', '#r2', '#r3'].forEach(s => $(s).onchange = drawRadar);
}
function drawRadar() {
  const pos = $('#rpos').value, ax = AXES[pos], pl = pool(), cs = RCOL();
  const sel = ['#r1', '#r2', '#r3'].map(s => $(s).value).filter(Boolean).map(Number).filter((v, i, a) => a.indexOf(v) === i).map(id => D.players.find(p => p.id === id));
  const el = $('#radarsvg'), W = Math.min(width(el), 520), H = W, cx = W / 2, cy = H / 2, R = W / 2 - 78, n = ax.length;
  const pt = (i, v) => [cx + R * v / 100 * Math.sin(2 * Math.PI * i / n), cy - R * v / 100 * Math.cos(2 * Math.PI * i / n)];
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Percentile radar for ${sel.map(p => p.name).join(', ')}">`;
  [25, 50, 75, 100].forEach(r => s += `<polygon points="${ax.map((_, i) => pt(i, r).join(',')).join(' ')}" fill="none" stroke="${col('--rule')}"/>`);
  ax.forEach(([, l], i) => { const [x, y] = pt(i, 100), [lx, ly] = pt(i, 118); s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="${col('--rule')}"/><text x="${lx}" y="${ly + 4}" font-size="12" text-anchor="${Math.abs(lx - cx) < 5 ? 'middle' : lx > cx ? 'start' : 'end'}" fill="${col('--ink2')}">${l}</text>`; });
  s += `<text x="${cx + 3}" y="${cy - R / 2 + 12}" font-size="10" fill="${col('--ink3')}">50</text>`;
  const pv = sel.map(p => ax.map(([k, , inv]) => pct(pl, k, p[k], inv)));
  sel.forEach((p, j) => { s += `<polygon points="${pv[j].map((v, i) => pt(i, v).join(',')).join(' ')}" fill="${cs[j]}" fill-opacity=".12" stroke="${cs[j]}" stroke-width="2" stroke-linejoin="round"/>`;
    pv[j].forEach((v, i) => { const [x, y] = pt(i, v); s += `<circle data-i="${j * 10 + i}" cx="${x}" cy="${y}" r="5" fill="${cs[j]}" stroke="${col('--card')}" stroke-width="2"/>`; }); });
  el.innerHTML = s + '</svg>';
  bindHover(el, k => { const j = Math.floor(k / 10), i = k % 10, p = sel[j], [key, l] = ax[i]; return `<b>${esc(p.name)}</b><br>${l}: ${r2(p[key])}<br>Percentile: ${pv[j][i]}`; });
  $('#radartable').innerHTML = `<div class="legend" style="margin:0 0 10px">${sel.map((p, j) => `<span><i class="sw" style="border-color:${cs[j]}"></i>${esc(p.name)}</span>`).join('')}</div>
   <table class="tbl small"><thead><tr><th>Measure</th>${sel.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr></thead><tbody>` +
    ax.map(([k, l], i) => `<tr><td>${l}</td>${sel.map((p, j) => `<td>${r2(p[k])} <span style="color:var(--ink3)">(${pv[j][i]})</span></td>`).join('')}</tr>`).join('') +
    `<tr><td>Price</td>${sel.map(p => `<td>£${p.price}m</td>`).join('')}</tr><tr><td>Minutes</td>${sel.map(p => `<td>${p.min}</td>`).join('')}</tr><tr><td>xP next 3 weeks</td>${sel.map(p => `<td>${r1(p.xp3)}</td>`).join('')}</tr></tbody></table>
   <p class="note">Numbers in brackets are percentiles among ${pl.length} ${pos === 'GK' ? 'keepers' : pos === 'DEF' ? 'defenders' : pos === 'MID' ? 'midfielders' : 'forwards'} with 450+ minutes.${pos === 'GK' ? ' For goals conceded, lower is better, so the scale is flipped.' : ''}</p>`;
}

/* ---------- REGRESSIONS ---------- */
const MET = {xg90: 'xG per 90', xa90: 'xA per 90', bonus90: 'Bonus per 90', cs90: 'Clean sheets per 90', thr90: 'Threat per 90', cre90: 'Creativity per 90', saves90: 'Saves per 90', ppm: 'Points per £m', xp: 'xP next GW', starts: 'Starts', price: 'Price (£m)', pts: 'Season points', pts90: 'Points per 90', xg: 'Expected goals', g: 'Goals', xa: 'Expected assists', a: 'Assists', xgi90: 'xGI per 90', bonus: 'Bonus', dc90: 'Def. contributions per 90', cs: 'Clean sheets', ict: 'ICT index', own: 'Ownership %', form: 'Form', xp3: 'xP next 3 weeks', min: 'Minutes'};
function betacf(a, b, x) { let c = 1, d = 1 - (a + b) * x / (a + 1); d = 1 / d; let h = d;
  for (let m = 1; m < 200; m++) { const m2 = 2 * m; let aa = m * (b - m) * x / ((a + m2 - 1) * (a + m2)); d = 1 + aa * d; c = 1 + aa / c; d = 1 / d; h *= d * c;
    aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1)); d = 1 + aa * d; c = 1 + aa / c; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-12) break; } return h; }
function lgamma(z) { const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .1208650973866179e-2, -.5395239384953e-5]; let x = z, y = z, t = x + 5.5; t -= (x + .5) * Math.log(t); let s = 1.000000000190015; for (const c of g) s += c / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
function ibeta(a, b, x) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b; }
const pT = (t, df) => ibeta(df / 2, .5, df / (df + t * t)); // two-sided
function ols(xs, ys) {
  const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let sxx = 0, sxy = 0, syy = 0; for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); syy += (ys[i] - my) ** 2; }
  const b = sxy / sxx, a = my - b * mx, sse = Math.max(syy - b * sxy, 0), df = n - 2, se = Math.sqrt(sse / df / sxx), t = b / se;
  return {a, b, r2: 1 - sse / syy, r: sxy / Math.sqrt(sxx * syy), se, t, p: pT(t, df), n, rmse: Math.sqrt(sse / n)};
}
const pfmt = p => p < .001 ? '< 0.001' : p.toFixed(3);
function renderReg() {
  const opts = sel => Object.entries(MET).map(([k, l]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${l}</option>`).join('');
  $('#rx').innerHTML = opts('xgi90'); $('#ry').innerHTML = opts('pts90');
  ['#rx', '#ry', '#rgpos', '#rmin'].forEach(s => $(s).oninput = () => { $('#rminv').textContent = $('#rmin').value; drawReg(); });
  drawReg(); setupMulti();
}
// "Points per 90" to "points per 90", but xGI, BPS and £m keep their capitals
const lowFirst = t => /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
function drawReg() {
  const kx = $('#rx').value, ky = $('#ry').value, pos = $('#rgpos').value, mn = +$('#rmin').value;
  const pts = D.players.filter(p => p.min >= mn && (!pos || p.pos === pos));
  if (pts.length < 5 || kx === ky) { $('#regsvg').innerHTML = '<p class="mute">Pick two different measures with enough players.</p>'; $('#regstats').innerHTML = ''; return; }
  const m = ols(pts.map(p => p[kx]), pts.map(p => p[ky])), el = $('#regsvg');
  scatter(el, pts, {x: d => d[kx], y: d => d[ky], xl: MET[kx], yl: MET[ky]});
  const svg = el.querySelector('svg'), W = +svg.getAttribute('width'), H = +svg.getAttribute('height'), p = {l: 44, r: 14, t: 10, b: 40};
  const xv = pts.map(d => d[kx]), yv = pts.map(d => d[ky]), xt = niceTicks(Math.min(0, ...xv), Math.max(...xv)), yt = niceTicks(Math.min(0, ...yv), Math.max(...yv));
  const xs = scale(xt[0], xt.at(-1), p.l, W - p.r), ys = scale(yt[0], yt.at(-1), H - p.b, p.t), x0 = Math.min(...xv), x1 = Math.max(...xv);
  svg.insertAdjacentHTML('beforeend', `<line x1="${xs(x0)}" y1="${ys(m.a + m.b * x0)}" x2="${xs(x1)}" y2="${ys(m.a + m.b * x1)}" stroke="${col('--ink')}" stroke-width="2"/>`);
  applyHL(el);
  const strength = m.r2 > .6 ? 'strong' : m.r2 > .3 ? 'moderate' : m.r2 > .1 ? 'weak' : 'very weak';
  $('#regstats').innerHTML = `<div class="stat"><span>Players</span><b>${m.n}</b></div><div class="stat"><span>Slope</span><b>${fmtTick(m.b)} ± ${fmtTick(1.96 * m.se)}</b></div>
   <div class="stat"><span>Intercept</span><b>${fmtTick(m.a)}</b></div><div class="stat"><span>R²</span><b>${r2(m.r2)}</b></div><div class="stat"><span>Correlation r</span><b>${r2(m.r)}</b></div>
   <div class="stat"><span>t statistic</span><b>${r2(m.t)}</b></div><div class="stat"><span>p-value (slope)</span><b>${pfmt(m.p)}</b></div>
   <div class="verdict ${m.p < .05 ? '' : 'no'}">${m.p < .05 ? `A ${strength} link: ${lowFirst(MET[kx])} explains ${Math.round(m.r2 * 100)}% of the spread in ${lowFirst(MET[ky])}. Each extra unit adds about ${fmtTick(m.b)}.` : `No reliable link here (p ≥ 0.05). The slope could easily be noise.`}</div>`;
}
function drawCal() {
  const c = D.check, xs0 = c.map(r => r[1]), ys0 = c.map(r => r[2]), m = ols(xs0, ys0);
  const mae = c.reduce((a, r) => a + Math.abs(r[1] - r[2]), 0) / c.length, mean = ys0.reduce((a, b) => a + b) / ys0.length, mae0 = ys0.reduce((a, v) => a + Math.abs(v - mean), 0) / ys0.length;
  const edges = [0, 1, 2, 3, 4, 5, 6, 99], bins = [];
  for (let i = 0; i < edges.length - 1; i++) { const sub = c.filter(r => r[1] >= edges[i] && r[1] < edges[i + 1]); if (sub.length < 8) continue;
    const fx = sub.reduce((a, r) => a + r[1], 0) / sub.length, ay = sub.reduce((a, r) => a + r[2], 0) / sub.length, sd = Math.sqrt(sub.reduce((a, r) => a + (r[2] - ay) ** 2, 0) / (sub.length - 1));
    bins.push({fx, ay, ci: 1.96 * sd / Math.sqrt(sub.length), n: sub.length, lab: edges[i + 1] === 99 ? `${edges[i]}+` : `${edges[i]}–${edges[i + 1]}`}); }
  const el = $('#calsvg'), W = width(el), H = Math.max(260, Math.min(340, W * .7)), p = {l: 44, r: 14, t: 10, b: 40}, hi = Math.ceil(Math.max(...bins.map(b => b.ay + b.ci), ...bins.map(b => b.fx)) + .5);
  const t = niceTicks(0, hi), xs = scale(0, t.at(-1), p.l, W - p.r), ys = scale(0, t.at(-1), H - p.b, p.t);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Calibration: forecast against actual points">` + axes(W, H, p, xs, ys, t, t, 'Forecast points (bin average)', 'Actual points (average)');
  s += `<line x1="${xs(0)}" y1="${ys(0)}" x2="${xs(t.at(-1))}" y2="${ys(t.at(-1))}" stroke="${col('--ink3')}" stroke-dasharray="4 4"/><text x="${xs(t.at(-1)) - 4}" y="${ys(t.at(-1)) + 14}" font-size="11" text-anchor="end" fill="${col('--ink3')}">perfect</text>`;
  bins.forEach((b, i) => s += `<g data-i="${i}"><line x1="${xs(b.fx)}" x2="${xs(b.fx)}" y1="${ys(b.ay - b.ci)}" y2="${ys(b.ay + b.ci)}" stroke="${col('--acc')}" stroke-width="2"/><circle cx="${xs(b.fx)}" cy="${ys(b.ay)}" r="${Math.max(5, Math.min(11, Math.sqrt(b.n) / 1.6))}" fill="${col('--acc')}" stroke="${col('--card')}" stroke-width="2"/></g>`);
  el.innerHTML = s + '</svg>';
  bindHover(el, i => { const b = bins[i]; return `<b>Forecast ${b.lab} pts</b><br>${b.n} player-weeks<br>Forecast avg: ${r2(b.fx)}<br>Actual avg: ${r2(b.ay)} ± ${r2(b.ci)}`; });
  const gws = [...new Set(c.map(r => r[0]))].join(', ');
  $('#calstats').innerHTML = `<div class="stat"><span>Player-weeks scored</span><b>${c.length}</b></div><div class="stat"><span>Gameweeks</span><b>${gws}</b></div>
   <div class="stat"><span>Slope (actual on forecast)</span><b>${r2(m.b)} ± ${r2(1.96 * m.se)}</b></div><div class="stat"><span>Correlation r</span><b>${r2(m.r)}</b></div><div class="stat"><span>p-value</span><b>${pfmt(m.p)}</b></div>
   <div class="stat"><span>Average miss (MAE)</span><b>${r2(mae)} pts</b></div><div class="stat"><span>Miss if guessing the average</span><b>${r2(mae0)} pts</b></div>
   <div class="verdict">${m.p < .05 ? `The forecasts carry real signal (p ${pfmt(m.p)}). Single matches are noisy, so r is modest, but higher forecasts reliably mean more points.` : 'Not enough evidence yet that forecasts beat chance.'} A slope near 1 means forecasts are well scaled; ${m.b < .85 ? 'below 1 means they spread a little too wide.' : m.b > 1.15 ? 'above 1 means they are too cautious.' : 'this one is close.'}</div>`;
}

function drawAcc() {
  const A = D.accuracy;
  $('#acctable').innerHTML = `<thead><tr><th>Gameweek</th><th>Players</th><th>Model miss</th><th>FPL miss</th><th>Model r</th><th>FPL r</th></tr></thead><tbody>` +
    A.weeks.map(w => `<tr><td>GW${w.gw}</td><td>${w.n}</td><td style="${w.mae < w.fpl_mae ? 'font-weight:600;color:var(--acc)' : ''}">${r2(w.mae)}</td><td style="${w.fpl_mae < w.mae ? 'font-weight:600' : ''}">${r2(w.fpl_mae)}</td><td>${r2(w.r)}</td><td>${r2(w.fpl_r)}</td></tr>`).join('') +
    `<tr style="border-top:1px solid var(--ink)"><td><b>All</b></td><td>${A.n}</td><td><b>${r2(A.mae)}</b></td><td>${r2(A.fpl_mae)}</td><td>${r2(A.r)}</td><td>${r2(A.fpl_r)}</td></tr></tbody>`;
  $('#accnote').innerHTML = `<div class="stat"><span>Model closer in</span><b>${A.weeks_better} of ${A.weeks.length} weeks</b></div><div class="stat"><span>Average gain per forecast</span><b>${r2(-A.diff)} pts</b></div><div class="stat"><span>Paired test p-value</span><b>${pfmt(A.p)}</b></div>
   <div class="verdict">The model's forecasts were closer than FPL's own in every scored week so far.</div>
   <p class="note">Miss = average absolute error in points. Players in the same match share results, so the paired p-value is on the optimistic side; the week count is the safer read. Logging began in GW11 and GW12 was not logged, so this grows by one week each Friday.</p>`;
  if (A.weeks_better < A.weeks.length) $('#accnote .verdict').textContent = `The model was closer in ${A.weeks_better} of ${A.weeks.length} scored weeks.`;
}

/* ---------- MULTIPLE REGRESSION ---------- */
const M = {xs: [{k: 'xg90', t: 'lin'}, {k: 'xa90', t: 'lin'}, {k: 'price', t: 'lin'}], ints: new Set(), posInt: new Set()};
function tinv(p, df) { let lo = 0, hi = 50; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; pT(m, df) > p ? lo = m : hi = m; } return (lo + hi) / 2; }
const pF = (F, d1, d2) => F <= 0 ? 1 : ibeta(d2 / 2, d1 / 2, d2 / (d2 + d1 * F));
function invert(A) {
  const n = A.length, a = A.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]);
  for (let c = 0; c < n; c++) {
    let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[piv][c])) piv = r;
    if (Math.abs(a[piv][c]) < 1e-10) return null;
    [a[c], a[piv]] = [a[piv], a[c]]; const d = a[c][c]; for (let j = 0; j < 2 * n; j++) a[c][j] /= d;
    for (let r = 0; r < n; r++) if (r !== c && a[r][c]) { const f = a[r][c]; for (let j = 0; j < 2 * n; j++) a[r][j] -= f * a[c][j]; }
  }
  return a.map(r => r.slice(n));
}
function fit(X, y) {
  const n = X.length, k = X[0].length, XtX = Array.from({length: k}, () => Array(k).fill(0)), Xty = Array(k).fill(0);
  for (let i = 0; i < n; i++) for (let a = 0; a < k; a++) { Xty[a] += X[i][a] * y[i]; for (let b = 0; b < k; b++) XtX[a][b] += X[i][a] * X[i][b]; }
  const inv = invert(XtX); if (!inv) return null;
  const beta = inv.map(r => r.reduce((s, v, j) => s + v * Xty[j], 0));
  return {beta, inv, pred: X.map(r => r.reduce((s, v, j) => s + v * beta[j], 0))};
}
// scale a variable: linear, or log with the smallest shift that keeps it defined
function scaleVar(vals, t) {
  if (t !== 'log') return {v: vals, lab: s => s, shift: null};
  const mn = Math.min(...vals);
  if (mn > 0) return {v: vals.map(Math.log), lab: s => `log(${s})`, shift: 0};
  const c = mn >= 0 ? 1 : 1 - mn;
  return {v: vals.map(x => Math.log(x + c)), lab: s => `log(${s} + ${+c.toFixed(2)})`, shift: c};
}
const POSD = ['GK', 'DEF', 'FWD'];
function buildDesign(rows) {
  const std = $('#mstd').checked, posfx = $('#mposfx').checked && !$('#mpos').value;
  const main = M.xs.map((x, i) => { const sv = scaleVar(rows.map(r => r[x.k]), x.t); let v = sv.v, lab = sv.lab(MET[x.k]);
    if (std) { const mu = v.reduce((a, b) => a + b) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / (v.length - 1)) || 1; v = v.map(z => (z - mu) / sd); lab += ' (z)'; }
    return {i, v, lab, t: x.t, k: x.k}; });
  const cols = [{lab: 'Intercept', v: rows.map(() => 1), kind: 'int'}];
  main.forEach(m => cols.push({lab: m.lab, v: m.v, kind: 'main', t: m.t}));
  if (posfx) POSD.forEach(p => cols.push({lab: `${p} (vs MID)`, v: rows.map(r => +(r.pos === p)), kind: 'pos'}));
  [...M.ints].forEach(key => { const [a, b] = key.split('|').map(Number); if (main[a] && main[b] && a !== b)
    cols.push({lab: `${main[a].lab} × ${main[b].lab}`, v: main[a].v.map((z, j) => z * main[b].v[j]), kind: 'ia', t: main[a].t + main[b].t}); });
  if (posfx) [...M.posInt].forEach(i => { if (main[i]) POSD.forEach(p => cols.push({lab: `${main[i].lab} × ${p}`, v: main[i].v.map((z, j) => z * (rows[j].pos === p)), kind: 'ia'})); });
  return {cols, std};
}
function cvR2(X, y, folds = 5) {
  let ssr = 0; const mu = y.reduce((a, b) => a + b) / y.length, sst = y.reduce((a, v) => a + (v - mu) ** 2, 0);
  for (let f = 0; f < folds; f++) {
    const tr = [], te = []; X.forEach((_, i) => (i % folds === f ? te : tr).push(i));
    const m = fit(tr.map(i => X[i]), tr.map(i => y[i])); if (!m) return NaN;
    te.forEach(i => { ssr += (y[i] - X[i].reduce((s, v, j) => s + v * m.beta[j], 0)) ** 2; });
  }
  return 1 - ssr / sst;
}
function meaning(c, b, yt, std) {
  const u = std ? '1 SD' : 'one unit';
  if (c.kind === 'int') return 'Predicted Y when every X is 0' + (std ? ' (at its average)' : '');
  if (c.kind === 'pos') return yt === 'log' ? `${sign(+(100 * (Math.exp(b) - 1)).toFixed(1))}% vs a midfielder` : `${sign(+b.toFixed(2))} vs a midfielder, other things equal`;
  if (c.kind === 'ia') return `How the effect of one term changes as the other rises (${b > 0 ? 'they reinforce each other' : 'they offset each other'})`;
  const xl = c.t === 'log', yl = yt === 'log';
  if (std) { const w = xl ? 'log X' : 'X'; return yl ? `1 SD more ${w} → ${sign(+(100 * (Math.exp(b) - 1)).toFixed(1))}% Y` : `1 SD more ${w} → ${sign(+b.toFixed(3))} Y`; }
  if (xl && yl) return `1% more X → ${sign(+b.toFixed(2))}% Y (elasticity)`;
  if (!xl && yl) return `${u} more X → ${sign(+(100 * (Math.exp(b) - 1)).toFixed(1))}% Y`;
  if (xl && !yl) return `1% more X → ${sign(+(b / 100).toFixed(3))} Y`;
  return `${u} more X → ${sign(+b.toFixed(3))} Y`;
}
function setupMulti() {
  const opts = sel => Object.entries(MET).map(([k, l]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${l}</option>`).join('');
  $('#my').innerHTML = opts('pts90');
  ['#my', '#myt', '#mpos', '#mstd'].forEach(s => $(s).oninput = drawMulti);
  $('#mposfx').oninput = () => { drawMultiControls(); drawMulti(); };
  $('#mmin').oninput = () => { $('#mminv').textContent = $('#mmin').value; drawMulti(); };
  $('#madd').onclick = () => { const used = new Set(M.xs.map(x => x.k)); M.xs.push({k: Object.keys(MET).find(k => !used.has(k) && k !== $('#my').value) || 'pts', t: 'lin'}); drawMultiControls(); drawMulti(); };
  document.querySelectorAll('#mforms button').forEach(b => b.onclick = () => {
    const f = b.dataset.f; $('#myt').value = f === 'loglog' || f === 'loglin' ? 'log' : 'lin'; M.xs.forEach(x => x.t = f === 'loglog' || f === 'linlog' ? 'log' : 'lin');
    drawMultiControls(); drawMulti(); });
  drawMultiControls(); drawMulti();
}
function drawMultiControls() {
  const opts = sel => Object.entries(MET).map(([k, l]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${l}</option>`).join('');
  $('#mxlist').innerHTML = M.xs.map((x, i) => `<div class="mxrow"><span class="tag">X${i + 1}</span><select data-i="${i}" class="mk" aria-label="Variable ${i + 1}">${opts(x.k)}</select>
    <select data-i="${i}" class="mt" aria-label="Scale of variable ${i + 1}"><option value="lin" ${x.t === 'lin' ? 'selected' : ''}>linear</option><option value="log" ${x.t === 'log' ? 'selected' : ''}>log</option></select>
    ${M.xs.length > 1 ? `<button class="rm" data-i="${i}" aria-label="Remove variable ${i + 1}" title="Remove">×</button>` : ''}</div>`).join('');
  $('#mxlist').querySelectorAll('.mk').forEach(s => s.oninput = () => { M.xs[+s.dataset.i].k = s.value; drawMultiControls(); drawMulti(); });
  $('#mxlist').querySelectorAll('.mt').forEach(s => s.oninput = () => { M.xs[+s.dataset.i].t = s.value; drawMulti(); });
  $('#mxlist').querySelectorAll('.rm').forEach(b => b.onclick = () => {
    const r = +b.dataset.i; M.xs.splice(r, 1);
    const remap = i => i > r ? i - 1 : i;
    M.ints = new Set([...M.ints].map(k => k.split('|').map(Number)).filter(([a, c]) => a !== r && c !== r).map(([a, c]) => `${remap(a)}|${remap(c)}`));
    M.posInt = new Set([...M.posInt].filter(i => i !== r).map(remap));
    drawMultiControls(); drawMulti(); });
  const pairs = []; for (let a = 0; a < M.xs.length; a++) for (let b = a + 1; b < M.xs.length; b++) pairs.push([a, b]);
  const nm = i => MET[M.xs[i].k];
  const posfx = $('#mposfx').checked;
  $('#mints').innerHTML = (pairs.length ? `<span class="lbl">Interactions</span> <button class="pclear" id="mall" type="button">All pairs</button> <button class="pclear" id="mnone" type="button">None</button>
    <div class="chips">${pairs.map(([a, b]) => `<label><input type="checkbox" data-k="${a}|${b}" ${M.ints.has(`${a}|${b}`) ? 'checked' : ''}>${nm(a)} × ${nm(b)}</label>`).join('')}</div>` : '') +
    (posfx ? `<div style="margin-top:10px"><span class="lbl">Does the effect differ by position?</span><div class="chips">${M.xs.map((_, i) => `<label><input type="checkbox" data-p="${i}" ${M.posInt.has(i) ? 'checked' : ''}>${nm(i)} × position</label>`).join('')}</div></div>` : '');
  $('#mints').querySelectorAll('input[data-k]').forEach(c => c.oninput = () => { c.checked ? M.ints.add(c.dataset.k) : M.ints.delete(c.dataset.k); drawMulti(); });
  $('#mints').querySelectorAll('input[data-p]').forEach(c => c.oninput = () => { c.checked ? M.posInt.add(+c.dataset.p) : M.posInt.delete(+c.dataset.p); drawMulti(); });
  if ($('#mall')) { $('#mall').onclick = () => { pairs.forEach(([a, b]) => M.ints.add(`${a}|${b}`)); drawMultiControls(); drawMulti(); }; $('#mnone').onclick = () => { M.ints.clear(); drawMultiControls(); drawMulti(); }; }
}
function drawMulti() {
  const yk = $('#my').value, pos = $('#mpos').value, mn = +$('#mmin').value;
  const rows = D.players.filter(p => p.min >= mn && (!pos || p.pos === pos) && [yk, ...M.xs.map(x => x.k)].every(k => Number.isFinite(p[k])));
  const fail = msg => { $('#mplot').innerHTML = `<p class="mute">${msg}</p>`; $('#mstats').innerHTML = ''; $('#mcoef').innerHTML = ''; $('#mnote').textContent = ''; };
  if (M.xs.some(x => x.k === yk)) return fail('Y is also one of the X variables. Pick a different Y or remove it from X.');
  const ys = scaleVar(rows.map(r => r[yk]), $('#myt').value), y = ys.v;
  const {cols, std} = buildDesign(rows), k = cols.length, n = rows.length;
  if (n <= k + 2) return fail(`Only ${n} players for ${k} terms. Lower the minutes filter or remove terms.`);
  const X = rows.map((_, i) => cols.map(c => c.v[i])), m = fit(X, y);
  if (!m) return fail('Two or more terms carry the same information (perfectly collinear), so the model cannot be fitted. Remove one of them.');
  const e = y.map((v, i) => v - m.pred[i]), sse = e.reduce((a, v) => a + v * v, 0), mu = y.reduce((a, b) => a + b) / n, sst = y.reduce((a, v) => a + (v - mu) ** 2, 0);
  const df = n - k, s2 = sse / df, R2 = 1 - sse / sst, aR2 = 1 - (1 - R2) * (n - 1) / df, F = ((sst - sse) / (k - 1)) / s2, pf = pF(F, k - 1, df);
  const tc = tinv(.05, df), cv = cvR2(X, y);
  const vif = cols.map((c, j) => { if (j === 0) return null; const others = X.map(r => r.filter((_, q) => q !== j)), t = X.map(r => r[j]), f2 = fit(others, t); if (!f2) return Infinity;
    const tm = t.reduce((a, b) => a + b) / n, st_ = t.reduce((a, v) => a + (v - tm) ** 2, 0), se_ = t.reduce((a, v, i) => a + (v - f2.pred[i]) ** 2, 0); return st_ ? 1 / Math.max(se_ / st_, 1e-12) : Infinity; });
  const yl = ys.lab(MET[yk]);
  $('#mcoef').innerHTML = `<thead><tr><th>Term</th><th>Coef.</th><th>Std. error</th><th>t</th><th>p</th><th>95% range</th><th>VIF</th><th class="l">What it means</th></tr></thead><tbody>` +
    cols.map((c, j) => { const b = m.beta[j], se = Math.sqrt(s2 * m.inv[j][j]), t = b / se, p = pT(t, df);
      return `<tr><td>${esc(c.lab)}</td><td>${fmtC(b)}</td><td>${fmtC(se)}</td><td>${r2(t)}</td><td class="${p < .05 ? 'sig' : ''}">${pfmt(p)}</td><td>${fmtC(b - tc * se)} to ${fmtC(b + tc * se)}</td>
        <td class="${vif[j] > 10 ? 'warn' : ''}">${vif[j] == null ? '' : vif[j] === Infinity ? '∞' : r1(vif[j])}</td><td class="l" style="white-space:normal;min-width:240px">${meaning(c, b, $('#myt').value, std)}</td></tr>`; }).join('') + '</tbody>';
  const sig = cols.slice(1).filter((c, j) => pT(m.beta[j + 1] / Math.sqrt(s2 * m.inv[j + 1][j + 1]), df) < .05).length;
  $('#mstats').innerHTML = `<div class="stat"><span>Model</span><b>${esc(yl)}</b></div><div class="stat"><span>Players / terms</span><b>${n} / ${k}</b></div>
    <div class="stat"><span>R²</span><b>${r2(R2)}</b></div><div class="stat"><span>Adjusted R²</span><b>${r2(aR2)}</b></div><div class="stat"><span>Cross-validated R² (5-fold)</span><b>${r2(cv)}</b></div>
    <div class="stat"><span>F-test (all terms)</span><b>F = ${r2(F)}, p ${pfmt(pf)}</b></div><div class="stat"><span>Residual SD</span><b>${fmtC(Math.sqrt(s2))}</b></div>
    <div class="stat"><span>AIC / BIC</span><b>${r1(n * Math.log(sse / n) + 2 * k)} / ${r1(n * Math.log(sse / n) + k * Math.log(n))}</b></div>
    <div class="verdict ${pf < .05 ? '' : 'no'}">${pf < .05 ? `Together the terms explain ${Math.round(R2 * 100)}% of the spread in ${esc(yl)}; ${sig} of ${k - 1} terms are significant on their own.` : 'The terms together do not explain Y better than chance.'}
     ${R2 - cv > .1 ? ' Cross-validated R² is well below R², so the model is fitting noise: drop terms.' : ' Cross-validated R² is close to R², so the fit holds on players it did not see.'}</div>`;
  const pts = rows.map((r, i) => ({...r, _f: m.pred[i], _y: y[i]}));
  scatter($('#mplot'), pts, {x: d => d._f, y: d => d._y, xl: 'Fitted ' + yl, yl: 'Actual ' + yl, diag: true, why: 'outside the filters above'});
  const notes = [];
  if (vif.some(v => v > 10)) notes.push('VIF above 10 (red) means a term overlaps heavily with others, so its own coefficient and p-value are unreliable. Standardising helps with interactions.');
  if (cols.some(c => /\+ /.test(c.lab))) notes.push('Variables with zeros or negatives are logged after adding a small constant, shown in the term name.');
  if (M.ints.size && !std) notes.push('With interactions, each main coefficient is its effect when the other term is 0. Tick "Standardise X" to read them at the average instead.');
  notes.push(`Players with ${mn}+ minutes${pos ? `, ${pos} only` : ''}. p-values assume independent players; ${k - 1} terms tested, so expect about ${r1((k - 1) * .05)} false hits at p < 0.05 by chance.`);
  $('#mnote').textContent = notes.join(' ');
}
const fmtC = v => { const a = Math.abs(v); return a >= 100 ? v.toFixed(0) : a >= 1 ? v.toFixed(2) : a >= .01 ? v.toFixed(3) : v.toExponential(1); };

/* ---------- MODEL / DATA ---------- */
function renderModel() {
  if (typeof renderChecks === 'function') renderChecks();
  drawCal(); drawAcc();
  const row = f => `<div class="t"><div><div class="q">${f.q}</div><div class="a">${f.a}</div></div><div class="s">${f.stat}${f.det ? `<br><span class="mute">could detect ${f.det}</span>` : ''}</div><span class="pill ${f.v === 'adopted' || f.v === 'already in model' ? 'ok' : ''}">${f.v}</span></div>`;
  const top = FINDINGS.filter(f => f.top), rest = FINDINGS.filter(f => !f.top), fails = FINDINGS.filter(f => f.v === 'rejected' || f.v === 'rule dropped').length;
  $('#tests').innerHTML = top.map(row).join(''); $('#tests2').innerHTML = rest.map(row).join(''); $('#nmore').textContent = rest.length;
  $('#nfail').textContent = `${fails} of the ${FINDINGS.length} ideas I tested did not make it.`;
  $('#built').textContent = D.built; $('#horizon').textContent = 'GW' + D.next_gws.join(', GW'); $('#ncheck').textContent = D.check.length + ' player-weeks';
}

/* ---------- boot ---------- */
fetch('data.json', {cache: 'no-cache'}).then(r => r.json()).then(d => {
  D = d; D.players.forEach(prep);
  NAMES = ['ClaudePro', 'My team', 'FreeHitter', 'NoLimit'];
  T = Object.fromEntries(NAMES.map(n => [n, {...TEAMS[n], w: n === 'FreeHitter' || n === 'NoLimit' ? D.league[n] : D.league[n].map(r => r.total)}]));
  $('#stamp').textContent = `updated after GW${D.last_gw}${D.provisional ? ' (bonus points provisional)' : ''}`;
  const L = [['github', 'GitHub'], ['linkedin', 'LinkedIn'], ['email', 'Email']].filter(([k]) => LINKS[k]).map(([k, l]) => `<a href="${k === 'email' ? 'mailto:' + LINKS[k] : LINKS[k]}">${l}</a>`).join(' · ');
  document.querySelectorAll('.links').forEach(e => e.innerHTML = L); if (!L) $('#contactrow').hidden = true;
  document.querySelectorAll('.lastgw').forEach(e => e.textContent = D.last_gw);
  document.querySelectorAll('.nextgw').forEach(e => e.textContent = D.next_gws[0]);
  $('#np').textContent = D.players.length;
  setupFind();
  route();
});
