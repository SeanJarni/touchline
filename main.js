{
const $ = s => document.querySelector(s), view = $('#view'), scroller = $('#scroller');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url = u => /^https:\/\//.test(u || '') ? esc(u) : '#sources';
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ({1:'st',2:'nd',3:'rd'}[n % 10] || 'th'));
const day = s => new Date(s + 'T12:00:00').toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'});
const pts = n => n + (n === 1 ? ' point' : ' points');
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

/* Which places mean what. [from, to, colour, label, sentence form]. Colour: up, po, mid, pl, dn */
const Z = {
  serieA: [[1,4,'up','Champions League','the Champions League places'],[5,5,'up','Europa League','the Europa League place'],[6,6,'po','Conference League','the Conference League place'],[7,17,'mid','Mid-table and safe','the safe middle places'],[18,20,'dn','Relegation places','the relegation places']],
  serieB: [[1,2,'up','Promotion places','the automatic promotion places'],[3,8,'po','Promotion playoffs','the promotion playoff places'],[9,15,'mid','Safe','the safe middle places'],[16,17,'pl','Play-out','the play-out places'],[18,20,'dn','Relegation places','the relegation places']],
  serieC: [[1,1,'up','Promotion places','first place, which is promoted'],[2,10,'po','Promotion playoffs','the promotion playoff places'],[11,15,'mid','Safe','the safe places'],[16,19,'pl','Play-out','the play-out places'],[20,20,'dn','Relegation places','last place, which goes straight down']],
  serieD: [[1,1,'up','Promotion places','first place, the only one promoted'],[2,5,'po','Playoffs (waiting list only)','the playoff places'],[6,12,'mid','Safe','the safe middle places'],[13,16,'pl','Play-out','the play-out places'],[17,18,'dn','Relegation places','the relegation places']],
  prom: [[1,1,'up','Promotion places','first place, which is promoted'],[2,5,'po','Promotion playoffs','the promotion playoff places'],[6,11,'mid','Safe','the safe middle places'],[12,15,'pl','Play-out','the play-out places'],[16,16,'dn','Relegation places','last place, which goes straight down']],
  upl: [[1,1,'up','Champions League qualifying','first place and the title'],[2,3,'po','Conference League qualifying','the European qualifying places'],[4,12,'mid','Safe','the safe middle places'],[13,14,'pl','Relegation playoff','the relegation playoff places'],[15,16,'dn','Relegation places','the relegation places']]
};
const zones = k => Z[k] || (k.startsWith('serieC') ? Z.serieC : k.startsWith('serieD') ? Z.serieD : Z.prom);
const zoneAt = (k, p) => zones(k).find(z => p >= z[0] && p <= z[1]);

/* Club colours as a plain two-colour shield (not the real crests). Clubs not listed get a neutral one. */
const HUE = {};
`Bologna,Cosenza,Crotone,Genoa,Cagliari:#B3202C,#1B2E5F|Catanzaro,Roma,Benevento:#F2C230,#B3202C|Lecce:#F2C230,#C4202E|Vis Pesaro,Monza,Mantova,Südtirol,Padova,Vicenza:#fff,#C9252D|Reggina,Arezzo:#7A1F33,#fff|Chornomorets Odesa,Inter,Atalanta,Pisa:#1B55A8,#14161C|Shakhtar Donetsk:#F27A1A,#14161C|Dynamo Kyiv,Empoli,Sampdoria:#2563C0,#fff|Karpaty Lviv,Obolon Kyiv,Avellino:#1E8A4A,#fff|Zorya Luhansk,Juventus,Udinese,Ascoli,Cesena:#14161C,#fff|Veres Rivne,Milan:#C4202E,#14161C|Bukovyna Chernivtsi:#F2C230,#14161C|Lazio,Napoli,Virtus Entella:#6DB6E8,#fff|Como:#2B66B8,#fff|Frosinone,Modena,Verona,Juve Stabia,Parma,Carrarese:#F2C230,#24509E|Torino:#7A2230,#7A2230|Fiorentina:#5B2C86,#5B2C86|Sassuolo:#1E8A4A,#14161C|Venezia:#E07A2C,#1E6B47|Palermo:#F0A6BE,#14161C|Cremonese:#9AA1A8,#C4202E`.split('|').forEach(x => { const [n, c] = x.split(':'); n.split(',').forEach(k => HUE[k] = c.split(',')); });
const shield = n => { const [a, b] = HUE[n] || ['#8FA29C', '#6F827C'], d = 'M1.500 1.500h13V10c0 4-2.700 7-6.500 8.800C4.200 17 1.500 14 1.500 10z'; return `<svg class="sh" viewBox="0 0 16 20" aria-hidden="true"><path d="${d}" fill="${a}"/><path d="M8 1.500h6.500V10c0 4-2.700 7-6.500 8.800z" fill="${b}"/><path d="${d}" fill="none" stroke="#8A9993" stroke-width="1"/></svg>`; };

let D = JSON.parse($('#baked').textContent), state = 'checking', tab = 'serieA', lg = 'italy';
const good = d => d && d.updated && d.tables && Array.isArray(d.clubs) && Object.values(d.tables).every(t => Array.isArray(t.rows) && t.rows.length > 9);
const at = d => +new Date(d.updated);
try { const s = JSON.parse(localStorage.getItem('touchline.data')); if (good(s) && at(s) > at(D)) D = s; } catch (e) {}

const stamp = () => {
  const old = Date.now() - at(D) > 10 * 864e5;
  const when = new Date(D.updated).toLocaleString('en-US', {timeZone:'America/New_York', weekday:'short', month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'}).replace(/\s+(AM|PM)$/, '\u00a0$1');
  return `<p class="stamp"><b class="${old ? 'warn' : ''}">Tables last updated ${esc(when)}\u00a0ET</b>${old ? '. This is overdue, so check the source link before relying on it.' : ''}${state === 'failed' ? '<br>Could not reach the newest tables. Showing the saved copy.' : ''}</p>`;
};
const find = c => {
  const t = D.tables[c.table]; if (!t) return null;
  const i = t.rows.findIndex(r => r[0] === c.team); if (i < 0) return null;
  const n = t.rows[i].length - 1;
  return {t, i, pos: i + 1, pts: t.rows[i][n], P: t.rows[i][1], R: t.rows.map(r => ({n: r[0], p: r[n], g: r[1]})), z: zoneAt(c.table, i + 1), rounds: (t.rows.length - 1) * 2};
};

/* What the next result does to the table if nobody else moved */
const outcomes = (c, f) => {
  const step = gain => {
    const p = f.pts + gain, up = f.R.slice(0, f.i);
    const past = up.filter(r => r.p < p).map(r => r.n), level = up.filter(r => r.p === p).map(r => r.n), np = f.pos - past.length, nz = zoneAt(c.table, np);
    let s = `Up to ${pts(p)}. `;
    s += past.length ? `Climbs to ${ord(np)}, past ${esc(past.length > 4 ? past.length + ' clubs' : list(past))}` : `Stays ${ord(f.pos)}`;
    if (level.length) s += `${past.length ? ', and' : ', but'} draws level on points with ${esc(list(level))}`;
    s += '. ';
    if (nz !== f.z) s += `That moves them from ${f.z[4]}${f.z[4].includes(',') ? ',' : ''} to ${nz[4]}.`;
    else if (gain === 3) s += `Still in ${f.z[4]}.`;
    return s;
  };
  const near = f.R.slice(f.i + 1).filter(r => r.p + 3 > f.pts), tie = f.R.slice(f.i + 1).filter(r => r.p + 3 === f.pts);
  let loss = `Stays on ${pts(f.pts)}. `;
  if (near.length) {
    const wp = f.pos + near.length, wz = zoneAt(c.table, wp);
    loss += `${esc(near.length > 4 ? near.length + ' clubs below' : list(near.map(r => r.n)))} could pass them by winning. `;
    loss += wz !== f.z ? `If all did, they would drop to ${ord(wp)}, into ${wz[4]}.` : `Even then they would stay in ${f.z[4]}.`;
  } else if (f.pos === f.R.length) loss += 'They are already last, so the cost is time: one fewer match to close the gap.';
  else loss += `Nobody below can pass them this round${tie.length ? ', though ' + esc(list(tie.map(r => r.n))) + ' could draw level' : ''}.`;
  return {win: step(3), draw: step(1), loss};
};
const gaps = (c, f) => {
  const zs = zones(c.table), k = zs.indexOf(f.z), out = [];
  const one = z => z[0] === z[1];
  if (k > 0) { const z = zs[k - 1], e = z[1], g = f.R[e - 1].p - f.pts; out.push((g ? `${pts(g)} behind ` : 'Level on points with ') + (one(z) ? `${ord(e)}: ${z[4]}.` : `${ord(e)}, the last of ${z[4]}.`)); }
  if (k < zs.length - 1) { const z = zs[k + 1], e = z[0], g = f.pts - f.R[e - 1].p; out.push((g ? `${pts(g)} clear of ` : 'Level on points with ') + (one(z) ? `${ord(e)}: ${z[4]}.` : `${ord(e)}, the first of ${z[4]}.`)); }
  return out;
};

const V = {};
V.clubs = () => {
  const lad = (g, names) => names.map(([n, name]) => {
    const cs = D.clubs.filter(c => (g === 'Ukraine') === (c.group === 'Ukraine') && c.tier === n);
    return `<li><span class="t ${g === 'Ukraine' ? 'ua' : 't' + n}">${name}</span><span class="c">${cs.map(c => `<a href="#club-${esc(c.id)}">${shield(c.team || c.name)}${esc(c.name.replace(' Odesa', ''))}</a>`).join('') || '<span>none of yours</span>'}</span></li>`; }).join('');
  const groups = [...new Set(D.clubs.map(c => c.group))];
  return `<div class="top"><div class="col"><h1>Where your clubs stand</h1><p>Top of the ladder is the top of the sport. Clubs can move a step up or down each summer.</p>
  <ol class="ladder">${lad('Italy', [[1,'Serie A'],[2,'Serie B'],[3,'Serie C'],[4,'Serie D'],[5,'Eccellenza'],[6,'Promozione'],[7,'Prima Categoria'],[8,'Seconda Categoria']])}</ol>
  <ol class="ladder">${lad('Ukraine', [[1,'Ukraine: Premier League']])}</ol>${stamp()}</div></div><div class="col">` +
  groups.map(g => `<h2>${esc(g)}</h2>` + D.clubs.filter(c => c.group === g).map(c => { const f = find(c);
    return `<a class="club" href="#club-${esc(c.id)}"><div class="r"><b>${shield(c.team || c.name)}${esc(c.name)}</b><span>${f ? `${ord(f.pos)} of ${f.R.length}` : esc(c.pos || '')}</span></div><small>${esc(c.league)}${f ? ` &middot; ${pts(f.pts)} &middot; <span class="z ${f.z[2]}">${esc(f.z[3])}</span>` : ''}</small></a>`; }).join('')).join('') + '</div>';
};
V.club = id => {
  const c = D.clubs.find(x => x.id === id); if (!c) return V.clubs();
  const f = find(c), o = f && outcomes(c, f), today = new Date().toLocaleDateString('en-CA');
  return `<div class="top"><div class="col"><a class="back" href="#clubs">&larr; All clubs</a><h1>${shield(c.team || c.name)}${esc(c.name)}</h1><p>${esc(c.place)}<br>${esc(c.league)}, level ${c.tier} of ${c.group === 'Ukraine' ? 'the Ukrainian' : 'the Italian'} ladder</p>` +
  (f ? `<div class="big"><div><b>${ord(f.pos)}</b>of ${f.R.length} clubs</div><div><b>${f.pts}</b>points</div><div><b>${Math.max(0, f.rounds - f.P)}</b>matches left</div></div>${stamp()}` : `<div class="big"><div><b style="font-size:26px">${esc(c.pos)}</b></div></div>`) + '</div></div><div class="col">' +
  (f ? `<h2>Where that puts them</h2><p>In <span class="z ${f.z[2]}">${esc(f.z[4])}</span>.</p><ul>${gaps(c, f).map(x => `<li>${x}</li>`).join('')}</ul>` : '') +
  `<p>${esc(c.note)}</p>` +
  (c.next && c.next.date >= today ? `<div class="note"><p><b>Next up, ${day(c.next.date)}:</b> ${esc(c.next.text)}. <a href="${url(c.next.src)}">Source</a></p></div>` : '') +
  (f ? `<h2>What the next league result changes</h2><div class="what"><div><span class="k">Win</span><span class="v">${o.win}</span></div><div><span class="k draw">Draw</span><span class="v">${o.draw}</span></div><div><span class="k loss">Loss</span><span class="v">${o.loss}</span></div></div>
  <p class="src">Worked out from the table as if every other club stood still. Real rounds move together, and ties on points are settled by tiebreakers.</p>
  <p><a href="#table-${esc(c.table)}">See the full ${esc(f.t.name)} table</a></p><p class="src">Table through ${day(f.t.through)}. Source: <a href="${url(f.t.src)}">${esc(f.t.srcName)}</a></p>`
   : `<div class="note"><p>I could not verify a full current table for this group, so the app does not calculate what a win or loss would change. In general at this level: the group winner goes up, the next few clubs play off, and the bottom clubs risk dropping a step.</p></div><p class="src">Checked as of ${day(c.asof)}. Source: <a href="${url(c.src)}">${esc(c.srcName)}</a></p>`) + '</div>';
};
const land = i => i === 'upl' ? 'ukraine' : 'italy';
V.tables = k => {
  if (k && D.tables[k]) tab = k; if (!D.tables[tab]) tab = Object.keys(D.tables)[0];
  const t = D.tables[tab], full = t.rows[0].length > 4, mine = new Set(D.clubs.filter(c => c.table === tab).map(c => c.team)); let last;
  return `<div class="top"><div class="col"><h1>Tables</h1>${stamp()}</div></div><div class="col"><div class="seg">${[['italy', 'Italy'], ['ukraine', 'Ukraine']].map(([i, n]) => `<button data-tc="${i}" aria-pressed="${i === land(tab)}">${n}</button>`).join('')}</div><div class="pick lg">${Object.entries(D.tables).filter(([i]) => land(i) === land(tab)).map(([i, x]) => `<button data-tab="${esc(i)}" aria-pressed="${i === tab}">${esc(x.name.replace('Ukrainian Premier League', 'Premier League').replace(' Calabria', ''))}</button>`).join('')}</div>
  <h2>${esc(t.name)}</h2><table><thead><tr><th>#</th><th>Club</th>${full ? '<th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th>' : '<th>P</th>'}<th>Pts</th></tr></thead><tbody>` +
  t.rows.map((r, i) => { const z = zoneAt(tab, i + 1), h = z !== last ? `<tr class="zone"><th colspan="${full ? 8 : 4}" class="${z[2]}${z[3] === 'Champions League' || tab === 'upl' && i === 0 ? ' cl' : ''}"><span>${esc(z[3])}</span></th></tr>` : ''; last = z; const gd = r[5] - r[6];
    return h + `<tr class="${mine.has(r[0]) ? 'me' : ''}"><td>${i + 1}</td><td>${full && !tab.startsWith('serieC') ? shield(r[0]) : ''}${esc(r[0])}${t.ded && t.ded[r[0]] ? ' *' : ''}</td>${full ? `<td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${gd > 0 ? '+' : ''}${gd}</td><td>${r[7]}</td>` : `<td>${r[1]}</td><td>${r[2]}</td>`}</tr>`; }).join('') + '</tbody></table>' +
  (Object.keys(t.ded || {}).length ? `<p class="stamp">* Points deducted, already taken off: ${esc(Object.entries(t.ded).map(([n, x]) => `${n} ${x}`).join(', '))}.</p>` : '') +
  `<p class="stamp">Your clubs are shaded. Labels show what each place would mean if the season ended today. Cup results can shift European places.</p><p class="src">Matches through ${day(t.through)}. Source: <a href="${url(t.src)}">${esc(t.srcName)}</a></p></div>`;
};
const VERDICT = [
  ['England', 'The Premier League. The most money and the deepest field, so even mid-table clubs can buy stars. The widest TV audience.'],
  ['Spain', 'La Liga. Home of Real Madrid and Barcelona. Real Madrid has won the Champions League more than any other club.'],
  ['Italy', 'Serie A. Ahead of Spain on recent results across many clubs; behind it here on star power and European titles.'],
  ['Germany', 'The Bundesliga. Full stadiums, fan-controlled clubs, and Bayern Munich on top most years.'],
  ['France', 'Ligue 1. Paris Saint-Germain towers over it. A superb producer of young players, who then leave.'],
  ['Portugal', 'Three giants (Benfica, Porto, Sporting) and a business built on finding and selling talent.'],
  ['Netherlands', 'The Eredivisie. Ajax, PSV, Feyenoord. Attacking soccer and young players.'],
  ['Belgium', 'Small country, strong recent results. Ranks above the Netherlands on points.'],
  ['Türkiye', 'Three huge Istanbul clubs with fierce support.']];
V.leagues = k => {
  if (k) lg = k; const E = D.europe, max = E.rows[0][1], tpl = i => $('#t-' + i).innerHTML;
  const europe = () => `<p>"Important" can mean two things, so here are both answers. They do not agree, and the gap between them is worth thinking about.</p>
  <h2>By results: UEFA's ranking</h2><p>This is the official measure. It adds up how each country's clubs did in European competition over five seasons, and it decides how many places each country gets. It says nothing about money, crowds or fame.</p>` +
  E.rows.map((r, i) => `<div class="row"><b>${i + 1}</b><div><b>${esc(r[0])}</b> &middot; ${r[1].toFixed(1)}<div class="bar"><i style="width:${(r[1] / max * 100).toFixed(1)}%"></i></div></div></div>`).join('') +
  `<p class="src">Five-year totals as of ${day(E.updated)}, which move after every European match week. Source: <a href="${url(E.src)}">EuroCoeff</a>, using UEFA's method. Ukraine is 23rd in the list that sets next season's places.</p>
  <h2>By overall weight: my judgment</h2><p>This one is opinion. I weighed four things: European results, depth of strong clubs, money and pull on top players, and worldwide following. Change the weights and the order changes.</p>` +
  VERDICT.map((r, i) => `<div class="row"><b>${i + 1}</b><div><b>${r[0]}</b><br>${r[1]}</div></div>`).join('') + '<div class="note"><p>The first five are known as the "big five". First place is hard to dispute. Second to fourth is a fair argument.</p></div>';
  return `<div class="top"><div class="col"><h1>Which league is which</h1></div></div><div class="col"><div class="seg gold">${[['italy','Italy'],['ukraine','Ukraine'],['europe','Europe ranked']].map(([i, n]) => `<button data-lg="${i}" aria-pressed="${i === lg}">${n}</button>`).join('')}</div>${lg === 'europe' ? europe() : tpl(lg)}</div>`;
};
/* Map: which regions have clubs in each league */
const mp = {c: 'italy', l: 0, r: ''};
const shade = (n, max) => { const t = max < 2 ? 1 : (n - 1) / (max - 1), a = [197,148,82], b = [255,217,108]; return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * Math.sqrt(t))).join()})`; };
V.map = () => {
  const M = window.MAP[mp.c], lg = M.leagues[mp.l], names = Object.keys(M.regions), cl = lg.clubs || {}, on = r => lg.all || cl[r];
  const lit = names.filter(on), max = Math.max(1, ...Object.values(cl).map(x => x.length)), total = Object.values(cl).reduce((a, x) => a + x.length, 0);
  const mine = Object.fromEntries(D.clubs.map(c => [c.team || c.name, c.id])), fs = mp.c === 'italy' ? 26 : 38;
  const club = x => (mine[x[0]] ? `<a class="mine" href="#club-${esc(mine[x[0]])}">${esc(x[0])}</a>` : esc(x[0])) + (x[1] ? ` <i>(Group ${esc(x[1])})</i>` : '') + (x[2] ? ` <i>(plays in ${esc(x[2])} this season)</i>` : '');
  const order = lit.slice().sort((a, b) => (cl[b] || []).length - (cl[a] || []).length || a.localeCompare(b));
  const rows = mp.r ? [mp.r] : order, none = names.filter(r => !on(r));
  const text = lg.all ? 'Every region lights up. From level 5 down, each region runs its own leagues, from Eccellenza to Terza Categoria.' : `${total} clubs from ${lit.length} of ${names.length} regions. The number is how many clubs. Brighter means more.`;
  return `<div class="top"><div class="col"><h1>Where the clubs come from</h1><p>Pick a league, then tap a lit region.</p></div></div><div class="col">
  <div class="seg">${[['italy', 'Italy'], ['ukraine', 'Ukraine']].map(([i, n]) => `<button data-mc="${i}" aria-pressed="${i === mp.c}">${n}</button>`).join('')}</div>
  <div class="pick lg">${M.leagues.map((x, i) => `<button data-ml="${i}" aria-pressed="${i === mp.l}">${esc(x.name)}</button>`).join('')}</div>
  <div class="mapcard"><h2>${esc(lg.name)}</h2><p>${text}</p><svg viewBox="-4 -4 ${M.w + 8} ${M.h + 8}" role="group" aria-label="Map of ${mp.c === 'italy' ? 'Italy' : 'Ukraine'}"><g class="glow">` +
  names.slice().sort((a, b) => (a === mp.r) - (b === mp.r) || !!on(a) - !!on(b)).map(r => `<path d="${M.regions[r][0]}" data-r="${esc(r)}"${on(r) ? ` class="on${r === mp.r ? ' sel' : ''}" tabindex="0" role="button" style="fill:${lg.all ? '#EBC05F' : shade(cl[r].length, max)}"` : ''} aria-label="${esc(r)}${cl[r] ? ', ' + cl[r].length : ''}"></path>`).join('') + '</g>' +
  (lg.all ? '' : lit.map(r => `<text x="${M.regions[r][1] + (r === 'Liguria' ? 42 : 0)}" y="${M.regions[r][2] + (r === 'Liguria' ? 14 : 0)}" font-size="${fs}"${r === 'Liguria' ? ' style="fill:#fff"' : ''}>${cl[r].length}</text>`).join('')) +
  `</svg><small>Map outlines: Natural Earth, public domain</small></div>
  <div id="regs">` + (mp.r ? '<button class="all" data-mr="">Show all regions</button>' : '') +
  (lg.all ? (mp.r && mp.r !== 'Calabria' ? `<div class="reg wide"><h3>${esc(mp.r)}</h3><p>Runs its own leagues at levels 5 to 9. I have checked the group counts only for Calabria.</p></div>`
    : `<div class="reg wide"><h3>Calabria</h3><p>Eccellenza: 1 group. Promozione: 2. Prima Categoria: 4. Seconda Categoria: 5. Terza Categoria is run by province.</p><p>Yours: ${D.clubs.filter(c => c.tier > 4 && c.group !== 'Ukraine').map(c => club([c.team || c.name])).join(', ')}</p></div>`)
   : rows.map(r => `<div class="reg"><div><h3>${esc(r)}</h3><p>${cl[r].map(club).join(', ')}</p></div><svg data-fit aria-hidden="true"><path d="${M.regions[r][0]}"/></svg><span class="n">${cl[r].length}</span></div>`).join('')) + '</div>' +
  (none.length && !mp.r ? `<p class="stamp"><b>No clubs at this level:</b> ${esc(list(none))}.</p>` : '') +
  (mp.c === 'ukraine' ? '<p class="stamp">Clubs are placed by the region they represent. Some play elsewhere, mostly because of the war. The city of Kyiv and the region around it are shown as one. Crimea is shown as part of Ukraine, as the UN General Assembly recognizes.</p>' : '') +
  '<p class="src"><span class="keyred">Your clubs are in red.</span> Club lists are for the 2026-27 season, checked December 24, 2026, and stay the same until summer.</p></div>';
};
V.learn = () => $('#t-learn').innerHTML;
V.about = () => $('#t-about').innerHTML;
V.follow = () => { const today = new Date().toLocaleDateString('en-CA'), w = D.watch.filter(x => x.until >= today);
  return `<div class="top"><div class="col"><h1>What is worth following</h1><p>Most matches do not matter much. The skill is spotting the ones that do.</p></div></div><div class="col">
  <h2>Before you pick, ask yourself</h2><ul><li>Do I want the best soccer, or a club I have a reason to care about?</li><li>Would I rather watch ninety minutes, or follow a story through scores?</li><li>What makes me check a result without being reminded? That club is probably yours.</li></ul>
  <h2>By the time you have</h2>
  <h3>Ten minutes a week</h3><p>Open Tables on Monday. Read one league and look only at the lines between zones. Did any of your clubs cross one, or get closer?</p>
  <h3>One match a week</h3><p>Follow one club properly rather than five loosely. Bologna is the easiest to find on TV and has something to play for in two competitions.</p>
  <h3>Three or more</h3><p>Add a Champions League night for quality and one lower-league race for stakes. The contrast teaches you more than three matches of the same kind.</p>
  <h2>Dates and races to know</h2>${w.map(x => `<div class="club"><small>${esc(x.when)}</small><b>${esc(x.title)}</b><div>${esc(x.text)}</div></div>`).join('') || '<p>No dates listed right now. They return with the next refresh.</p>'}
  <h2>How to judge a match in thirty seconds</h2><ol><li>Find both clubs in the table.</li><li>Is either within three points of a line between zones?</li><li>Are they close to each other? Then the result swings double.</li><li>How many matches are left? Fewer means more.</li></ol><p>Two yeses and it is worth your time. None, and you can read the score later.</p>
  <h2>What you can safely ignore</h2><ul><li>Summer friendlies. The results mean nothing.</li><li>Most transfer rumors. Wait until a club announces it.</li><li>The table before October. Too few matches to tell you much.</li></ul>${stamp()}</div>`; };
V.sources = () => `<div class="top"><div class="col"><h1>Sources and dates</h1><p>What each part rests on, and when it was checked.</p></div></div><div class="col">${stamp()}<h2>Tables</h2><ul>${Object.values(D.tables).map(t => `<li><b>${esc(t.name)}</b>, matches through ${day(t.through)}: <a href="${url(t.src)}">${esc(t.srcName)}</a></li>`).join('')}</ul>
  <h2>Local clubs without a table</h2><ul>${D.clubs.filter(c => !c.table).map(c => `<li><b>${esc(c.name)}</b>, ${day(c.asof)}: <a href="${url(c.src)}">${esc(c.srcName)}</a></li>`).join('')}</ul>
  <h2>Rules, checked December 23, 2026</h2><ul>
  <li><a href="https://en.wikipedia.org/wiki/2026%E2%80%9327_Serie_A">Serie A places and ties</a> (Wikipedia)</li><li><a href="https://www.virgilio.it/sport/serie-b-le-regole-per-decidere-playoff-e-playout-641437">Serie B playoffs and play-out</a> (Virgilio Sport)</li><li><a href="https://www.calcioweb.eu/serie-c/la-serie-c-2026-27-pronta-a-partire-definiti-i-gironi-e-i-calendari/10729385/">Serie C format</a> (CalcioWeb). Sources differ on whether the play-out is cancelled at 8 points or above 8.</li><li><a href="https://en.wikipedia.org/wiki/2026%E2%80%9327_Serie_D">Serie D format</a> (Wikipedia)</li><li><a href="https://www.tuttocalciocalabria.it/promozione/promozione-calabrese-girone-b-risultati-classifica-classifica-marcatori-2026-27-8062">Promozione Calabria places</a> (Tutto Calcio Calabria)</li><li><a href="https://calabria.lnd.it/regionale/prima-categoria-organico-e-gironi-della-stagione-sportiva-2026-2027/">Prima Categoria groups</a> (FIGC-LND Calabria, official)</li><li><a href="https://isport.ua/ua/football/ukrayina/7253742-tablitsya-upl-kolos-nazdognav-dinamo-na-vershini-rukh-opustivsya-na-dno">Ukrainian Premier League rules</a> (iSport)</li><li><a href="https://en.wikipedia.org/wiki/2027%E2%80%9328_UEFA_Champions_League">UEFA places by country, 2027-28</a> (Wikipedia)</li><li><a href="https://digitalhub.fifa.com/m/696d877ea35ca761/original/Regulations-on-the-Status-and-Transfer-of-Players-January-2026-edition.pdf">Transfer and loan rules</a> (FIFA, official)</li><li><a href="https://sport.sky.it/calciomercato/2026/12/22/calciomercato-serie-a-2027-quando-inizia-data">Italy's winter window</a> (Sky Sport). It was first set to open January 2.</li><li><a href="https://www.calcioefinanza.it/2026/12/17/tabellone-coppa-italia-ottavi-di-finale-2026-2027/">Coppa Italia bracket</a> (Calcio e Finanza)</li></ul>
  <h2>Map, checked December 24, 2026</h2><ul><li><a href="https://en.wikipedia.org/wiki/2026%E2%80%9327_Serie_C">Serie C clubs</a> (Wikipedia)</li><li><a href="https://www.corrieredellosport.it/news/calcio/serie-d/2026/08/07-150392294/la_ternana_con_le_toscane">Serie D groups</a> (Corriere dello Sport)</li><li>Ukraine: <a href="https://en.wikipedia.org/wiki/2026%E2%80%9327_Ukrainian_Premier_League">Premier</a>, <a href="https://en.wikipedia.org/wiki/2026%E2%80%9327_Ukrainian_First_League">First</a> and <a href="https://en.wikipedia.org/wiki/2026%E2%80%9327_Ukrainian_Second_League">Second League</a> clubs and grounds (Wikipedia)</li></ul><p>The sources list clubs, not always regions. I placed the rest by each club's home town.</p>
  <h2>War in Ukraine</h2><ul><li><a href="https://www.pravda.com.ua/eng/news/2026/12/17/8068212/">League office and stadium damage</a> (Ukrainska Pravda)</li><li><a href="https://intent.press/en/moretoread/158887/">Chornomorets stadium attack</a> (Intent)</li><li><a href="https://en.wikipedia.org/wiki/2026%E2%80%9327_FC_Chornomorets_Odesa_season">Chornomorets season log</a> (Wikipedia)</li></ul>
  <p>General explanations, such as how a loan works, are common knowledge of the sport and carry no single source. The second league ranking is opinion and is labeled that way.</p></div>`;

/* Zoom each little region outline to fill its box */
const fit = () => view.querySelectorAll('svg[data-fit]').forEach(s => { const b = s.firstElementChild.getBBox(); s.setAttribute('viewBox', [b.x, b.y, b.width, b.height].join(' ')); });
new MutationObserver(fit).observe(view, {childList: true});
let shown = '';
const route = keep => {
  const h = decodeURIComponent(location.hash.slice(1)) || 'clubs', m = h.match(/^(club|table|league)-(.+)$/);
  let main = h;
  if (m) { main = {club:'clubs', table:'tables', league:'leagues'}[m[1]]; view.innerHTML = m[1] === 'club' ? V.club(m[2]) : V[main](m[2]); }
  else { if (!V[h] || h === 'club') main = 'clubs'; view.innerHTML = V[main](); }
  document.querySelectorAll('nav.tabs a').forEach(a => a.getAttribute('href') === '#' + main ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.body.dataset.tab = main; $('meta[name=theme-color]').content = main === 'map' ? '#1D3E68' : '#1E3F38';
  if (!keep) { scroller.scrollTop = 0; if (shown && shown !== h) { view.classList.remove('in'); void view.offsetWidth; view.classList.add('in'); } shown = h; }
};
addEventListener('hashchange', () => route());
const tapMap = r => { if (!r.classList.contains('on')) return; mp.r = mp.r === r.dataset.r ? '' : r.dataset.r; view.innerHTML = V.map(); if (mp.r) { const q = $('#regs'), over = q.getBoundingClientRect().top + 130 - scroller.getBoundingClientRect().bottom; if (over > 0) scroller.scrollTop += over; } };
view.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.r) { e.preventDefault(); tapMap(e.target); } });
view.addEventListener('click', e => {
  const path = e.target.closest('path[data-r]'); if (path) return tapMap(path);
  const b = e.target.closest('button'); if (!b) return;
  const m = b.dataset;
  if (m.mc || m.ml || m.mr === '') {
    const k = view.querySelector('.pick').scrollLeft;
    if (m.mc) { mp.c = m.mc; mp.l = 0; } if (m.ml) mp.l = +m.ml; mp.r = '';
    view.innerHTML = V.map(); const p = view.querySelector('.pick'); if (!m.mc) p.scrollLeft = k;
    const n = view.querySelector(m.mc ? '.seg [aria-pressed=true]' : '.pick [aria-pressed=true]'); n.focus({preventScroll: true}); if (!m.mc) p.scrollLeft = Math.max(p.scrollLeft, n.offsetLeft + n.offsetWidth - p.clientWidth - p.offsetLeft + 18);
    return;
  }
  if (m.tc) { if (m.tc !== land(tab)) { view.innerHTML = V.tables(Object.keys(D.tables).find(i => land(i) === m.tc)); } view.querySelector('.seg [aria-pressed=true]').focus({preventScroll: true}); return; }
  const x = b.parentElement.scrollLeft, id = b.dataset.tab ? 'tab' : 'lg', val = b.dataset[id];
  view.innerHTML = b.dataset.tab ? V.tables(val) : V.leagues(val);
  const p = view.querySelector('.pick'); p.scrollLeft = x; const n = p.querySelector('[aria-pressed=true]'); n.focus({preventScroll: true}); n.scrollIntoView({block: 'nearest', inline: 'nearest'});
});

/* Get the newest tables. Any failure leaves the last good copy on screen. */
let asked = 0;
const refresh = async () => {
  if (Date.now() - asked < 60000) return; asked = Date.now();
  const was = at(D), before = state;
  try {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
    const r = await fetch('data.json', {cache: 'no-store', signal: c.signal}); clearTimeout(t);
    if (!r.ok || r.headers.get('X-Saved-Copy')) throw 0;
    const d = await r.json(); if (!good(d)) throw 0;
    if (at(d) >= at(D)) { D = d; try { localStorage.setItem('touchline.data', JSON.stringify(d)); } catch (e) {} }
    state = 'ok';
  } catch (e) { state = 'failed'; asked = 0; }
  const h = location.hash.slice(1);
  if ((at(D) !== was || state !== before) && !/^(learn|about|leagues?|map)/.test(h)) route(true);
};
route(); refresh();
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
if ('serviceWorker' in navigator && /github\.io$|^localhost$|^127\./.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
