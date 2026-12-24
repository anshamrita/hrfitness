'use strict';
// Demo Mode uses its own storage (KEY, sync, photo and face databases), so real records are never read or written.
(() => {
const $q = s => document.querySelector(s);
const enter = on => { localStorage.setItem('ironpump_demo_on', on ? '1' : ''); location.reload(); };
const EX = { // name|sets|reps|rest|instruction|icon
 walk:'Brisk Walk|1|20 min|-|Saans normal rakhiye|🚶', cyc:'Cycling|1|15 min|-|Seat hip height par|🚴', jack:'Jumping Jacks|3|30|45 sec|Ghutne halke mude|🤸',
 squat:'Bodyweight Squat|3|15|60 sec|Peeth seedhi, edi zameen par|🦵', plank:'Plank|3|30 sec|45 sec|Kamar seedhi rakhiye|🧘', climb:'Mountain Climbers|3|20|45 sec|Core tight|🧗',
 bench:'Bench Press|4|8|90 sec|Bar chest tak dheere laayein, spotter rakhein|🏋️', dead:'Deadlift|4|6|120 sec|Bar body ke paas, peeth seedhi|🏋️', bsq:'Barbell Squat|4|8|120 sec|Ghutne pair ki disha mein|🦵',
 ohp:'Shoulder Press|3|10|90 sec|Kamar arch na karein|💪', row:'Seated Row|3|10|75 sec|Kandhe peeche khinchein|🚣', curl:'Dumbbell Curl|3|12|60 sec|Kohni sthir|💪', tri:'Triceps Pushdown|3|12|60 sec|Kohni body ke paas|💪',
 lat:'Lat Pulldown|3|12|75 sec|Bar upper chest tak|🚣', press:'Leg Press|3|12|90 sec|Ghutne lock na karein|🦵', push:'Push-ups|3|10|60 sec|Body ek line mein|🤸', stretch:'Full Body Stretch|1|15 min|-|Jhatka na dein|🧘' };
const FOOD = { // name|qty|protein|carbs|fat|kcal|icon
 eggw:'Egg whites|4|14|1|0|68|🥚', egg:'Whole eggs|4|25|2|20|290|🥚', oats:'Oats with milk|1 bowl|13|45|8|300|🥣', poha:'Vegetable poha|1 plate|6|45|7|270|🍛', banana:'Banana|2|3|54|1|210|🍌',
 roti:'Roti|2|6|36|4|200|🫓', rice:'Rice|1.5 cup|6|68|1|300|🍚', dal:'Dal|1 bowl|9|20|5|160|🥣', paneer:'Paneer|100 g|18|4|20|265|🧀', chick:'Grilled chicken|150 g|46|0|5|240|🍗',
 salad:'Green salad|1 bowl|2|8|0|40|🥗', sprout:'Sprouts chaat|1 bowl|10|20|1|130|🌱', chana:'Roasted chana|50 g|10|30|3|185|🥜', milk:'Milk|1 glass|8|12|8|150|🥛', fruit:'Fruit bowl|1 bowl|2|30|0|120|🍎' };
// [member, goal, phone, father, week (Mon-Sat), meals]
const P = [
 ['Amit Verma','Weight Loss','0000000001','Suresh Verma',['walk jack squat','cyc push plank','walk climb squat','cyc row plank','walk jack climb','cyc squat push'],['eggw poha','roti dal salad','sprout','paneer salad']],
 ['Rahul Sharma','Muscle Building','0000000002','Mahesh Sharma',['bench ohp tri','dead row curl','bsq press plank','bench push tri','lat row curl','bsq dead ohp'],['egg oats','rice chick dal','banana milk','roti paneer salad']],
 ['Neha Gupta','General Fitness','0000000003','Rakesh Gupta',['cyc squat push','walk lat plank','jack press curl','cyc row ohp','walk squat climb','jack push plank'],['oats fruit','roti dal paneer','chana','rice dal salad']]];
function art(label, icon) {
  const c = document.createElement('canvas'); c.width = c.height = 320; const g = c.getContext('2d');
  g.fillStyle = '#23262e'; g.fillRect(0, 0, 320, 320); g.textAlign = 'center'; g.fillStyle = '#fff';
  g.font = '130px sans-serif'; g.fillText(icon, 160, 185); g.font = 'bold 24px sans-serif'; g.fillText(label, 160, 250, 300);
  g.font = '16px sans-serif'; g.fillStyle = '#F2B544'; g.fillText('SAMPLE ILLUSTRATION', 160, 295);
  return c.toDataURL('image/jpeg', 0.8);
}
const put = list => new Promise((res, rej) => { const o = indexedDB.open('ironpump_demo_media', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('img'); o.onerror = () => rej(o.error);
  o.onsuccess = () => { const x = o.result.transaction('img', 'readwrite'); list.forEach(([k, v]) => x.objectStore('img').put(v, k)); x.oncomplete = () => { o.result.close(); res(); }; }; });
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
async function seed() {
  const imgs = [];
  for (const [set, src] of [['e', EX], ['f', FOOD]]) for (const k in src) { const a = src[k].split('|'); imgs.push([set + k, art(a[0], a[a.length - 1])]); }
  await put(imgs);
  const pm = S.plans[0], fee = +pm.fee, fp = [], members = [], payments = [], leads = [], slog = [];
  const member = (id, name, phone, join, due, extra) => members.push(Object.assign({ id, name, phone, join, pid: pm.id, fee, due }, extra));
  const pay = (mid, name, when) => payments.push({ id: 'dp' + payments.length, mid, name, amt: fee, date: when });
  P.forEach(([name, goal, phone, father, week, meals], i) => {
    const w = 'dw' + i, d = 'dd' + i, mid = 'dm' + i, items = [];
    DAYS.forEach((s, n) => (week[n] || 'stretch walk').split(' ').forEach(k => { const [nm, sets, reps, rest, note] = EX[k].split('|'); items.push({ id: uid(), slot: s, n: nm, sets, reps, rest, note, img: 'e' + k }); }));
    fp.push({ id: w, type: 'w', name: goal + ' Workout', items });
    fp.push({ id: d, type: 'd', name: goal + ' Diet', items: ['Breakfast', 'Lunch', 'Evening', 'Dinner'].flatMap((slot, n) => meals[n].split(' ').map(k => { const [nm, qty, p, c, f, kc] = FOOD[k].split('|'); return { id: uid(), slot, n: nm, qty, p, c, f, k: kc, note: 'Sample only, medical advice nahi', img: 'f' + k }; })) });
    member(mid, name, phone, day(-70 + i), day([20, 4, -3][i]), { father, goal, height: String([172, 178, 160][i]), weight: String([92, 68, 57][i]), workoutId: w, dietId: d });
    pay(mid, name, day(-70 + i)); pay(mid, name, day([0, -26, -33][i]));
    slog.push({ mid, t: 'w', ok: true, how: 'DEMO', date: day(-1) }, { mid, t: 'd', ok: i !== 2, how: 'DEMO', date: day(-1) });
  });
  member('dm3', 'Priya Demo', '0000000004', day(-40), day(0), {});
  member('dm4', 'Vikram Demo', '0000000005', day(-5), day(25), {}); pay('dm4', 'Vikram Demo', day(-5));
  [['Demo Lead A', 'New', 'Weight Loss'], ['Demo Lead B', 'Contacted', 'Muscle Building'], ['Demo Lead C', 'Trial Booked', 'General Fitness']].forEach(([name, status, goal], i) =>
    leads.push({ id: 'dl' + i, name, phone: '000000001' + i, source: 'Walk-in', status, goal, father: 'Demo', trial: status === 'Trial Booked' ? day(1) : '', notes: 'Sample lead', created: day(-i), fdate: status === 'Contacted' ? day(0) + 'T09:00' : '' }));
  const att = {}; for (let n = 0; n < 7; n++) att[day(-n)] = ['dm0', 'dm1', 'dm2', 'dm4'].slice(0, 2 + n % 3);
  Object.assign(S, { members, payments, leads, att, fp, slog, demoSeed: 1, fa: { w: true, d: true, time: '07:00', goal: {} },
    auto: { report: true, hour: 20, owner: '', fee: true, o3: true, o1: true, d0: true, od: true, trial: true, follow: true } });
  save(); render();
}
function reset() {
  if (!DEMO) return;
  ask('Reset demo data?', 'Sirf demo records dobara banenge. Asli data ko haath nahi lagega. Demo face enrollment bhi hatega.', 'Reset', () => {
    localStorage.removeItem(KEY); indexedDB.deleteDatabase('ironpump_demo_face'); indexedDB.deleteDatabase('ironpump_demo_media'); location.reload(); });
}
const sample = () => modal(`<h3>Face Search: guided example</h3><p class="mut">SIMULATION. Camera aur matching nahi chal rahi, koi asli chehra use nahi hua.</p><div class="card" style="text-align:center;font-size:90px">🙂</div>
  <div class="card"><h3>Member Found</h3><b>Amit Verma</b><br><small>Sample result</small><button class="btn w" onclick="closeModal();prof('dm0')">Open Profile</button></div>
  <p>Asli test: kisi demo member ki profile mein <b>Enroll Face</b> dabaiye aur apna chehra (apni marzi se) enroll karke Face Search chalaiye.</p><button class="btn o w" onclick="closeModal()">Close</button>`);
const preview = async () => { closeModal(); FP.one('dm0', 'dd0'); };
window.DM = { enter, reset, sample, preview, sim: () => FP.run() };

// Guides: what, where, result, manual/auto and setup
const G = {
 home: ['Dashboard', 'Cards par tap karke list kholiye. Upar camera icon Face Search hai. Manual app hai; setup ki zaroorat nahi.'],
 mem: ['Members aur Face Search', 'Member par tap kijiye: fees, goal, plans, history. Face ke liye Enroll Face (member ki sehmati), phir camera icon. Manual; pehli baar face files ke liye internet.'],
 fee: ['Payments', 'Receive dabakar payment likhiye; history neeche. Member ko kuch apne aap nahi jaata. Online payment aur part payment abhi nahi hai.'],
 lead: ['Leads', '+ Add lead mein father name aur goal bhariye, status badliye, Make member se member banaiye. WhatsApp button manual hai.'],
 fpw: ['Workout planner', 'Plan chuniye, har din exercise aur apni photo jodiye, Send Workout se members select kijiye. Member ko aaj ke din ki ek image milti hai, jise aap share karte hain. API nahi chahiye.'],
 fpd: ['Diet planner', 'Meal mein food, quantity, nutrition aur photo jodiye, Send Diet dabaiye. Member ko diet image milti hai, jise aap share karte hain. API nahi chahiye.'],
 fpa: ['Sharing aur schedule', 'Member-wise plan aur time chuniye. App set time ke baad list banata hai (app khuli honi chahiye). Har share aap karte hain. Apne aap bhejne ke liye WhatsApp API aur backend chahiye, jo abhi bana nahi hai.'],
 set: ['Automation settings', 'Yahan fee, report aur reminder ke switches hain. Asli auto-send ke liye WhatsApp API, approved templates aur scheduler setup chahiye.'] };
MENU.push(['demo', 'Demo mode']);
const oMore = vMore;
vMore = () => SEG !== 'demo' ? oMore() : `<button class="btn s o" onclick="seg('menu')">‹ More</button><h3>Demo mode</h3><div class="card">Sample data alag storage mein banta hai. Demo mein koi WhatsApp, call, sync ya payment asli nahi hota.<button class="btn w" onclick="DM.enter(${!DEMO})">${DEMO ? 'Exit demo' : 'Start demo'}</button>${DEMO ? '<button class="btn o w" onclick="DM.reset()">Reset demo data</button>' : ''}</div>`;
const tour = () => `<div class="card" style="border-color:#F2B544"><b style="color:#F2B544">DEMO MODE · sab kuch sample hai</b>${[
  ['1. Amit ki profile', "prof('dm0')"], ['2. Workout plan aur photos', "FP.go('fpw')"], ['3. Diet aur nutrition', "FP.go('fpd')"], ['4. Member ko kya milega', 'DM.preview()'],
  ['5. Schedule aur logs', "FP.go('fpa')"], ['6. Aaj ke scheduled plans (simulate)', 'DM.sim()'], ['7. Face Search example', 'DM.sample()']].map(([l, f]) => `<div class="li" onclick="${f}"><div>${l}</div>›</div>`).join('')}
  <div class="btns"><button class="btn s o" onclick="DM.reset()">Reset demo</button><button class="btn s o" onclick="DM.enter(false)">Exit demo</button></div></div>`;
const oRender = render;
render = function () {
  oRender();
  const k = T === 'more' ? SEG : T, m = $q('main');
  if (G[k]) m.insertAdjacentHTML('afterbegin', `<details class="card"><summary>How it works: ${G[k][0]}</summary><p>${G[k][1]}</p></details>`);
  if (DEMO && T === 'home') m.insertAdjacentHTML('afterbegin', tour());
  if (DEMO && k === 'fpa') m.insertAdjacentHTML('beforeend', `<h3>Simulated schedule</h3><div class="card">${S.members.filter(x => x.workoutId || x.dietId).map(x => `<small><b>${esc(x.name)}</b>: ${['w', 'd'].map(t => `${t === 'w' ? 'Workout' : 'Diet'} daily ${S.fa.time} (${S.fa[t] ? 'enabled' : 'disabled'})`).join(', ')}</small><br>`).join('')}<button class="btn w" onclick="DM.sim()">Simulate today's run</button></div>`);
};
if (DEMO) {
  // Nothing leaves the app in demo mode
  window.open = url => { const t = String(url).split('text=')[1]; modal(`<h3>Demo: WhatsApp nahi khula</h3><p class="mut">Asli mode mein ye message type hokar khulta:</p><div class="card">${esc(t ? decodeURIComponent(t) : 'Chat')}</div><button class="btn w" onclick="closeModal()">OK</button>`); };
  document.addEventListener('click', e => { if (e.target.closest('a[href^="tel:"]')) { e.preventDefault(); toast('Demo: call nahi lagi'); } }, true);
  navigator.canShare = () => true;
  navigator.share = async d => { const u = URL.createObjectURL(d.files[0]); await new Promise(done => { modal(`<h3>Simulated share</h3><p class="mut">Kuch bheja nahi gaya. Member ko ye image milti:</p><img src="${u}" style="width:100%;border-radius:12px"><button class="btn w" id="dm_ok">Continue</button>`); $q('#dm_ok').onclick = done; }); };
  conn = () => toast('Demo mein cloud connect band hai');
  document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;top:0;left:0;right:0;z-index:2000;background:#F2B544;color:#000;font:800 10px/14px sans-serif;text-align:center;pointer-events:none">DEMO MODE</div>');
  if (!S.demoSeed) seed().catch(() => toast('Demo data nahi bana. Reset demo dabaiye.'));
}
render();
})();
