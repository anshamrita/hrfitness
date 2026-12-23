'use strict';
// Face Search. Matching happens on this phone; only number templates are stored (IndexedDB).
(() => {
const CFG = { strong: 0.45, max: 0.52, margin: 0.06, samples: 3, minBox: 100 };
const LIB = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.14/';
let loading, stream, facing = 'environment', busy = false, session = 0;

const db = () => new Promise((res, rej) => { const r = indexedDB.open('ironpump_face', 1);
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

async function camera(title, onFace) {
  close(); const me = session;
  box.style.display = 'block';
  box.innerHTML = `<h3>${esc(title)}</h3><video id="fc_v" autoplay playsinline muted style="width:100%;max-height:55vh;border-radius:18px;background:#000;object-fit:cover"></video>
  <p id="fc_m">Loading… pehli baar internet chahiye.</p><button class="btn w" id="fc_c" disabled>Capture</button>
  <div class="btns"><button class="btn o" id="fc_f">Switch camera</button><button class="btn o" id="fc_x">Cancel</button></div>`;
  const v = box.querySelector('#fc_v'), cap = box.querySelector('#fc_c');
  box.querySelector('#fc_x').onclick = close;
  box.querySelector('#fc_f').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; camera(title, onFace); };
  let s;
  try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 } } }); }
  catch (e) { if (me === session) msg(e.name === 'NotAllowedError' ? 'Camera permission is required for Face Search.' : 'Camera could not be opened.'); return; }
  if (me !== session) return s.getTracks().forEach(t => t.stop());
  stream = s; v.srcObject = s;
  try { await load(); } catch (e) { if (me === session) msg('Face files load nahi hui. Internet check karke dobara kholiye.'); return; }
  if (me !== session) return;
  msg('Sirf ek chehra, seedha camera ke saamne, achhi roshni mein.'); cap.disabled = false;
  cap.onclick = async () => {
    if (busy || !v.videoWidth) return; busy = true; msg('Checking…');
    try {
      const f = await faceapi.detectAllFaces(v, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.6 })).withFaceLandmarks().withFaceDescriptors();
      if (me !== session) return;
      if (!f.length) msg('No face detected. Please try again.');
      else if (f.length > 1) msg('Ek se zyada chehre hain. Sirf ek member rakhiye.');
      else if (f[0].detection.box.width < CFG.minBox) msg('Camera ko chehre ke paas laaiye.');
      else await onFace(Array.from(f[0].descriptor));
    } catch (e) { msg('Face check failed. Please try again.'); }
    busy = false;
  };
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
    });
  });
}

function search() {
  camera('Face Search', async d => {
    const r = await rank(d);
    if (!r.length) return msg('Abhi kisi member ka face enroll nahi hai. Member profile mein Enroll Face dabaiye.');
    const a = r[0];
    if (a.d > CFG.max) return msg('No confident match found. Please try again.');
    const sure = a.d <= CFG.strong && (!r[1] || r[1].d - a.d >= CFG.margin);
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
const oMem = vMem;
vMem = () => oMem().replace('<div class="chips">', '<button class="btn o w" onclick="Face.search()">🔍 Face Search</button><p class="mut">Face data sirf is phone mein hai. Phone badalne ya browser data clear karne par dobara enroll karein.</p><div class="chips">');
// Any confirmed action that removes members also removes their face data
const oOk = cfOk;
cfOk = function () {
  const before = S.members.map(m => [m.id, m.name]);
  oOk.apply(this, arguments);
  before.filter(([id, name]) => !S.members.some(m => m.id === id && m.name === name)).forEach(([id]) => del(id).catch(() => toast('Face data delete nahi hua')));
};
render();
})();
