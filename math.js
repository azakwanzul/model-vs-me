/* Math page. Numbers from portfolio/math_data.py (D.math). Power iteration, matrix powers and Fourier sums run live in the browser. */
const M2 = {sq: 'My team', paths: [], v: null, k: 0, run: null, team: 'My team', spin: null, t: 0};
const cx = ([a, b], n = 2) => `${a.toFixed(n).replace('-', '−')} ${b < 0 ? '−' : '+'} ${Math.abs(b).toFixed(n)}i`;
const mabs = ([a, b]) => Math.hypot(a, b);
const svgOpen = (W, H, label) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label}">`;
const txt = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.f || 11}" text-anchor="${o.a || 'middle'}" fill="${col(o.c || '--ink3')}"${o.w ? ` font-weight="${o.w}"` : ''}>${s}</text>`;
const matMul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((a, v, k) => a + v * B[k][j], 0)));
const expo = v => v < 1e-17 ? '0' : v.toExponential(1).replace('e-', ' × 10<sup>−') + '</sup>';
const shade = (v, max) => `<V fill="${col(v >= 0 ? '--pos' : '--neg')}" fill-opacity="${Math.min(1, Math.abs(v) / max).toFixed(3)}"`.slice(3);

const found = (n, html) => $('#f' + n).innerHTML = html;
const CLUB = s => { const c = D.clubs.find(c => c.short === s); return c ? c.name : s; };
const pc = v => Math.round(v * 100) + '%';
const statRow = (a, b) => `<div class="stat"><span>${a}</span><b style="text-align:right">${b}</b></div>`;
/* horizontal bars: rows = [label, value, text, colour variable, optional marker value] */
function hbars(el, rows, label, o = {}) {
  const W = width(el), rh = o.rh || 26, l = o.l || 110, H = rows.length * rh + 4, mx = o.max || Math.max(...rows.map(q => Math.max(q[1], q[4] || 0)), 1e-9), xs = scale(0, mx, l, W - (o.r || 52));
  el.innerHTML = svgOpen(W, H, label) + rows.map((q, i) => { const y = i * rh; return `<g data-i="${i}"><rect x="0" y="${y}" width="${W}" height="${rh}" fill="transparent"/>` + txt(l - 8, y + rh / 2 + 4, esc(q[0]), {a: 'end', c: '--ink', f: 12.5}) + `<rect x="${l}" y="${y + 4}" width="${Math.max(1.5, xs(q[1]) - l)}" height="${rh - 8}" rx="3" fill="${col(q[3])}"/>` + (q[4] != null ? `<line x1="${xs(q[4])}" x2="${xs(q[4])}" y1="${y + 1}" y2="${y + rh - 1}" stroke="${col('--bg')}" stroke-width="5"/><line x1="${xs(q[4])}" x2="${xs(q[4])}" y1="${y + 2}" y2="${y + rh - 2}" stroke="${col('--ink')}" stroke-width="2"/>` : '') + txt(Math.max(xs(q[1]), q[4] != null ? xs(q[4]) : 0) + 7, y + rh / 2 + 4, q[2], {a: 'start', c: '--ink', f: 12.5}) + '</g>'; }).join('') + '</svg>';
}

/* 1. Shadow price */
function mShadow(S) {
  const r = S.rules, no = r[0][2], el = $('#s-curve'), W = width(el), H = 250, p = {l: 40, r: 14, t: 12, b: 42}, X = S.curve.map(q => q[0]), Y = S.curve.map(q => q[1]), yt = niceTicks(Math.min(...Y) - 1, Math.max(...Y), 5), xs = scale(X[0], X.at(-1), p.l, W - p.r), ys = scale(yt[0], yt.at(-1), H - p.b, p.t);
  found(1, `Surprisingly little: about <b>${S.price.toFixed(1)} points a week</b>. Even with <b>unlimited money</b>, the best team only gains about <b>${no.toFixed(1)} points a week</b>. That's because the model sees plenty of good cheap players, and only eleven can play. So don't chase price rises; pick the right players.`);
  el.innerHTML = svgOpen(W, H, 'Forecast points a week for the best team at each budget') + axes(W, H, p, xs, ys, X.filter(v => v % 5 === 0), yt, 'Budget (£ million)', 'Points a week') + `<line x1="${xs(100)}" x2="${xs(100)}" y1="${p.t}" y2="${H - p.b}" stroke="${col('--ink3')}" stroke-dasharray="4 3"/>` + txt(xs(100) - 6, H - p.b - 8, 'the real budget', {a: 'end', c: '--ink2'}) +
    `<polyline fill="none" stroke="${col('--pos')}" stroke-width="3" points="${S.curve.map(q => xs(q[0]) + ',' + ys(q[1])).join(' ')}"/>` + S.curve.map((q, i) => `<circle data-i="${i}" cx="${xs(q[0])}" cy="${ys(q[1])}" r="5.5" fill="${col('--pos')}" stroke="${col('--bg')}" stroke-width="2"/>`).join('') + '</svg>';
  bindHover(el, i => `£${X[i]}m: ${Y[i].toFixed(1)} points a week`);
  const short = ['No budget', 'No club limit', 'Any mix of positions', 'Any line-up shape'];
  hbars($('#s-rules'), r.map((q, i) => [short[i], Math.max(0, q[2]), '+' + q[2].toFixed(1), '--pos']), 'Points a week gained without each rule', {l: 140, rh: 34});
  bindHover($('#s-rules'), i => `${r[i][0]}<br>Without it you could ${r[i][1]}`);
  $('#x1').innerHTML = statRow('Shadow price of the budget', `${S.price.toFixed(3)} points a week per £1m`) + statRow('So £0.1m is worth', `${(S.price / 10).toFixed(3)} points a week`) + statRow('Best team at £100m', S.xi.map(esc).join(', ')) + statRow('Difference between the two ways of solving it', expo(S.dual_gap));
}

/* 2. Random walk, drawn as my lead */
function mWalk(R) {
  const el = $('#w-fan'), g = R.gap.map(v => -v), n = g.length, N = 38, W = width(el), H = Math.max(280, Math.min(380, W * .4)), p = {l: 46, r: 16, t: 14, b: 42}, F = R.fan.map(f => f.map(v => -v)).reverse(), now = g[n - 1];
  const lead = now > 0;
  found(2, `Probably ${R.p_me > R.p_cp ? 'me' : 'ClaudePro'}, but it's far from over. In <b>${pc(Math.max(R.p_me, R.p_cp))}</b> of 20,000 imagined seasons ${R.p_me > R.p_cp ? 'I finish ahead' : 'ClaudePro finishes ahead'}. The lead is ${Math.abs(now)} points with ${R.left} weeks to go, and one normal week can move it by ${Math.round(R.sd)}. The lead changes hands at least once in about <b>${Math.round(R.p_switch * 10)} out of 10</b> of them.`);
  const yt = niceTicks(Math.min(...F[0], ...g, ...M2.paths.flat()), Math.max(...F[4], ...g, ...M2.paths.flat()), 6), xs = scale(1, N, p.l, W - p.r), ys = scale(yt[0], yt.at(-1), H - p.b, p.t);
  const band = (a, b, o) => `<polygon points="${[[n, now], ...F[a].map((v, i) => [n + 1 + i, v])].map(q => xs(q[0]) + ',' + ys(q[1])).join(' ')} ${[...F[b].map((v, i) => [n + 1 + i, v]).reverse(), [n, now]].map(q => xs(q[0]) + ',' + ys(q[1])).join(' ')}" fill="${col('--pos')}" fill-opacity="${o}"/>`;
  let s = svgOpen(W, H, 'My lead over ClaudePro so far and the range of possible futures') + axes(W, H, p, xs, ys, (W < 500 ? [1, 10, 20, 30, 38] : [1, 5, 10, 15, 20, 25, 30, 35, 38]), yt, 'Gameweek', 'My lead (points)') + band(0, 4, .16) + band(1, 3, .28) + `<line x1="${p.l}" x2="${W - p.r}" y1="${ys(0)}" y2="${ys(0)}" stroke="${col('--ink')}" stroke-width="1.5"/>` + txt(p.l + 6, ys(0) + 15, 'below this line ClaudePro is ahead', {a: 'start', c: '--ink2'});
  M2.paths.forEach((q, i) => s += `<polyline fill="none" stroke="${col('--neg')}" stroke-width="${i === M2.paths.length - 1 ? 2.5 : 1.2}" stroke-opacity="${i === M2.paths.length - 1 ? 1 : .5}" points="${[now, ...q].map((v, k) => xs(n + k) + ',' + ys(v)).join(' ')}"/>`);
  s += `<polyline fill="none" stroke="${col('--ink')}" stroke-width="3" points="${g.map((v, i) => xs(i + 1) + ',' + ys(v)).join(' ')}"/><circle cx="${xs(n)}" cy="${ys(now)}" r="6" fill="${col('--ink')}" stroke="${col('--bg')}" stroke-width="2"/>`;
  el.innerHTML = s + `</svg><div class="legend"><span><i class="sw" style="border-color:var(--ink)"></i>What really happened</span><span><i class="dot" style="background:var(--pos);opacity:.5;border-radius:2px"></i>Half of futures land here</span><span><i class="dot" style="background:var(--pos);opacity:.22;border-radius:2px"></i>8 in 10 land here</span><span><i class="sw" style="border-color:var(--neg)"></i>A future you rolled</span></div>`;
  const z = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()), won = M2.paths.filter(q => q.at(-1) > 0).length;
  $('#w-note').textContent = M2.paths.length ? `${M2.paths.length} rolled: I finish ahead in ${won}. This one ends ${Math.abs(Math.round(M2.paths.at(-1).at(-1)))} points ${M2.paths.at(-1).at(-1) > 0 ? 'in my favour' : 'in ClaudePro\'s favour'}.` : '';
  $('#w-roll').onclick = () => { const mu = R.mu + R.mu_sd * z(); let v = -now; M2.paths.push(Array.from({length: R.left}, () => -(v += mu + R.sd * z()))); if (M2.paths.length > 25) M2.paths.shift(); mWalk(R); };
  $('#w-clear').onclick = () => { M2.paths = []; mWalk(R); };
  $('#x2').innerHTML = statRow('Weekly step size σ', `${R.sd.toFixed(1)} points`) + statRow('ClaudePro\'s true edge μ, best guess and spread', `${sign(+R.mu.toFixed(1))} ± ${R.mu_sd.toFixed(1)} points a week`) + statRow('I finish ahead: simulated and by formula', `${(R.p_me * 100).toFixed(1)}% and ${((1 - R.exact) * 100).toFixed(1)}%`);
}

/* 3. Nash equilibrium */
function mNash(K) {
  const fav = K.names[0], draw = () => {
    const d = +$('#n-d').value, r = K.rows[d], rows = v => K.names.map((nm, i) => [nm, v[i], v[i] > 0 && v[i] < .005 ? '<1%' : pc(v[i]), '--pos']);
    $('#n-out').textContent = d; hbars($('#n-me'), rows(r.me).map(q => [q[0], q[1], q[2], '--ink']), 'How often I should captain each player', {max: 1}); hbars($('#n-riv'), rows(r.riv).map(q => [q[0], q[1], q[2], '--neg']), 'How often the leader should captain each player', {max: 1});
    $('#n-note').innerHTML = `<div class="verdict no">${d === 0 ? `We're level, so there's nothing to chase. Both sides should simply take the best captain, ${esc(fav)}. It's a fair coin: 50% each.` : `Playing this plan, I catch up <b>${r.win < .1 ? (r.win * 100).toFixed(1) + '%' : pc(r.win)}</b> of the time. If I always picked ${esc(fav)}, the leader could copy me and I'd have <b>no chance</b>.`}</div>`;
  };
  const beh = K.rows.slice(1, 8), never = beh.every(r => r.me[0] < .005), avg = Math.round(beh.reduce((a, r) => a + r.riv[0], 0) / beh.length * 100);
  found(3, never ? `<b>Anyone but ${esc(fav)}.</b> He's the best captain, so the leader will probably pick him too, and then nothing changes. If you're behind, choose someone good but different. If you're ahead, mostly play it safe: the leader's best plan is ${esc(fav)} about ${avg}% of the time. This is for the last week, when there's no time left to catch up slowly.` : `Pick ${esc(fav)} less often than the leader does. If you both choose him, nothing changes. If you're ahead, copy the favourite; if you're behind, be different.`);
  $('#n-d').oninput = draw; draw();
  $('#x3').innerHTML = statRow('Simulated gameweeks behind each chance', K.n.toLocaleString()) + statRow('Both sides agree on the answer to within', expo(Math.max(...K.rows.map(r => r.gap)))) + '<p class="note">Players with nearly equal forecasts can swap places between updates, so read the bars as "one of these", not as exact percentages.</p>';
}



function jumpList(page, box) {
  $(box).innerHTML = [...document.querySelectorAll(`#${page} .part, #${page} .ex`)].filter(e => !e.hidden && e.id !== 'mwords' && !e.hasAttribute('data-skip')).map((e, i) => e.matches('.part') ? `${i ? '</div>' : ''}<div><b>${e.textContent}</b>` : `<button data-go="${e.id}">${e.querySelector('h3').textContent.replace(/^(\d+)/, '<span>$1</span>')}</button>`).join('') + '</div>';
  $(box).querySelectorAll('button').forEach(b => b.onclick = () => document.getElementById(b.dataset.go).scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}));
}
function renderMath() {
  const X = D.math, Y = D.phd; if (!X || !Y) return;
  const draw = {1: () => mShadow(X.shadow), 2: () => mWalk(X.walk), 3: () => mNash(X.nash), 8: () => mMarkov(X.markov), 21: () => pStop(Y.stop), 26: () => pEval(Y.evalue),
    29: () => pKalman(Y.kalman), 30: () => pCausal(Y.causal), 31: () => pDemand(Y.demand), 32: () => pMeasure(Y.measure)};
  Object.values(draw).forEach(f => f());
  // the chart inside this closed box has no width yet, so draw it again when the box opens
  document.querySelectorAll('#math details[data-n="8"]').forEach(d => d.ontoggle = () => { if (d.open) draw[8](); });
  jumpList('math', '#mjump');
}



/* complex plane with unit circle; pts = [[re, im], label, colour var] */
function plane(el, pts, label) {
  const W = Math.min(width(el), 340), p = 26, R = W / 2 - p, c = W / 2, X = v => c + v * R, Y = v => c - v * R;
  let s = svgOpen(W, W, label) + `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="${col('--ink3')}"/><line x1="6" x2="${W - 6}" y1="${c}" y2="${c}" stroke="${col('--rule')}"/><line y1="6" y2="${W - 6}" x1="${c}" x2="${c}" stroke="${col('--rule')}"/>` + txt(8, c - 6, 'real', {a: 'start'}) + txt(c + 6, 14, 'imaginary', {a: 'start'}) + txt(X(1) - 4, c + 14, '1', {a: 'end'}) + txt(c + 5, Y(1) + 14, 'i', {a: 'start'});
  pts.forEach(([z, , cl], i) => s += `<line x1="${c}" y1="${c}" x2="${X(z[0])}" y2="${Y(z[1])}" stroke="${col(cl)}" stroke-opacity=".5"/><circle data-i="${i}" cx="${X(z[0])}" cy="${Y(z[1])}" r="6.5" fill="${col(cl)}" stroke="${col('--bg')}" stroke-width="2"/>`);
  el.innerHTML = s + '</svg>'; bindHover(el, i => `${pts[i][1]}<br>λ = ${cx(pts[i][0], 3)}<br>size |λ| = ${mabs(pts[i][0]).toFixed(3)}`);
}

/* 3. Markov */
function mMarkov(K) {
  const draw = () => {
    const k = +$('#mk').value; let Q = K.P; for (let i = 1; i < k; i++) Q = matMul(Q, K.P);
    $('#mk-out').textContent = k;
    $('#m-markov').innerHTML = `<thead><tr><th class="l">From ↓ to →</th>${K.states.map(x => `<th style="white-space:normal">${x}</th>`).join('')}</tr></thead><tbody>${Q.map((r, i) => `<tr><td class="l" style="white-space:normal">${K.states[i]}</td>${r.map(v => `<td style="background:rgba(11,87,208,${(v * 1.5).toFixed(2)});color:${v > .36 ? '#fff' : 'inherit'}">${(v * 100).toFixed(1)}%</td>`).join('')}</tr>`).join('')}<tr><td class="l"><b>In the long run</b></td>${K.pi.map(v => `<td><b>${(v * 100).toFixed(1)}%</b></td>`).join('')}</tr></tbody>`;
  };
  $('#mk').oninput = draw; draw();
  plane($('#m-circle'), K.eigs.map((z, i) => [z, `Eigenvalue ${i + 1}${i === 0 ? ': always 1' : ''}`, i === 0 ? '--ink' : '--pos']), 'Eigenvalues of the weekly transition matrix inside the unit circle');
  const real = K.hot_p < .05;
  const b = K.P[3][3], q = K.P[1][3];
  found(8, `<b>${real ? 'A little.' : 'Hardly at all.'}</b> After a big week, the chance of another is <b>${pc(b)}</b>. After a quiet week it is still <b>${pc(q)}</b>. ${real ? '' : 'That small gap is mostly because some players are simply better, not because they are "hot". '}What does carry on is <b>playing at all</b>: a player who missed this week has a ${pc(K.P[0][0])} chance of missing the next one.`);
  $('#m-markovnote').innerHTML = statRow('Memory kept each week (second eigenvalue)', mabs(K.eigs[1]).toFixed(2)) + statRow('The same with each player\'s weeks shuffled', `${K.shuffle[0].toFixed(2)} (p ${K.p < .002 ? '≈ 0.001' : K.p.toFixed(3)})`) + statRow('Counting only weeks they played', K.hot.toFixed(2)) + statRow('The same, shuffled', `${K.hot_shuffle[0].toFixed(2)} (p ${K.hot_p})`) + `<p class="note">Shuffling puts each player's weeks in a random order, which destroys any streaks but keeps how good he is. If the real number is no bigger than the shuffled one, there are no real streaks. ${K.players} players with at least 450 minutes.</p>`;
}




/* Three live answers on the Overview page */
function goEx(n) { addEventListener('hashchange', () => document.getElementById('ex' + n).scrollIntoView(), {once: true}); location.hash = 'math'; }
function mathTeaser() {
  const X = D.math, el = $('#mteaser'); if (!X || !el) return;
  const R = X.walk;
  const rows = [[2, pc(Math.max(R.p_me, R.p_cp)), `is the chance ${R.p_me > R.p_cp ? 'I finish' : 'ClaudePro finishes'} ahead`, 'Who will finish ahead?'], [1, X.shadow.price.toFixed(1), 'points a week is all an extra £1m is worth', 'What is more money worth?']];
  rows.push([21, Math.round(Math.max(...D.phd.stop.C)) + '+', 'forecast points: worth playing Triple Captain for, from GW20', 'When do I use my best chip?']);
  el.innerHTML = rows.map(q => `<button data-n="${q[0]}"><span>${q[3]}</span><b>${q[1]}</b><em>${q[2]}</em></button>`).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => goEx(b.dataset.n));
}





RENDER.math = renderMath;

/* Questions with graduate-level tools. Numbers from portfolio/phd_data.py (D.phd) */
const PH = {season: null, club: null};
const press = (box, k, fn) => document.querySelectorAll(box + ' button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.k === String(k)); b.onclick = () => fn(b.dataset.k); });
const line = (pts, c, w, extra = '') => `<polyline fill="none" stroke="${col(c)}" stroke-width="${w}" points="${pts.map(q => q.join(',')).join(' ')}"${extra}/>`;
const key = rows => `<div class="legend">${rows.map(([c, t, dash]) => `<span><i class="${dash ? 'sw' + (dash === 1 ? '' : ' dash') : 'dot'}" style="${dash ? 'border-color' : 'background'}:var(${c})"></i>${t}</span>`).join('')}</div>`;
const minus = s => String(s).replace('-', '−');
const pTxt = p => p < .001 ? 'p under 0.001' : `p ${p.toFixed(p < .1 ? 3 : 2)}`;

function pStop(S) {
  const m = S.mean, n = S.rows.length; if (!PH.season) PH.season = S.rows.at(-1).season;
  found(21, `<b>Wait for a really good week, but get less picky as the season runs out.</b> Over ${n} past seasons this rule's captain scored <b>${m.a.toFixed(0)} points</b> on average. Playing the chip in a random week gave ${m.avg_a.toFixed(0)}. The big weeks are usually when one club plays twice. ${n} seasons is a small sample, so trust the idea more than the exact number.`);
  $('#ps-s').innerHTML = S.rows.map(r => `<option${r.season === PH.season ? ' selected' : ''}>${r.season}</option>`).join(''); $('#ps-s').onchange = e => { PH.season = e.target.value; pStop(S); };
  const r = S.rows.find(q => q.season === PH.season), V = S.V[r.season], el = $('#ps-c'), W = width(el), H = 300, p = {l: 46, r: 14, t: 16, b: 42}, yt = niceTicks(0, Math.max(...V, ...r.C) + 1, 5), xs = scale(20, 38, p.l + 10, W - p.r - 10), ys = scale(0, yt.at(-1), H - p.b, p.t), i0 = S.weeks.indexOf(r.week);
  el.innerHTML = svgOpen(W, H, 'Best captain forecast each week against the level worth accepting') + axes(W, H, p, xs, ys, W < 500 ? [20, 24, 28, 32, 36] : S.weeks, yt, 'Gameweek', 'Forecast points') + line(S.weeks.map((w, i) => [xs(w), ys(r.C[i])]), '--neg', 3) +
    V.map((v, i) => `<circle data-i="${i}" cx="${xs(S.weeks[i])}" cy="${ys(v)}" r="${i === i0 ? 9 : 5.5}" fill="${col(i === i0 ? '--neg' : i < i0 ? '--ink' : '--gray')}" stroke="${col('--bg')}" stroke-width="2"/>`).join('') + txt(xs(r.week), ys(V[i0]) - 14, 'play it here', {c: '--ink', w: 600, f: 12.5}) + '</svg>' + key([['--neg', 'Good enough to stop waiting', 1], ['--ink', 'Best captain that week: keep waiting'], ['--gray', 'Weeks you never got to see']]) +
    `<p class="note">In ${r.season} the rule says GW${r.week}. That captain really scored ${r.a.toFixed(0)} points, and the chip adds that many on top. The best possible week would have given ${r.hind_a.toFixed(0)}.</p>`;
  bindHover(el, i => `GW${S.weeks[i]}: best captain forecast ${V[i].toFixed(1)}<br>Worth accepting from ${r.C[i].toFixed(1)}`);
  $('#x21').innerHTML = [['This rule', 'f', 'a'], ['Play it in GW20', 'first_f', 'first_a'], ['Wait until GW38', 'last_f', 'last_a'], ['Random week', 'avg_f', 'avg_a']].map(q => statRow(q[0], `forecast ${m[q[1]].toFixed(1)}, real ${m[q[2]].toFixed(1)}`)).join('') + statRow('Perfect hindsight', `real ${m.hind_a.toFixed(1)}`);
}

function pEval(E) {
  const n = E.D.length, now = E.e.at(-1), proof = now >= 20;
  found(26, proof ? `<b>Yes, there is real evidence of a difference.</b> My £1 has grown to £${now.toFixed(0)}.` : `<b>I can't tell yet.</b> My £1 is now worth ${now < 1 ? `${Math.round(now * 100)}p` : '£' + now.toFixed(2)}, and I'd need £20 to call it proof. Even if one team really were 4 points a week better, I'd usually need about <b>${E.need['4'][0]} weeks</b> to prove it. That's nearly ${Math.round(E.need['4'][0] / 38)} seasons.`);
  const el = $('#pe-c'), W = width(el), H = 280, p = {l: 46, r: 14, t: 14, b: 42}, Y = [1, ...E.e], mx = Math.max(2, ...Y), yt = niceTicks(0, mx, 4), xs = scale(0, n, p.l, W - p.r), ys = scale(0, yt.at(-1), H - p.b, p.t);
  el.innerHTML = svgOpen(W, H, 'Value of one pound bet each week against the two teams being equal') + axes(W, H, p, xs, ys, W < 460 ? [0, 4, 8, 12] : Array.from({length: n + 1}, (_, i) => i).filter(i => i % 2 === 0), yt, 'Gameweek', 'Pounds') + `<line x1="${p.l}" x2="${W - p.r}" y1="${ys(1)}" y2="${ys(1)}" stroke="${col('--ink3')}" stroke-dasharray="5 4"/>` + line(Y.map((v, i) => [xs(i), ys(v)]), '--pos', 3) + Y.map((v, i) => `<circle data-i="${i}" cx="${xs(i)}" cy="${ys(v)}" r="5" fill="${col('--pos')}" stroke="${col('--bg')}" stroke-width="2"/>`).join('') + txt(W - p.r, ys(mx) + 12, mx < 20 ? '£20 is far above this chart ↑' : '', {a: 'end', c: '--ink2'}) + '</svg>';
  bindHover(el, i => i ? `GW${i}: I ${E.D[i - 1] >= 0 ? 'won' : 'lost'} by ${Math.abs(E.D[i - 1])}<br>my £1 is worth £${Y[i].toFixed(2)}` : 'Start with £1');
  hbars($('#pe-b'), [['Ordinary test', E.peek_t, pc(E.peek_t), '--neg'], ['Betting test', E.peek_e, E.peek_e < .01 ? 'under 1%' : pc(E.peek_e), '--pos']], 'Chance of a false alarm over a season', {l: 110, r: 70, rh: 36, max: Math.max(.3, E.peek_t)});
  $('#pe-n').innerHTML = `<p class="note">Two equal teams, checked every week from GW5. An ordinary test, meant to be wrong 5% of the time, shouts "proof!" in ${pc(E.peek_t)} of seasons. The betting test doesn't, so it's safe to keep looking.</p>`;
  $('#x26').innerHTML = statRow('My true weekly edge could be anywhere from', `${minus(E.lo)} to ${sign(E.hi)} points`) + statRow('Average weekly gap so far', `${sign(E.mean)} points (spread ${E.sd})`) + Object.entries(E.need).map(([k, v]) => statRow(`Weeks needed if the true edge is ${k} points`, v[0] >= 400 ? 'over 400' : v[0])).join('');
}

function pKalman(K) {
  const C = K.clubs, m = K.mse, f = $('#pk-f'), W = width(f), rh = 23, l = 46, H = C.length * rh + 34, lo = Math.min(...C.map(c => c.m - 1.28 * c.sd)), hi = Math.max(...C.map(c => c.m + 1.28 * c.sd)), xs = scale(lo, hi, l, W - 12), tie = (C[0].m - C[1].m) < C[0].sd; if (!PH.club) PH.club = C[0].s;
  found(29, `<b>${CLUB(C[0].s)}${tie ? `</b> and <b>${CLUB(C[1].s)}` : ''}</b>, about ${C[0].m.toFixed(1)} goals a match better than an average club. ${CLUB(C.at(-1).s)} are the weakest. This beats just averaging the last ten results easily. But <b>the bookmakers are still better</b>, and the model already listens to them, so this isn't added.`);
  const tk = niceTicks(lo, hi, 5).filter(t => t >= lo && t <= hi);
  f.innerHTML = svgOpen(W, H, 'Club strength with uncertainty') + tk.map(t => `<line x1="${xs(t)}" x2="${xs(t)}" y1="0" y2="${H - 26}" stroke="${col(t === 0 ? '--ink3' : '--rule')}"/>` + txt(xs(t), H - 10, sign(t))).join('') + C.map((c, i) => { const y = i * rh + rh / 2; return `<g data-i="${i}" style="cursor:pointer"><rect x="0" y="${i * rh}" width="${W}" height="${rh}" fill="transparent"/>` + txt(l - 8, y + 4, c.s, {a: 'end', c: '--ink', f: 12, w: c.s === PH.club ? 700 : 400}) + `<line x1="${xs(c.m - 1.28 * c.sd)}" x2="${xs(c.m + 1.28 * c.sd)}" y1="${y}" y2="${y}" stroke="${col('--pos')}" stroke-width="5" stroke-opacity=".28" stroke-linecap="round"/><circle cx="${xs(c.m)}" cy="${y}" r="5.5" fill="${col(c.s === PH.club ? '--neg' : '--pos')}"/></g>`; }).join('') + '</svg>';
  bindHover(f, i => `<b>${CLUB(C[i].s)}</b><br>${sign(+C[i].m.toFixed(2))} goals a match`); f.querySelectorAll('[data-i]').forEach(e => e.onclick = () => { hideTip(); PH.club = C[+e.dataset.i].s; pKalman(K); });
  $('#pk-s').innerHTML = [...C].sort((a, b) => CLUB(a.s).localeCompare(CLUB(b.s))).map(c => `<option value="${c.s}"${c.s === PH.club ? ' selected' : ''}>${CLUB(c.s)}</option>`).join(''); $('#pk-s').onchange = e => { PH.club = e.target.value; pKalman(K); };
  const c = C.find(q => q.s === PH.club), el = $('#pk-c'), w = width(el), h = 230, p = {l: 46, r: 12, t: 12, b: 42}, n = c.path.length, yt = niceTicks(Math.min(-.5, ...c.path.map(q => q[0] - 1.28 * q[1])), Math.max(.5, ...c.path.map(q => q[0] + 1.28 * q[1])), 5), x = scale(1, n, p.l + 6, w - p.r - 6), y = scale(yt[0], yt.at(-1), h - p.b, p.t);
  el.innerHTML = svgOpen(w, h, 'Strength of one club through the season') + axes(w, h, p, x, y, c.path.map((_, i) => i + 1).filter(i => i % 2 === 1), yt, 'Match', 'Goals better than average') + `<polygon points="${[...c.path.map((q, i) => x(i + 1) + ',' + y(q[0] + 1.28 * q[1])), ...c.path.map((q, i) => x(i + 1) + ',' + y(q[0] - 1.28 * q[1])).reverse()].join(' ')}" fill="${col('--neg')}" fill-opacity=".14"/>` + line(c.path.map((q, i) => [x(i + 1), y(q[0])]), '--neg', 3) + c.path.map((q, i) => `<circle data-i="${i}" cx="${x(i + 1)}" cy="${y(q[0])}" r="8" fill="transparent"/>`).join('') + '</svg>'; bindHover(el, i => `after match ${i + 1}: ${sign(+c.path[i][0].toFixed(2))}`);
  $('#pk-n').innerHTML = '<p class="note">One match is so random that the line only moves a little each time. That\'s the filter doing its job: it doesn\'t panic after one bad result.</p>';
  $('#x29').innerHTML = [['Last ten results, averaged', 'rolling'], ['This filter', 'kalman'], ['Bookmakers', 'books']].map(q => statRow(`Squared error: ${q[0].toLowerCase()}`, m[q[1]].toFixed(2))).join('') + statRow('Matches in the test', K.n.toLocaleString()) + statRow('Better than the ten-match average', pTxt(K.vs_roll[3])) + statRow('Worse than the bookmakers', pTxt(K.vs_books[3])) + statRow('Adds anything on top of the bookmakers?', `no (${pTxt(K.extra_beyond_books[1])})`) + statRow('Home advantage', `${K.home.toFixed(2)} goals`);
}

function pCausal(C) {
  const up = C.after - C.before, cu = C.ctrl_after - C.ctrl_before;
  found(30, `<b>There's no sign that it does.</b> Clubs do improve after a sacking, by ${up.toFixed(1)} goals a match. But clubs in an equally bad run that <b>kept</b> their manager improved by ${cu.toFixed(1)}. A terrible run usually ends by itself. Once that's accounted for, the new manager's own effect is <b>about ${Math.abs(C.dml) < .05 ? 'zero' : minus(C.dml.toFixed(1)) + ' goals'}</b>.`);
  const el = $('#pm-c'), W = width(el), H = 290, p = {l: 46, r: 16, t: 22, b: 36}, yt = [-1.5, -1, -.5, 0, .5], x = [p.l + (W - p.l - p.r) * .22, p.l + (W - p.l - p.r) * .78], ys = scale(-1.5, .5, H - p.b, p.t), L = [['--neg', C.before, C.after], ['--pos', C.ctrl_before, C.ctrl_after]];
  el.innerHTML = svgOpen(W, H, 'Goal difference before and after, with and without a new manager') + yt.map(t => `<line x1="${p.l}" x2="${W - p.r}" y1="${ys(t)}" y2="${ys(t)}" stroke="${col(t === 0 ? '--ink3' : '--rule')}"/>` + txt(p.l - 8, ys(t) + 4, sign(t), {a: 'end'})).join('') + txt(x[0], H - 12, 'Five matches before', {c: '--ink2', f: 12}) + txt(x[1], H - 12, 'Five matches after', {c: '--ink2', f: 12}) + L.map(([c, a, b], i) => line([[x[0], ys(a)], [x[1], ys(b)]], c, 4) + [[x[0], a], [x[1], b]].map((q, k) => `<circle cx="${q[0]}" cy="${ys(q[1])}" r="7" fill="${col(c)}" stroke="${col('--bg')}" stroke-width="2"/>` + txt(q[0] + (k ? 14 : -14), ys(q[1]) + 4, sign(q[1]), {a: k ? 'start' : 'end', c: '--ink', f: 12.5})).join('')).join('') + `<text transform="translate(12 ${H / 2}) rotate(-90)" font-size="12" text-anchor="middle" fill="${col('--ink2')}">Goal difference a match</text></svg>` + key([['--neg', 'Changed manager', 1], ['--pos', 'Kept manager', 1]]);
  $('#pm-n').innerHTML = statRow('Before and after only', `${sign(C.naive[0])} goals a match`) + statRow('After removing what was coming anyway', `${sign(C.dml)} goals a match`) + `<div class="verdict no">The first number looks like proof. The second shows why it isn't. This is called <b>regression to the mean</b>: after something extreme, things usually drift back to normal.</div>`;
  $('#x30').innerHTML = statRow('Manager changes', C.events) + statRow('Equally bad runs without a change', C.ctrl_n) + statRow('Likely range for the true effect', `${minus(C.lo)} to ${sign(C.hi)} goals a match`) + statRow('p-value', C.p.toFixed(2));
}

function pDemand(Q) {
  const ix = k => Q.names.indexOf(k), up = v => Math.exp(v) - 1, big = ix('big'), luck = ix('luck'), T2 = [['big', 'Plays for a big-six club'], ['luck', 'One lucky point a match, last 3'], ['deserved', 'One deserved point a match, last 10'], ['fixture', 'One goal better fixture'], ['price', 'Costs £1m more']], sig = (b, s) => Math.abs(b / s) > 1.96;
  found(31, `<b>Yes: big names and lucky streaks.</b> A player at a big-six club is picked about <b>${(up(Q.beta[big]) + 1).toFixed(1)} times as often</b> as a similar player elsewhere, yet scores <b>${Math.abs(Q.pts[big]).toFixed(1)} points ${Q.pts[big] < 0 ? 'fewer' : 'more'}</b> a match. People also chase recent luck, which is worth almost nothing afterwards.`);
  const a = T2.map(([k, t]) => { const i = ix(k); return [t, Q.beta[i], Q.se[i], Q.pts[i], Q.pts_se[i]]; }), draw = (el, f, v, s, mx) => { const W = width(el), rh = 40, H = rh * a.length, lo = Math.min(0, ...a.map(v)), xs = scale(lo * 1.25, mx || Math.max(...a.map(v)) * 1.25, 8, W - 50); el.innerHTML = svgOpen(W, H, 'Effect of each trait') + `<line x1="${xs(0)}" x2="${xs(0)}" y1="0" y2="${H}" stroke="${col('--ink3')}"/>` + a.map((q, i) => { const y = i * rh, z = v(q), x0 = Math.min(xs(0), xs(z)); return txt(xs(0) + 4, y + 13, q[0], {a: 'start', c: '--ink2', f: 12}) + `<rect x="${x0}" y="${y + 18}" width="${Math.max(2, Math.abs(xs(z) - xs(0)))}" height="15" rx="3" fill="${col(!s(q) ? '--gray' : z < 0 ? '--neg' : '--pos')}"/>` + txt(Math.max(xs(0), xs(z)) + 7, y + 30, f(z), {a: 'start', c: '--ink', f: 12.5}); }).join('') + '</svg>'; };
  draw($('#pd-o'), z => sign(Math.round(z * 100)) + '%', q => up(q[1]), q => sig(q[1], q[2])); draw($('#pd-p'), z => sign(+z.toFixed(2)), q => q[3], q => sig(q[3], q[4]));
  const S = Object.keys(Q.by), B = D.phd.bigclub;
  $('#x31').innerHTML = S.map(s => statRow(`${s}: big-six effect`, `picked ${(Math.exp(Q.by[s].own[0][big])).toFixed(1)} times as often, ${sign(+Q.by[s].pts[0][big].toFixed(2))} points a match`)).join('') + statRow('Player-weeks and markets', `${Q.n.toLocaleString()} and ${Q.markets}`) + statRow('Strength of the price predictors (F; over 10 is good)', Q.F.toFixed(0)) + statRow('Price effect without that correction', `${sign(Math.round(up(Q.ols[ix('price')]) * 100))}% for £1m more`) + (B ? `<p class="note">Should the model know about big clubs? I tested it. The forecast got slightly better, but not clearly enough in either main season (${pTxt(B['2024-25 from other main'].gain[3])} and ${pTxt(B['2025-26 from other main'].gain[3])}), so it stays out.</p>` : '');
}

function pMeasure(Q) {
  const R = Q.rows, hi = R.filter(r => r[0] > .5), lo = R.filter(r => r[0] < .25), avg = (A, f) => A.reduce((a, r) => a + f(r) * r[2], 0) / A.reduce((a, r) => a + r[2], 0);
  found(32, `<b>Nearly, with one small bend.</b> Favourites win a little more often than the odds say, and outsiders a little less. Even so, the bookmaker's cut is bigger than the mistake. Betting £1 on every outsider lost about <b>${Math.round(-avg(lo, r => r[4]) * 100)}p</b> each time, and betting on every favourite still lost about <b>${Math.max(1, Math.round(-avg(hi, r => r[4]) * 100))}p</b>.`);
  const el = $('#pq-c'), W = width(el), H = 300, p = {l: 46, r: 12, t: 14, b: 42}, V = R.map(r => (r[1] - r[0]) * 100), E = R.map(r => r[3] * 100), yt = niceTicks(Math.min(...V.map((v, i) => v - E[i])), Math.max(...V.map((v, i) => v + E[i])), 5), xs = scale(0, 85, p.l, W - p.r), ys = scale(yt[0], yt.at(-1), H - p.b, p.t);
  el.innerHTML = svgOpen(W, H, 'Real win rate minus the chance implied by the odds') + axes(W, H, p, xs, ys, [0, 20, 40, 60, 80], yt, 'Chance according to the odds (%)', 'Real minus odds (% points)') + `<line x1="${p.l}" x2="${W - p.r}" y1="${ys(0)}" y2="${ys(0)}" stroke="${col('--ink')}" stroke-width="1.5"/>` + R.map((r, i) => `<g data-i="${i}"><line x1="${xs(r[0] * 100)}" x2="${xs(r[0] * 100)}" y1="${ys(V[i] - E[i])}" y2="${ys(V[i] + E[i])}" stroke="${col(V[i] < 0 ? '--neg' : '--pos')}" stroke-width="3" stroke-opacity=".35"/><circle cx="${xs(r[0] * 100)}" cy="${ys(V[i])}" r="6.5" fill="${col(V[i] < 0 ? '--neg' : '--pos')}" stroke="${col('--bg')}" stroke-width="2"/></g>`).join('') + '</svg>' + key([['--pos', 'Happens more often than the odds say'], ['--neg', 'Happens less often']]);
  bindHover(el, i => `odds say ${(R[i][0] * 100).toFixed(0)}%, really ${(R[i][1] * 100).toFixed(0)}%<br>${R[i][2].toLocaleString()} bets, £1 returned ${(1 + R[i][4]).toFixed(2)}`);
  $('#pq-n').innerHTML = statRow('Matches', Q.matches.toLocaleString()) + statRow('Seasons', Q.seasons) + statRow('Average bookmaker cut', (Q.margin * 100).toFixed(1) + '%') + statRow('Lost per £1 bet on everything', Math.round(-Q.all * 100) + 'p') + '<div class="verdict no">The odds are a good forecast and a bad bet. I use them to judge matches, never to gamble.</div>';
  $('#x32').innerHTML = statRow('Bend in the odds, θ', Q.theta.toFixed(2)) + statRow('Chance of this if the odds were perfect', Q.p < .001 ? 'under 0.1%' : pTxt(Q.p));
}
