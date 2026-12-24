'use strict';
// Face Search. Matching happens on this phone; only number templates are stored (IndexedDB).
(() => {
const CFG = { strong: 0.45, max: 0.52, margin: 0.06, samples: 5, frames: 3, minBox: 110, minLight: 50, maxLight: 215, minSharp: 12 };
const LIB = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.14/';
let loading, stream, facing = 'environment', busy = false, session = 0;

const db = () => new Promise((res, rej) => { const r = indexedDB.open(DEMO ? 'ironpump_demo_face' : 'ironpump_face', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('faces', { keyPath: 'id' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => {
  const t = d.transaction('faces', mode), q = fn(t.objectStore('faces'));
  t.oncomplete = () => { d.close(); res(q.result); }; t.onerror = t.onabort = () => { d.close(); rej(t.error); }; }); };
const getOne = id => tx('readonly', s => s.get(id)), getAll = () => tx('readonly', s => s.getAll()),
  put = v => tx('readwrite', s => s.put(v)), del = id => tx('readwrite', s => s.delete(id));

function load() {
  return loading || (loading = new Promise((res, rej) => {
    if (window.faceapi) return res();
    const s = document.createElement('script'); s.src = LIB + 'dist/face-api.js'; s.crossOrigin = 'anonymous';
    s.onload = res; s.onerror = () => { s.remove(); rej(new Error('lib')); }; document.head.appendChild(s);
  }).then(async () => { const n = faceapi.nets;
    for (const m of [n.tinyFaceDetector, n.faceLandmark68Net, n.faceRecognitionNet]) await m.loadFromUri(LIB + 'model');
  }).catch(e => { loading = null; throw e; }));
}

const box = document.createElement('div'); box.id = 'fc';
box.style.cssText = 'display:none;position:fixed;inset:0;z-index:999;background:#0E0F12;padding:16px;overflow:auto';
document.body.appendChild(box);
const stop = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
const close = () => { session++; stop(); busy = false; box.style.display = 'none'; };
document.addEventListener('visibilitychange', () => { if (document.hidden) close(); });
window.addEventListener('popstate', close);
const msg = t => { const e = box.querySelector('#fc_m'); if (e) e.textContent = t; };

async function camera(title, onFace, one) {
  close(); const me = session;
  box.style.display = 'block';
  box.innerHTML = `<h3>${esc(title)}</h3><video id="fc_v" autoplay playsinline muted style="width:100%;max-height:55vh;border-radius:18px;background:#000;object-fit:cover"></video>
  <p id="fc_m">Loading… pehli baar internet chahiye.</p><button class="btn w" id="fc_c" disabled>Capture</button>
  <div class="btns"><button class="btn o" id="fc_f">Switch camera</button><button class="btn o" id="fc_x">Cancel</button></div>`;
  const v = box.querySelector('#fc_v'), cap = box.querySelector('#fc_c');
  box.querySelector('#fc_x').onclick = close;
  box.querySelector('#fc_f').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; camera(title, onFace, one); };
  let s;
  try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } }); }
  catch (e) { if (me === session) msg(e.name === 'NotAllowedError' ? 'Camera permission is required for Face Search.' : 'Camera could not be opened.'); return; }
  if (me !== session) return s.getTracks().forEach(t => t.stop());
  stream = s; v.srcObject = s;
  try { await load(); } catch (e) { if (me === session) msg('Face files load nahi hui. Internet check karke dobara kholiye.'); return; }
  if (me !== session) return;
  msg('Sirf ek chehra, seedha camera ke saamne, achhi roshni mein.'); cap.disabled = false;
  if (!one) setTimeout(() => { if (me === session && !cap.dataset.used) cap.click(); }, 1200);
  cap.onclick = async () => {
    if (busy || !v.videoWidth) return; cap.dataset.used = 1; busy = true; msg('Seedhe rahiye, checking…');
    try {
      const need = one ? 1 : CFG.frames, got = []; let why = 'No face detected. Please try again.';
      for (let i = 0; i < need * 3 && got.length < need; i++) {
        const f = await faceapi.detectAllFaces(v, new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.55 })).withFaceLandmarks().withFaceDescriptors();
        if (me !== session) return;
        if (f.length > 1) why = 'Ek se zyada chehre hain. Sirf ek member rakhiye.';
        else if (f.length) { const bad = quality(v, f[0]); if (bad) why = bad; else got.push(Array.from(f[0].descriptor)); }
        await new Promise(r => setTimeout(r, 150));
      }
      if (got.length < need) msg(why); else await onFace(got[0].map((_, k) => got.reduce((s, d) => s + d[k], 0) / got.length), got);
    } catch (e) { msg('Face check failed. Please try again.'); }
    busy = false;
  };
}

function quality(v, f) {
  const b = f.detection.box;
  if (b.width < CFG.minBox) return 'Thoda paas aaiye.';
  if (f.landmarks) { const p = f.landmarks.positions, l = p[36].x, r = p[45].x, t = (p[30].x - l) / (r - l);
    if (t < 0.28 || t > 0.72) return 'Camera ki taraf seedha dekhiye.'; }
  const c = document.createElement('canvas'), N = 96; c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(v, Math.max(0, b.x || 0), Math.max(0, b.y || 0), b.width, b.height || b.width, 0, 0, N, N);
  const px = x.getImageData(0, 0, N, N).data, g = [];
  for (let i = 0; i < px.length; i += 4) g.push(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
  const light = g.reduce((s, y) => s + y, 0) / g.length;
  if (light < CFG.minLight) return 'Roshni kam hai.';
  if (light > CFG.maxLight) return 'Roshni bahut tez hai.';
  let s = 0, q = 0, n = 0;
  for (let y = 1; y < N - 1; y++) for (let k = 1; k < N - 1; k++) { const i = y * N + k, e = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - N] - g[i + N]; s += e; q += e * e; n++; }
  return q / n - (s / n) ** 2 < CFG.minSharp ? 'Photo dhundhli hai. Phone sthir rakhiye.' : '';
}

const dist = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));
async function rank(d) {
  return (await getAll()).map(r => ({ m: S.members.find(m => m.id === r.id), d: Math.min(...r.d.map(x => dist(d, x))) }))
    .filter(x => x.m).sort((a, b) => a.d - b.d);
}

function enroll(id) {
  const m = S.members.find(x => x.id === id); if (!m) return;
  ask('Face enrollment', `${m.name} ki sehmati lijiye. Chehre ka number-template sirf is phone mein save hoga, photo nahi. Ise kabhi bhi Remove Face se hata sakte hain.`, 'Member agrees', () => {
    const got = [], head = () => `Enroll: ${m.name} (${got.length + 1}/${CFG.samples})`;
    camera(head(), async d => {
      if (got.length && dist(d, got[0]) > CFG.max) return msg('Ye pehle capture se match nahi hua. Dobara lijiye.');
      const other = (await rank(d)).find(x => x.m.id !== id && x.d <= CFG.strong);
      if (other) return msg(`Ye chehra ${other.m.name} se match ho raha hai. Enroll nahi kiya.`);
      got.push(d);
      if (got.length < CFG.samples) { box.querySelector('h3').textContent = head(); return msg('Saved. Chehra thoda ghumakar ya expression badal kar dobara Capture dabaiye.'); }
      if (!S.members.some(x => x.id === id)) return close();
      await put({ id, d: got, at: today() }); close(); toast('Face enrolled'); prof(id);
    }, true);
  });
}

function search() {
  camera('Face Search', async (d, frames) => {
    const r = await rank(d);
    if (!r.length) return msg('Abhi kisi member ka face enroll nahi hai. Member profile mein Enroll Face dabaiye.');
    const a = r[0];
    if (a.d > CFG.max) return msg('No confident match found. Please try again.');
    let agree = true; for (const f of frames) { const t = (await rank(f))[0]; if (!t || t.m.id !== a.m.id) agree = false; }
    const sure = agree && a.d <= CFG.strong && (!r[1] || r[1].d - a.d >= CFG.margin);
    stop(); session++;
    box.innerHTML = `<div class="card" style="margin-top:20vh"><h3>${sure ? 'Member Found' : 'Possible match, please check'}</h3><p><b>${esc(a.m.name)}</b><br><small>${esc(a.m.phone)}</small></p>
    ${sure ? '' : '<p class="mut">Confidence kam hai. Naam aur phone member se confirm kijiye.</p>'}
    <button class="btn w" id="fc_o">Open Profile</button><button class="btn o w" id="fc_a">Try again</button><button class="btn o w" id="fc_x">Cancel</button></div>`;
    box.querySelector('#fc_o').onclick = () => { close(); prof(a.m.id); };
    box.querySelector('#fc_a').onclick = search;
    box.querySelector('#fc_x').onclick = close;
  });
}

function remove(id) {
  ask('Remove face?', 'Sirf face data hatega. Member record waisa hi rahega.', 'Remove', async () => {
    try { await del(id); toast('Face removed'); prof(id); } catch (e) { toast('Face data remove nahi hua'); }
  });
}
window.Face = { search, enroll, remove, CFG };

// Hooks into the existing screens
const oProf = prof;
prof = function (id) {
  oProf(id);
  const sheet = document.querySelector('#ov .sheet');
  if (!sheet || !S.members.some(x => x.id === id)) return;
  const el = document.createElement('div'); el.className = 'card';
  el.innerHTML = `<b class="fst">Face: checking…</b><div class="btns"><button class="btn s o" onclick="Face.enroll('${id}')">📷 Enroll Face</button></div>`;
  sheet.insertBefore(el, sheet.querySelector('h3'));
  getOne(id).then(r => {
    el.querySelector('.fst').textContent = r ? 'Face: Enrolled' : 'Face: Not Enrolled';
    if (r) el.querySelector('.btns').insertAdjacentHTML('beforeend', `<button class="btn s d" onclick="Face.remove('${id}')">🗑 Remove Face</button>`);
  }).catch(() => { el.querySelector('.fst').textContent = 'Face: storage not available'; });
};
PH.cam = 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z';
const oHome = vHome;
vHome = () => oHome().replace('<div class="card hero"', `<button class="card qa" onclick="Face.search()"><span>${ic("cam")}</span><div><b>Face Search</b><br><small>Find Member Instantly</small></div></button><div class="card hero"`);
const oRender = render;
render = function () { oRender(); document.querySelector('#title').insertAdjacentHTML('afterbegin', '<button class="ib" aria-label="Face Search" onclick="Face.search()">' + ic('cam') + '</button>'); };
const css = document.createElement('style');
css.textContent = '.logo{font-size:13px!important;white-space:nowrap}header{padding:12px 10px}#title{white-space:nowrap;flex:none}.ib{width:34px;height:34px;margin-left:5px}.qa{margin-top:10px}.qa{display:flex;gap:14px;align-items:center;width:100%;text-align:left;color:inherit;border-color:#E5383B66}.qa span{font-size:24px;background:#E5383B22;border-radius:14px;padding:8px 12px}';
document.head.appendChild(css);
// Any confirmed action that removes members also removes their face data
const oOk = cfOk;
cfOk = function () {
  const before = S.members.map(m => [m.id, m.name]);
  oOk.apply(this, arguments);
  before.filter(([id, name]) => !S.members.some(m => m.id === id && m.name === name)).forEach(([id]) => del(id).catch(() => toast('Face data delete nahi hua')));
};
render();
})();
