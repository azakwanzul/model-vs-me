/* Model page scorecard (dot plot with 95% ranges) and the Overview story strip. Data from portfolio/build_data.py: D.scorecard. */
const SC = {per: 0};
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
const SCROWS = [['actual', 'Season points (raw)'], ['deserved', 'Deserved points, luck removed'], ['squad', '  Players picked'], ['captain', '  Captaincy'],
  ['chips', '  Chips'], ['hits', '  Hits (−4s)']];

function renderChecks() {
  const S = D.scorecard;
  if (S) {
    const keys = Object.keys(S.tests);
    $('#scper').innerHTML = keys.map((k, i) => `<button aria-pressed="${i === SC.per}" data-i="${i}">${i === 0 ? 'Whole season' : 'GW9 onward'}</button>`).join('');
    $('#scper').querySelectorAll('button').forEach(b => b.onclick = () => { SC.per = +b.dataset.i; renderChecks(); });
    drawScore(S.tests[keys[SC.per]], keys[SC.per]);
  }
}

function drawScore(T, lab) {
  const el = $('#scplot'), W = width(el), rh = 34, p = {l: 210, r: 20, t: 10, b: 40}, H = SCROWS.length * rh + p.t + p.b;
  const lim = Math.max(...SCROWS.map(([k]) => Math.max(Math.abs(T[k].lo), Math.abs(T[k].hi)))), xt = niceTicks(-lim, lim);
  const xs = scale(xt[0], xt.at(-1), p.l, W - p.r);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Average weekly gap ClaudePro minus my team, with 95% ranges">`;
  xt.forEach(t => s += `<line x1="${xs(t)}" x2="${xs(t)}" y1="${p.t}" y2="${H - p.b}" stroke="${col('--rule')}"/><text x="${xs(t)}" y="${H - p.b + 16}" font-size="11" text-anchor="middle" fill="${col('--ink3')}">${t > 0 ? '+' : ''}${t}</text>`);
  s += `<line x1="${xs(0)}" x2="${xs(0)}" y1="${p.t}" y2="${H - p.b}" stroke="${col('--ink')}"/>`;
  s += `<text x="${(p.l + W - p.r) / 2}" y="${H - 6}" font-size="12" text-anchor="middle" fill="${col('--ink2')}">Points per week, ClaudePro minus my team (right = model ahead)</text>`;
  SCROWS.forEach(([k, name], i) => {
    const r = T[k], y = p.t + i * rh + rh / 2, sig = r.lo > 0 || r.hi < 0, c = sig ? col(r.mean > 0 ? '--cp' : '--loss') : col('--ink2');
    s += `<g data-i="${i}"><rect x="0" y="${y - rh / 2}" width="${W}" height="${rh}" fill="transparent"/>
      <text x="${p.l - 10}" y="${y + 4}" font-size="12" text-anchor="end" fill="${col(name.startsWith('  ') ? '--ink2' : '--ink')}" font-weight="${name.startsWith('  ') ? 400 : 600}">${name.trim()}</text>
      <line x1="${xs(r.lo)}" x2="${xs(r.hi)}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="2"/>
      <circle cx="${xs(r.mean)}" cy="${y}" r="5.5" fill="${c}" stroke="${col('--card')}" stroke-width="2"/></g>`;
  });
  el.innerHTML = s + '</svg>';
  bindHover(el, i => { const [k, name] = SCROWS[i], r = T[k];
    return `<b>${name.trim()}</b><br>Average gap: ${sgn(r.mean)} pts a week<br>95% range: ${sgn(r.lo)} to ${sgn(r.hi)}<br>p = ${r.p_t} (signed-rank ${r.p_w ?? 'n/a'})<br>Weeks needed to prove a 2-point edge: ${r.weeks_for_2}`; });
  const a = T.actual, d = T.deserved, h = T.hits;
  $('#scnote').innerHTML = `<div class="stat"><span>Weeks compared</span><b>${a.n} (${esc(lab.replace(' (ClaudePro real)', ''))})</b></div>
    <div class="stat"><span>Raw gap</span><b>${sgn(a.mean)} a week</b></div>
    <div class="stat"><span>Luck-removed gap</span><b>${sgn(d.mean)} a week</b></div>
    <div class="stat"><span>Weeks to prove a 2-point edge</span><b>${a.weeks_for_2} raw, ${d.weeks_for_2} luck-removed</b></div>
    <div class="verdict ${h.lo > 0 ? '' : 'no'}">With luck removed the two teams are level: no part of the gap is proven. The closest is hits: ClaudePro gives up ${h.mean} fewer points a week to −4s (p ${h.p_t} alone, but ${Math.min(1, 4 * h.p_t).toFixed(2)} after allowing for four parts being tested), while my team's players deserved ${Math.abs(T.squad.mean)} more a week, not yet proven. A season is 38 weeks, so whoever wins on points, the season will not prove who decides better.</div>`;
}



/* Overview story strip: question, short answer, evidence, next (Yau ch. 1 and 9). */
function renderStory() {
  const tot = n => T[n].w.reduce((a, b) => a + b, 0), gap = tot('ClaudePro') - tot('My team'), S = D.scorecard, k = S && Object.keys(S.tests)[0], d = S && S.tests[k].deserved;
  $('#story').innerHTML = `<div><span>The question</span><p>Can a statistics-first model pick a better fantasy team than my own judgement?</p></div>
    <div><span>Short answer so far</span><p>${gap > 0 ? 'So far, yes' : 'Not yet'}: ClaudePro is ${gap === 0 ? 'level' : `${Math.abs(gap)} points ${gap < 0 ? 'behind' : 'ahead'}`} after GW${D.last_gw}${d ? `, but with luck removed the gap is ${sgn(d.mean)} a week, too small to call` : ''}.</p></div>
    <div><span>The evidence</span><p>Every match replayed 4,000 times from its chances; forecasts checked on seasons the model never saw.</p></div>
    <div><span>What's next</span><p>Keep scoring decisions on luck-removed points, since about ${d ? d.weeks_for_2 : 160} weeks are needed to prove a 2-point edge.</p></div>`;
}
