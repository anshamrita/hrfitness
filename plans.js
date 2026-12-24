'use strict';
(() => {
const GOALS = ['Weight Loss', 'Weight Gain', 'Muscle Building', 'General Fitness'], MEALS = ['Breakfast', 'Lunch', 'Evening', 'Dinner'];
const T_ = { w: { name: 'Workout', key: 'workoutId', slots: DAYS, f: [['n', 'Exercise name'], ['sets', 'Sets', 1], ['reps', 'Reps'], ['rest', 'Rest'], ['note', 'Instructions']] },
  d: { name: 'Diet', key: 'dietId', slots: MEALS, f: [['n', 'Food name'], ['qty', 'Quantity / serving'], ['p', 'Protein (g)', 1], ['c', 'Carbs (g)', 1], ['f', 'Fat (g)', 1], ['k', 'Calories', 1], ['note', 'Notes']] } };
const $q = s => document.querySelector(s), q = id => S.members.find(m => m.id === id), plan = id => (S.fp || []).find(p => p.id === id);
const au = () => S.fa || (S.fa = { w: false, d: false, time: '07:00', goal: {} });
const eff = (m, t) => plan(m[T_[t].key]) || plan(((au().goal || {})[m.goal] || {})[t]);
const live = m => !m.hold && dl_(m) > 0;
const sentToday = (mid, t) => (S.slog || []).some(x => x.mid === mid && x.t === t && x.date === today() && x.ok);
const log = (mid, t, ok, how) => { (S.slog = S.slog || []).push({ mid, t, ok, how, date: today() }); S.slog = S.slog.slice(-500); save(); };
const btn = (l, f, c) => `<button class="btn s ${c || 'o'}" onclick="${f}">${l}</button>`;
const opts = (t, v, none) => `<option value="">${none}</option>` + (S.fp || []).filter(p => p.type === t).map(p => `<option value="${p.id}" ${p.id === v ? 'selected' : ''}>${esc(p.name)}</option>`).join('');

// Photos stay on this phone
const idb = (mode, fn) => new Promise((res, rej) => { const o = indexedDB.open(DEMO ? 'ironpump_demo_media' : 'ironpump_media', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('img'); o.onerror = () => rej(o.error);
  o.onsuccess = () => { const x = o.result.transaction('img', mode), r = fn(x.objectStore('img'));
    x.oncomplete = () => { o.result.close(); res(r.result); }; x.onerror = x.onabort = () => { o.result.close(); rej(x.error); }; }; });
const getImg = id => id ? idb('readonly', s => s.get(id)).catch(() => null) : Promise.resolve(null);
const pic = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
async function shrink(file) {
  const u = URL.createObjectURL(file), i = await pic(u), k = Math.min(1, 700 / Math.max(i.width, i.height)), c = document.createElement('canvas');
  c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
  return c.toDataURL('image/jpeg', 0.75);
}

let cur = { w: '', d: '' };
function view(t) {
  const d = T_[t], list = (S.fp || []).filter(p => p.type === t), p = plan(cur[t]) || list[0];
  cur[t] = p ? p.id : '';
  const total = a => ['p', 'c', 'f', 'k'].map(k => Math.round(a.reduce((s, x) => s + (+x[k] || 0), 0)));
  const nut = a => { const [pr, cb, ft, cal] = total(a); return `Protein ${pr}g · Carbs ${cb}g · Fat ${ft}g · ${cal} kcal`; };
  setTimeout(() => document.querySelectorAll('img[data-i]').forEach(e => getImg(e.dataset.i).then(v => { if (v) e.src = v; else e.alt = 'Photo not on this phone'; })));
  return `<div class="btns">${btn('+ New plan', `FP.name('${t}')`)}${t === 'w' && !list.length ? btn('Import current weekly workout', 'FP.imp()') : ''}</div>` + (!p ? '<div class="empty">No plan yet</div>' :
    `<select class="in" onchange="FP.pick('${t}',this.value)">${list.map(x => `<option value="${x.id}" ${x === p ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
    <div class="btns">${btn('Send ' + d.name, `FP.send('${p.id}')`, ' ')}${btn('Rename', `FP.name('${t}','${p.id}')`)}${btn('Delete plan', `FP.drop('${p.id}')`, 'd')}</div>` +
    d.slots.map(s => { const a = p.items.filter(x => x.slot === s);
      return `<h3>${s}</h3>${t === 'd' && a.length ? `<small>${nut(a)}</small>` : ''}<div class="card">${a.map(x => `<div class="li">${x.img ? `<img data-i="${x.img}" style="width:64px;height:64px;object-fit:cover;border-radius:12px">` : ''}<div><b>${esc(x.n)}</b><br><small>${t === 'w' ? `${esc(x.sets)} sets × ${esc(x.reps)}${x.rest ? ' · rest ' + esc(x.rest) : ''}` : `${esc(x.qty)} · ${nut([x])}`}<br>${esc(x.note)}</small><div class="btns">${btn('Edit', `FP.item('${p.id}','${s}','${x.id}')`)}${btn('Delete', `FP.del('${p.id}','${x.id}')`, 'd')}</div></div></div>`).join('')}${btn('+ Add', `FP.item('${p.id}','${s}')`)}</div>`; }).join('') +
    (t === 'd' ? `<p><b>Weekly-plan day total:</b> ${nut(p.items)}</p>` : ''));
}
function name(t, id) {
  const p = plan(id);
  modal(`<h3>${p ? 'Rename' : 'New'} ${T_[t].name} plan</h3><input id="p_n" class="in" value="${esc(p ? p.name : '')}" placeholder="Plan name"><button class="btn w" id="p_s">Save</button>`);
  $q('#p_s').onclick = () => { const v = $q('#p_n').value.trim(); if (!v) return toast('Name likhiye');
    if (p) p.name = v; else { const n = { id: uid(), type: t, name: v, items: [] }; (S.fp = S.fp || []).push(n); cur[t] = n.id; }
    if (save()) { closeModal(); render(); } };
}
function imp() {
  const items = []; DAYS.forEach(s => (S.workout[s] || []).forEach(e => items.push({ id: uid(), slot: s, n: e.ex, sets: e.sets, reps: e.reps, note: '' })));
  (S.fp = S.fp || []).push({ id: uid(), type: 'w', name: 'Default', items }); save(); render();
}
function item(pid, slot, iid) {
  const p = plan(pid), x = p.items.find(i => i.id === iid) || {};
  modal(`<h3>${esc(slot)}</h3>${T_[p.type].f.map(([k, l, num]) => `<label>${l}</label><input id="i_${k}" class="in" ${num ? 'type="number" min="0"' : ''} value="${esc(x[k] || '')}">`).join('')}
  <label>Photo (your own)</label><input id="i_img" class="in" type="file" accept="image/*"><button class="btn w" id="i_s">Save</button><button class="btn o w" onclick="closeModal()">Cancel</button>`);
  $q('#i_s').onclick = async () => {
    const o = { id: x.id || uid(), slot, img: x.img || '' };
    T_[p.type].f.forEach(([k]) => o[k] = $q('#i_' + k).value.trim());
    if (!o.n) return toast('Name likhiye');
    const file = $q('#i_img').files[0];
    if (file) { try { const data = await shrink(file); o.img = uid(); await idb('readwrite', s => s.put(data, o.img)); } catch (e) { return toast('Photo save nahi hui'); } }
    const n = p.items.findIndex(i => i.id === o.id); if (n < 0) p.items.push(o); else p.items[n] = o;
    if (save()) { closeModal(); render(); }
  };
}
function send(pid) {
  const p = plan(pid); if (!p.items.length) return toast('Pehle plan mein items jodiye');
  modal(`<h3>Send ${esc(p.name)}</h3><div class="btns">${btn('All active', "FP.tick('')")}${GOALS.map(g => btn(g, `FP.tick('${g}')`)).join('')}${btn('Clear', 'FP.tick(null)')}</div>
  ${[...S.members].sort(byName).map(m => `<label class="chk"><input type="checkbox" class="sm" value="${m.id}">${esc(m.name)}${sentToday(m.id, p.type) ? ' (aaj share ho chuka)' : ''}</label>`).join('')}<button class="btn w" id="s_go">Continue</button>`);
  $q('#s_go').onclick = () => { const ids = [...document.querySelectorAll('.sm:checked')].map(e => e.value); if (!ids.length) return toast('Member chuniye'); queue(ids.map(id => [id, p.id])); };
}
function tick(g) { document.querySelectorAll('.sm').forEach(e => { const m = q(e.value); e.checked = g !== null && live(m) && (!g || m.goal === g); }); }

async function card(m, p) {
  const day = DAYS[(new Date().getDay() + 6) % 7], items = p.type === 'w' ? p.items.filter(x => x.slot === day) : MEALS.flatMap(s => p.items.filter(x => x.slot === s));
  if (!items.length) return null;
  const c = document.createElement('canvas'); c.width = 900; c.height = 170 + items.length * 230;
  const g = c.getContext('2d'); g.fillStyle = '#0E0F12'; g.fillRect(0, 0, c.width, c.height);
  const text = (s, x, y, size, color) => { g.font = `${size}px sans-serif`; g.fillStyle = color || '#fff'; let line = '', n = 0;
    for (const w of String(s).split(' ')) { if (line && g.measureText(line + w).width > 870 - x) { g.fillText(line, x, y + n++ * size * 1.3); line = ''; } line += w + ' '; }
    g.fillText(line, x, y + n * size * 1.3); };
  text('IRON PUMP', 30, 60, 44, '#E5383B'); text(`${p.name} · ${p.type === 'w' ? day : 'Diet'} · ${m.name}`, 30, 115, 30);
  let y = 160;
  for (const x of items) {
    const src = await getImg(x.img);
    if (src) { const i = await pic(src), k = Math.min(i.width, i.height); g.drawImage(i, (i.width - k) / 2, (i.height - k) / 2, k, k, 30, y, 200, 200); }
    text((p.type === 'd' ? x.slot + ': ' : '') + x.n, 260, y + 34, 32);
    text(p.type === 'w' ? `${x.sets} sets x ${x.reps}${x.rest ? ' | rest ' + x.rest : ''}` : `${x.qty} | P ${x.p || 0}g C ${x.c || 0}g F ${x.f || 0}g | ${x.k || 0} kcal`, 260, y + 90, 26, '#F2B544');
    text(x.note || '', 260, y + 135, 24, '#bbb'); y += 230;
  }
  return new Promise(r => c.toBlob(b => r(new File([b], 'ironpump-plan.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.85));
}
async function queue(list) {
  if (!list.length) { closeModal(); render(); return toast('Queue poori hui'); }
  const [mid, pid] = list[0], m = q(mid), p = plan(pid), next = () => queue(list.slice(1));
  modal(`<h3>${esc(m.name)}</h3><p>Image ban rahi hai…</p>`);
  let file = null; try { file = await card(m, p); } catch (e) { log(mid, p.type, false, 'image error'); }
  modal(`<h3>${esc(m.name)} · ${esc(p.name)}</h3><p class="mut">${file ? `Share mein WhatsApp aur ${esc(m.name)} (${esc(m.phone)}) ko khud chuniye.` : 'Aaj ke liye is plan mein kuch nahi hai, ya image nahi bani.'}${sentToday(mid, p.type) ? ' Aaj pehle share ho chuka hai.' : ''}</p>
  ${file ? '<button class="btn w" id="q_s">Share image</button>' : ''}<button class="btn o w" id="q_n">Skip / Next (${list.length - 1} baaki)</button><button class="btn o w" onclick="closeModal()">Stop</button>`);
  $q('#q_n').onclick = next;
  if (file) $q('#q_s').onclick = async () => {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); log(mid, p.type, true, DEMO ? 'DEMO' : 'share sheet'); next(); }
      catch (e) { if (e.name !== 'AbortError') { log(mid, p.type, false, e.name); toast('Share failed'); } }
    } else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); toast('Image download hui. WhatsApp mein attach kijiye.'); }
  };
}
const dueNow = () => { const a = au(), now = new Date().toTimeString().slice(0, 5), out = [];
  for (const t of ['w', 'd']) if (a[t] && now >= a.time) for (const m of S.members) { const p = live(m) && eff(m, t);
    const today_ = p && (t === 'd' ? p.items.length : p.items.some(x => x.slot === DAYS[(new Date().getDay() + 6) % 7]));
    if (today_ && !sentToday(m.id, t)) out.push([m.id, p.id]); }
  return out; };

function autoView() {
  const a = au(), sel = (id, t, v) => `<select class="in" id="${id}">${opts(t, v, 'No ' + T_[t].name)}</select>`;
  return `<div class="card"><p><span class="dot"></span><b>Assisted mode</b><br><small>Set time ke baad app aaj ki list banata hai. Har image aap share karte hain. Apne aap WhatsApp nahi jaata.</small></p>
  <label class="chk"><input type="checkbox" id="a_w2" ${a.w ? 'checked' : ''}>Daily workout list</label><label class="chk"><input type="checkbox" id="a_d2" ${a.d ? 'checked' : ''}>Daily diet list</label>
  <label>Time</label><input type="time" class="in" id="a_t" value="${a.time}">
  <h3>Goal rules (optional)</h3>${GOALS.map((g, i) => `<label>${g}</label>${sel('gw' + i, 'w', (a.goal[g] || {}).w)}${sel('gd' + i, 'd', (a.goal[g] || {}).d)}`).join('')}<button class="btn w" onclick="FP.saveAuto()">Save</button></div>
  <h3>Member-wise plans</h3><p class="mut">Yahan chuna hua plan goal rule se upar rehta hai.</p>${[...S.members].sort(byName).map(m => `<div class="card"><b>${esc(m.name)}</b><br><small>${esc(m.goal || 'Goal not set')}</small>${['w', 'd'].map(t => `<select class="in" onchange="FP.assign('${m.id}','${t}',this.value)">${opts(t, m[T_[t].key], 'Goal rule / none')}</select>`).join('')}</div>`).join('')}
  <h3>Sharing log</h3><div class="card">${(S.slog || []).slice(-30).reverse().map(x => `<small>${fd(x.date)} · ${esc((q(x.mid) || {}).name || 'Deleted')} · ${T_[x.t].name} · ${x.how === 'DEMO' ? (x.ok ? 'Sample entry: simulated, nothing sent' : 'Sample entry: simulated failure') : x.ok ? 'Shared from phone (delivery not confirmed)' : 'Failed: ' + esc(x.how)}</small><br>`).join('') || '<span class="mut">No logs</span>'}</div>`;
}
window.FP = { name, imp, item, send, tick,
  pick: (t, v) => { cur[t] = v; render(); },
  del: (pid, iid) => ask('Delete item?', '', 'Delete', () => { const p = plan(pid); p.items = p.items.filter(x => x.id !== iid); save(); render(); }, { danger: 1 }),
  drop: pid => ask('Delete plan?', 'Members se ye assignment hat jayega.', 'Delete', () => { S.fp = S.fp.filter(p => p.id !== pid); save(); render(); }, { danger: 1 }),
  assign: (mid, t, v) => { const m = q(mid); if (v) m[T_[t].key] = v; else delete m[T_[t].key]; save(); },
  saveAuto: () => { const a = au(); a.w = $q('#a_w2').checked; a.d = $q('#a_d2').checked; a.time = $q('#a_t').value || '07:00';
    a.goal = {}; GOALS.forEach((g, i) => a.goal[g] = { w: $q('#gw' + i).value, d: $q('#gd' + i).value }); if (save()) toast('Saved'); },
  run: () => queue(dueNow()), go: s => { SEG = s; go('more'); } };

// Hooks
const PAGES = { fpw: ['Workout planner', () => view('w')], fpd: ['Diet planner', () => view('d')], fpa: ['Workout and diet sharing', autoView] };
for (const k in PAGES) MENU.push([k, PAGES[k][0]]);
const oMore = vMore;
vMore = () => PAGES[SEG] ? `<button class="btn s o" onclick="seg('menu')">‹ More</button><h3>${PAGES[SEG][0]}</h3>${PAGES[SEG][1]()}` : oMore();
const oHome = vHome;
vHome = () => { const n = dueNow().length; return oHome().replace('<div class="card hero"', `<div class="t3" style="margin-bottom:10px">${Object.keys(PAGES).slice(0, 2).map(k => `<div class="card" onclick="FP.go('${k}')"><b style="font-size:15px">${PAGES[k][0]}</b></div>`).join('')}</div>${n ? `<button class="btn w" onclick="FP.run()">Aaj ke plan share karne hain: ${n}</button>` : ''}<div class="card hero"`); };

// Member form and profile
const oForm = mform;
mform = function (id, lead) { oForm(id, lead);
  const m = id && q(id), l = lead && S.leads.find(x => x.id === lead);
  for (const t of ['w', 'd']) { const e = $q('#x_' + T_[t].key); if (e) e.outerHTML = `<select id="x_${T_[t].key}" class="in">${opts(t, m && m[T_[t].key], 'Not assigned')}</select>`; }
  if (l) { if ($q('#x_father') && l.father) $q('#x_father').value = l.father; if ($q('#x_goal') && l.goal) $q('#x_goal').value = l.goal; } };
const oProf = prof;
prof = function (id) { oProf(id); const m = q(id), h = [...document.querySelectorAll('#ov .sheet h3')].find(x => x.textContent === 'Attendance'); if (!m || !h) return;
  document.querySelectorAll('#ov .row').forEach(r => { const l = r.firstElementChild.textContent; for (const t of ['w', 'd']) if (l === T_[t].name + ' Plan ID') { r.firstElementChild.textContent = T_[t].name + ' plan'; const p = eff(m, t); r.lastElementChild.textContent = p ? p.name : 'Not assigned'; } });
  const rows = [['Total fee (current plan)', money(m.fee)], ['Paid till date', money(sum(S.payments.filter(p => p.mid === id)))], ['Pending now', money(pending(m) ? m.fee : 0)], ['Days remaining', m.hold ? m.hold : dl_(m) < 0 ? `Expired ${-dl_(m)} days ago` : dl_(m)]];
  h.insertAdjacentHTML('beforebegin', `<div class="card">${rows.map(([a, b]) => `<div class="row"><small>${a}</small><span>${esc(b)}</span></div>`).join('')}<div class="btns">${['w', 'd'].map(t => { const p = eff(m, t); return p ? btn('View / send ' + T_[t].name, `FP.one('${id}','${p.id}')`) : ''; }).join('')}</div></div>`); };
FP.one = (mid, pid) => queue([[mid, pid]]);

// Enquiry: father name and goal
const oL = lform, oS = saveL;
lform = id => { oL(id); const l = S.leads.find(x => x.id === id) || {}, at = $q('#l_f'); if (!at) return;
  at.insertAdjacentHTML('afterend', `<label>Father Name</label><input id="l_fa" class="in" value="${esc(l.father || '')}"><label>Fitness Goal</label><select id="l_g" class="in">${['', ...GOALS].map(g => `<option value="${g}" ${g === (l.goal || '') ? 'selected' : ''}>${g || 'Goal not set'}</option>`).join('')}</select>`); };
saveL = id => { const fa = $q('#l_fa').value.trim(), g = $q('#l_g').value, n = S.leads.length; oS(id);
  const l = id ? S.leads.find(x => x.id === id) : S.leads.length > n && S.leads[n];
  if (l && $q('#ov').style.display === 'none') { l.father = fa; l.goal = g; save(); render(); } };

document.head.insertAdjacentHTML('beforeend', '<style>main{padding-bottom:170px!important}#fab{font-size:13px;padding:11px 15px}</style>');
render();
})();
