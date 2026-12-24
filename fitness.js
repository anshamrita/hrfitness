'use strict';
// Phase 2: optional member fields. Existing records are only touched when saved by the admin.
(() => {
const GOALS = ['Weight Loss', 'Weight Gain', 'Muscle Building', 'General Fitness'];
const F = [['father', 'Father Name'], ['height', 'Height (cm)', 'number', 50, 260], ['weight', 'Weight (kg)', 'number', 15, 350], ['goal', 'Fitness Goal'], ['workoutId', 'Workout Plan ID'], ['dietId', 'Diet Plan ID']];
const find = id => S.members.find(m => m.id === id);
const oForm = mform;
mform = function (id, lead) {
  oForm(id, lead);
  const btns = document.querySelector('#ov .sheet .btns'), m = id && find(id);
  if (!btns || !document.querySelector('#f_n')) return;
  btns.insertAdjacentHTML('beforebegin', '<p class="mut">Optional details</p>' + F.map(([k, l, type]) => {
    const v = m && m[k] || '';
    return `<label>${l}</label>` + (k === 'goal'
      ? `<select id="x_goal" class="in">${[''].concat(GOALS, v && !GOALS.includes(v) ? [v] : []).map(g => `<option value="${esc(g)}" ${g === v ? 'selected' : ''}>${esc(g || 'Goal not set')}</option>`).join('')}</select>`
      : `<input id="x_${k}" class="in" type="${type || 'text'}" value="${esc(v)}">`);
  }).join(''));
};
const oSave = saveM;
saveM = function (id) {
  const val = {};
  for (const [k, label, type, min, max] of F) {
    const e = document.querySelector('#x_' + k);
    if (!e) return oSave(id);
    val[k] = e.value.trim();
    if (e.validity.badInput || (type && val[k] && !(+val[k] >= min && +val[k] <= max))) return toast('Check ' + label);
  }
  const n = S.members.length;
  oSave(id);
  if (document.querySelector('#ov').style.display !== 'none') return;
  const m = id ? find(id) : S.members.length > n && S.members[n];
  if (!m) return;
  for (const k in val) { if (val[k]) m[k] = val[k]; else delete m[k]; }
  save(); render();
};
const oProf = prof;
prof = function (id) {
  oProf(id);
  const m = find(id), h = [...document.querySelectorAll('#ov .sheet h3')].find(x => x.textContent === 'Attendance');
  if (!m || !h) return;
  h.insertAdjacentHTML('beforebegin', '<h3>Personal and fitness</h3><div class="card">' +
    F.map(([k, l]) => `<div class="row"><small>${l}</small><span>${esc(m[k] || (k === 'goal' ? 'Goal not set' : 'Not set'))}</span></div>`).join('') +
    `<button class="btn s o" onclick="mform('${id}')">Edit details</button></div>`);
};
// Sync safety: "Use THIS PHONE data" must not erase leads that the bot or website added or updated
const oRes = cres;
cres = function (k) {
  if (k === 2 && CG && CG.data) for (const c of CG.data.leads || []) {
    const l = S.leads.find(x => x.id === c.id);
    if (!l) { if (c.source === 'WhatsApp' || c.source === 'Website') S.leads.push(c); }
    else if (c.last && (!l.last || c.last > l.last)) Object.assign(l, c);
  }
  if (k === 2) save(true);
  return oRes(k);
};
render();
})();
