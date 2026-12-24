// Bihar Local Cricket Scoring — frontend (Roman Hindi + simple English)
const app = document.getElementById('app');
let me = null, pollTimer = null, scoreSmall = false;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.style.display = 'block'; setTimeout(() => t.style.display = 'none', 3600); }
async function api(path, opts = {}) {
  let r;
  try { r = await fetch(path, { headers: { 'content-type': 'application/json' }, ...opts }); }
  catch { const e = new Error('Net nahi hai'); e.network = true; throw e; }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Kuch galat ho gaya');
  return d;
}
// ---------- Offline scoring queue ----------
// Net jaye to ball phone mein save ho jati hai, net aate hi apne aap server par jud jati hai.
const QUEUE_KEY = 'blcs-ball-queue';
const loadQueue = () => { try { return JSON.parse(localStorage.getItem(QUEUE_KEY)) || []; } catch { return []; } };
const saveQueue = q => { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch {} updateQueueBadge(); };
function updateQueueBadge() {
  const el = document.getElementById('queuebadge');
  if (!el) return;
  const n = loadQueue().length;
  el.hidden = !n;
  el.textContent = n ? `📴 Net nahi hai — ${n} ball phone mein save hai, net aate hi jud jayegi` : '';
}
let flushing = false;
async function flushQueue() {
  if (flushing || !navigator.onLine) return;
  const q = loadQueue();
  if (!q.length) return;
  flushing = true;
  let sent = 0;
  while (q.length) {
    const item = q[0];
    try {
      if (item.kind === 'undo') await post(`/api/matches/${item.matchId}/undo`, {});
      else if (item.kind === 'second') await post(`/api/matches/${item.matchId}/second-innings`, item.body);
      else await post(`/api/matches/${item.matchId}/ball`, { event: item.event });
      q.shift(); sent++;
    } catch (e) {
      if (e.network) break;            // net phir gaya, baaki baad mein
      q.shift();                        // server ne mana kiya (galat ball) — hata do, atakna nahi chahiye
      toast('Ek save ball server ne nahi li: ' + e.message);
    }
  }
  saveQueue(q);
  flushing = false;
  if (sent) {
    toast(`Net aa gaya — ${sent} save ball jud gayi`);
    if (location.hash.startsWith('#/match/')) route();
  }
}
window.addEventListener('online', flushQueue);
setInterval(flushQueue, 10000);
const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body) });
// DP (profile photo) — na ho to naam ke pehle akshar wala gol design
const avatar = (player, cls = '') => player && player.hasPhoto
  ? `<img class="avatar ${cls}" src="/api/players/${player.id}/photo" alt="" onerror="this.outerHTML='<span class=\'avatar ${cls} initial\'>${esc((player.name || '?')[0].toUpperCase())}</span>'">`
  : `<span class="avatar ${cls} initial">${esc(((player && player.name) || '?')[0].toUpperCase())}</span>`;

// ---------- Team logo sticker design (website ke andar bane, 32 design) ----------
// Ek sticker kitni bhi team use kar sakti hai, koi rok nahi. Gallery se apna logo bhi lag sakta hai.
const LOGO_MOTIFS = [
  ['Bat-Ball', a => `<g transform="rotate(28 50 50)"><rect x="44" y="14" width="12" height="26" rx="5" fill="${a}"/><path d="M40 40h20l3 34a6 6 0 0 1-6 7H43a6 6 0 0 1-6-7z" fill="#f3d9a4" stroke="${a}" stroke-width="3"/></g><circle cx="70" cy="72" r="13" fill="#e63946"/><path d="M62 62q8 10 0 20M78 62q-8 10 0 20" stroke="#fff" stroke-width="2.4" fill="none" stroke-dasharray="3 3"/>`],
  ['Trophy', a => `<path d="M32 22h36v14a18 18 0 0 1-36 0z" fill="${a}"/><path d="M32 28H20a12 12 0 0 0 14 12M68 28h12a12 12 0 0 1-14 12" stroke="${a}" stroke-width="6" fill="none"/><rect x="45" y="52" width="10" height="12" fill="${a}"/><rect x="34" y="64" width="32" height="8" rx="3" fill="${a}"/><path d="M50 30l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#fff3c4"/>`],
  ['Sher', a => `<g fill="${a}">${Array.from({length:12},(_,i)=>`<path d="M50 8l6 16H44z" transform="rotate(${i*30} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="27" fill="#f3d9a4"/><circle cx="40" cy="46" r="3.4" fill="#222"/><circle cx="60" cy="46" r="3.4" fill="#222"/><path d="M44 58h12l-6 6z" fill="#c1443c"/><path d="M50 64v5M42 72q8 5 16 0" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/>`],
  ['Baaz', a => `<path d="M50 34C38 20 22 16 10 20c8 4 12 10 13 16-5-1-9 0-12 3 9 3 16 9 21 16l18-8z" fill="${a}"/><path d="M50 34c12-14 28-18 40-14-8 4-12 10-13 16 5-1 9 0 12 3-9 3-16 9-21 16l-18-8z" fill="${a}" opacity=".75"/><circle cx="50" cy="40" r="10" fill="#f5f8ff"/><path d="M44 46h12l-6 9z" fill="#f5c928"/><circle cx="46" cy="38" r="2" fill="#222"/><circle cx="54" cy="38" r="2" fill="#222"/><path d="M40 62h20l-4 16h-5l-1-9-1 9h-5z" fill="${a}"/>`],
  ['Aag', a => `<path d="M50 10c4 16 22 24 22 44a22 22 0 0 1-44 0c0-10 6-16 10-24 2 6 5 9 9 11-2-12 0-22 3-31z" fill="${a}"/><path d="M50 46c3 8 11 11 11 20a11 11 0 0 1-22 0c0-8 7-12 11-20z" fill="#ffd166"/>`],
  ['Bijli', a => `<path d="M56 6L24 56h20l-8 38 34-52H48z" fill="${a}" stroke="#fff3c4" stroke-width="3" stroke-linejoin="round"/>`],
  ['Taaj', a => `<path d="M16 68l-4-38 22 16L50 24l16 22 22-16-4 38z" fill="${a}"/><rect x="16" y="70" width="68" height="10" rx="4" fill="${a}"/><circle cx="12" cy="26" r="6" fill="#ffd166"/><circle cx="50" cy="18" r="7" fill="#ffd166"/><circle cx="88" cy="26" r="6" fill="#ffd166"/><circle cx="50" cy="56" r="7" fill="#e63946"/>`],
  ['Helmet', a => `<path d="M18 58a32 32 0 0 1 64 0z" fill="${a}"/><rect x="14" y="56" width="72" height="9" rx="4" fill="${a}"/><path d="M30 65v14M44 65v16M58 65v16M72 65v14M26 74h52" stroke="#cfd8ea" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="40" r="9" fill="#fff3c4"/><path d="M45 34q5 6 0 12M55 34q-5 6 0 12" stroke="#e63946" stroke-width="2" fill="none"/>`],
  ['Stump', a => `<g fill="${a}"><rect x="26" y="30" width="11" height="52" rx="4"/><rect x="44.5" y="30" width="11" height="52" rx="4"/><rect x="63" y="30" width="11" height="52" rx="4"/></g><rect x="28" y="20" width="18" height="7" rx="3.5" fill="#ffd166"/><rect x="54" y="20" width="18" height="7" rx="3.5" fill="#ffd166"/><circle cx="82" cy="70" r="11" fill="#e63946"/><path d="M75 62q7 8 0 16M89 62q-7 8 0 16" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="3 3"/>`],
  ['Chhakka', a => `<text x="42" y="76" font-size="72" font-weight="900" fill="${a}" text-anchor="middle" font-family="Arial,sans-serif">6</text><circle cx="76" cy="28" r="13" fill="#e63946"/><path d="M68 18q8 10 0 20M84 18q-8 10 0 20" stroke="#fff" stroke-width="2.4" fill="none" stroke-dasharray="3 3"/><path d="M14 84q30-14 58-8" stroke="${a}" stroke-width="5" fill="none" stroke-linecap="round"/>`],
  ['Star', a => `<path d="M50 10l11 26 28 3-21 19 6 28-24-15-24 15 6-28L11 39l28-3z" fill="${a}" stroke="#fff3c4" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="52" r="10" fill="#e63946"/><path d="M44 45q6 7 0 14M56 45q-6 7 0 14" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="3 3"/>`],
  ['Shield', a => `<path d="M50 10l30 10v26c0 22-13 34-30 42C33 80 20 68 20 46V20z" fill="${a}"/><path d="M50 18l22 7v21c0 17-9 27-22 34-13-7-22-17-22-34V25z" fill="rgba(255,255,255,.16)"/><circle cx="50" cy="48" r="14" fill="#e63946"/><path d="M41 38q9 10 0 20M59 38q-9 10 0 20" stroke="#fff" stroke-width="2.4" fill="none" stroke-dasharray="3 3"/>`],
  ['Ball', a => `<circle cx="50" cy="50" r="36" fill="#e63946"/><path d="M30 24q20 26 0 52M70 24q-20 26 0 52" stroke="#fff" stroke-width="4" fill="none" stroke-dasharray="6 5"/><path d="M18 38q32 10 64 0" stroke="${a}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/>`],
  ['Panja', a => `<g fill="${a}"><ellipse cx="50" cy="64" rx="19" ry="15"/><ellipse cx="24" cy="44" rx="8" ry="12" transform="rotate(-18 24 44)"/><ellipse cx="41" cy="32" rx="8" ry="13"/><ellipse cx="60" cy="32" rx="8" ry="13"/><ellipse cx="77" cy="44" rx="8" ry="12" transform="rotate(18 77 44)"/></g>`],
  ['Heera', a => `<path d="M28 24h44l14 20-36 42L14 44z" fill="${a}"/><path d="M14 44h72M28 24l12 20 10-20 10 20 12-20M40 44l10 42 10-42" stroke="rgba(255,255,255,.65)" stroke-width="3" fill="none"/>`],
  ['Nishana', a => `<circle cx="46" cy="54" r="34" fill="#f5f8ff"/><circle cx="46" cy="54" r="25" fill="${a}"/><circle cx="46" cy="54" r="16" fill="#f5f8ff"/><circle cx="46" cy="54" r="8" fill="#e63946"/><path d="M46 54L84 16" stroke="#ffd166" stroke-width="6" stroke-linecap="round"/><path d="M84 16l-14 2 4 12z" fill="#ffd166"/>`],
];
const LOGO_PALETTES = [
  ['#0b2a5b','#0866f5','#f5c928'], ['#3b0a2a','#c2185b','#ffd166'],
  ['#06281c','#0e9f6e','#f5c928'], ['#2a1503','#e8590c','#ffd166'],
  ['#1c1033','#7c3aed','#f5c928'], ['#330d0d','#e63946','#ffd166'],
  ['#0a2e3b','#0891b2','#f5c928'], ['#26260a','#a3a31a','#fff3c4'],
];
const TEAM_LOGOS = [];
LOGO_MOTIFS.forEach(([name, draw], i) => {
  [0, 1].forEach(k => {
    const pal = LOGO_PALETTES[(i + k * 3) % LOGO_PALETTES.length];
    TEAM_LOGOS.push({ id: 'logo-' + String(TEAM_LOGOS.length + 1).padStart(2, '0'),
      name: name + (k ? ' 2' : ''), bg1: pal[0], bg2: pal[1], accent: pal[2], draw });
  });
});
function teamLogo(logo, cls = '') {
  // logo: 'logo-03' | 'photo:<teamId>' | {id, logoId, hasLogoPhoto}
  let stickerId = 'logo-01', photoTeamId = null;
  if (logo && typeof logo === 'object') {
    stickerId = logo.logoId || stickerId;
    if (logo.hasLogoPhoto && logo.id) photoTeamId = logo.id;
  } else if (typeof logo === 'string' && logo.startsWith('photo:')) photoTeamId = logo.slice(6);
  else if (typeof logo === 'string' && logo) stickerId = logo;
  if (photoTeamId)
    return `<img class="teamlogo ${cls}" src="/api/teams/${esc(photoTeamId)}/logo" alt="" onerror="this.outerHTML=teamLogo('${esc(stickerId)}','${cls}')">`;
  const d = TEAM_LOGOS.find(l => l.id === stickerId) || TEAM_LOGOS[0];
  const gid = 'lg' + d.id + cls.replace(/\W/g, '') + Math.floor(Math.random() * 1e6);
  return `<span class="teamlogo ${cls}" title="${esc(d.name)}"><svg viewBox="0 0 100 100" aria-hidden="true">` +
    `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${d.bg2}"/><stop offset="1" stop-color="${d.bg1}"/></linearGradient></defs>` +
    `<circle cx="50" cy="50" r="48" fill="url(#${gid})"/><circle cx="50" cy="50" r="45" fill="none" stroke="${d.accent}" stroke-width="3.5"/>` +
    `<g transform="translate(14 14) scale(.72)">${d.draw(d.accent)}</g></svg></span>`;
}
// Match/tournament ke liye team ka logo reference (photo wali team photo:<id> se)
const teamLogoRef = team => team.hasLogoPhoto ? 'photo:' + team.id : team.logoId;

const nameJersey = player => esc(player.name) + (player.jerseyNumber ? ` <span class="jersey">#${player.jerseyNumber}</span>` : '');
// Photo ko browser mein chhota karo (512px, JPEG) taaki lagbhag 200KB ke andar rahe
function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('DP sirf photo honi chahiye'));
    const img = new Image();
    img.onload = () => {
      let size = 512, quality = 0.82, out = '';
      for (let i = 0; i < 6; i++) {
        const scale = Math.min(1, size / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        out = c.toDataURL('image/jpeg', quality);
        if (out.length <= 270000) break;
        size = Math.round(size * 0.75); quality = Math.max(0.5, quality - 0.1);
      }
      URL.revokeObjectURL(img.src);
      if (out.length > 280000) reject(new Error('DP bahut badi hai, chhoti photo chuno'));
      else resolve(out);
    };
    img.onerror = () => reject(new Error('Photo khul nahi rahi, dusri photo chuno'));
    img.src = URL.createObjectURL(file);
  });
}

// ---------- Photo Crop (DP / team logo — gol ghare mein set karo) ----------
// Photo chunne ke baad crop screen: ungli se khiskao, slider se chhota-bada (zoom) karo, Save dabao.
function openCropper(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('Sirf photo chuno'));
    const img = new Image();
    img.onload = () => {
      const V = Math.min(300, window.innerWidth - 72);
      const base = Math.max(V / img.width, V / img.height);
      let zoom = 1, x = (V - img.width * base) / 2, y = (V - img.height * base) / 2;
      const overlay = document.createElement('div');
      overlay.className = 'cropoverlay';
      overlay.innerHTML = `<div class="cropcard">
        <h3>Photo Crop Karo</h3>
        <p class="muted">Photo ko ungli se khiskao, neeche slider se chhota-bada karo.<br>Gol ghare ke andar jo dikhega, wahi DP lagegi.</p>
        <div class="cropview" style="width:${V}px;height:${V}px">
          <img alt="" draggable="false"><div class="cropring"></div>
        </div>
        <label>Zoom — chhota / bada</label>
        <input type="range" class="cropzoom" min="1" max="3" step="0.01" value="1">
        <div class="row"><button type="button" class="btn ok" data-act="save">✓ Save Karo</button>
        <button type="button" class="btn ghost" data-act="cancel">Cancel</button></div>
      </div>`;
      document.body.appendChild(overlay);
      const view = overlay.querySelector('.cropview');
      const pic = overlay.querySelector('img');
      pic.src = img.src;
      const clamp = () => {
        const sc = base * zoom;
        x = Math.min(0, Math.max(V - img.width * sc, x));
        y = Math.min(0, Math.max(V - img.height * sc, y));
      };
      const draw = () => {
        clamp();
        const sc = base * zoom;
        pic.style.width = img.width * sc + 'px';
        pic.style.height = img.height * sc + 'px';
        pic.style.transform = `translate(${x}px,${y}px)`;
      };
      draw();
      let drag = null;
      view.addEventListener('pointerdown', e => { drag = { px: e.clientX, py: e.clientY, x, y }; view.setPointerCapture(e.pointerId); });
      view.addEventListener('pointermove', e => { if (!drag) return; x = drag.x + e.clientX - drag.px; y = drag.y + e.clientY - drag.py; draw(); });
      view.addEventListener('pointerup', () => drag = null);
      view.addEventListener('pointercancel', () => drag = null);
      overlay.querySelector('.cropzoom').oninput = e => {
        const old = base * zoom;
        zoom = +e.target.value;
        const sc = base * zoom;
        x = V / 2 - (V / 2 - x) * sc / old;
        y = V / 2 - (V / 2 - y) * sc / old;
        draw();
      };
      const close = val => { overlay.remove(); URL.revokeObjectURL(img.src); resolve(val); };
      overlay.querySelector('[data-act="cancel"]').onclick = () => close(null);
      overlay.querySelector('[data-act="save"]').onclick = () => {
        const sc = base * zoom;
        let size = 512, quality = 0.86, out = '';
        for (let i = 0; i < 5; i++) {
          const c = document.createElement('canvas');
          c.width = size; c.height = size;
          c.getContext('2d').drawImage(img, -x / sc, -y / sc, V / sc, V / sc, 0, 0, size, size);
          out = c.toDataURL('image/jpeg', quality);
          if (out.length <= 270000) break;
          size = Math.round(size * 0.78); quality = Math.max(0.55, quality - 0.1);
        }
        if (out.length > 280000) { overlay.remove(); URL.revokeObjectURL(img.src); return reject(new Error('Photo bahut badi hai, dusri photo chuno')); }
        close(out);
      };
    };
    img.onerror = () => reject(new Error('Photo khul nahi rahi, dusri photo chuno'));
    img.src = URL.createObjectURL(file);
  });
}

const NAV_ICONS = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 8h-3v9a1 1 0 0 1-1 1h-4v-6h-2v6H7a1 1 0 0 1-1-1v-9H3z" fill="#FFCC25"/></svg>',
  live: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#E63946"/><path d="M6.5 5.5q5.5 6.5 0 13M17.5 5.5q-5.5 6.5 0 13" stroke="#fff" stroke-width="1.6" fill="none" stroke-dasharray="2.4 2"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="#FFB547"/><path d="M7 5H4a3.5 3.5 0 0 0 3.6 3.5M17 5h3a3.5 3.5 0 0 1-3.6 3.5" stroke="#FFB547" stroke-width="1.8" fill="none"/><rect x="10.8" y="12.6" width="2.4" height="3" fill="#FFB547"/><rect x="7.5" y="15.6" width="9" height="2.4" rx="1" fill="#E8890C"/><rect x="9" y="18" width="6" height="2.6" rx="1" fill="#8A5A12"/></svg>',
  person: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="#8FB6F2"/><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6z" fill="#8FB6F2"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="#FFCC25" stroke-width="2.6"/><line x1="15.5" y1="15.5" x2="21" y2="21" stroke="#FFCC25" stroke-width="2.8" stroke-linecap="round"/></svg>',
  key: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="15" r="5" fill="none" stroke="#FFCC25" stroke-width="2.6"/><path d="M11.5 11.5L20 3M16.5 6.5l3 3M13.8 9.2l2.4 2.4" stroke="#FFCC25" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.7l-6.1 3.4 1.4-6.8L2.2 9.6l6.9-.8z" fill="#FFCC25"/></svg>'
};
function nav() {
  const links = [['#/','home','Home'],['#/live','live','Live'],['#/tournament','trophy','Tournament'],['#/players','person','Khiladi'],
    me ? ['#/profile','star','Meri Profile'] : ['#/login','key','Login']];
  const cur = location.hash || '#/';
  const item = ([h,ic,t]) =>
    `<a href="${h}" class="${cur.startsWith(h) && h !== '#/' || cur === h ? 'active' : ''}"><span class="ic">${NAV_ICONS[ic]}</span><span class="lbl">${t}</span></a>`;
  const searchItem = `<button type="button" class="navsearch" aria-label="Player search karo" onclick="openPlayerSearch()">` +
    `<span class="ic">${NAV_ICONS.search}</span><span class="lbl">Search</span></button>`;
  document.getElementById('bottomnav').innerHTML =
    links.slice(0, 4).map(item).join('') + searchItem + item(links[4]);
  const prof = document.getElementById('topprofile');
  if (prof) prof.href = me ? '#/profile' : '#/login';
  updateBellBadge();
  document.getElementById('topnav').innerHTML = me
    ? `<span class="topuser">${esc(me.name)} <small>(${esc(me.id)})</small></span><span class="topsep">|</span><button onclick="logout()">Logout</button>`
    : `<a href="#/login"><span class="toplic">➜</span> Login</a><span class="topsep">|</span><a href="#/register"><span class="toplic">👤+</span> Account Banao</a>`;
}
async function logout() { await post('/api/logout', {}); me = null; nav(); location.hash = '#/'; route(); }
// Ghanti par asli notification ginati — approve karna baaki ho to laal number dikhega
async function updateBellBadge() {
  const badge = document.getElementById('bellbadge');
  if (!badge) return;
  if (!me) { badge.hidden = true; return; }
  try {
    const { count } = await api('/api/my/notifications');
    badge.textContent = count > 9 ? '9+' : count;
    badge.hidden = !count;
  } catch { badge.hidden = true; }
}
async function viewNotifications() {
  if (!me) { app.innerHTML = '<div class="card">Notification dekhne ke liye pehle <a href="#/login">login</a> karo.</div>'; return; }
  const { notifications } = await api('/api/my/notifications');
  const card = n => {
    if (n.type === 'match_approval') return `<div class="card notifcard"><span style="font-size:24px">🏏</span>
      <div class="grow"><h3>${esc(n.title)}</h3>
      <div class="muted">${esc(n.byName)} ne aapko is match mein add karna chaha hai. Approve karoge tabhi aap match mein judoge.</div>
      <div class="notif-actions"><button class="btn ok" onclick="approveMatchSelf('${n.matchId}',true)">✓ Ek Tap Mein Approve Karo</button>
      <a class="btn ghost" href="#/match/${n.matchId}">Match Dekho</a></div>
      <p class="approve-note">Email par OTP bhi gaya hai — chaaho to match khol kar OTP dal kar bhi approve kar sakte ho.</p></div></div>`;
    if (n.type === 'team_approval') return `<div class="card notifcard"><span style="font-size:24px">🏆</span>
      <div class="grow"><h3>${esc(n.title)}</h3>
      <div class="muted">${esc(n.byName)} ne aapko tournament "${esc(n.tournamentName)}" ki is team mein add karna chaha hai.</div>
      <div class="notif-actions"><button class="btn ok" onclick="approveTeamSelf('${n.tournamentId}','${n.teamId}',true)">✓ Ek Tap Mein Approve Karo</button>
      <a class="btn ghost" href="#/tournament/${n.tournamentId}">Tournament Dekho</a></div>
      <p class="approve-note">Email par OTP bhi gaya hai — chaaho to OTP dal kar bhi approve kar sakte ho.</p></div></div>`;
    return `<div class="card notifcard"><span style="font-size:24px">⏳</span>
      <div class="grow"><h3>${esc(n.title)}</h3>
      <div class="muted">Aapke match mein ${n.waiting} khiladiyon ka approval baaki hai. Match khol kar OTP dobara bhej sakte ho.</div>
      <div class="notif-actions"><a class="btn" href="#/match/${n.matchId}">Match Kholo</a></div></div></div>`;
  };
  app.innerHTML = `<h2>🔔 Notification</h2>` + (notifications.length ? notifications.map(card).join('')
    : '<div class="card muted">Abhi koi notification nahi hai. Koi aapko match ya team mein add karega to yahan dikhega aur ek tap mein approve kar sakoge.</div>');
  updateBellBadge();
}
async function approveMatchSelf(matchId, fromNotif) {
  try { await post(`/api/matches/${matchId}/approve-self`, {}); toast('Approve ho gaya!'); updateBellBadge();
    if (fromNotif) viewNotifications(); else viewMatch(matchId); }
  catch (e) { toast(e.message); }
}
async function approveTeamSelf(tournamentId, teamId, fromNotif) {
  try { await post(`/api/tournaments/${tournamentId}/approve-team-self`, { teamId }); toast('Approve ho gaya!'); updateBellBadge();
    if (fromNotif) viewNotifications(); else viewTournament(tournamentId); }
  catch (e) { toast(e.message); }
}
async function resendMatchOtp(matchId, pid) {
  try { const d = await post(`/api/matches/${matchId}/resend-otp`, { playerId: pid }); toast(d.message); }
  catch (e) { toast(e.message); }
}
// ---------- Admin Panel (sirf owner Affan Ansari ko dikhega) ----------
async function viewAdmin() {
  if (!me || !me.isAdmin) { app.innerHTML = '<div class="card">Ye page sirf website owner ke liye hai.</div>'; return; }
  app.innerHTML = '<div class="card">Admin panel khul raha hai…</div>';
  let d;
  try { d = await api('/api/admin/overview'); } catch (e) { app.innerHTML = `<div class="card">${esc(e.message)}</div>`; return; }
  const dt = ts => new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  app.innerHTML = `
  <div class="card"><h2>👑 Admin Panel</h2>
    <p class="muted">Owner: Affan Ansari — galat account, team, match ya tournament yahan se hata sakte ho. Hataane par wapas nahi aayega.</p>
    <div class="grid3">
      <div class="stat"><strong>${d.counts.players}</strong><span>Khiladi</span></div>
      <div class="stat"><strong>${d.counts.matches}</strong><span>Match</span></div>
      <div class="stat"><strong>${d.counts.teams}</strong><span>Team</span></div>
      <div class="stat"><strong>${d.counts.tournaments}</strong><span>Tournament</span></div>
    </div></div>
  <div class="card"><h3>Khiladi (${d.users.length})</h3>
    ${d.users.map(u => `<div class="switch"><span><strong>${esc(u.name)}</strong>${u.jersey_number ? ' #' + u.jersey_number : ''}${u.is_admin ? ' 👑 Owner' : ''}<br>
      <span class="muted">${u.id} • ${esc(u.email)} • ${esc(u.city || '')} • ${dt(u.created_at)}</span></span>
      ${u.is_admin ? '' : `<button class="btn danger" onclick="adminDelete('delete-user','${u.id}','${esc(u.name)} ka account')">Hatao</button>`}</div>`).join('') || '<p class="muted">Koi khiladi nahi</p>'}
  </div>
  <div class="card"><h3>Match (${d.matches.length})</h3>
    ${d.matches.map(m => `<div class="switch"><span><a href="#/match/${m.id}"><strong>${esc(m.teamA)} vs ${esc(m.teamB)}</strong></a><br>
      <span class="muted">${m.status}${m.result ? ' • ' + esc(m.result) : ''} • ${dt(m.createdAt)}</span></span>
      <button class="btn danger" onclick="adminDelete('delete-match','${m.id}','ye match')">Hatao</button></div>`).join('') || '<p class="muted">Koi match nahi</p>'}
  </div>
  <div class="card"><h3>Team (${d.teams.length})</h3>
    ${d.teams.map(t => `<div class="switch"><span><strong>${esc(t.name)}</strong><br><span class="muted">Banane wala: ${t.owner_id} • ${dt(t.created_at)}</span></span>
      <button class="btn danger" onclick="adminDelete('delete-team','${t.id}','${esc(t.name)} team')">Hatao</button></div>`).join('') || '<p class="muted">Koi team nahi</p>'}
  </div>
  <div class="card"><h3>Tournament (${d.tournaments.length})</h3>
    ${d.tournaments.map(t => `<div class="switch"><span><a href="#/tournament/${t.id}"><strong>${esc(t.name)}</strong></a><br>
      <span class="muted">${esc(t.city || '')} • ${t.status} • ${dt(t.created_at)}</span></span>
      <button class="btn danger" onclick="adminDelete('delete-tournament','${t.id}','${esc(t.name)} tournament')">Hatao</button></div>`).join('') || '<p class="muted">Koi tournament nahi</p>'}
  </div>`;
}
async function adminDelete(kind, id, label) {
  if (!confirm(`Pakka ${label} hata dun? Ye wapas nahi aayega.`)) return;
  const key = { 'delete-user': 'playerId', 'delete-team': 'teamId', 'delete-match': 'matchId', 'delete-tournament': 'tournamentId' }[kind];
  try { const d = await post('/api/admin/' + kind, { [key]: id }); toast(d.message); viewAdmin(); }
  catch (e) { toast(e.message); }
}
async function resendTeamOtp(tournamentId, teamId, pid) {
  try { const d = await post(`/api/tournaments/${tournamentId}/resend-team-otp`, { teamId, playerId: pid }); toast(d.message); }
  catch (e) { toast(e.message); }
}
const overs = b => `${Math.floor(b/6)}.${b%6}`;
function scoreLine(m) {
  if (!m.state) return '<span class="muted">Approval baaki hai</span>';
  const inn = m.state.innings[m.state.current];
  const team = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  return `<strong>${esc(team)} ${inn.runs}/${inn.wickets}</strong> <span class="muted">(${overs(inn.legalBalls)}/${m.config.overs} over)</span>` +
    (m.state.target && m.state.current === 1 ? ` <span class="muted">Target ${m.state.target}</span>` : '');
}
const statusLabel = s => ({ live: 'LIVE', innings_break: 'Innings Break', complete: 'Khatam', band: 'Band', pending_approval: 'Approval Baaki' })[s] || s;
function matchCard(m) {
  return `<div class="card"><div class="row"><div><strong>${teamLogo(m.config.teamALogo, 'small')} ${esc(m.config.teamA)} vs ${teamLogo(m.config.teamBLogo, 'small')} ${esc(m.config.teamB)}</strong>
    <div>${scoreLine(m)}</div><div class="muted">${esc(m.result || (m.status === 'band' ? 'Match band ho gaya hai' : ''))}</div></div>
    <div style="flex:0">${m.status === 'live' ? '<span class="livebadge">LIVE</span>' : `<span class="chip">${esc(statusLabel(m.status))}</span>`}
    <div style="margin-top:8px"><a class="btn ghost" href="#/match/${m.id}">${m.status === 'live' || m.status === 'innings_break' ? 'Live Dekho' : 'Scorecard Dekho'}</a></div></div></div></div>`;
}

const HP_TROPHY = `<svg viewBox="0 0 120 150" aria-hidden="true"><defs>
  <linearGradient id="hpgold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE9A3"/><stop offset=".45" stop-color="#FFC93C"/><stop offset=".75" stop-color="#E8890C"/><stop offset="1" stop-color="#B35E00"/></linearGradient></defs>
  <path d="M28 18h64v26a32 32 0 0 1-64 0z" fill="url(#hpgold)"/>
  <path d="M28 26H12a20 20 0 0 0 22 20M92 26h16a20 20 0 0 1-22 20" stroke="url(#hpgold)" stroke-width="9" fill="none"/>
  <ellipse cx="60" cy="18" rx="32" ry="6" fill="#FFF3C4"/>
  <path d="M52 74h16l4 22H48z" fill="url(#hpgold)"/>
  <rect x="38" y="96" width="44" height="10" rx="3" fill="#8A5A12"/>
  <rect x="28" y="106" width="64" height="26" rx="4" fill="#14100A" stroke="#FFC93C" stroke-width="2"/>
  <rect x="46" y="113" width="28" height="12" rx="2" fill="url(#hpgold)"/>
  <g fill="#3A2403"><circle cx="60" cy="34" r="5"/><path d="M60 39l-3 14 7 10 3-2-5-9 4-8 9-6-2-4-10 5z"/><path d="M66 34l14-12 3 3-13 13z"/></g>
  <path d="M34 24q-4 22 8 36" stroke="rgba(255,255,255,.75)" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
const HP_BATBALL = `<svg viewBox="0 0 120 110" aria-hidden="true">
  <path d="M8 88q34 14 72 2" stroke="#FFCC25" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M14 98q30 10 62 0" stroke="#FF8A1E" stroke-width="5" fill="none" stroke-linecap="round"/>
  <g transform="rotate(38 55 50)"><rect x="49" y="2" width="12" height="34" rx="5" fill="#26324A"/><rect x="49" y="30" width="12" height="8" fill="#E63946"/>
  <path d="M42 38h26l4 52a7 7 0 0 1-7 8H45a7 7 0 0 1-7-8z" fill="#F3D9A4" stroke="#C98F3D" stroke-width="3"/>
  <path d="M55 42v52" stroke="#D9B878" stroke-width="3"/></g>
  <circle cx="88" cy="80" r="19" fill="#E63946"/><path d="M76 66q12 14 0 28M100 66q-12 14 0 28" stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="4 4"/>
  <circle cx="81" cy="72" r="5" fill="rgba(255,255,255,.55)"/></svg>`;
function homeMatchRow(m) {
  const inn = m.state ? m.state.innings[m.state.current] : null;
  const score = inn ? `${inn.runs}/${inn.wickets} <small>(${overs(inn.legalBalls)} Ov)</small>` : '<small>Approval baaki</small>';
  return `<a class="hp-match" href="#/match/${m.id}">
    <span class="hp-mteam">${teamLogo(m.config.teamALogo, 'big')}<b>${esc(m.config.teamA)}</b></span>
    <span class="hp-vs">VS</span>
    <span class="hp-mteam">${teamLogo(m.config.teamBLogo, 'big')}<b>${esc(m.config.teamB)}</b></span>
    <span class="hp-mscore"><span class="hp-livescore">${m.status === 'live' ? 'Live Score' : esc(statusLabel(m.status))}</span><b>${score}</b>
    <small>${esc(m.result || '')}</small></span></a>`;
}
async function viewHome() {
  const { matches } = await api('/api/matches').catch(() => ({ matches: [] }));
  app.innerHTML = `<div class="hp">
  <section class="hp-banner">
    <div class="hp-lights" aria-hidden="true"></div>
    <div class="hp-banner-main">
      <div class="hp-banner-text">
        <div class="hp-banner-title"><span class="hp-batball">${HP_BATBALL}</span>
          <h1>Bihar Local<br><span>Cricket Scoring</span></h1></div>
        <p class="hp-tagline">Bol kar score karo, live link WhatsApp par bhej do, dost ghar baithe live dekhein.</p>
        <div class="hp-stars" aria-hidden="true"><span></span>★ ★ ★<span></span></div>
        <p class="hp-founder">Founder &amp; Owner: Affan Ansari, Gaya (Bihar)<br>• Sab kuch <b>FREE</b> •</p>
        ${me
          ? '<a class="hp-cta" href="#/new-match"><span class="hp-cta-ic">▶</span> Match Banao <span>→</span></a>'
          : '<a class="hp-cta" href="#/register"><span class="hp-cta-ic">👤</span> Free Account Banao <span>→</span></a>'}
      </div>
      <div class="hp-trophy" aria-hidden="true">${HP_TROPHY}</div>
    </div>
  </section>
  <div id="homestats"></div>
  <div class="hp-quickhead"><span class="hp-bolt">⚡</span><h2>Quick Actions <span>— logo tap karo</span></h2><span class="hp-line"></span></div>
  <div class="hp-quick">
    <a class="hp-action orange" href="#/my-teams"><span class="hp-action-ic">★</span><b>Meri Team</b><small>Team banao</small><span class="hp-arrow">→</span></a>
    <a class="hp-action blue" href="#/new-match"><span class="hp-action-ic">⚡</span><b>Normal Match</b><small>Live score</small><span class="hp-arrow">→</span></a>
    <a class="hp-action green" href="#/tournament"><span class="hp-action-ic">🏆</span><b>Tournament</b><small>Points table</small><span class="hp-arrow">→</span></a>
    <a class="hp-action purple" href="#/teams"><span class="hp-action-ic">👥</span><b>Saari Team</b><small>Sab team dekho</small><span class="hp-arrow">→</span></a>
  </div>
  <section class="hp-livecard">
    <div class="hp-livehead"><span class="hp-livepill"><i></i>Live</span><h2>Live aur haal ke match</h2>
      <a class="hp-viewall" href="#/live">View All →</a></div>
    ${matches.length ? matches.slice(0, 3).map(homeMatchRow).join('')
      : '<div class="hp-nomatch"><span class="hp-quote">“</span> Abhi koi match nahi hai. Pehla match aap shuru karo!”</div>'}
  </section>
  ${window.matchMedia('(display-mode: standalone)').matches || navigator.standalone ? '' :
  `<section class="card installcard"><span style="font-size:26px">📱</span>
    <div class="grow"><h3>Phone par App Lagao</h3>
    <div class="muted">Home screen par icon aa jayega, net na ho to bhi scoring chalegi.</div></div>
    <button class="btn" onclick="installApp()">App Lagao</button></section>`}
  </div>`;
  // Live ginati — asal database se. API fail ho to patti chhup jaye, error na dikhe.
  try {
    const s = await api('/api/stats');
    const box = document.getElementById('homestats');
    if (box) box.innerHTML = `<div class="hp-stats">
      <div class="hp-stat gold"><span class="hp-stat-ic">👥</span><div><b>${Number(s.players) || 0}</b><span>Players Jud Chuke Hain</span></div></div>
      <div class="hp-stat blue"><span class="hp-stat-ic">🏆</span><div><b>${Number(s.matches) || 0}</b><span>Matches</span></div></div>
      <div class="hp-stat purple"><span class="hp-stat-ic">🗓️</span><div><b>${Number(s.tournaments) || 0}</b><span>Tournaments</span></div></div>
    </div>`;
  } catch { /* stats na aaye to kuch mat dikhao */ }
}
async function viewLive() {
  const { matches } = await api('/api/matches');
  app.innerHTML = `<h2>Live Match</h2>` + (matches.filter(m => m.status === 'live').map(matchCard).join('') ||
    '<div class="card muted">Abhi koi match live nahi hai.</div>') +
    `<h2>Ho chuke match</h2>` + matches.filter(m => m.status !== 'live').map(matchCard).join('');
}

function authForm(isRegister) {
  app.innerHTML = `<div class="card authcard">
  <div class="authbrand" aria-label="Bihar Cricket"><span class="authbrand-name">Bihar Cricke<span class="authbrand-accent">t</span></span>
  <span class="authbrand-sub">Bihar Local Cricket Scoring • Owner: Affan Ansari</span></div>
  <h2 class="center">${isRegister ? 'Account Banao — Player ID milegi' : 'Sign In Karo'}</h2>
  <form id="authform">
  ${isRegister ? `<label>Poora Naam</label><input name="name" required>
  <label>Gaon / Sheher</label><input name="city" placeholder="Jaise: Gaya">
  <div class="row"><div><label>Batting Hand</label><select name="battingHand"><option>Right</option><option>Left</option></select></div>
  <div><label>Role</label><select name="role"><option>Batsman</option><option>Bowler</option><option>All-rounder</option><option>Wicket-keeper</option></select></div></div>
  <div class="row"><div><label>Bowling Hand</label><select name="bowlingHand"><option>Right</option><option>Left</option></select></div>
  <div><label>Bowling Style</label><select name="bowlingStyle"><option>None</option><option>Fast</option><option>Medium</option><option>Spin</option><option>Off-Spin</option><option>Leg-Spin</option></select></div></div>
  <label>Batting Position</label><select name="battingPosition"><option>Opener</option><option>Middle Order</option><option>Finisher</option><option>Tail Ender</option></select>
  <label>Jersey Number (1-999, chaaho to — ek baar choose kiya to wahi pakka, baad mein badlega nahi)</label><input name="jerseyNumber" type="number" min="1" max="999" placeholder="Jaise: 18">
  <label>DP — Profile Photo (chaaho to)</label><input id="dpfile" type="file" accept="image/*">
  <div id="dppreview"></div>` : ''}
  <label>Email (Gmail)</label><input name="email" type="email" required placeholder="Email ID likho" autocomplete="email">
  <label>Password</label><input name="password" type="password" required minlength="6" placeholder="Password likho" autocomplete="${isRegister ? 'new-password' : 'current-password'}">
  <button class="btn authbtn">${isRegister ? 'Email par Code Bhejo' : 'Sign In'}</button></form>
  <div id="codebox"></div>
  <p class="muted center">${isRegister ? 'Code aapke email par jayega. Code dalne par hi account khulega.<br>Pehle se account hai? <a href="#/login"><strong>Sign In</strong></a>' : 'Password bhool gaye? <a href="#/forgot-password"><strong>Password Bhool Gaye?</strong></a><br>Account nahi hai? <a href="#/register"><strong>Sign Up</strong></a>'}</p></div>`;
  let pendingDp = null;
  const dpInput = document.getElementById('dpfile');
  if (dpInput) dpInput.onchange = async () => {
    try {
      const data = await openCropper(dpInput.files[0]);
      if (!data) { dpInput.value = ''; return; }
      pendingDp = data;
      document.getElementById('dppreview').innerHTML = `<img class="avatar big" src="${data}" alt="">`;
    } catch (err) { toast(err.message); dpInput.value = ''; }
  };
  document.getElementById('authform').onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try {
      if (!isRegister) { me = (await post('/api/login', fd)).user; nav(); location.hash = '#/'; route(); return; }
      if (pendingDp) fd.photo = pendingDp;
      await post('/api/register', fd);
      document.getElementById('codebox').innerHTML = `<hr><label>Email par aaya 6-ank ka code dalo</label>
        <input id="otpcode" inputmode="numeric" maxlength="6" placeholder="123456">
        <button class="btn ok" style="width:100%" id="verifybtn">Code Daal Kar Account Kholo</button>`;
      document.getElementById('verifybtn').onclick = async () => {
        try {
          me = (await post('/api/register/verify', { email: fd.email, code: document.getElementById('otpcode').value })).user;
          nav(); toast(`Account ban gaya! Aapki Player ID: ${me.id}`); location.hash = '#/profile'; route();
        } catch (err) { toast(err.message); }
      };
    } catch (err) { toast(err.message); }
  };
}

// ---------- Password bhool gaye (email code se naya password) ----------
function viewForgot() {
  app.innerHTML = `<div class="card authcard">
  <div class="authbrand" aria-label="Bihar Cricket"><span class="authbrand-name">Bihar Cricke<span class="authbrand-accent">t</span></span>
  <span class="authbrand-sub">Bihar Local Cricket Scoring • Owner: Affan Ansari</span></div>
  <h2 class="center">Password Bhool Gaye?</h2>
  <p class="muted center">Apna email likho, us par 6-ank ka code jayega.<br>Code dal kar naya password bana lo.</p>
  <form id="forgotform">
  <label>Email (Gmail)</label><input name="email" type="email" required placeholder="Email ID likho" autocomplete="email">
  <button class="btn authbtn">Email par Code Bhejo</button></form>
  <div id="resetbox"></div>
  <p class="muted center">Yaad aa gaya? <a href="#/login"><strong>Sign In</strong></a></p></div>`;
  document.getElementById('forgotform').onsubmit = async e => {
    e.preventDefault();
    const email = new FormData(e.target).get('email');
    try {
      const d = await post('/api/forgot-password', { email });
      toast(d.message);
      document.getElementById('resetbox').innerHTML = `<hr>
        <label>Email par aaya 6-ank ka code dalo</label>
        <input id="resetcode" inputmode="numeric" maxlength="6" placeholder="123456" autocomplete="one-time-code">
        <label>Naya Password (kam se kam 6 akshar)</label>
        <input id="newpassword" type="password" minlength="6" placeholder="Naya password likho" autocomplete="new-password">
        <button class="btn ok" style="width:100%" id="resetbtn">Naya Password Save Karo</button>`;
      document.getElementById('resetbtn').onclick = async () => {
        try {
          const r = await post('/api/reset-password', { email,
            code: document.getElementById('resetcode').value,
            newPassword: document.getElementById('newpassword').value });
          toast(r.message); location.hash = '#/login'; route();
        } catch (err) { toast(err.message); }
      };
    } catch (err) { toast(err.message); }
  };
}

// ---------- Public player search (naam ya Player ID se) ----------
function playerResultCard(p) {
  const c = p.careerSummary || {};
  return `<a class="searchresult" href="#/player/${esc(p.id)}" onclick="closePlayerSearch()">${avatar(p)}
    <span class="grow"><strong>${nameJersey(p)}</strong> <span class="chip">${esc(p.id)}</span><br>
    <span class="muted">${esc(p.style)}${p.city ? ' • ' + esc(p.city) : ''}</span><br>
    <span class="muted">Match ${c.matches || 0} • Run ${c.runs || 0} • Wicket ${c.wickets || 0} • Man of the Match ${c.motm || 0}</span></span>
    <span class="go">›</span></a>`;
}
let searchSeq = 0;
function wirePlayerSearch(input, box) {
  let timer = null;
  input.oninput = () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (!q) { box.innerHTML = '<p class="muted">Player ka naam ya Player ID likho, profile yahin aa jayegi.</p>'; return; }
    timer = setTimeout(async () => {
      const seq = ++searchSeq;
      try {
        const { players } = await api('/api/players/search?q=' + encodeURIComponent(q));
        if (seq !== searchSeq) return;
        box.innerHTML = players.length ? players.map(playerResultCard).join('')
          : '<p class="muted">Is naam/ID ka koi player nahi mila</p>';
      } catch { if (seq === searchSeq) box.innerHTML = '<p class="muted">Search nahi ho paya, phir try karo.</p>'; }
    }, 220);
  };
}
function openPlayerSearch() {
  const sheet = document.getElementById('searchsheet');
  sheet.hidden = false;
  const input = document.getElementById('globalsearch');
  wirePlayerSearch(input, document.getElementById('globalsearchresults'));
  setTimeout(() => input.focus(), 60);
}
function closePlayerSearch() { document.getElementById('searchsheet').hidden = true; }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePlayerSearch(); });

async function viewPlayers() {
  app.innerHTML = `<div class="card"><h2>Khiladi Dhundho</h2>
    <input id="q" type="search" autocomplete="off" placeholder="Naam ya Player ID likho (jaise BLCS-XXXX)">
    <div id="results"><p class="muted">Player ka naam ya Player ID likho, profile yahin aa jayegi.</p></div></div>
    <div id="leaderboard"></div>`;
  wirePlayerSearch(document.getElementById('q'), document.getElementById('results'));
  try {
    const { topRuns, topWickets } = await api('/api/leaderboard');
    const row = (p, i, val, label) => `<div class="rankrow"><span class="ranknum">${i + 1}</span>${avatar(p, 'small')}
      <span class="grow"><a href="#/player/${p.id}">${nameJersey(p)}</a><br>
      <span class="muted">${p.career.matches} match • ${p.career.runs} run • ${p.career.wickets} wicket</span></span>
      <strong style="color:var(--yellow)">${val} ${label}</strong></div>`;
    const box = document.getElementById('leaderboard');
    if (box) box.innerHTML =
      `<div class="card"><h3>🧢 Orange Cap Race — Sabse Zyada Run</h3>
       ${topRuns.length ? topRuns.map((p, i) => row(p, i, p.career.runs, 'run')).join('') : '<p class="muted">Abhi koi match nahi hua — pehla match hote hi yahan naam aayega.</p>'}</div>
       <div class="card"><h3>🧢 Purple Cap Race — Sabse Zyada Wicket</h3>
       ${topWickets.length ? topWickets.map((p, i) => row(p, i, p.career.wickets, 'wicket')).join('') : '<p class="muted">Abhi kisi ne wicket nahi liya hai.</p>'}</div>`;
  } catch { /* leaderboard na aaye to kuch mat dikhao */ }
}
const pfCam = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 3.5H9zm3 4a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>';
async function viewPlayer(id) {
  const { player, career, recentMatches } = await api('/api/players/' + id);
  const statColors = ['#FFCC25', '#4DA3FF', '#20C987', '#FF8A1E', '#FF5364', '#B78CFF'];
  const stats = [['Match', career.matches], ['Run', career.runs], ['Chauke (4s)', career.fours], ['Chhakke (6s)', career.sixes],
    ['Shatak', career.hundreds || 0], ['Ardhashatak', career.fifties || 0], ['Sabse Bada Score', career.best],
    ['Strike Rate', career.strikeRate], ['Average', career.average], ['Wicket', career.wickets],
    ['Man of the Match', career.motm], ['Man of the Series', career.mots]];
  const isMe = me && me.id === player.id;
  const hasJersey = player.jerseyNumber !== null && player.jerseyNumber !== undefined;
  const dpHtml = isMe
    ? `<button type="button" class="pf-dpbtn" onclick="changeDp()" aria-label="DP badlo" title="DP badlo">
        <span class="pf-dpwrap">${avatar(player, 'big')}<span class="pf-cam">${pfCam}</span></span></button>
       <p class="pf-dphint">DP par tap karo, gallery se photo badal jayegi</p>
       <input id="editdp" type="file" accept="image/*" hidden>`
    : `<span class="pf-dpwrap">${avatar(player, 'big')}</span>`;
  app.innerHTML = `<div class="pf">
    <div class="card pf-card">${dpHtml}
    <h2 class="pf-name">${nameJersey(player)}</h2><span class="pf-id">${esc(player.id)}</span>
    <p class="pf-line">${esc(player.style)} • ${esc(player.battingPosition)}${player.city ? ' • ' + esc(player.city) : ''}<br>
    Batting: ${esc(player.battingHand)}-hand • Bowling: ${esc(player.bowlingHand)}-arm ${esc(player.bowlingStyle)}</p>
    <div class="pf-caps">
      <span class="pf-cap orange${career.runs > 0 ? '' : ' dim'}">🧢 Orange Cap${career.runs > 0 ? ' • ' + career.runs + ' run' : ''}</span>
      <span class="pf-cap purple${career.wickets > 0 ? '' : ' dim'}">🧢 Purple Cap${career.wickets > 0 ? ' • ' + career.wickets + ' wicket' : ''}</span>
    </div>
    ${isMe && !hasJersey ? `<div class="pf-jerseyset">
      <label for="editjersey">Apna Jersey Number Chuno (1-999)</label>
      <p>Ek baar choose kar liya to wahi pakka rahega, baad mein badla nahi jayega. Soch kar chuno.</p>
      <div class="pf-jerseyrow"><input id="editjersey" type="number" min="1" max="999" inputmode="numeric" placeholder="Jaise: 18">
      <button type="button" class="btn" onclick="setJersey()">Pakka Karo</button></div></div>` : ''}
    </div>
    <div class="pf-career"><div class="pf-careerhead"><h3>Career Record</h3><span>asal number</span></div>
    <div class="pf-stats">
    ${stats.map(([k, v], i) => `<div class="pf-stat"><b style="color:${statColors[i % statColors.length]}">${v}</b><span>${k}</span></div>`).join('')}</div></div>
    ${isMe ? `<div class="pf-actions"><a class="btn orange" href="#/my-teams">Meri Team</a>
      <button type="button" class="btn ghost" onclick="toggleEditProfile()">✏️ Profile Sudharo</button>
      ${me.isAdmin ? '<a class="btn" href="#/admin">👑 Admin Panel</a>' : ''}</div>
      <div id="editprofilebox" hidden>${editProfileForm(player)}</div>` : ''}
    ${(recentMatches || []).length ? `<div class="card"><h3>Purane Match</h3>
      ${recentMatches.map(m => `<a class="searchresult" href="#/match/${m.matchId}">
        <span class="grow"><strong>${esc(m.teamA)} vs ${esc(m.teamB)}</strong><br>
        <span class="muted">${esc(m.result || '')}</span><br>
        <span class="muted">Mere: ${m.runs} run (${m.balls} ball, ${m.fours}x4, ${m.sixes}x6)${m.out ? '' : ' not out'} • ${m.wickets} wicket</span></span>
        <span class="go">›</span></a>`).join('')}</div>` : ''}
    </div>`;
  const editDp = document.getElementById('editdp');
  if (editDp) editDp.onchange = async () => {
    const file = editDp.files[0];
    editDp.value = '';
    if (!file) return;
    try {
      const data = await openCropper(file);
      if (!data) return;
      me = (await post('/api/me/profile', { photo: data })).user;
      playerInfo[me.id] = me; nav(); toast('DP badal gayi'); viewPlayer(me.id);
    } catch (err) { toast(err.message); }
  };
}
function changeDp() {
  const editDp = document.getElementById('editdp');
  if (editDp) editDp.click();
}
// Profile sudharo — naam, gaon, role, left/right hand (jersey number pakka wala niyam barkarar)
function editProfileForm(p) {
  const sel = (name, options, current) => `<select name="${name}">${options.map(o =>
    `<option${o === current ? ' selected' : ''}>${o}</option>`).join('')}</select>`;
  return `<form id="editprofileform" class="card" style="margin-top:10px">
    <h3>Profile Sudharo</h3>
    <label>Poora Naam</label><input name="name" required value="${esc(p.name)}">
    <label>Gaon / Sheher</label><input name="city" value="${esc(p.city || '')}" placeholder="Jaise: Gaya">
    <div class="row"><div><label>Batting Hand</label>${sel('battingHand', ['Right', 'Left'], p.battingHand)}</div>
    <div><label>Role</label>${sel('role', ['Batsman', 'Bowler', 'All-rounder', 'Wicket-keeper'], p.role)}</div></div>
    <div class="row"><div><label>Bowling Hand</label>${sel('bowlingHand', ['Right', 'Left'], p.bowlingHand)}</div>
    <div><label>Bowling Style</label>${sel('bowlingStyle', ['None', 'Fast', 'Medium', 'Spin', 'Off-Spin', 'Leg-Spin'], p.bowlingStyle)}</div></div>
    <label>Batting Position</label>${sel('battingPosition', ['Opener', 'Middle Order', 'Finisher', 'Tail Ender'], p.battingPosition)}
    <p class="muted">Jersey number ${p.jerseyNumber ? '#' + p.jerseyNumber + ' pakka hai, badla nahi jayega.' : 'abhi set nahi hai — upar se ek baar choose kar sakte ho.'}</p>
    <button class="btn" style="width:100%">Save Karo</button></form>`;
}
function toggleEditProfile() {
  const box = document.getElementById('editprofilebox');
  box.hidden = !box.hidden;
  if (!box.hidden) {
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    document.getElementById('editprofileform').onsubmit = async e => {
      e.preventDefault();
      try {
        me = (await post('/api/me/profile', Object.fromEntries(new FormData(e.target)))).user;
        playerInfo[me.id] = me; nav(); toast('Profile sudhar gayi'); viewPlayer(me.id);
      } catch (err) { toast(err.message); }
    };
  }
}
async function setJersey() {
  const value = document.getElementById('editjersey').value;
  if (!value) { toast('Pehle jersey number likho'); return; }
  if (!confirm(`Jersey number #${value} pakka kar dein? Ek baar choose karne ke baad ye badla nahi jayega.`)) return;
  try {
    me = (await post('/api/me/profile', { jerseyNumber: value })).user;
    playerInfo[me.id] = me; nav(); toast(`Jersey number #${me.jerseyNumber} pakka ho gaya`); viewPlayer(me.id);
  } catch (e) { toast(e.message); }
}
// ---------- Match banana ----------
function playerPicker(id, label) {
  return `<label>${label} — Player ID se khiladi jodo</label>
  <div class="row"><input id="${id}-search" placeholder="Naam ya Player ID dhundho"><button type="button" class="btn ghost" style="flex:0" onclick="searchPick('${id}')">Dhundho</button></div>
  <div id="${id}-results"></div><div id="${id}-chosen"></div>`;
}
// Normal Match page — Affu ke screenshot jaisa design
const nmPeople = '<svg viewBox="0 0 64 44" aria-hidden="true"><circle cx="32" cy="13" r="9"/><path d="M14 42c1-11 8-17 18-17s17 6 18 17z"/><circle cx="11" cy="18" r="7"/><path d="M0 40c1-8 5-13 12-14 2 3 3 7 3 14z"/><circle cx="53" cy="18" r="7"/><path d="M52 26c7 1 11 6 12 14H49c0-7 1-11 3-14z"/></svg>';
const nmPerson = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c.8-4.6 4-7 8.5-7s7.7 2.4 8.5 7z"/></svg>';
function nmSavedTeam(side) {
  const id = 'saved' + side, onchange = `useSavedTeam('${side}')`;
  if (!myTeams.length) return `<div class="nm-saved"><span class="nm-people">${nmPeople}</span><p>Save ki hui team nahi hai — <a href="#/my-teams">Meri Team</a> mein bana lo, phir yahan ek tap mein aa jayegi.</p></div>`;
  return `<div class="nm-saved"><span class="nm-people">${nmPeople}</span><div class="nm-savedbox"><label for="${id}">Save ki hui team chuno</label>
    <select id="${id}" onchange="${onchange}"><option value="">— Haath se team banao —</option>
    ${myTeams.map(t => `<option value="${t.id}">${esc(t.name)} (${t.players.length} khiladi)</option>`).join('')}</select></div></div>`;
}
function nmPlayerPicker(id, label) {
  return `<section class="nm-pickercard"><div class="nm-pickerhead"><span class="nm-people small">${nmPeople}</span><strong>${label} — Player ID se khiladi jodo</strong></div>
  <div class="nm-searchrow"><span class="nm-inputwrap"><span class="nm-person">${nmPerson}</span><input id="${id}-search" placeholder="Naam ya Player ID dhundo!" aria-label="${label} dhundo"></span>
  <button type="button" class="nm-dhundo" onclick="searchPick('${id}')">Dhundo</button></div>
  <div id="${id}-results"></div><div id="${id}-chosen" class="nm-chosen"></div></section>`;
}
function nmRule(name, label) {
  return `<label class="nm-rule"><span>${label}</span><input type="checkbox" name="${name}" checked><span class="nm-tick" aria-hidden="true">✓</span></label>`;
}
const chosen = { teamA: [], teamB: [], tourney: [], myTeam: [] };
async function searchPick(id) {
  const q = document.getElementById(id + '-search').value;
  const { players } = await api('/api/players/search?q=' + encodeURIComponent(q));
  document.getElementById(id + '-results').innerHTML = players.map(p =>
    `<div class="switch"><span class="playerline">${avatar(p)}<span>${nameJersey(p)} <span class="chip">${esc(p.id)}</span> <span class="muted">${esc(p.style)}</span></span></span>
     <button type="button" class="btn ghost" onclick="pickPlayer('${id}','${p.id}','${esc(p.name)}')">Add Karo</button></div>`).join('')
    || '<p class="muted">Nahi mila. Bina Player ID koi add nahi hoga — pehle uska account banwao.</p>';
}
function pickPlayer(id, pid, name) {
  if (!chosen[id].some(p => p.id === pid)) chosen[id].push({ id: pid, name });
  renderChosen(id);
}
function renderChosen(id) {
  document.getElementById(id + '-chosen').innerHTML = chosen[id].map((p, i) =>
    `<span class="chip">${i + 1}. ${esc(p.name)} (${esc(p.id)}) <a href="javascript:void(0)" onclick="chosen['${id}'].splice(${i},1);renderChosen('${id}')">✕</a></span>`).join('');
}
let matchLogos = { A: null, B: null }, tourneyLogo = null;
function useSavedTeam(side) {
  const sel = document.getElementById('saved' + side);
  const team = myTeams.find(t => t.id === sel.value);
  const key = side === 'A' ? 'teamA' : 'teamB';
  if (!team) { matchLogos[side] = null; document.getElementById('logo' + side + 'prev').innerHTML = ''; return; }
  document.getElementById(key + 'name').value = team.name;
  chosen[key] = team.players.map(pl => ({ id: pl.id, name: pl.name }));
  matchLogos[side] = teamLogoRef(team);
  document.getElementById('logo' + side + 'prev').innerHTML = teamLogo(team) + `<div class="muted">${esc(team.name)}</div>`;
  renderChosen(key);
  toast(team.name + ' ke khiladi aa gaye');
}
async function viewNewMatch(tournamentId = null, fixtureId = null) {
  if (!me) { app.innerHTML = '<div class="card">Match karwane ke liye pehle <a href="#/login">login</a> karo. Account nahi hai to <a href="#/register">free account banao</a>.</div>'; return; }
  chosen.teamA = [{ id: me.id, name: me.name }]; chosen.teamB = [];
  matchLogos = { A: null, B: null };
  await loadMyTeams();
  let fixture = null;
  if (tournamentId && fixtureId) {
    try {
      const d = await api('/api/tournaments/' + tournamentId);
      fixture = (d.fixtures || []).find(f => f.id === fixtureId);
      if (fixture && fixture.teamA && fixture.teamB) {
        await loadNames([...fixture.teamA.playerIds, ...fixture.teamB.playerIds]);
        chosen.teamA = fixture.teamA.playerIds.map(pid => ({ id: pid, name: (playerInfo[pid] || {}).name || pid }));
        chosen.teamB = fixture.teamB.playerIds.map(pid => ({ id: pid, name: (playerInfo[pid] || {}).name || pid }));
        matchLogos = { A: fixture.teamA.logoId, B: fixture.teamB.logoId };
      }
    } catch { fixture = null; }
  }
  app.innerHTML = `<div class="nm-wrap">
  <div class="nm-header"><span class="nm-ball" aria-hidden="true"></span>
    <div class="nm-headtext"><h2>${tournamentId ? 'Tournament Match' : 'Normal Match'} Banao</h2><p>Apne match ko aasani se create karein</p></div>
    <span class="nm-stripes" aria-hidden="true"></span></div>
  <form id="matchform" class="nm-form">
  <div class="nm-teams">
    <section class="nm-teamcard">${nmSavedTeam('A')}
      <label class="nm-teamlabel" for="teamAname">Team A ka Naam</label>
      <span class="nm-inputwrap"><span class="nm-person">${nmPerson}</span><input name="teamA" id="teamAname" required placeholder="Jaise: Gaya Striker"></span>
      <div id="logoAprev" class="nm-logoprev"></div></section>
    <section class="nm-teamcard">${nmSavedTeam('B')}
      <label class="nm-teamlabel" for="teamBname">Team B ka Naam</label>
      <span class="nm-inputwrap"><span class="nm-person">${nmPerson}</span><input name="teamB" id="teamBname" required placeholder="Jaise: Sherghati Ki"></span>
      <div id="logoBprev" class="nm-logoprev"></div></section>
  </div>
  <div class="nm-triple">
    <section class="nm-minicard"><div class="nm-minilabel"><span class="nm-miniball purple"></span><label for="nm-overs">Overs</label></div>
      <select id="nm-overs" name="overs">${[5,6,8,10,12,15,20,30,50].map(n => `<option${n===10?' selected':''}>${n}</option>`).join('')}</select></section>
    <section class="nm-minicard"><div class="nm-minilabel"><span class="nm-people green">${nmPeople}</span><label for="nm-players">Ek Team mein Khiladi</label></div>
      <select id="nm-players" name="playersPerTeam">${[5,6,7,8,9,10,11].map(n => `<option${n===11?' selected':''}>${n}</option>`).join('')}</select></section>
    <section class="nm-minicard"><div class="nm-minilabel"><span class="nm-miniball orange"></span><label for="nm-ball">Ball</label></div>
      <select id="nm-ball" name="ball"><option>Tennis</option><option>Leather</option></select></section>
  </div>
  <section class="nm-rules"><div class="nm-ruleshead"><span class="nm-gavel" aria-hidden="true">🔨</span><h3>Match ke Apne Rules</h3><span class="nm-stripes small" aria-hidden="true"></span><span class="nm-gear" aria-hidden="true">⚙</span></div>
  ${nmRule('bye', 'Bye ka run hai?')}
  ${nmRule('noBallRun', 'No-Ball par 1 run hai?')}
  ${nmRule('freeHit', 'Free Hit hai?')}
  ${nmRule('wideRun', 'Wide par 1 run hai?')}
  </section>
  ${nmPlayerPicker('teamA', 'Team A ke Khiladi')}
  ${nmPlayerPicker('teamB', 'Team B ke Khiladi')}
  <div class="nm-otpnote"><span class="nm-bulb" aria-hidden="true">💡</span><p>Match banate hi har khiladi ke email par OTP jayega. Woh approve karega tabhi add hoga — bina ijazat kisi ki profile kharab nahi hogi.</p></div>
  <button class="nm-submit" type="submit"><span aria-hidden="true">▶</span> Match Banao, OTP Bhejo <span aria-hidden="true">→</span></button></form></div>`;
  renderChosen('teamA'); renderChosen('teamB');
  if (fixture && fixture.teamA && fixture.teamB) {
    document.getElementById('teamAname').value = fixture.teamA.name;
    document.getElementById('teamBname').value = fixture.teamB.name;
    document.getElementById('logoAprev').innerHTML = teamLogo(fixture.teamA.logoId) + `<div class="muted">${esc(fixture.teamA.name)}</div>`;
    document.getElementById('logoBprev').innerHTML = teamLogo(fixture.teamB.logoId) + `<div class="muted">${esc(fixture.teamB.name)}</div>`;
    toast('Fixture ki dono team aa gayi — bas Match Banao dabao');
  }
  document.getElementById('matchform').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const config = { teamA: fd.get('teamA'), teamB: fd.get('teamB'), overs: +fd.get('overs'),
      playersPerTeam: +fd.get('playersPerTeam'), ball: fd.get('ball'),
      teamAPlayers: chosen.teamA.map(p => p.id), teamBPlayers: chosen.teamB.map(p => p.id),
      teamALogo: matchLogos.A, teamBLogo: matchLogos.B,
      rules: { bye: !!fd.get('bye'), noBallRun: !!fd.get('noBallRun'), freeHit: !!fd.get('freeHit'), wideRun: !!fd.get('wideRun') } };
    try {
      const d = await post('/api/matches', { config, tournamentId, fixtureId });
      toast(d.message); location.hash = '#/match/' + d.matchId; route();
    } catch (err) { toast(err.message); }
  };
}

// ---------- Match screen (live + scoring) ----------
let playerInfo = {};
async function loadNames(ids) {
  for (const id of ids) if (!playerInfo[id]) {
    try { playerInfo[id] = (await api('/api/players/' + id)).player; }
    catch { playerInfo[id] = { id, name: id }; }
  }
}
const pname = id => playerInfo[id] ? nameJersey(playerInfo[id]) : esc(id);
const pavatar = (id, cls = 'small') => avatar(playerInfo[id] || { id, name: id }, cls);
async function viewMatch(id) {
  const { match: m } = await api('/api/matches/' + id);
  await loadNames([...m.config.teamAPlayers, ...m.config.teamBPlayers]);
  const isCreator = me && me.id === m.creatorId;
  if (m.status === 'pending_approval') {
    const all = [...m.config.teamAPlayers, ...m.config.teamBPlayers];
    app.innerHTML = `<div class="card"><h2>${teamLogo(m.config.teamALogo)} ${esc(m.config.teamA)} vs ${teamLogo(m.config.teamBLogo)} ${esc(m.config.teamB)}</h2>
    <p>Har khiladi ko approve karna hai — login karke <strong>ek tap mein</strong>, ya email par aaya OTP dal kar. Sab approve karein tab match shuru hoga.</p>
    ${all.map(pid => `<div class="switch"><span class="playerline">${pavatar(pid)}<span>${pname(pid)} <span class="chip">${esc(pid)}</span></span></span>
      ${m.approvals[pid] ? '<span style="color:var(--ok);font-weight:800">✓ Approved</span>'
        : `<span style="flex:0;text-align:right">
           ${me && me.id === pid ? `<button class="btn ok" onclick="approveMatchSelf('${m.id}')">✓ Ek Tap Approve</button><br>` : ''}
           <span class="row" style="flex:0;margin-top:6px"><input id="otp-${pid}" placeholder="OTP" maxlength="6" style="width:90px;margin:0">
           <button class="btn" onclick="approvePlayer('${m.id}','${pid}')">Approve</button></span>
           ${isCreator || (me && me.id === pid) ? `<button class="btn ghost" style="margin-top:6px" onclick="resendMatchOtp('${m.id}','${pid}')">OTP Dobara Bhejo</button>` : ''}
           </span>`}</div>`).join('')}
    ${isCreator ? `<hr><h3>Match Shuru Karo</h3>
      <label>Pehle batting kaun karega?</label><select id="batfirst"><option value="A">${esc(m.config.teamA)}</option><option value="B">${esc(m.config.teamB)}</option></select>
      <label>Opener 1 (Striker)</label><select id="op1"></select>
      <label>Opener 2</label><select id="op2"></select>
      <label>Pehla Bowler</label><select id="fb"></select>
      <button class="btn ok" style="width:100%" onclick="startMatch('${m.id}')">▶ Match Shuru Karo</button>` : ''}
    </div>`;
    if (isCreator) fillStartSelects(m);
    return;
  }
  renderMatch(m, isCreator);
  clearInterval(pollTimer);
  if (m.status === 'live' || m.status === 'innings_break')
    pollTimer = setInterval(async () => {
      if (!location.hash.startsWith('#/match/' + id)) return clearInterval(pollTimer);
      const fresh = (await api('/api/matches/' + id)).match;
      if (fresh.updatedAt !== m.updatedAt) viewMatch(id);
    }, 1500);
}
function fillStartSelects(m) {
  const fill = (el, ids) => document.getElementById(el).innerHTML = ids.map(pid => `<option value="${pid}">${pname(pid)}</option>`).join('');
  const update = () => {
    const first = document.getElementById('batfirst').value;
    fill('op1', first === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers);
    fill('op2', first === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers);
    fill('fb', first === 'A' ? m.config.teamBPlayers : m.config.teamAPlayers);
    document.getElementById('op2').selectedIndex = 1;
  };
  document.getElementById('batfirst').onchange = update; update();
}
async function approvePlayer(matchId, pid) {
  try { await post(`/api/matches/${matchId}/approve`, { playerId: pid, code: document.getElementById('otp-' + pid).value });
    toast('Approve ho gaya'); viewMatch(matchId); } catch (e) { toast(e.message); }
}
async function startMatch(id) {
  try {
    await post(`/api/matches/${id}/start`, { battingFirst: document.getElementById('batfirst').value,
      openers: [document.getElementById('op1').value, document.getElementById('op2').value],
      firstBowler: document.getElementById('fb').value });
    viewMatch(id);
  } catch (e) { toast(e.message); }
}
function ballChip(b) {
  const cls = b === 'W' ? 'wicket' : (b === '4' || b === '6') ? 'boundary' : /[A-Za-z]/.test(b) ? 'extra' : '';
  return `<span class="ball ${cls}">${esc(b)}</span>`;
}
function renderMatch(m, isCreator) {
  const st = m.state, inn = st.innings[st.current];
  const teamName = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const batRow = pid => { const b = inn.batting[pid] || { runs: 0, balls: 0 };
    return `<div class="${pid === inn.strikerId ? 'striker' : ''}">${pavatar(pid)} ${pid === inn.strikerId ? '🏏 ' : ''}${pname(pid)}<br><strong>${b.runs}</strong> <span class="muted">(${b.balls})</span></div>`; };
  const bw = inn.bowling[inn.bowlerId] || { balls: 0, maidens: 0, runs: 0, wickets: 0 };
  const needRun = st.current === 1 && st.target ? st.target - inn.runs : null;
  const ballsLeft = m.config.overs * 6 - inn.legalBalls;
  app.innerHTML = `<div class="scoring">
  <div class="scorehead">
    <button class="roundbtn" onclick="location.hash='#/'">‹</button>
    <strong>${teamLogo(inn.battingTeam === 'A' ? m.config.teamALogo : m.config.teamBLogo)} ${esc(teamName)}</strong>
    <span><button class="roundbtn" title="Live link share karo" onclick="shareMatch()">↗</button>
    <button class="roundbtn" title="Score chhota-bada" onclick="scoreSmall=!scoreSmall;viewMatch('${m.id}')">⚙</button></span>
  </div>
  <div class="center" style="margin-top:10px">
    ${m.status === 'live' ? '<span class="livebadge">LIVE</span>' : ''}
    <div class="scorebig ${scoreSmall ? 'small' : ''}">${inn.runs}/${inn.wickets} <span class="muted" style="font-size:.45em">(${overs(inn.legalBalls)}/${m.config.overs})</span></div>
    <div class="muted">${teamLogo(m.config.teamALogo, 'small')} ${esc(m.config.teamA)} vs ${teamLogo(m.config.teamBLogo, 'small')} ${esc(m.config.teamB)}${inn.freeHit ? ' • <strong style="color:var(--warn)">FREE HIT</strong>' : ''}
    ${needRun !== null && st.status === 'live' ? ` • Jeetne ke liye ${needRun} run, ${ballsLeft} ball baaki` : ''}</div>
    <div class="muted" style="font-size:13px;margin-top:4px">Run Rate <strong style="color:var(--text)">${inn.legalBalls ? (inn.runs / (inn.legalBalls / 6)).toFixed(2) : '0.00'}</strong>
    ${needRun !== null && ballsLeft > 0 && st.status === 'live' ? ` • Chahiye Run Rate <strong style="color:var(--warn)">${(needRun / (ballsLeft / 6)).toFixed(2)}</strong>` : ''}
    • Partnership <strong style="color:var(--text)">${inn.partnership.runs} run (${inn.partnership.balls} ball)</strong></div>
    ${m.status === 'band' ? `<div class="card" style="border-color:var(--live)"><h3 style="color:var(--live);margin:0">⛔ Match band ho gaya hai</h3><p class="muted" style="margin:6px 0 0">Live scoring band kar di gayi hai. Scorecard neeche waisa hi hai jaisa band hone par tha.</p></div>` : ''}
    ${m.result ? `<h3 style="color:var(--ok)">${esc(m.result)}</h3>` : ''}
    ${st.motm ? `<div class="card" style="border-color:var(--warn)"><div style="font-size:34px">🏆</div>
      <strong>Man of the Match: ${pname(st.motm.playerId)}</strong><div class="muted">${esc(st.motm.reason)}</div></div>` : ''}
    <button class="btn" style="margin-top:10px" onclick="sharePoster('${m.id}')">🖼️ ${m.status === 'complete' ? 'Result Poster' : 'Live Poster'} WhatsApp Par Bhejo</button>
    ${['live', 'innings_break', 'complete'].includes(m.status) ? `<div class="speechbar">
      <button id="speechbtn" class="speechbtn ${speechComm.on && speechComm.matchId === m.id ? 'on' : ''}" onclick="toggleSpeechCommentary('${m.id}')">${speechComm.on && speechComm.matchId === m.id ? '🔇 Commentary Band Karo' : '🔊 Commentary Suno'}</button>
      <span class="muted">🎙️ Affan Ansari + Mohammad Nafees — do awaaz wali professional commentary</span>
      <span id="speechwho" class="speechwho" ${speechComm.on && speechComm.matchId === m.id ? '' : 'hidden'}>
        <span id="speechwho-0" class="speechperson">🎙️ Affan Ansari</span>
        <span id="speechwho-1" class="speechperson">🎙️ Mohammad Nafees</span>
        <span id="speechwhotext" class="muted">${speechComm.speakerName ? esc(speechComm.speakerName) + ' bol rahe hain' : 'Commentary taiyaar hai'}</span>
      </span></div>` : ''}
  </div>
  <div id="queuebadge" class="queuebadge" hidden></div>
  <div class="batsmen">${batRow(inn.strikerId)}${batRow(inn.nonStrikerId)}</div>
  <div class="bowlerline"><span>${pavatar(inn.bowlerId)} ⚾ ${pname(inn.bowlerId)}</span><strong>${overs(bw.balls)}-${bw.maidens}-${bw.runs}-${bw.wickets}</strong></div>
  <div class="center">${(inn.overBalls.length ? inn.overBalls : inn.lastOverBalls).map(ballChip).join('') || '<span class="muted">Over shuru hone wala hai</span>'}</div>
  ${isCreator && st.status === 'live' ? scoringPad(m, inn) : ''}
  ${isCreator && st.status === 'innings_break' ? secondInningsForm(m) : ''}
  ${isCreator && m.status !== 'band' && m.status !== 'complete' && m.status !== 'cancelled' && (m.status === 'live' || m.status === 'innings_break' || st.status === 'live' || st.status === 'innings_break') ? `<div class="matchactions">
    <button id="livebandbtn" class="bandbtn" onclick="bandMatch('${m.id}')">⛔ Live Band Karo</button>
    <button id="matchcancelbtn" class="cancelbtn" onclick="cancelMatch('${m.id}')">✕ Match Cancel Karo</button></div>
    <p class="matchactions-note"><strong>Live Band</strong> = match ruk jayega, scorecard waisa hi rahega.<br><strong>Cancel</strong> = match hi radd, list/ginati mein nahi dikhega aur record mein nahi judega.</p>` : ''}
  ${manhattanHtml(m)}
  ${commentaryHtml(m)}
  ${scorecardHtml(m)}
  </div>`;
  updateQueueBadge();
  syncSpeechCommentary(m);
}
// Over-wise graph (Manhattan) — har over mein kitne run bane
function manhattanHtml(m) {
  const blocks = m.state.innings.map((inn, i) => {
    const list = [...(inn.overRunsList || [])];
    if (inn.currentOverRuns > 0 || (inn.legalBalls % 6 !== 0 && !inn.complete)) list.push(inn.currentOverRuns || 0);
    if (!list.length) return '';
    const max = Math.max(...list, 6);
    return `<div class="manh"><div class="muted" style="font-size:12px;margin-bottom:4px">${i === 0 ? 'Pehli' : 'Dusri'} Innings — ${esc(inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB)}</div>
    <div class="manh-bars">${list.map((r, o) => `<span class="manh-col" title="Over ${o + 1}: ${r} run">
      <b>${r}</b><i style="height:${Math.max(6, Math.round(r / max * 64))}px"></i><small>${o + 1}</small></span>`).join('')}</div></div>`;
  }).join('');
  return blocks ? `<div class="card"><h3>📊 Over-wise Graph</h3>${blocks}</div>` : '';
}
// ---------- Bolti commentary (speaking commentary) ----------
// "Commentary Suno" dabane par har nayi ball awaaz mein bolti hai — khiladi ka
// naam lekar tareef, bowler/batter par charcha, pitch aur match ki haalat.
// Beech mein khaali samay ho to haalat par chhoti charcha regular hoti rehti hai.
// Awaaz server se natural Hindi mein ban kar aati hai; na mile to phone ki awaaz.
// Niyam: pehle wahi baat jo abhi-abhi hua (taaza ball/haalat), phir baaki
// charcha. Ek hi jumla baar-baar nahi — har haalat ke bahut saare jumle hain
// aur shuffle-bag se aate hain, matlab poora bag khatam hue bina koi jumla
// dobara nahi aayega. Sahi pal par (chauka, chhakka, wicket, milestone, jeet
// ke paas) beech-beech mein cricket ki chhoti shayari bhi aati hai.
const speechComm = { on: false, matchId: null, match: null, lastCount: 0,
  lastAt: 0, fillerIdx: 0, timer: null, pending: 0, speakingKind: '',
  lastLine: '', announced: {}, speaker: -1, speakerName: '', generation: 0,
  lastScoreIdx: -99, lastSpeaker: -1 };
// Do tay commentator: Affan ball-by-ball ki taaza khabar aur radio tasveer
// dete hain, Nafees usi haalat par expert analysis/discussion karte hain.
// Over badalne par mukhya awaaz bhi badalti hai, jaise asal broadcast mein hota hai.
const COMMENTATORS = [
  { name: 'Affan Ansari', short: 'Affan', pitch: 0.92, rate: 1.02 },
  { name: 'Mohammad Nafees', short: 'Nafees', pitch: 0.82, rate: 1.03 },
];
const plainName = id => (playerInfo[id] || {}).name || id;
// Shuffle-bag picker: har category ke jumle bina dohraaye aate hain; bag
// khatam ho to naya bag banta hai aur pehla jumla pichhle se alag hota hai.
const speechBags = {};
function pickFresh(key, arr) {
  if (!arr.length) return '';
  let bag = speechBags[key];
  if (!bag || !bag.length) {
    bag = arr.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    // Naya bag pichhle 3 jumlon se shuru na ho — woh bag ke aakhir mein rakho
    // (pop peeche se hota hai), taaki koi jumla jaldi dohra na lage
    const recent = speechBags[key + ':recent'] || [];
    bag.sort((a, b) => (recent.includes(a) ? 0 : 1) - (recent.includes(b) ? 0 : 1));
    speechBags[key] = bag;
  }
  const idx = bag.pop();
  speechBags[key + ':recent'] = [...(speechBags[key + ':recent'] || []), idx].slice(-3);
  return arr[idx];
}
// Cricket ki chhoti shayari — sahi pal par, har ball par nahi. Shayari aam
// baat hai, score ka number ismein nahi hota, isliye asal ball se takraati nahi.
const SHAYARI = {
  chauka: [
    'Shayari suniye — bat ne kaha ball se, tu seema ke paar ja, maidan mein goonj uthi, wah kya shot dikha!',
    'Arz hai — chauka laga to mahaul bana, bowler ke chehre par sawaal bana, batsman ne aaj phir kamaal kiya, har dil mein uska naam bana!',
    'Suniye — ball gayi seema paar, taaliyon ki bauchhaar, aisa shot roz nahi milta, ye pal hai yaadgaar!',
    'Arz kiya hai — cover se nikli ball aise, jaise teer kamaan se, fielder dekhta reh gaya, chauka mila shaan se!',
    'Shayari hai — chaar run mile to score badha, batsman ka hausla aur chadha, bowler soch mein pad gaya, ab kya chaal chale zara!',
  ],
  chhakka: [
    'Shayari suniye — ball udi aasmaan ki ore, darshak khade ho gaye shor mein, chhakka laga to maza aa gaya, cricket hai isi zor mein!',
    'Arz hai — bat ghuma aur ball gayi door, maidan mein mach gaya shor, aisa chhakka jo dekhe, woh bhoole na is daur ko!',
    'Suniye — chhakka matlab elaan hai, batsman aaj toofaan hai, bowler ke paas jawaab nahi, ye uski pehchaan hai!',
    'Arz kiya hai — hawa mein ball, nazar usi par, seema ke paar giri jaakar, chhakke ne badal diya mahaul, taaliyan goonji baar-baar!',
    'Shayari hai — lamba shot, bada inaam, chhakke se goonja khiladi ka naam, aaj ki raat usi ke naam, cricket ka yahi hai kaam!',
  ],
  wicket: [
    'Shayari suniye — wicket gira to sannata chhaya, batsman pavilion ko aaya, bowler ne aaj kamaal dikhaya, match ne naya mod paaya!',
    'Arz hai — ek ball ne badal di kahani, batsman ki khatam hui rawaani, bowler ki khushi ka thikana nahi, ye hai cricket ki meherbaani!',
    'Suniye — stump uda ya catch hua, wicket gira to shor hua, jo kal tak hero tha, aaj wohi majboor hua!',
    'Arz kiya hai — gend ne dhokha diya aise, batsman samajh na paaya, ek pal mein khel palat gaya, bowler muskuraya!',
  ],
  milestone: [
    'Shayari suniye — mehnat rang laayi hai, paari ne shaan badhaayi hai, taaliyon se goonj utha maidan, khiladi ne pehchaan banaayi hai!',
    'Arz hai — run bane to naam bana, har shot se kaam bana, aisi paari roz nahi hoti, aaj ka din inaam bana!',
    'Suniye — sabr se khela, samajh se badha, har ball par hausla chadha, milestone tak pahunch gaya khiladi, maidan taaliyon se gadha!',
  ],
  hattrick: [
    'Shayari suniye — teen ball, teen wicket, itihaas ban gaya, bowler ka naam sunahra ho gaya, aisa pal roz nahi aata, maidan jashn mein kho gaya!',
    'Arz hai — hat-trick ka matlab hai kamaal, bowler ne kar diya dhamaal, teen batsman ek saath gire, ye hai gendbaazi ka jalaal!',
  ],
  jeetPaas: [
    'Shayari suniye — jeet paas hai, dil tez dhadak raha hai, har ball par saans atak raha hai, jo shaant raha wahi jeetega, maidan yehi keh raha hai!',
    'Arz hai — manzil dikh rahi hai saamne, bas kuch kadam baaki hain, hausla rakho, khel sambhalo, jeet ki ghadiyaan baaki hain!',
  ],
  jeet: [
    'Shayari suniye — jeet mili to jashn hua, mehnat ka phal mila, jo ladte rahe aakhir tak, unhi ka sitara khila!',
    'Arz hai — match khatam, kahani tamam, jeetne walon ke naam salaam, haarne walon ne bhi dil jeeta, cricket ka yahi hai paigaam!',
  ],
};

// Aam pal ki shayari aur Nafees ke muhavare — bade commentator wala andaaz:
// shayari, muhavara aur josh bhari charcha. Ye aam baatein hain, score ka
// number inmein nahi hota, isliye asal ball se kabhi takraati nahi.
SHAYARI.aam = [
  'Arz hai — cricket ka khel hai nirala, kabhi dhoop kabhi ujala, jo aakhir tak ladta raha, usi ka hua bolbala!',
  'Suniye — ball aur bat ki ye kahani, kabhi raja kabhi raani, ek pal mein palte baazi, yehi hai cricket ki rawaani!',
  'Shayari hai — hausla rakho, khel bada hai, har khiladi yahan khada hai, jo dabav mein muskuraya, wahi sabse bada hai!',
  'Arz kiya hai — maidan mein jo jama raha, wahi aakhir mein kama raha, waqt sabka aata hai doston, bas sabr se kaam raha!',
];
const NAFEES_MUHAVARE = [
  'Guru, cricket mein ek ball hi raja ko rank aur rank ko raja bana deti hai!',
  'Guru, ye khel dil walon ka hai, jo dil se khela wahi maidan jeeta!',
  'Guru, dabav mein jo muskuraye, wahi asal khiladi kehlaye!',
  'Guru, pitch par sher wahi, jo sahi waqt par dahaade!',
  'Guru, cricket mein sabr ka phal meetha hota hai, aur jaldbazi ka kadwa!',
  'Guru, mauka baar-baar nahi aata, jo aaya use lapakna padta hai!',
  'Guru, ye maidan hai, yahan kismat bhi mehnat walon ka saath deti hai!',
  'Guru, bat bolta hai to bowler ke paseene chhoot-te hain, aur ball bolti hai to batsman ke!',
];
let lastShayariIdx = -99;
function shayariLine(kind, idx, force) {
  // Shayari har ball par nahi — sahi pal par aur beech mein gap ke saath,
  // taaki woh khaas lage, aadat na bane. Bade pal (hat-trick, shatak, jeet)
  // par gap ki shart nahi hai.
  if (idx < lastShayariIdx) lastShayariIdx = -99; // naya match / undo
  if (!force && idx - lastShayariIdx < 10) return '';
  lastShayariIdx = idx;
  return ' ' + pickFresh('shayari-' + kind, SHAYARI[kind] || []);
}
function pickSpeechVoices() {
  const voices = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  // Female awaaz bilkul nahi chunni hai. Phone mein Hindi mardana awaaz na ho
  // to Indian English / English mardana awaaz Roman Hindi bolegi; pitch aur
  // raftaar alag rakhne se dono commentator saaf alag sunenge.
  const female = /female|woman|zira|samantha|karen|moira|tessa|fiona|serena|allison|ava|susan|catherine|linda|veena|lekha|priya|neerja|kalpana|heera|kajal|divya|ananya|isha|meera|pooja|shreya/i;
  const male = /male|man|rishi|daniel|alex|fred|david|george|james|ravi|arjun|rohit|rahul|amit|karan|kabir|aditya|madhur|hemant|prabhat/i;
  const score = v => (/^hi([-_]|$)/i.test(v.lang) || /hindi/i.test(v.name) ? 60 : 0)
    + (/^en[-_]IN/i.test(v.lang) ? 42 : /^en/i.test(v.lang) ? 24 : 0)
    + (male.test(v.name) ? 35 : 0) + (v.default ? 4 : 0) + (v.localService ? 2 : 0);
  const ranked = voices.filter(v => !female.test(v.name)).sort((a, b) => score(b) - score(a));
  const first = ranked[0] || null;
  const second = ranked.find(v => first && (v.voiceURI !== first.voiceURI || v.name !== first.name)) || first;
  return [first, second];
}
function pickSpeechVoice() { return pickSpeechVoices()[0]; }
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => pickSpeechVoices();
function updateSpeechWho(who) {
  speechComm.speaker = who;
  speechComm.speakerName = who >= 0 ? COMMENTATORS[who].name : '';
  const box = document.getElementById('speechwho');
  if (box) box.hidden = !speechComm.on;
  COMMENTATORS.forEach((person, i) => {
    const el = document.getElementById('speechwho-' + i);
    if (el) el.classList.toggle('active', i === who);
  });
  const text = document.getElementById('speechwhotext');
  if (text) text.textContent = who >= 0 ? `${COMMENTATORS[who].name} bol rahe hain` : 'Commentary taiyaar hai';
}
// Awaaz server se natural Hindi mein ban kar aati hai (Affan = bhaari
// dumdaar awaaz, Nafees = alag josh bhari awaaz). Line (queue) isliye hai
// taaki har line sahi kram mein bole, atak na jaye — agli line ki awaaz
// pehle se ban kar taiyaar rehti hai. Server awaaz na mile to phone ki
// awaaz par gir jati hai, commentary rukti nahi.
speechComm.queue = [];
speechComm.playing = null;
speechComm.audioEl = null;
function fetchSegmentAudio(segment) {
  return fetch('/api/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: segment.text, who: segment.who, energy: segment.energy || '' }),
  }).then(async res => {
    if (!res.ok) throw new Error('awaaz nahi bani');
    const blob = await res.blob();
    if (!blob.size) throw new Error('awaaz khaali hai');
    return URL.createObjectURL(blob);
  });
}
function speakFallback(segment, done) {
  if (!('speechSynthesis' in window)) return done();
  const who = segment.who === 1 ? 1 : 0;
  const person = COMMENTATORS[who];
  const voice = pickSpeechVoices()[who];
  const u = new SpeechSynthesisUtterance(segment.text);
  if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'hi-IN';
  const energy = segment.energy === 'high' ? 1 : segment.energy === 'medium' ? 0.5 : 0;
  u.volume = 1;
  u.pitch = Math.min(1.08, person.pitch + energy * 0.13);
  u.rate = Math.min(1.08, person.rate + energy * 0.04);
  u.onend = u.onerror = done;
  speechSynthesis.speak(u);
}
function pumpSpeechQueue() {
  if (speechComm.playing || !speechComm.queue.length) return;
  const item = speechComm.queue.shift();
  speechComm.playing = item;
  speechComm.speakingKind = item.kind;
  updateSpeechWho(item.who);
  const finish = () => {
    if (speechComm.playing !== item) return;
    speechComm.playing = null;
    speechComm.pending = Math.max(0, speechComm.pending - 1);
    speechComm.lastAt = Date.now();
    if (!speechComm.queue.length) { updateSpeechWho(-1); prepareFillerPrefetch(); }
    // Bolne wala badle to halki si saans ka gap — asal baat-cheet jaisa lage,
    // awaazein ek dusre par chadhein nahi aur shabd saaf sunai dein
    const next = speechComm.queue[0];
    const gap = next && next.who !== item.who ? 90 : 25;
    setTimeout(pumpSpeechQueue, gap);
  };
  item.audioPromise.then(({ url, audio }) => {
    if (!speechComm.on || item.generation !== speechComm.generation) {
      URL.revokeObjectURL(url); return finish();
    }
    speechComm.audioEl = audio;
    audio.onended = () => { URL.revokeObjectURL(url); finish(); };
    audio.onerror = () => { URL.revokeObjectURL(url); speakFallback(item, finish); };
    audio.play().catch(() => speakFallback(item, finish));
  }).catch(() => {
    if (!speechComm.on || item.generation !== speechComm.generation) return finish();
    speakFallback(item, finish);
  });
}
// Khaali samay wali agli charcha ki awaaz pehle se bana kar rakho — chuppi
// ka samay poora hote hi commentary turant shuru hogi, awaaz banne ka
// intezaar nahi karna padega. Score badal jaye to purani taiyaari phenk do.
speechComm.prefetch = null;
function fillerFingerprint(m) {
  const inn = m.state.innings[m.state.current];
  return [m.id, (m.state.commentary || []).length, inn.runs, inn.wickets,
    inn.legalBalls, inn.strikerId, inn.bowlerId].join('|');
}
function discardFillerPrefetch() {
  const pf = speechComm.prefetch;
  speechComm.prefetch = null;
  if (pf) for (const item of pf.items)
    item.audioPromise.then(({ url }) => URL.revokeObjectURL(url)).catch(() => {});
}
function prepareFillerPrefetch() {
  const m = speechComm.match;
  if (!speechComm.on || !m || m.status !== 'live' || speechComm.queue.length) return;
  const fp = fillerFingerprint(m);
  if (speechComm.prefetch && speechComm.prefetch.fp === fp) return;
  discardFillerPrefetch();
  const segments = situationSpeechSegments(m, speechComm.fillerIdx)
    .filter(x => x && x.text && String(x.text).trim());
  if (!segments.length) return;
  const items = segments.map(segment => {
    const item = { who: segment.who === 1 ? 1 : 0, text: String(segment.text),
      energy: segment.energy || '', kind: 'filler', generation: speechComm.generation };
    item.audioPromise = fetchSegmentAudio(item).then(url => {
      const audio = new Audio(url);
      audio.preload = 'auto'; audio.volume = 1;
      try { audio.load(); } catch { /* play par load ho jayega */ }
      return { url, audio };
    });
    item.audioPromise.catch(() => { /* fallback pump mein hoga */ });
    return item;
  });
  speechComm.prefetch = { fp, items };
}
function cancelSpeechKind(kind) {
  if (kind === 'filler') discardFillerPrefetch();
  // Beech wali discussion (filler) kaato — ball ki charcha kabhi nahi kat-ti
  speechComm.queue = speechComm.queue.filter(item => {
    if (item.kind !== kind) return true;
    speechComm.pending = Math.max(0, speechComm.pending - 1);
    return false;
  });
  if (speechComm.playing && speechComm.playing.kind === kind) {
    const item = speechComm.playing;
    speechComm.playing = null;
    speechComm.pending = Math.max(0, speechComm.pending - 1);
    if (speechComm.audioEl) { try { speechComm.audioEl.pause(); } catch { /* ruk chuki */ } }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    void item;
  }
}
function speakSegments(segments, kind = 'ball') {
  const clean = (segments || []).filter(x => x && x.text && String(x.text).trim());
  if (!speechComm.on || !clean.length) return;
  const joined = clean.map(x => `${x.who}:${x.text}`).join('|');
  if (kind !== 'ball' && joined === speechComm.lastLine) return;
  // Ball aate hi beech wali discussion rok do. Ball ki charcha kabhi mat kaato —
  // chauka gaya to chauke ki hi baat poori sunegi, agli ball uske baad bolegi.
  if (kind === 'ball') cancelSpeechKind('filler');
  speechComm.lastAt = Date.now(); speechComm.lastLine = joined;
  for (const segment of clean) {
    const item = {
      who: segment.who === 1 ? 1 : 0,
      text: String(segment.text),
      energy: segment.energy || '',
      kind,
      generation: speechComm.generation,
    };
    // Awaaz abhi se banne bhej do taaki baari aane par taiyaar mile;
    // Audio bhi pehle se load karke rakho taaki play turant shuru ho
    item.audioPromise = fetchSegmentAudio(item).then(url => {
      const audio = new Audio(url);
      audio.preload = 'auto'; audio.volume = 1;
      try { audio.load(); } catch { /* play par load ho jayega */ }
      return { url, audio };
    });
    item.audioPromise.catch(() => { /* fallback pump mein hoga */ });
    speechComm.queue.push(item);
    speechComm.pending++;
  }
  pumpSpeechQueue();
}
function speakLine(text, kind = 'ball', who = 0) {
  speakSegments([{ who, text }], kind);
}
function stopSpeechCommentary(silent) {
  speechComm.on = false; speechComm.pending = 0; speechComm.speakingKind = '';
  speechComm.generation++; speechComm.speaker = -1; speechComm.speakerName = '';
  speechComm.queue = []; speechComm.playing = null; discardFillerPrefetch();
  clearInterval(speechComm.timer); speechComm.timer = null;
  if (speechComm.audioEl) { try { speechComm.audioEl.pause(); } catch { /* ruk chuki */ } speechComm.audioEl = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  updateSpeechWho(-1);
  const btn = document.getElementById('speechbtn');
  if (btn) { btn.textContent = '🔊 Commentary Suno'; btn.classList.remove('on'); }
  if (!silent) toast('Bolti commentary band ho gayi');
}
function toggleSpeechCommentary(matchId) {
  if (speechComm.on && speechComm.matchId === matchId) return stopSpeechCommentary(false);
  stopSpeechCommentary(true);
  speechComm.on = true; speechComm.matchId = matchId;
  speechComm.announced = {}; speechComm.lastScoreIdx = -99;
  lastShayariIdx = -99;
  const m = speechComm.match;
  speechComm.lastCount = m && m.id === matchId ? (m.state.commentary || []).length : 0;
  const btn = document.getElementById('speechbtn');
  if (btn) { btn.textContent = '🔇 Commentary Band Karo'; btn.classList.add('on'); }
  // Shuruaat ki professional line — match ki haalat ke saath
  if (m && m.id === matchId) speakSegments(welcomeSpeechSegments(m), 'ball');
  else speakSegments([
    { who: 0, text: 'Doston, bolti commentary mein aapka swagat hai. Main hoon Affan Ansari, aur mere saath hain Mohammad Nafees. Nafees, swagat hai aapka, ab is charcha par hum dono milkar discuss karte hain.' },
    { who: 1, text: 'Dhanyavaad Affan. Har ball ki taaza khabar, khiladiyon par charcha aur pitch ka analysis hum dono milkar aap tak pahunchayenge.' },
  ], 'ball');
  clearInterval(speechComm.timer);
  speechComm.timer = setInterval(speechFillerTick, 2000);
  toast('Affan aur Nafees ki commentary chalu hai — har ball par bolegi');
}
function welcomeSpeechSegments(m) {
  const st = m.state, inn = st.innings[st.current];
  const batTeam = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  if (m.status === 'complete') return resultSpeechSegments(m);
  const score = `${batTeam} ka score ${inn.runs} run, ${inn.wickets} wicket par, ${overs(inn.legalBalls)} over mein hai.`;
  const crease = inn.needBatsman
    ? `Naya batsman crease par aane wala hai, gendbaazi kar rahe hain ${plainName(inn.bowlerId)}.`
    : `Crease par hain ${plainName(inn.strikerId)} aur ${plainName(inn.nonStrikerId)}, gendbaazi kar rahe hain ${plainName(inn.bowlerId)}.`;
  if (m.status === 'innings_break') return [
    { who: 0, text: `Doston, pehli innings khatam ho gayi hai. ${batTeam} ne ${inn.runs} run banaye, target ${st.target} run ka hai. Mere saath hain Mohammad Nafees. Nafees, swagat hai aapka, ab is charcha par hum dono milkar discuss karte hain.` },
    { who: 1, text: `Dhanyavaad Affan. Pitch aur target dono ko dekhte hue dusri innings mein har over ahem hoga. Shuruaat mein wicket bachana aur run rate par nazar rakhna, yahi jeet ki kunji hogi.` },
  ];
  return [
    { who: 0, text: 'Doston, Bihar Local Cricket Scoring ki bolti commentary mein aapka swagat hai. Main hoon Affan Ansari, aur mere saath hain Mohammad Nafees.' },
    { who: 0, text: pickFresh('welcome-armaan', [
      `Doston, Bihar Local Cricket Scoring ki bolti commentary mein aapka swagat hai. Main hoon Affan Ansari, aur mere saath hain Mohammad Nafees. Nafees, swagat hai aapka, ab is charcha par hum dono milkar discuss karte hain. ${m.config.teamA} aur ${m.config.teamB} ke beech mukabla chal raha hai.${score}`,
      `Namaskar doston, cricket ka romanch jaari hai. Main Affan Ansari, mere saath hain Mohammad Nafees. Nafees, swagat hai aapka, aaiye is match ki har baat par hum dono milkar discuss karte hain. ${m.config.teamA} banaam ${m.config.teamB}.${score}`,
      `Swagat hai aap sabka is shandaar mukable mein. Affan Ansari aapke saath hai, aur expert charcha ke liye Mohammad Nafees bhi jud gaye hain. Nafees, swagat hai aapka, ab khiladiyon aur pitch par hum dono milkar discuss karte hain.${score}`,
    ]) },
    { who: 1, text: pickFresh('welcome-vikram', [
      `Dhanyavaad Affan. ${crease} Pitch ka mizaaj aur dono teamon ki chaal par meri nazar rahegi, har ball ke baad hum haalat ko samjhenge.`,
      `Shukriya Affan, yahan hona khushi ki baat hai. ${crease} Ab dekhna hoga kaun si team dabav ko behtar sambhalti hai.`,
      `Dhanyavaad Affan. ${crease} Khiladiyon ki form aur pitch ki haalat hi is mukable ki disha tay karegi.`,
    ]) },
  ];
}
function welcomeSpeechLine(m) {
  return welcomeSpeechSegments(m).map(x => `${COMMENTATORS[x.who].name}: ${x.text}`).join(' ');
}
function resultSpeechSegments(m) {
  const motm = m.state.motm ? ` Man of the Match rahe ${plainName(m.state.motm.playerId)}, ${m.state.motm.reason}.` : '';
  return [
    { who: 0, text: `Match khatam ho gaya hai. ${m.result || ''}.${motm}` },
    { who: 1, text: `Bilkul Affan, ye mukabla yaadgaar raha. Dono teamon ne dil se khela, aur aakhir mein behtar khelne wali team jeet gayi.` +
      shayariLine('jeet', Number.MAX_SAFE_INTEGER, true) +
      ` Bihar Local Cricket Scoring par match sunne ke liye aap sabka dhanyavaad.` },
  ];
}
function resultSpeechLine(m) {
  return resultSpeechSegments(m).map(x => `${COMMENTATORS[x.who].name}: ${x.text}`).join(' ');
}
// Har render par nayi ball pakdo aur bolo; undo ho to sudhaar ki khabar do
function syncSpeechCommentary(m) {
  speechComm.match = m;
  if (!speechComm.on || speechComm.matchId !== m.id) return;
  const list = m.state.commentary || [];
  if (list.length < speechComm.lastCount) {
    speechComm.lastCount = list.length;
    speakSegments([
      { who: 0, text: `Pichli ball sudhar di gayi hai. Score ab ${m.state.innings[m.state.current].runs} run hai.` },
      { who: 1, text: `Bilkul Affan, sudhra hua score hi asal hai. Ab aage ki har charcha isi taaza haalat par hogi.` },
    ], 'ball');
  } else if (list.length > speechComm.lastCount) {
    const fresh = list.slice(speechComm.lastCount);
    speechComm.lastCount = list.length;
    // Har nayi ball ki charcha usi ball ke record se bolo — koi ball chhodo mat,
    // warna chauke ki jagah agli ball ki baat sunai degi
    fresh.forEach((c, i) => speakSegments(ballSpeechSegments(m, c, speechComm.lastCount - fresh.length + i), 'ball'));
  }
  if (m.status === 'innings_break' && !speechComm.announced.break) {
    speechComm.announced.break = true;
    const inn = m.state.innings[0];
    speakSegments([
      { who: 0, text: `Pehli innings khatam! Score ${inn.runs} run, ${inn.wickets} wicket. Jeet ke liye target ${m.state.target} run ka hai. Nafees, is target par aapki raay kya hai?` },
      { who: 1, text: `Affan, target aasaan nahi hai. Pitch ko samajhna, shuruaat mein wicket bachana aur beech ke overon mein run rate sambhalna hoga. Dusri innings jald shuru hogi.` },
    ], 'ball');
  }
  if (m.status === 'complete' && !speechComm.announced.complete) {
    speechComm.announced.complete = true;
    speakSegments(resultSpeechSegments(m), 'ball');
  }
  if (m.status === 'band' || m.status === 'cancelled') stopSpeechCommentary(true);
}
// Beech ke khaali samay mein regular charcha — pehle taaza haalat jo abhi-abhi
// hua, phir pitch, batter, bowler aur match ki surat-e-haal par charcha
function speechFillerTick() {
  if (!speechComm.on || !speechComm.match) return;
  if ('speechSynthesis' in window && speechSynthesis.paused) speechSynthesis.resume();
  const m = speechComm.match;
  if (m.status !== 'live' || speechComm.pending > 0) return;
  if (Date.now() - speechComm.lastAt < 9000) { prepareFillerPrefetch(); return; }
  const pf = speechComm.prefetch;
  if (pf && pf.fp === fillerFingerprint(m)) {
    speechComm.prefetch = null;
    speechComm.fillerIdx++;
    speechComm.lastAt = Date.now();
    speechComm.lastLine = pf.items.map(x => `${x.who}:${x.text}`).join('|');
    for (const item of pf.items) {
      item.generation = speechComm.generation;
      speechComm.queue.push(item);
      speechComm.pending++;
    }
    pumpSpeechQueue();
    return;
  }
  discardFillerPrefetch();
  speakSegments(situationSpeechSegments(m, speechComm.fillerIdx++), 'filler');
}
function pitchReading(m, inn) {
  const rr = inn.legalBalls ? inn.runs / (inn.legalBalls / 6) : 0;
  const bounds = Object.values(inn.batting).reduce((s, b) => s + b.fours + b.sixes, 0);
  if (inn.legalBalls >= 12 && rr >= 9)
    return pickFresh('pitch-bat', [
      `Pitch bilkul batting ke paksh mein lag rahi hai, run rate ${rr.toFixed(1)} ka hai aur ab tak ${bounds} boundary lag chuki hain. Bowleron ko line-length par khaas dhyaan dena hoga.`,
      `Pitch par ball bat par khoob aa rahi hai, ${bounds} boundary is baat ka saboot hain. Bowleron ke liye ye pariksha ki ghadi hai, ek galat ball aur seema paar.`,
      `Batting wali pitch hai doston, run rate ${rr.toFixed(1)} chal raha hai. Captain ko field sajane mein samajhdari dikhani hogi.`,
    ]);
  if (inn.legalBalls >= 12 && (rr <= 6 || inn.wickets >= 3))
    return pickFresh('pitch-bowl', [
      `Pitch par bowleron ko madad mil rahi hai. Run banana aasaan nahi hai, batsman ko sabr se khelna hoga, ek galti aur wicket ja sakta hai.`,
      `Pitch thodi do-raah wali lag rahi hai, ball ruk kar aa rahi hai. Batsman ko pair chala kar khelna hoga, hawa mein shot khelna khatarnaak ho sakta hai.`,
      `Gendbaazon ka palda bhaari hai is pitch par. Run ke liye mehnat karni pad rahi hai, yahi woh samay hai jahan sabr hi sabse bada hathiyaar hai.`,
    ]);
  return pickFresh('pitch-barabar', [
    `Pitch abhi barabar ka khel dikha rahi hai, jo team dabav mein shaant rahegi wahi aage niklegi.`,
    `Pitch par na batsman ko khaas fayda hai, na bowler ko. Ye mukabla hausle aur samajhdari ka hai.`,
    `Pitch ka mizaaj abhi saaf nahi hua hai doston, agle kuch over tasveer saaf kar denge.`,
  ]);
}
// Pichhli ball par abhi-abhi kya hua — khaali samay ki charcha yahin se shuru
// hogi, taaki sunne wale ko pehle taaza baat mile, purani charcha baad mein.
function lastBallSummary(m, withScore = true) {
  const list = m.state.commentary || [];
  const c = list[list.length - 1];
  if (!c) return 'Abhi match ki shuruaat hai, pehli ball ka intezaar hai.';
  const S = plainName(c.strikerId), B = plainName(c.bowlerId);
  const score = withScore ? ` Score ${c.teamScore} run, ${c.wicketsDown} wicket par, ${overs(c.legalBalls)} over mein hai.` : '';
  if (c.type === 'wicket')
    return `Taaza haalat ye hai ki pichhli ball par ${plainName(c.outId || c.strikerId)} out hue, ${B} ne ye safalta dilayi.${score}`;
  if ((c.type === 'run' || c.type === 'noball') && c.runs === 6)
    return `Taaza haalat ye hai ki pichhli ball par ${S} ne chhakka jada tha, mahaul abhi tak garam hai.${score}`;
  if ((c.type === 'run' || c.type === 'noball') && c.runs === 4)
    return `Taaza haalat ye hai ki pichhli ball par ${S} ne chauka maara tha.${score}`;
  if (c.type === 'wide') return `Taaza haalat ye hai ki pichhli ball wide gayi thi, ${B} ko line sudharni hogi.${score}`;
  if (c.type === 'noball') return `Taaza haalat ye hai ki pichhli ball No Ball thi, is ball par kul ${c.teamRuns} run bane the.${score}`;
  if (c.type === 'bye' || c.type === 'legbye')
    return `Taaza haalat ye hai ki pichhli ball par ${c.type === 'bye' ? 'Bye' : 'Leg Bye'} ke ${c.runs} run bane the.${score}`;
  if (c.type === 'run' && c.runs === 0)
    return `Taaza haalat ye hai ki pichhli ball dot gayi, ${B} ne ${S} ko baandh kar rakha hai.${score}`;
  return `Taaza haalat ye hai ki pichhli ball par ${S} ne ${c.runs} run liya tha.${score}`;
}
function situationSpeechLine(m, idx) {
  const st = m.state, inn = st.innings[st.current];
  const batTeam = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const s = inn.batting[inn.strikerId] || { runs: 0, balls: 0, fours: 0, sixes: 0 };
  const ns = inn.batting[inn.nonStrikerId] || { runs: 0, balls: 0 };
  const bw = inn.bowling[inn.bowlerId] || { balls: 0, runs: 0, wickets: 0 };
  const rr = inn.legalBalls ? (inn.runs / (inn.legalBalls / 6)) : 0;
  const ballsLeft = m.config.overs * 6 - inn.legalBalls;
  const khaas = () => {
    const hist = (m.state.commentary || []).map(commKind).filter(x => x.bowlerId === inn.bowlerId);
    if (hist.length >= 3 && hist.slice(-3).every(isBowlerWicket))
      return pickFresh('filler-hattrick-ho', [
        `${plainName(inn.bowlerId)} ne hat-trick le li hai! Lagatar teen wicket, ye gendbaazi aaj ki sabse badi baat hai.`,
        `Hat-trick wale bowler ${plainName(inn.bowlerId)} aaj ke hero hain. Teen ball, teen wicket, aisa pal roz nahi aata.`,
      ]);
    if (hist.length >= 2 && isBowlerWicket(hist[hist.length - 1]) && isBowlerWicket(hist[hist.length - 2]))
      return inn.needBowler
        ? `Dhyaan dijiye, ${plainName(inn.bowlerId)} ke paas HAT-TRICK ka mauka bana hua hai! Jab woh apna agla over daalne aayenge, pehli ball itihaas bana sakti hai.`
        : `Dhyaan dijiye, ${plainName(inn.bowlerId)} ke paas HAT-TRICK ka mauka hai! Agli ball match ka sabse bada pal ho sakti hai.`;
    if (!inn.needBatsman && s.runs >= 90 && s.runs < 100)
      return pickFresh('filler-100paas', [
        `${plainName(inn.strikerId)} shatak se sirf ${100 - s.runs} run door hain. Har ball par nazar unhi par hai.`,
        `Sau run ka sapna paas hai, ${plainName(inn.strikerId)} ko sirf ${100 - s.runs} run aur chahiye. Maidan mein unke naam ki goonj hai.`,
      ]);
    if (!inn.needBatsman && s.runs >= 40 && s.runs < 50)
      return pickFresh('filler-50paas', [
        `${plainName(inn.strikerId)} ardhashatak ke paas hain, ${50 - s.runs} run aur chahiye. Ye paari team ke liye bahut keemti hai.`,
        `Pachaas run nazdeek hai, ${plainName(inn.strikerId)} ${s.runs} run par khel rahe hain. Ek achha shot aur ardhashatak poora.`,
      ]);
    if (bw.wickets === 4) return `${plainName(inn.bowlerId)} chaar wicket le chuke hain, paanch wicket ka haul unse sirf ek wicket door hai!`;
    if (inn.partnership.runs >= 50)
      return pickFresh('filler-partnership50', [
        `Dono batsman ke beech ${inn.partnership.runs} run ki shandaar partnership ho chuki hai. Ye jodi match jeeta sakti hai.`,
        `${inn.partnership.runs} run ki partnership jam chuki hai doston. Bowling team ko ye jodi todne ke liye kuch khaas karna hoga.`,
      ]);
    if (st.current === 1 && st.target && ballsLeft <= 6 && ballsLeft > 0)
      return `Aakhri over ka samay hai, jeet ke liye ${st.target - inn.runs} run chahiye aur ${ballsLeft} ball baaki hain. Jo shaant rahega wahi jeetega.`;
    return pitchReading(m, inn);
  };
  const topics = [
    khaas,
    () => inn.needBatsman ? pickFresh('filler-naya-batsman', [
        `Wicket girne ke baad naya batsman aayega. ${plainName(inn.nonStrikerId)} ${ns.runs} run par crease par tike hue hain, un par ab badi zimmedari hai.`,
        `Naya batsman crease ki ore badhega. ${plainName(inn.nonStrikerId)} ${ns.runs} run par hain, unhe paari sambhalni hogi aur naye saathi ko samay dena hoga.`,
      ])
      : pickFresh('filler-batsman', [
        `Crease par ${plainName(inn.strikerId)} ${s.runs} run par khel rahe hain, ${s.balls} ball mein, jismein ${s.fours} chauke aur ${s.sixes} chhakke shamil hain. Dusre chhor par ${plainName(inn.nonStrikerId)} ${ns.runs} run par unka saath de rahe hain.`,
        `${plainName(inn.strikerId)} ki paari ${s.runs} run tak pahunch chuki hai, ${s.balls} ball kheli hain. Saathi ${plainName(inn.nonStrikerId)} ${ns.runs} run par hain. Dono ki samajhdaari hi is samay team ki taakat hai.`,
        `Batting ki baat karein to ${plainName(inn.strikerId)} ${s.runs} run par jame hue hain, ${s.fours} chauke aur ${s.sixes} chhakke unke bat se nikle hain. ${plainName(inn.nonStrikerId)} dusre chhor se ${ns.runs} run par saath nibha rahe hain.`,
      ]),
    () => inn.needBowler
      ? pickFresh('filler-naya-bowler', [
        `Pichhla over ${plainName(inn.bowlerId)} ne dala, unke figures hain ${overs(bw.balls)} over mein ${bw.runs} run dekar ${bw.wickets} wicket. Ab naya bowler aayega, dekhte hain captain kise ball dete hain.`,
        `Over badalne wala hai. ${plainName(inn.bowlerId)} ne ${overs(bw.balls)} over mein ${bw.wickets} wicket liye, ${bw.runs} run diye. Captain ki agli chaal par sabki nazar hai.`,
      ])
      : pickFresh('filler-bowler', [
        `Gendbaazi ki baat karein to ${plainName(inn.bowlerId)} ne ${overs(bw.balls)} over mein ${bw.runs} run dekar ${bw.wickets} wicket liye hain. ${bw.wickets >= 2 ? 'Aaj ye bowler poori lay mein hai, batsman ko sambhal kar khelna hoga.' : 'Bowler ek aur wicket ki talaash mein hai, yahi pal match palat sakta hai.'}`,
        `${plainName(inn.bowlerId)} ke figures hain ${overs(bw.balls)} over, ${bw.runs} run, ${bw.wickets} wicket. ${bw.wickets >= 2 ? 'Lay pakad chuke hain ye bowler, batsman ke liye har ball pariksha hai.' : 'Ek wicket aur mil jaye to bowler ka hausla aasmaan chhooyega.'}`,
      ]),
    () => st.current === 1 && st.target
      ? pickFresh('filler-chase', [
        `Match ki haalat saaf hai, ${batTeam} ko jeet ke liye ${st.target - inn.runs} run chahiye aur ${ballsLeft} ball baaki hain. Chahiye run rate ${ballsLeft ? ((st.target - inn.runs) / (ballsLeft / 6)).toFixed(1) : '0'} ka hai, har ball keemti hai.`,
        `Jeet ka hisaab ye hai doston, ${st.target - inn.runs} run chahiye, ${ballsLeft} ball haath mein hain. Har dot ball dabav badhayegi, har boundary raah aasaan karegi.`,
      ])
      : inn.legalBalls >= 12
        ? pickFresh('filler-andaza', [
          `Is raftaar se ${batTeam} ka score ${Math.round(rr * m.config.overs)} run ke aas-paas ja sakta hai. ${ballsLeft} ball baaki hain aur ${m.config.playersPerTeam - 1 - inn.wickets} wicket haath mein hain.`,
          `Run rate ${rr.toFixed(1)} chal raha hai. ${ballsLeft} ball baaki hain, wicket ${m.config.playersPerTeam - 1 - inn.wickets} haath mein hain. Aakhri overon mein raftaar badhi to score bada ho sakta hai.`,
        ])
        : pickFresh('filler-shuruaat', [
          `Abhi innings ki shuruaat hai, score ${inn.runs} run hai ${inn.wickets} wicket par. ${ballsLeft} ball baaki hain aur ${m.config.playersPerTeam - 1 - inn.wickets} wicket haath mein hain, yahan ek badi partnership match bana sakti hai.`,
          `Shuruaati over chal rahe hain, ${batTeam} ka score ${inn.runs} run hai. Pitch ko samajhna aur wicket bacha kar khelna is samay sabse badi samajhdari hai.`,
        ]),
    () => inn.partnership.balls > 1 ? pickFresh('filler-partnership', [
        `Dono batsman ke beech ${inn.partnership.runs} run ki partnership ho chuki hai, ${inn.partnership.balls} ball mein. ${inn.partnership.runs >= 50 ? 'Ye jodi match ko apni mutthi mein kar rahi hai.' : 'Ek badi partnership yahan match ka rukh badal sakti hai.'}`,
        `Partnership ${inn.partnership.runs} run ki ho gayi hai, ${inn.partnership.balls} ball mein. ${inn.partnership.runs >= 50 ? 'Bowling team ke chehre par chinta saaf hai.' : 'Jodi jamti ja rahi hai, yahi team ke liye achhi khabar hai.'}`,
      ])
      : `Nayi jodi crease par hai. Yahan ek achhi partnership match ka rukh badal sakti hai.`,
    () => pickFresh('filler-score', [
      `Score hai ${inn.runs} run, ${inn.wickets} wicket par, ${overs(inn.legalBalls)} over mein. Run rate ${rr.toFixed(1)} ka chal raha hai. Dekhte hain agla over kis ke naam rehta hai.`,
      `Surat-e-haal ye hai doston, ${batTeam} ${inn.runs} run par hai, ${inn.wickets} wicket gir chuke hain, ${overs(inn.legalBalls)} over ho gaye hain. Agla over match ki disha tay karega.`,
    ]),
  ];
  // Pehle taaza haalat, phir ghumti hui charcha — sunne wale ko pehle wahi
  // baat mile jo abhi-abhi hui hai
  return lastBallSummary(m) + ' ' + topics[idx % topics.length]();
}

// Khaali samay ki professional discussion: pehla commentator taaza haalat
// rakh kar dusre se sawaal karta hai, dusra pitch/khiladi/match par jawab deta
// hai. Baari har baar badalti hai, number hamesha taaza score se aate hain.
function situationSpeechSegments(m, idx) {
  // Khaali samay ki charcha ka pattern bhi ghumta rahega: kabhi sawaal-jawaab,
  // kabhi seedhi charcha aur dusre ki chhoti raay, kabhi shayari se shuruaat.
  // Score har baar nahi — kabhi-kabhi, taaki sunne wale ko pata bhi chale
  // aur baat dohraayi bhi na lage.
  const first = idx % 2, second = 1 - first;
  const withScore = idx % 3 === 0;
  const summary = lastBallSummary(m, withScore);
  const full = situationSpeechLine(m, idx);
  const topic = full.startsWith(lastBallSummary(m, true))
    ? full.slice(lastBallSummary(m, true).length).trim()
    : full.startsWith(summary) ? full.slice(summary.length).trim() : full;
  const pattern = pickFresh('filler-pattern', ['qa', 'qa', 'direct', 'shayari', 'direct']);
  if (pattern === 'shayari') {
    const sh = shayariLine('aam', idx + 1000, false).trim();
    if (sh) return [
      { who: 1, text: sh, energy: 'medium' },
      { who: 0, text: pickFresh('filler-shayari-jawab', [
        `Wah Nafees, kya baat kahi hai. ${summary}`,
        `Kya kehne Nafees! ${summary}`,
        `Bahut khoob Nafees. ${summary}`,
      ]) },
      { who: 1, text: topic },
    ];
  }
  if (pattern === 'direct') {
    return [
      { who: first, text: `${summary} ${topic}` },
      { who: second, text: pickFresh('filler-direct-raay-' + second, [
        `Bilkul sahi kaha ${COMMENTATORS[first].short}. Agla over hi asal pariksha hoga.`,
        `Main is baat se poori tarah sehmat hoon ${COMMENTATORS[first].short}. Jo dabav mein shaant raha, wahi aage niklega.`,
        `Sahi pakde hain ${COMMENTATORS[first].short}. Yahi chhoti-chhoti baatein bada match jeetati hain.`,
        `Kya baat hai ${COMMENTATORS[first].short}, aapne to match ki nabz pakad li hai.`,
      ]) },
    ];
  }
  const ask = pickFresh('discussion-ask-' + first, [
    `${COMMENTATORS[second].short}, taaza haalat par aapki raay kya hai? ${summary}`,
    `${COMMENTATORS[second].short}, match yahan se kis ore ja raha hai? ${summary}`,
    `${COMMENTATORS[second].short}, pitch aur khiladiyon ko dekhte hue aap kya kahenge? ${summary}`,
    `${COMMENTATORS[second].short}, is samay sabse badi baat kya hai? ${summary}`,
    `${COMMENTATORS[second].short}, guru, aapki nazar mein agla mod kab aayega? ${summary}`,
  ]);
  const answer = pickFresh('discussion-answer-' + second, [
    `Bilkul ${COMMENTATORS[first].short}, ${topic.charAt(0).toLowerCase()}${topic.slice(1)}`,
    `Dekhiye ${COMMENTATORS[first].short}, ${topic.charAt(0).toLowerCase()}${topic.slice(1)}`,
    `Sahi kaha ${COMMENTATORS[first].short}. ${topic}`,
    `${COMMENTATORS[first].short}, meri nazar mein baat saaf hai. ${topic}`,
  ]);
  const segs = [{ who: first, text: ask }, { who: second, text: answer }];
  if (second === 1 && Math.random() < 0.35)
    segs[1].text += ' ' + pickFresh('nafees-muhavara', NAFEES_MUHAVARE);
  return segs;
}

// Khaas haalatein pehchano: hat-trick, lagatar boundary/dot, milestone ke paas
function commKind(c) {
  if (c.type) return c;
  const t = c.text || '';
  return { ...c, type: /WICKET/.test(t) ? 'wicket' : /Wide/.test(t) ? 'wide' : /No Ball/.test(t) ? 'noball' : 'run',
    runs: /CHHAKKA/.test(t) ? 6 : /CHAUKA/.test(t) ? 4 : /dot ball/.test(t) ? 0 : 1, kind: '' };
}
const isBoundary = c => (c.type === 'run' || c.type === 'noball') && (c.runs === 4 || c.runs === 6);
const isBowlerWicket = c => c.type === 'wicket' && c.kind !== 'runout';
const isDot = c => c.type === 'run' && c.runs === 0;
function streakBefore(history, test) {
  let n = 0;
  for (let i = history.length - 1; i >= 0; i--) { if (test(commKind(history[i]))) n++; else break; }
  return n;
}
// Ek ball ki professional line — pehle taaza ball ki baat naam ke saath, phir
// khaas haalat, sahi pal par shayari, aur aakhir mein radio wali poori tasveer
function ballSpeechLine(m, c, idx) {
  const inn = m.state.innings[c.innings] || m.state.innings[m.state.current];
  const S = plainName(c.strikerId), B = plainName(c.bowlerId);
  const bat = { runs: c.strikerRuns ?? (inn.batting[c.strikerId] || {}).runs ?? 0,
    balls: c.strikerBalls ?? (inn.batting[c.strikerId] || {}).balls ?? 0 };
  const bw = { runs: c.bowlerRuns ?? (inn.bowling[c.bowlerId] || {}).runs ?? 0,
    wickets: c.bowlerWickets ?? (inn.bowling[c.bowlerId] || {}).wickets ?? 0 };
  let line = '';
  if (c.type === 'run' && c.runs === 4) line = pickFresh('chauka', [
    `CHAUKA! ${S} ne kamaal ka shot khela, ball boundary ke bahar! ${B} ke paas koi jawaab nahi tha.`,
    `Shandaar chauka! ${S} ki timing dekhne layak thi, fielder sirf dekhta reh gaya.`,
    `CHAUKA! ${S} ne gap dhoondha aur ball ko seema rekha ke paar bheja. Kya baat hai!`,
    `Behtareen chauka ${S} ka, chaar run! Bowler ${B} par dabav badh gaya hai.`,
    `Chauka lag gaya doston! ${S} ne ball ko aise bheja ki fielder ke paas mauka hi nahi tha.`,
    `Kya placement hai ${S} ki! Ball do fielders ke beech se nikli aur seema paar, chauka aur chaar run pakke.`,
    `CHAUKA! ${B} ki ball par ${S} ka jawab, bat se nikli ball seedha boundary tak. Taaliyan goonj uthi hain.`,
    `Aankhon ko sukoon dene wala shot ${S} ka, chauka! Timing aur jagah dono ekdam sahi theen.`,
    `Chauka, chaar run! ${S} ne mauka dekha aur ball ko khaali jagah mein dhakel diya. Bowler soch mein pad gaya hai.`,
    `CHAUKA! ${S} aaj poori lay mein hain, ball bat se lagte hi seema ki ore daud gayi.`,
    `Chauka! ${S} ne ball ko raasta dikhaya, fielder peeche reh gaya. Ye shot dekh kar maidan jhoom utha hai.`,
    `CHAUKA doston! ${B} ki ek galti aur ${S} ne sazaa de di. Chaar run aur dabav bowler par.`,
    `Kya baat hai ${S} ki! Halke haathon se chauka, jaise ball ko seema tak chhod aaye hon.`,
    `Chauka lag gaya! ${S} ki aankh ball par jami thi, shot ekdam saaf tha. ${B} ko ab kuch naya karna hoga.`,
  ]);
  else if (c.type === 'run' && c.runs === 6) line = pickFresh('chhakka', [
    `CHHAKKA! ${S} ne lamba chhakka jada, ball hawa mein aur seedha boundary ke paar!`,
    `Kya shot hai! ${S} ne ${B} ko chhakka maara, darshak khade ho gaye hain!`,
    `CHHAKKA! ${S} ki taakat ka pradarshan, ball bahut door gayi hai.`,
    `Uda diya! ${S} ne chhakka lagaya, bowler ${B} hairan pareshan hai.`,
    `Chhakka lag gaya doston! ${S} ne ball ko aasmaan ki sair kara di, fielder sirf upar dekhta reh gaya.`,
    `Kya zor hai ${S} ke bat mein! Ball seema ke bahut bahar, chhakka aur chhah run pakke.`,
    `CHHAKKA! ${B} ne ball daali aur ${S} ne use darshakon ke beech bhej diya. Mahaul garam ho gaya hai.`,
    `Lamba, bahut lamba chhakka ${S} ka! Ye shot aaj ke match ki sabse badi baaton mein gina jayega.`,
    `Chhakka, chhah run! ${S} ne bina dare bada shot khela aur ball boundary ke paar ja giri. Captain ko field badalna hoga.`,
    `CHHAKKA! ${S} ka bat ghuma aur ball hawa se baatein karti hui seema paar. Kya nazara tha doston!`,
    `Chhakka! ${S} ne ball ko seema ke bahut bahar bheja. Ye taakat bhi hai aur timing bhi.`,
    `CHHAKKA doston! ${B} ki ball aur ${S} ka jawab aasmaan mein. Darshak khade hokar taaliyan baja rahe hain.`,
    `Kya lamba chhakka hai ${S} ka! Ball dikhi hi nahi, seedha bahar. Bowler ke chehre par hairaani hai.`,
    `Chhakka, chhah run! ${S} ne maidan ke sabse lambe hisse ki ore ball bheji. Kya shot tha ye!`,
  ]);
  else if (c.type === 'wicket') {
    const O = plainName(c.outId || c.strikerId), F = c.fielderId ? plainName(c.fielderId) : '';
    // Out hue khiladi ke apne run bolo — run-out mein non-striker out ho to
    // striker ke number uske naam par mat lagao
    const outRuns = c.outRuns ?? (inn.batting[c.outId || c.strikerId] || {}).runs ?? bat.runs;
    const how = c.kind === 'bowled' ? `${B} ne unhe bowled kar diya`
      : c.kind === 'caught' ? (F ? `${F} ne catch pakda, bowler ${B}` : `${B} ki ball par catch out hue`)
      : c.kind === 'stumped' ? (F ? `keeper ${F} ne stump kiya, bowler ${B}` : `${B} ki ball par stump out hue`)
      : c.kind === 'lbw' ? `${B} ki ball par LBW out hue`
      : c.kind === 'hitwicket' ? `hit wicket out hue`
      : c.kind === 'runout' ? (F ? `${F} ki shandaar fielding se run out hue` : 'run out ka shikaar bane')
      : `${B} ne ye badi safalta dilayi`;
    line = pickFresh('wicket', [
      `WICKET! ${O} out ho gaye! ${how}. Match mein naya mod aa gaya hai.`,
      `OUT! ${O} ko pavilion lautna hoga, ${how}. ${B} ki team mein khushi ki lehar hai.`,
      `WICKET! Bada wicket gira! ${O} ${outRuns} run bana kar out hue, ${how}. Ab naye batsman par zimmedari hogi.`,
      `WICKET mil gaya doston! ${O} ki paari khatam, ${how}. Bowling team ka hausla badh gaya hai.`,
      `WICKET! ${O} out! ${how}. ${outRuns} run par unki paari ruki, ab crease par naya chehra aayega.`,
      `OUT ho gaye ${O}! ${how}. Ek pal mein match ka mahaul badal gaya hai.`,
      `WICKET! ${how}, aur ${O} ko maidan chhodna hoga. Ye woh pal hai jahan se match palat sakta hai.`,
      `WICKET! ${O} ki paari par viraam laga, ${how}. ${B} aur unki team jashn mana rahi hai.`,
    ]);
    if (c.runs > 0) line += ` Out hone se pehle is ball par ${c.runs} run bane the.`;
  }
  else if (c.type === 'run' && c.runs === 0) line = pickFresh('dot', [
    `Dot ball. ${B} ki achhi gend, ${S} ne roka. Dabav badh raha hai.`,
    `${B} ne ${S} ko baandh kar rakha hai, koi run nahi. Bowler ki jeet is ball par.`,
    `Koi run nahi. ${S} savdhaani se khel rahe hain, ${B} line par atke hue hain.`,
    `Dot ball! ${S} shot khelne ki koshish mein the, lekin ${B} ne mauka nahi diya.`,
    `Ek aur dot ball. ${B} ki kasawat dekhne layak hai, ${S} ko run ka raasta nahi mil raha.`,
    `Ball roki ${S} ne, run koi nahi. Bowler ${B} muskurate hue wapas ja rahe hain.`,
    `Dot ball doston. ${S} ne izzat di is ball ko, ${B} ne sahi jagah par ball daali thi.`,
    `Koi run nahi bana. ${B} ki line-length ekdam sahi hai, batsman par dabav saaf hai.`,
    `${S} ne defend kiya, dot ball. Yahi woh pal hai jahan sabr ki pariksha hoti hai.`,
    `Dot ball! ${B} ne ${S} ko khulne nahi diya. Agli ball par batsman kuch karne ki koshish karega.`,
    `Koi run nahi. ${B} ne ball sahi jagah rakhi, ${S} ko sirf rokna pada.`,
    `Dot ball doston. Batsman raasta dhoondh raha hai, bowler raasta band kiye khada hai.`,
    `${S} ne ball ko izzat di, run koi nahi. ${B} ki ye kasawat hi unki pehchaan hai.`,
    `Ek aur dot ball. Scoreboard ruka hai aur dabav batsman ke kandhon par badh raha hai.`,
  ]);
  else if (c.type === 'wide') line = c.teamRuns === 0 ? pickFresh('wide0', [
    `Wide ball! ${B} line se bhatke, lekin is match ke niyam se wide ka run nahi mila. Bowler ko disha sudharni hogi.`,
    `Wide! Keeper ke paas se nikli ball, run koi nahi juda. ${B} ko line par dhyaan dena hoga.`,
    `Wide de di gayi hai doston, ${B} ki ball seema rekha se bahar gayi, lekin niyam se run nahi mila.`,
  ]) : c.runs > 0 ? pickFresh('wide-run', [
    `Wide ball! ${B} line se bhatke, bhaag kar ${c.runs} run aur bane, kul ${c.teamRuns} run mile. Bowler ko disha sudharni hogi.`,
    `Wide! Keeper ke paas se nikli ball, daud kar kul ${c.teamRuns} run jud gaye. ${B} par dabav hai.`,
    `Wide par daud lag gayi doston, kul ${c.teamRuns} run jud gaye. Fielding team ko chaukanna rehna hoga.`,
  ]) : pickFresh('wide1', [
    `Wide ball! ${B} line se bhatke, ${c.teamRuns} run muft mein mila. Bowler ko disha sudharni hogi.`,
    `Wide! Keeper ke paas se nikli ball, ${c.teamRuns} run jud gaya. ${B} par dabav hai.`,
    `Wide de di gayi hai, ${c.teamRuns} run bina bat lage jud gaya. ${B} ko line pakadni hogi.`,
  ]);
  else if (c.type === 'noball') {
    // Free Hit sirf tab bolo jab match ke niyam mein Free Hit hai
    const fh = m.config.rules && m.config.rules.freeHit;
    const fhLine = fh ? ' Agli ball Free Hit hogi!' : '';
    line = c.runs >= 4 ? pickFresh('noball-boundary', [
      `No Ball aur ${c.runs === 6 ? 'CHHAKKA' : 'CHAUKA'}! ${S} ne ${c.runs === 6 ? 'chhakka' : 'chauka'} maara, kul ${c.teamRuns} run bane.${fhLine}`,
      `No Ball par ${S} ka ${c.runs === 6 ? 'CHHAKKA' : 'CHAUKA'}! ${c.teamRuns} run ek ball mein bane.${fh ? ' Ab Free Hit ka mauka milega.' : ''}`,
      `No Ball ka poora fayda uthaya ${S} ne, ${c.runs === 6 ? 'chhakka' : 'chauka'} jada aur kul ${c.teamRuns} run bane.${fhLine}`,
    ]) : c.runs > 0 ? pickFresh('noball-run', [
      `No Ball! ${S} ne bat se ${c.runs} run liya, kul ${c.teamRuns} run bane.${fhLine}`,
      `No Ball de di gayi hai, ${S} ne ${c.runs} run daud kar liya, kul ${c.teamRuns} run.${fh ? ' Free Hit par batsman bina dare shot khel sakta hai.' : ''}`,
      `No Ball par ${c.runs} run aur bane, kul ${c.teamRuns} run jud gaye.${fhLine}`,
    ]) : pickFresh('noball0', [
      `No Ball! ${B} ka pair crease se aage nikla.${fh ? ` Agli ball Free Hit hogi, ${S} ke paas bada shot khelne ka sunahra mauka hai.` : ' Bowler ko pair par dhyaan dena hoga.'}`,
      `No Ball de di gayi hai, kul ${c.teamRuns} run bane.${fh ? ' Free Hit par batsman bina dare shot khel sakta hai.' : ''}`,
      `No Ball doston, ${B} ne crease ki rekha paar ki.${fh ? ' Ab Free Hit par nazar rahegi sabki.' : ' Aisi galti mehngi pad sakti hai.'}`,
    ]);
  }
  else if (c.type === 'bye' || c.type === 'legbye') line = pickFresh('bye', [
    `${c.type === 'bye' ? 'Bye' : 'Leg Bye'} ke ${c.runs} run. Ball keeper ke paas se nikli, batsman ne daud kar run poora kiya.`,
    `${c.runs} ${c.type === 'bye' ? 'Bye' : 'Leg Bye'} run mile. Fielding team ko chaukanna rehna hoga, ye chhote run match mein bade saabit hote hain.`,
    `${c.type === 'bye' ? 'Bye' : 'Leg Bye'} ke ${c.runs} run jud gaye doston. Bina bat lage run banna bowling team ko khalta hai.`,
  ]);
  else if (c.type === 'run') line = pickFresh('run', [
    // Over ki aakhri ball par chhor bhi badalta hai, isliye strike ka hisaab dono se lagao
    `${S} ne ${c.runs} run liya. Score aage badh raha hai, strike ${(c.runs % 2 === 1) !== !!c.overEnd ? 'badal gayi hai' : 'wahi rahegi'}.`,
    `Achhi daud dono batsman ke beech, ${c.runs} run poora. ${S} ab ${bat.runs} run par pahunch gaye hain.`,
    `${B} ki ball par ${S} ne gap mein khela, ${c.runs} run mile. Partnership mazboot ho rahi hai.`,
    `${c.runs} run liye ${S} ne, samajhdari se khel rahe hain. Scoreboard chalta rehna chahiye, yahi achhi batting hai.`,
    `Gap mein dhakela ${S} ne, ${c.runs} run aaram se poore. Fielding team par dabav bana hua hai.`,
    `${S} ne ${c.runs} run daud kar liye, ab woh ${bat.runs} run par hain. Paari aaram se aage badh rahi hai.`,
    `Achha placement ${S} ka, ${c.runs} run mile. ${B} ko field mein badlaav sochna hoga.`,
    `${c.runs} run jud gaye. Dono batsman ke beech taal-mel dekhne layak hai, daud mein koi hichak nahi.`,
    `${S} ne naram haathon se khela, ${c.runs} run aaram se ban gaya. Yahi samajhdari paari banati hai.`,
    `Daud lag gayi, ${c.runs} run poora. ${S} strike par nazar rakhe hue hain, khel unke hisaab se chal raha hai.`,
    `${c.runs} run aur jud gaye doston. Chhote-chhote run hi bade score ki neev rakhte hain.`,
    `Gap dhoondha ${S} ne, ${c.runs} run mile. ${B} field sajane mein lage hain, lekin run ruk nahi rahe.`,
  ]);
  else line = (c.text || '').replace(/BLCS-[A-Z0-9]+/g, id => plainName(id));
  // Khaas haalat / milestone / over khatam — sabse badi baat pehle bolo
  const history = (m.state.commentary || []).slice(0, Math.max(0, idx));
  const bowlerBalls = history.map(commKind).filter(x => x.bowlerId === c.bowlerId);
  const hatTrickChanceWas = bowlerBalls.length >= 2 &&
    isBowlerWicket(bowlerBalls[bowlerBalls.length - 1]) && isBowlerWicket(bowlerBalls[bowlerBalls.length - 2]);
  const boundaryStreak = isBoundary(c) ? streakBefore(history, x => isBoundary(x)) + 1 : 0;
  const dotStreak = isDot(c) ? streakBefore(history, x => isDot(x)) + 1 : 0;
  const batRunsBefore = bat.runs - (c.type === 'run' || c.type === 'noball' ? c.runs : 0);
  const ballsLeft = m.config.overs * 6 - c.legalBalls;
  const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
  const shatakPoora = (c.type === 'run' || c.type === 'noball') && bat.runs >= 100 && batRunsBefore < 100;
  const ardhaPoora = (c.type === 'run' || c.type === 'noball') && bat.runs >= 50 && batRunsBefore < 50;
  let tail = '';
  if (hatTrickChanceWas && isBowlerWicket(c))
    tail = pickFresh('tail-hattrick', [
      ` HAT-TRICK! ${B} ne lagatar teen ball par teen wicket le liye! Kya gendbaazi hai, ye pal hamesha yaad rahega!`,
      ` HAT-TRICK ho gayi doston! ${B} ne teen ball mein teen batsman pavilion bhej diye. Maidan mein jashn ka mahaul hai!`,
    ]);
  else if (isBowlerWicket(c) && bowlerBalls.length >= 1 && isBowlerWicket(bowlerBalls[bowlerBalls.length - 1]))
    tail = pickFresh('tail-hattrick-mauka', [
      ` Aur suniye, ${B} ke paas ab HAT-TRICK ka mauka hai! Agli ball par ek aur wicket aur itihaas ban jayega. Poora maidan saans roke khada hai.`,
      ` Dhyaan dijiye doston, ${B} hat-trick ke darwaze par khade hain! Agli ball match ki sabse badi ball ho sakti hai.`,
    ]);
  else if (hatTrickChanceWas)
    tail = pickFresh('tail-hattrick-chooka', [
      ` ${B} ka hat-trick ka mauka chook gaya, lekin dabav ab bhi poora bana hua hai.`,
      ` Hat-trick nahi ho paayi, ${B} thode nirash zaroor honge, lekin unki gendbaazi aaj kamaal ki hai.`,
    ]);
  else if (shatakPoora)
    tail = pickFresh('tail-shatak', [
      ` Aur isi ke saath ${S} ka SHATAK poora! Kya paari kheli hai is khiladi ne!`,
      ` Sau run poore doston! ${S} ne shatak jada hai, maidan taaliyon se goonj utha hai!`,
    ]);
  else if (ardhaPoora)
    tail = pickFresh('tail-ardha', [
      ` Isi ke saath ${S} ka ardhashatak poora ho gaya, ${bat.balls} ball mein. Taaliyon ke haqdaar hain ye.`,
      ` Pachaas run poore! ${S} ne ${bat.balls} ball mein ardhashatak jada hai, paari ab aur badi ho sakti hai.`,
    ]);
  else if (boundaryStreak >= 3)
    tail = pickFresh('tail-boundary3', [
      ` Lagatar ${boundaryStreak} boundary! ${S} poori aag mein hain, bowler ke paas koi jawaab nahi hai. Ye toofani batting hai!`,
      ` ${boundaryStreak} boundary lagatar doston! ${S} ne bowler ki dhajjiyan uda di hain, captain pareshan hai.`,
    ]);
  else if (boundaryStreak === 2)
    tail = pickFresh('tail-boundary2', [
      ` Lagatar dusri boundary! ${S} ne lay pakad li hai, ${B} ko kuch naya sochna hoga warna over mehenga padega.`,
      ` Dusri boundary lagatar! ${S} ka bat bol raha hai, ${B} par dabav har ball ke saath badh raha hai.`,
    ]);
  else if (dotStreak >= 4)
    tail = pickFresh('tail-dot4', [
      ` Lagatar ${dotStreak} dot ball! Dabav charam par hai, batsman ko ab bada shot khelna hi hoga, aur wahi galti ka mauka hai.`,
      ` ${dotStreak} ball se koi run nahi doston! Bowler ne kas rakha hai, batsman ki saansein phool rahi hongi.`,
    ]);
  else if (dotStreak === 3)
    tail = pickFresh('tail-dot3', [
      ` Lagatar teesri dot ball. ${B} ne kas kar rakha hai, ${S} par dabav saaf dikhai de raha hai.`,
      ` Teesri dot ball lagatar! Run rate ruk gaya hai, ${S} ko raasta nikaalna hoga.`,
    ]);
  else if (bat.runs >= 90 && bat.runs < 100 && c.type !== 'wicket')
    tail = pickFresh('tail-100paas', [
      ` ${S} shatak se sirf ${100 - bat.runs} run door hain! Poora maidan unke sau run ka intezaar kar raha hai.`,
      ` Sau run paas hai doston, ${S} ko sirf ${100 - bat.runs} run aur chahiye. Har ball par dil dhadak raha hai.`,
    ]);
  else if (bat.runs >= 40 && bat.runs < 50 && c.type !== 'wicket')
    tail = pickFresh('tail-50paas', [
      ` ${S} ardhashatak ke bahut paas hain, sirf ${50 - bat.runs} run aur chahiye. Samajhdari se khelein to paari badi hogi.`,
      ` Pachaas run nazdeek hai, ${S} ko ${50 - bat.runs} run aur chahiye. Ye paari team ke liye sone jaisi hai.`,
    ]);
  else if (bw.wickets === 4)
    tail = ` ${B} chaar wicket le chuke hain, paanch wicket ke haul se sirf ek kadam door hain!`;
  else if (bw.wickets === 2 && c.type === 'wicket')
    tail = ` ${B} ke do wicket ho gaye, teesra wicket unhe match ka hero bana sakta hai.`;
  else if ((c.partnershipRuns || 0) >= 100)
    tail = pickFresh('tail-partnership100', [
      ` Aur ye partnership sau run ke paar pahunch gayi hai! Dono batsman ne match ko apni mutthi mein kar liya hai, kya jodi jami hai!`,
      ` Sau run ki partnership doston! Ye jodi aaj todna mushkil lag raha hai.`,
    ]);
  else if ((c.partnershipRuns || 0) >= 50 && idx % 2 === 1)
    tail = pickFresh('tail-partnership50', [
      ` Dono ke beech ${c.partnershipRuns} run ki mazboot partnership ho chuki hai. Bowling team ko ye jodi todni hi hogi.`,
      ` Partnership ${c.partnershipRuns} run ki ho gayi hai. Captain ko naya bowler ya nayi chaal sochni hogi.`,
    ]);
  // Milestone ke paas wali baat dabne mat do — boundary/dot ki charcha ke saath
  // 50/100 ke paas hona bhi bolo, dono baatein asal score se hain
  if (c.type !== 'wicket' && !/ardhashatak|shatak/i.test(tail)) {
    if (bat.runs >= 90 && bat.runs < 100)
      tail += ` ${S} shatak se sirf ${100 - bat.runs} run door hain!`;
    else if (bat.runs >= 40 && bat.runs < 50)
      tail += ` ${S} ardhashatak ke paas hain, sirf ${50 - bat.runs} run aur chahiye.`;
  }
  line += tail;
  // Shayari sahi pal par — bade pal par pakki, aam boundary/wicket par
  // kabhi-kabhi, aur beech mein gap ke saath taaki khaas lage
  if (hatTrickChanceWas && isBowlerWicket(c)) line += shayariLine('hattrick', idx, true);
  else if (shatakPoora || ardhaPoora) line += shayariLine('milestone', idx, true);
  else if (need !== null && need > 0 && need <= 6 && ballsLeft > 0 && ballsLeft <= 12)
    line += shayariLine('jeetPaas', idx, false);
  else if (boundaryStreak >= 2 && c.runs === 6) line += shayariLine('chhakka', idx, false);
  else if (boundaryStreak >= 2 && c.runs === 4) line += shayariLine('chauka', idx, false);
  else if (c.type === 'run' && c.runs === 6 && Math.random() < 0.35) line += shayariLine('chhakka', idx, false);
  else if (c.type === 'run' && c.runs === 4 && Math.random() < 0.3) line += shayariLine('chauka', idx, false);
  else if (c.type === 'wicket' && Math.random() < 0.35) line += shayariLine('wicket', idx, false);
  if (c.overEnd && c.overRuns !== null && c.overRuns !== undefined)
    line += pickFresh('over-end', [
      ` Over khatam, is over mein ${c.overRuns} run bane.`,
      ` Over poora hua doston, is over se ${c.overRuns} run aaye.`,
      ` Over ki aakhri ball ho gayi, is over mein kul ${c.overRuns} run bane.`,
    ]);
  // Score ki poori tasveer ab har ball par nahi boli jati — director
  // (ballSpeechSegments) tay karta hai kab score bolna hai, kab sirf ball
  // ki charcha, kab khiladi/pitch/shayari. Sunne wale ko score ka pata
  // sahi pal par milta rahega, har baar dohra kar bore nahi karega.
  return line;
}
// ---------- Commentary director ----------
// Har ball par ek hi pattern nahi chalega. Director tay karta hai is ball
// par kya bolna hai: kabhi sirf ball ki charcha, kabhi khiladi ki baat,
// kabhi bowler, kabhi partnership, kabhi pichhli ball se jod, kabhi pitch,
// kabhi shayari — aur score ki tasveer sahi pal par (over khatam, wicket,
// milestone, chase ka romanch, ya kuch ball se score na bola gaya ho).
// Number hamesha is ball ke asal record se aate hain.
function scorePictureLine(m, c, style) {
  const inn = m.state.innings[c.innings] || m.state.innings[m.state.current];
  const S = plainName(c.strikerId), B = plainName(c.bowlerId);
  const batRuns = c.strikerRuns ?? (inn.batting[c.strikerId] || {}).runs ?? 0;
  const bwRuns = c.bowlerRuns ?? (inn.bowling[c.bowlerId] || {}).runs ?? 0;
  const bwWkts = c.bowlerWickets ?? (inn.bowling[c.bowlerId] || {}).wickets ?? 0;
  const bowlerOvers = overs(c.bowlerBalls ?? (inn.bowling[c.bowlerId] || {}).balls ?? 0);
  const ballsLeft = m.config.overs * 6 - c.legalBalls;
  const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
  const inningsOver = c.legalBalls >= m.config.overs * 6
    || c.wicketsDown >= m.config.playersPerTeam - 1 || (need !== null && need <= 0);
  const partnerId = c.partnerId || null;
  const P = partnerId ? plainName(partnerId) : '';
  const partnerRuns = c.partnerRuns ?? (partnerId ? (inn.batting[partnerId] || {}).runs : null);
  let line = '';
  if (style === 'short') {
    line = pickFresh('score-short', [
      `Score ${c.teamScore} run, ${c.wicketsDown} wicket par hai.`,
      `Scoreboard par ${c.teamScore} run, ${c.wicketsDown} wicket.`,
      `${c.teamScore} run ban gaye hain, ${c.wicketsDown} wicket gire hain, ${overs(c.legalBalls)} over ho gaye hain.`,
      `Haalat ye hai, ${c.teamScore} run ban gaye hain, ${c.wicketsDown} wicket gire hain.`,
      `${overs(c.legalBalls)} over ke baad score ${c.teamScore} run, ${c.wicketsDown} wicket par hai.`,
    ]);
  } else {
    line = pickFresh('score-full', [
      `Score ab ${c.teamScore} run, ${c.wicketsDown} wicket par, ${overs(c.legalBalls)} over mein.`,
      `Poori tasveer ye hai doston, score ${c.teamScore} run, ${c.wicketsDown} wicket gir chuke hain, ${overs(c.legalBalls)} over ho gaye hain.`,
      `Scoreboard bol raha hai, ${c.teamScore} run, ${c.wicketsDown} wicket, ${overs(c.legalBalls)} over.`,
    ]);
    if (c.type === 'wicket') {
      const outIsStriker = (c.outId || c.strikerId) === c.strikerId;
      const survivorName = outIsStriker ? P : S;
      const survivorRuns = outIsStriker ? partnerRuns : batRuns;
      if (!inningsOver && survivorName)
        line += ` ${survivorName} ${survivorRuns} run par crease par hain, naya batsman aayega.`;
    } else if (P && partnerRuns !== null && partnerRuns !== undefined && style === 'full') {
      line += pickFresh('score-crease', [
        ` ${S} ${batRuns} run par hain, dusre chhor par ${P} ${partnerRuns} run par.`,
        ` Crease par ${S} ${batRuns} run bana chuke hain, saathi ${P} ${partnerRuns} run par hain.`,
      ]);
    }
    if (style === 'full' && Math.random() < 0.6)
      line += c.overEnd && !inningsOver
        ? ` Pichhla over ${B} ne dala, unke figures hain ${bowlerOvers} over mein ${bwRuns} run dekar ${bwWkts} wicket, ab naya bowler aayega.`
        : ` Gendbaazi ${B} kar rahe hain, ${bowlerOvers} over mein ${bwRuns} run dekar ${bwWkts} wicket liye hain.`;
  }
  if (need !== null && need > 0 && ballsLeft > 0)
    line += ballsLeft <= 6
      ? ` Aakhri over chal raha hai! Jeet ke liye ${need} run chahiye, ${ballsLeft} ball baaki hain. Har ball par dil ki dhadkan badh rahi hai!`
      : pickFresh('score-need', [
        ` Jeet ke liye ${need} run chahiye, ${ballsLeft} ball baaki hain.`,
        ` Target se ${need} run door hai team, haath mein ${ballsLeft} ball hain.`,
        ` ${ballsLeft} ball mein ${need} run, yahi hai jeet ka hisaab.`,
      ]);
  else if (c.innings === 0 && ballsLeft <= 6 && ballsLeft > 0 && !inningsOver && style !== 'short')
    line += ` Innings ki aakhri ${ballsLeft} ball baaki hain, batsman bade shot ki koshish karega.`;
  return line;
}
// Ball ke alawa kisi ek topic par chhoti charcha — focus ghumta rehta hai
function focusLine(m, c, idx, focus) {
  const inn = m.state.innings[c.innings] || m.state.innings[m.state.current];
  const S = plainName(c.strikerId), B = plainName(c.bowlerId);
  const batRuns = c.strikerRuns ?? (inn.batting[c.strikerId] || {}).runs ?? 0;
  const batBalls = c.strikerBalls ?? (inn.batting[c.strikerId] || {}).balls ?? 0;
  const bwRuns = c.bowlerRuns ?? (inn.bowling[c.bowlerId] || {}).runs ?? 0;
  const bwWkts = c.bowlerWickets ?? (inn.bowling[c.bowlerId] || {}).wickets ?? 0;
  const bowlerOvers = overs(c.bowlerBalls ?? (inn.bowling[c.bowlerId] || {}).balls ?? 0);
  const history = (m.state.commentary || []).slice(0, Math.max(0, idx)).map(commKind);
  const prev = history[history.length - 1];
  const rr = c.legalBalls ? (c.teamScore / (c.legalBalls / 6)).toFixed(1) : '0.0';
  if (focus === 'batsman') return pickFresh('focus-batsman', [
    `${S} ki paari ${batRuns} run tak pahunch gayi hai, ${batBalls} ball mein. Unke khel mein aaj thahraav bhi hai aur shot bhi.`,
    `${S} crease par jamte ja rahe hain, ${batRuns} run bana chuke hain. Ye paari team ke liye sone jaisi hai.`,
    `Batsman ki baat karein to ${S} ${batRuns} run par hain, ${batBalls} ball kheli hain. Nazar unki ball par jami hui hai.`,
    `${S} ka andaaz dekhiye, bina jaldbazi kiye ${batRuns} run bana liye hain. Yahi asal batting hai.`,
  ]);
  if (focus === 'bowler') return pickFresh('focus-bowler', [
    `${B} ke figures hain ${bowlerOvers} over mein ${bwRuns} run, ${bwWkts} wicket. ${bwWkts >= 2 ? 'Aaj ye bowler poori lay mein hai.' : 'Ek wicket aur mil jaye to unka hausla aasmaan chhooyega.'}`,
    `Bowler ${B} par nazar rakhiye, ${bwWkts} wicket le chuke hain, ${bwRuns} run diye hain. Har ball par woh kuch naya soch rahe hain.`,
    `${B} ki gendbaazi mein kasawat hai, ${bowlerOvers} over mein sirf ${bwRuns} run diye hain. Batsman ko har run ke liye mehnat karni pad rahi hai.`,
  ]);
  if (focus === 'partnership') {
    if ((c.partnershipRuns || 0) >= 20) return pickFresh('focus-partnership', [
      `Dono ke beech ${c.partnershipRuns} run ki partnership jam chuki hai. Ye jodi match ka rukh badal sakti hai.`,
      `Partnership ${c.partnershipRuns} run ki ho gayi hai doston. Bowling team ko ye jodi todni hi hogi.`,
      `${c.partnershipRuns} run ki saajhedaari, dono batsman ek dusre ko achhe se samajh rahe hain.`,
    ]);
    return pickFresh('focus-jodi', [
      `Nayi jodi crease par hai, yahan ek achhi partnership match bana sakti hai.`,
      `Dono batsman ko ab jodi jamani hogi, wicket bachana is samay sabse badi baat hai.`,
    ]);
  }
  if (focus === 'prevball' && prev) {
    if (isDot(prev) && (c.type === 'run' && c.runs > 0)) return pickFresh('focus-prev-dot', [
      `Pichhli ball par dabav tha, is baar ${S} ne raasta nikaal liya. Yahi samajhdari hai.`,
      `Dot ball ke baad run aaya, batsman ne dabav ko hara diya hai.`,
    ]);
    if (isBoundary(prev) && isDot(c)) return pickFresh('focus-prev-boundary', [
      `Boundary ke baad bowler ki wapsi, ${B} ne kas kar ball daali.`,
      `Pichhli ball par boundary lagi thi, is baar ${B} ne jawab diya. Yahi cricket hai.`,
    ]);
    if (prev.type === 'wicket') return pickFresh('focus-prev-wicket', [
      `Wicket ke baad sambhal kar khelna hi samajhdari hai, team wahi kar rahi hai.`,
      `Wicket girne ke baad paari ko sambhalna sabse badi pariksha hoti hai.`,
    ]);
    if (prev.type === 'wide' || prev.type === 'noball') return pickFresh('focus-prev-extra', [
      `Extra ball ke baad bowler ko line pakadni hogi, warna dabav badhta jayega.`,
      `Pichhli galti ke baad ${B} par sabki nazar hai, ek aur galti mehngi padegi.`,
    ]);
    return pickFresh('focus-prev-aam', [
      `Ball dar ball khel aage badh raha hai, har ball apni kahani keh rahi hai.`,
      `Match apni raftaar se chal raha hai, dono team mauke ki talaash mein hain.`,
    ]);
  }
  if (focus === 'pitch') {
    const bounds = history.concat([commKind(c)]).filter(x => isBoundary(x)).length;
    if (c.legalBalls >= 12 && Number(rr) >= 9) return pickFresh('focus-pitch-bat', [
      `Pitch batting ke paksh mein lag rahi hai, run rate ${rr} ka hai aur ab tak ${bounds} boundary lag chuki hain.`,
      `Pitch par ball bat par khoob aa rahi hai, ${bounds} boundary is baat ka saboot hain. Bowleron ke liye pariksha ki ghadi hai.`,
    ]);
    if (c.legalBalls >= 12 && (Number(rr) <= 6 || c.wicketsDown >= 3)) return pickFresh('focus-pitch-bowl', [
      `Pitch par bowleron ko madad mil rahi hai, run banana aasaan nahi hai. Sabr hi sabse bada hathiyaar hai yahan.`,
      `Pitch thodi do-raah wali lag rahi hai, ball ruk kar aa rahi hai. Hawa mein shot khelna khatarnaak ho sakta hai.`,
    ]);
    return pickFresh('focus-pitch-barabar', [
      `Pitch abhi barabar ka khel dikha rahi hai, jo dabav mein shaant raha wahi aage niklega.`,
      `Pitch ka mizaaj abhi saaf nahi hua hai doston, agle kuch over tasveer saaf kar denge.`,
      `Field ki sajawat dekhiye, captain har gap band karne ki koshish mein hai.`,
    ]);
  }
  if (focus === 'situation') {
    const ballsLeft = m.config.overs * 6 - c.legalBalls;
    const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
    if (need !== null && need > 0) return pickFresh('focus-chase', [
      `Jeet ka hisaab ye hai, ${need} run chahiye aur ${ballsLeft} ball haath mein hain. Har dot ball dabav badhayegi.`,
      `Target se ${need} run door, ${ballsLeft} ball baaki. Ek bada over aur match mutthi mein aa sakta hai.`,
    ]);
    return pickFresh('focus-situation', [
      `Run rate ${rr} chal raha hai, ${ballsLeft} ball baaki hain. Aakhri overon mein raftaar badhi to score bada ho sakta hai.`,
      `Match ki surat-e-haal ye hai, run rate ${rr} ka hai. Ek badi partnership ya do bade over, khel badal sakta hai.`,
      `Dono team barabari par khadi hain, agle kuch over match ki disha tay karenge.`,
    ]);
  }
  if (focus === 'shayari') return shayariLine('aam', idx, false).trim()
    || pickFresh('focus-mahaul', [
      `Maidan ka mahaul dekhne layak hai doston, har ball par taaliyan goonj rahi hain.`,
      `Darshakon ka josh badhta ja raha hai, yehi local cricket ki asal shaan hai.`,
    ]);
  return '';
}

// Dusre commentator ki expert raay — hamesha usi ball aur taaza score par.
// Mukhya commentator pehle ball ki khabar aur radio tasveer deta hai, phir
// dusra usi haalat par analysis karke discussion ko aage badhata hai.
function expertBallLine(m, c, idx, mainWho) {
  const inn = m.state.innings[c.innings] || m.state.innings[m.state.current];
  const S = plainName(c.strikerId), B = plainName(c.bowlerId);
  const batRuns = c.strikerRuns ?? (inn.batting[c.strikerId] || {}).runs ?? 0;
  const bowlerRuns = c.bowlerRuns ?? (inn.bowling[c.bowlerId] || {}).runs ?? 0;
  const bowlerWickets = c.bowlerWickets ?? (inn.bowling[c.bowlerId] || {}).wickets ?? 0;
  const ballsLeft = m.config.overs * 6 - c.legalBalls;
  const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
  const rr = c.legalBalls ? (c.teamScore / (c.legalBalls / 6)).toFixed(1) : '0.0';
  const main = COMMENTATORS[mainWho].short;
  let line = '';
  if ((c.type === 'run' || c.type === 'noball') && c.runs === 6) line = pickFresh('expert-chhakka', [
    `${main}, ye sirf chhakka nahi tha, ye bowler par seedha hamla tha. ${B} ko ab line badalni hogi, warna ye over bahut mehenga padega.`,
    `Bilkul ${main}, is chhakka shot mein ${S} ne ball ki lambai pehle hi padh li thi. Pitch par shot khelna aasaan lag raha hai, captain ko boundary par suraksha badhani hogi.`,
    `${main}, is chhakka shot se mahaul badal gaya hai. ${B} ke figures ab ${bowlerRuns} run aur ${bowlerWickets} wicket hain, agali ball par dabav unhi par hoga.`,
  ]);
  else if ((c.type === 'run' || c.type === 'noball') && c.runs === 4) line = pickFresh('expert-chauka', [
    `${main}, timing aur placement dono kamaal ke the. Ye chauka batata hai ki pitch batting ke paksh mein hai aur ${S} poori lay mein hain.`,
    `Sahi kaha ${main}, ye chauka hai. ${B} ne thodi si jagah di aur ${S} ne turant sazaa di. Field mein badlaav ki zaroorat saaf dikh rahi hai.`,
    `${main}, ye chauka sirf chaar run nahi hai, ye bowler ke hausle par chot hai. Run rate ${rr} chal raha hai, captain ko field sajana hoga.`,
  ]);
  else if (c.type === 'wicket') {
    const O = plainName(c.outId || c.strikerId);
    line = pickFresh('expert-wicket', [
      `${main}, ye wicket match ka mod ho sakta hai. Naye batsman ko pitch samajhne ka samay chahiye hoga, yahi bowler ke liye mauka hai.`,
      `Bilkul ${main}, ${B} ne sahi samay par safalta dilayi. Unke ${bowlerWickets} wicket ho gaye hain. Ab batting team ko partnership banana hi hoga.`,
      `${main}, yahi woh pal hai jahan match palat sakta hai. Ek aur wicket gira to dabav dugna ho jayega, isliye agle kuch over bahut ahem hain.`,
    ]);
  }
  else if (c.type === 'run' && c.runs === 0) line = pickFresh('expert-dot', [
    `${main}, dot ball ka matlab hai dabav badha. Run rate ${rr} hai, ${S} ko strike ghumane ka raasta dhoondhna hoga, warna bada shot khelne ki majboori galti kara sakti hai.`,
    `Sahi baat ${main}. ${B} ne sahi jagah ball daali. Pitch par sabr hi sabse bada hathiyaar hai, ek galat shot aur wicket ja sakta hai.`,
    `${main}, bowler is samay haavi hai. Har dot ball batting team par bojh badha rahi hai, bada shot khelne ki majboori galti kara sakti hai.`,
  ]);
  else if (c.type === 'wide' || c.type === 'noball') line = pickFresh('expert-extra', [
    `${main}, extra run hamesha mehenga padta hai. ${B} ko apni line aur pair dono par kaabu paana hoga, warna batsman iska poora fayda uthayega.`,
    `Bilkul ${main}, aisi galti match mein bhaari pad sakti hai. Bowler ko shaant reh kar agli ball sahi jagah daalni hogi.`,
    `${main}, discipline yahan sabse badi baat hai. Ek extra ball matlab batsman ko ek aur mauka, aur is pitch par mauka mehenga padta hai.`,
  ]);
  else if (c.type === 'bye' || c.type === 'legbye') line = pickFresh('expert-bye', [
    `${main}, ye chhote run aakhir mein bade saabit hote hain. Fielding team ko keeper aur fielder dono ko chaukanna rehna hoga.`,
    `Sahi kaha ${main}. Bina bat lage run banna bowling team ko khalta hai, har run ki keemat hai is match mein.`,
  ]);
  else line = pickFresh('expert-run', [
    `${main}, strike ghumana is samay samajhdari hai. ${S} ${batRuns} run par hain, partnership ${c.partnershipRuns || 0} run ki ho chuki hai. Yahi jodi match ko aage le ja sakti hai.`,
    `Bilkul ${main}, scoreboard chalta rehna chahiye. Run rate ${rr} hai, aur dono batsman ke beech taal-mel achha dikh raha hai.`,
    `${main}, ye chhote run hi bade score ki neev hote hain. ${B} ko wicket ki talaash hai, lekin batsman abhi shaant khel rahe hain.`,
  ]);
  if (need !== null && need > 0 && ballsLeft > 0 && ballsLeft <= 18)
    line += ` Jeet ke liye ${need} run chahiye aur ${ballsLeft} ball baaki hain, isliye har ball ab final jaisi hai.`;
  // Nafees ka andaaz: kabhi-kabhi muhavara, bade commentator wali shaan ke
  // saath — har baar nahi, sahi pal par, taaki khaas lage
  const expertWho = 1 - mainWho;
  if (expertWho === 1 && Math.random() < 0.4)
    line += ' ' + pickFresh('nafees-muhavara', NAFEES_MUHAVARE);
  return line;
}
// Score prediction — score dalte hi, usi pehli line ke saath, chhoti si
// prediction turant bole. Number hamesha is ball ke asal record se:
// pehli innings mein run rate + bache over + wicket dekh kar andaaz score,
// dusri innings mein jeet ke liye chahiye run, bachi ball aur chahiye
// raftaar. Line chhoti hai taaki awaaz jaldi bane aur baat jald shuru ho.
function predictionLine(m, c) {
  const totalBalls = m.config.overs * 6;
  const ballsLeft = totalBalls - c.legalBalls;
  const wicketsLeft = Math.max(0, m.config.playersPerTeam - 1 - c.wicketsDown);
  if (ballsLeft <= 0 || wicketsLeft <= 0) return '';
  if (c.innings === 1 && m.state.target) {
    const need = m.state.target - c.teamScore;
    if (need <= 0) return '';
    const rrr = (need / (ballsLeft / 6)).toFixed(1);
    const haal = Number(rrr) <= 6 ? 'batting team aage hai'
      : Number(rrr) <= 9 ? 'match barabari par hai'
      : Number(rrr) <= 12 ? 'dabav batting team par hai'
      : 'jeet mushkil lag rahi hai';
    return pickFresh('prediction-chase', [
      `Prediction: ${need} run, ${ballsLeft} ball. Chahiye ${rrr} ki raftaar, ${haal}.`,
      `Jeet ka hisaab turant suniye, ${need} run chahiye, ${ballsLeft} ball bachi hain. Raftaar ${rrr} ki chahiye, ${haal}.`,
      `Prediction ye hai, ${ballsLeft} ball mein ${need} run. ${rrr} ki raftaar chahiye, is waqt ${haal}.`,
      `Score ${c.teamScore} run, ${c.wicketsDown} wicket. Prediction: ${need} run aur chahiye, ${ballsLeft} ball mein, ${haal}.`,
    ]);
  }
  if (!c.legalBalls) return '';
  const rr = c.teamScore / (c.legalBalls / 6);
  // Wicket zyada gire hon to aage ki raftaar thodi kam rakho, aakhri overon
  // mein wicket bache hon to raftaar thodi badh sakti hai — andaaz asal
  // haalat ke hisaab se, badha-chadha kar nahi
  const wicketFactor = 0.75 + 0.25 * (wicketsLeft / Math.max(1, m.config.playersPerTeam - 1));
  const lateBoost = ballsLeft <= 18 && wicketsLeft >= 4 ? 1.12 : 1;
  const projected = Math.max(c.teamScore,
    Math.round((c.teamScore + rr * wicketFactor * lateBoost * (ballsLeft / 6)) / 5) * 5);
  return pickFresh('prediction-first', [
    `Prediction: score ${c.teamScore} run, ${c.wicketsDown} wicket. Is raftaar se score ${projected} ke aas-paas ja sakta hai.`,
    `Mera andaaz hai, yahi raftaar rahi to score ${projected} tak pahunch sakta hai. Abhi ${ballsLeft} ball baaki hain.`,
    `Prediction suniye, run rate ${rr.toFixed(1)} hai. Score ${projected} ke aas-paas jaane ka andaaz hai.`,
    `Score ${c.teamScore} run hai. Prediction ye hai ki innings ${projected} ke aas-paas ruk sakti hai, agar wicket bache rahe.`,
  ]);
}
function ballSpeechSegments(m, c, idx) {
  // Director: har ball ka pattern alag. Bade pal (boundary, wicket,
  // milestone) par josh + score + expert charcha; aam ball par kabhi sirf
  // ball ki baat, kabhi khiladi/bowler/partnership/pitch/shayari, score
  // sirf sahi pal par. Har over mein mukhya awaaz badalti hai.
  const overNo = parseInt(String(c.ball || '0').split('.')[0], 10) || 0;
  const mainWho = overNo % 2, expertWho = 1 - mainWho;
  const event = ballSpeechLine(m, c, idx);
  const exciting = isBoundary(c) || c.type === 'wicket' ||
    /HAT-TRICK|SHATAK|ardhashatak poora|Sau run poore|Pachaas run poore/i.test(event);
  const ballsLeft = m.config.overs * 6 - c.legalBalls;
  const need = c.innings === 1 && m.state.target ? m.state.target - c.teamScore : null;
  const chaseTense = need !== null && need > 0 && (ballsLeft <= 18 || need <= 15);
  if (idx < speechComm.lastScoreIdx) speechComm.lastScoreIdx = -99; // undo / naya match
  const sinceScore = idx - speechComm.lastScoreIdx;
  // Prediction score dalte hi turant shuru ho — ball ki line ke theek
  // baad, dusre commentator ki chhoti si line mein. Dono line ki awaaz
  // ek saath banti hai, isliye ball ki baat bina deri shuru hogi aur
  // prediction uske theek peeche, bina gap ke aa jayegi. Isi liye aage
  // score ki tasveer dohraane ki zaroorat kam ho gayi hai.
  const prediction = predictionLine(m, c);
  if (prediction) speechComm.lastScoreIdx = idx;
  const segments = [{ who: mainWho, text: event, energy: exciting ? 'high' : 'normal' }];
  if (prediction) segments.push({ who: expertWho, text: prediction, energy: 'medium' });
  const sayScore = style => {
    segments.push({ who: 1 - segments[segments.length - 1].who,
      text: scorePictureLine(m, c, style), energy: chaseTense ? 'medium' : 'normal' });
    speechComm.lastScoreIdx = idx;
  };
  const sayExpert = () => segments.push({ who: expertWho,
    text: expertBallLine(m, c, idx, mainWho), energy: exciting ? 'medium' : 'normal' });
  if (exciting) {
    // Bada pal: josh + prediction pehli line mein ho gaya, ab expert ki
    // charcha. Wicket par kabhi-kabhi poori tasveer bhi, taaki naya
    // batsman aur bacha hua khiladi sunne wale ko pata chale.
    if (c.type === 'wicket' && Math.random() < 0.5) sayScore('full');
    else sayExpert();
  } else if (c.overEnd) {
    // Over khatam: prediction pehli line mein aa gaya, expert kabhi-kabhi
    if (Math.random() < 0.6) sayExpert();
    else sayScore('short');
  } else if (chaseTense) {
    // Chase ka romanch: jeet ka hisaab prediction mein turant aa gaya,
    // beech mein expert ya focus charcha
    if (Math.random() < 0.55) sayExpert();
    else {
      const f = focusLine(m, c, idx, pickFresh('focus-bag', ['batsman', 'bowler', 'prevball', 'situation']));
      if (f) segments.push({ who: expertWho, text: f, energy: 'medium' });
    }
  } else {
    // Aam ball: prediction pehli line mein aa gaya, focus kabhi-kabhi
    // ghumta rahega — khiladi, bowler, partnership, pichhli ball, pitch,
    // shayari. Har ball lambi charcha nahi, flow tez rahega.
    const focus = pickFresh('focus-bag', ['batsman', 'bowler', 'partnership',
      'prevball', 'pitch', 'shayari', 'none', 'none', 'none']);
    if (focus !== 'none') {
      const f = focusLine(m, c, idx, focus);
      if (f) segments.push({ who: Math.random() < 0.7 ? expertWho : mainWho, text: f, energy: 'normal' });
      else if (Math.random() < 0.5) sayExpert();
    } else if (Math.random() < 0.35) {
      sayExpert();
    }
    // Kabhi-kabhi sawaal-jawaab wala andaaz: expert poochhe, mukhya jawab de
    if (segments.length === 1 && Math.random() < 0.3) {
      const q = pickFresh('ball-ask', [
        `${COMMENTATORS[mainWho].short}, is samay match kis ore ja raha hai?`,
        `${COMMENTATORS[mainWho].short}, aapko kya lagta hai, agla over kiske naam rahega?`,
        `${COMMENTATORS[mainWho].short}, pitch par aapki nazar mein sabse badi baat kya hai?`,
      ]);
      const a = focusLine(m, c, idx, pickFresh('focus-bag2', ['situation', 'pitch', 'batsman', 'bowler']))
        || scorePictureLine(m, c, 'short');
      segments.push({ who: expertWho, text: q, energy: 'normal' });
      segments.push({ who: mainWho, text: a, energy: 'normal' });
      if (/^Score|^Scoreboard|^Team |^Haalat|^Poori tasveer/.test(a)) speechComm.lastScoreIdx = idx;
    }
  }
  return segments.filter(x => x.text && x.text.trim());
}

// Ball-by-ball commentary — aakhri ball sabse upar
function commentaryHtml(m) {
  const list = (m.state.commentary || []).slice(-40).reverse();
  if (!list.length) return '';
  const named = t => esc(t.replace(/BLCS-[A-Z0-9]+/g, id => (playerInfo[id] || {}).name || id));
  return `<div class="card"><h3>🎙️ Ball-by-Ball Commentary</h3>
    ${list.map(c => `<div class="commrow"><span class="commball">${esc(c.ball)}</span>
      <span class="grow">${named(c.text)}</span><span class="commscore">${esc(c.score)}</span></div>`).join('')}</div>`;
}
function scoringPad(m, inn) {
  if (inn.needBatsman) {
    const team = inn.battingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
    const creaseAlive = [inn.strikerId, inn.nonStrikerId].filter(pid => inn.batting[pid] && !inn.batting[pid].out);
    const avail = team.filter(pid => !creaseAlive.includes(pid) && !(inn.batting[pid] && inn.batting[pid].out));
    return `<div class="card"><h3>Wicket gira! Naya batsman chuno</h3>
      ${avail.map(pid => `<button class="btn ghost" style="margin:4px" onclick="sendBall('${m.id}',{type:'new_batsman',playerId:'${pid}'})">${pname(pid)}</button>`).join('')}</div>`;
  }
  if (inn.needBowler) {
    const team = inn.bowlingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
    return `<div class="card"><h3>Over khatam! Naya bowler chuno</h3>
      ${team.filter(pid => pid !== inn.prevBowlerId).map(pid => `<button class="btn ghost" style="margin:4px" onclick="sendBall('${m.id}',{type:'new_bowler',playerId:'${pid}'})">${pname(pid)}</button>`).join('')}</div>`;
  }
  const r = m.config.rules;
  return `<div class="pad">
    <button onclick="sendBall('${m.id}',{type:'run',runs:0})">0</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:1})">1</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:2})">2</button>
    <button class="undo" onclick="undoBall('${m.id}')">UNDO</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:3})">3</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:4})">4<small>FOUR</small></button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:6})">6<small>SIX</small></button>
    <button class="out" onclick="wicketMenu('${m.id}')">OUT</button>
    <button class="extra" onclick="extraMenu('${m.id}','wide')">Wide</button>
    <button class="extra" onclick="extraMenu('${m.id}','noball')">No Ball</button>
    ${r.bye ? `<button class="extra" onclick="extraMenu('${m.id}','bye')">Bye</button>` : '<button class="extra" disabled>Bye nahi hai</button>'}
    <button class="extra" onclick="extraMenu('${m.id}','legbye')">Leg Bye</button>
    <button class="mic" style="grid-column:span 4" onclick="voiceScore('${m.id}')">🎤 Bol Ke Score Karo — "chauka", "chhakka", "wicket", "wide"</button>
  </div><div id="wicketbox"></div>`;
}
// Wide/No Ball/Bye/Leg Bye ke run wala menu
function extraMenu(id, type) {
  const box = document.getElementById('wicketbox');
  const btn = (label, runs) => `<button class="btn ghost" style="margin:4px" onclick="sendBall('${id}',{type:'${type}',runs:${runs}})">${label}</button>`;
  if (type === 'wide') box.innerHTML = `<div class="card"><h3>Wide — bhaag kar run bhi bane?</h3>
    ${btn('Sirf Wide', 0)}${btn('Wide + 1 bhaag kar', 1)}${btn('Wide + 2', 2)}${btn('Wide + 3', 3)}</div>`;
  else if (type === 'noball') box.innerHTML = `<div class="card"><h3>No Ball — bat se kitne run bane?</h3>
    ${btn('No Ball, 0 run', 0)}${btn('+ 1 run', 1)}${btn('+ 2 run', 2)}${btn('+ 3 run', 3)}${btn('+ 4 FOUR', 4)}${btn('+ 6 SIX', 6)}</div>`;
  else box.innerHTML = `<div class="card"><h3>${type === 'bye' ? 'Bye' : 'Leg Bye'} — kitne run?</h3>
    ${btn('1 run', 1)}${btn('2 run', 2)}${btn('3 run', 3)}${btn('4 run', 4)}</div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
let wicketState = {};
async function wicketMenu(id) {
  const { match: m } = await api('/api/matches/' + id);
  const inn = m.state.innings[m.state.current];
  wicketState = { id, inn, cfg: m.config };
  const kinds = [['bowled', 'Bowled'], ['caught', 'Caught'], ['lbw', 'LBW'],
    ['runout', 'Run Out'], ['stumped', 'Stumped'], ['hitwicket', 'Hit Wicket']];
  document.getElementById('wicketbox').innerHTML = `<div class="card"><h3>Out kaise hua?</h3>
  ${kinds.map(([k, label]) => `<button class="btn danger" style="margin:4px" onclick="wicketKind('${k}')">${label}</button>`).join('')}</div>`;
  document.getElementById('wicketbox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function wicketKind(kind) {
  const { id, inn, cfg } = wicketState;
  if (kind === 'bowled' || kind === 'lbw' || kind === 'hitwicket')
    return sendBall(id, { type: 'wicket', kind });
  const bowlTeam = inn.bowlingTeam === 'A' ? cfg.teamAPlayers : cfg.teamBPlayers;
  const fielderBtns = bowlTeam.map(pid =>
    `<button class="btn ghost" style="margin:4px" onclick="wicketFielder('${kind}','${pid}')">${pavatar(pid)} ${pname(pid)}</button>`).join('');
  if (kind === 'caught') document.getElementById('wicketbox').innerHTML =
    `<div class="card"><h3>Catch kisne liya?</h3>${fielderBtns}</div>`;
  else if (kind === 'stumped') document.getElementById('wicketbox').innerHTML =
    `<div class="card"><h3>Stump kisne kiya (wicket-keeper)?</h3>${fielderBtns}</div>`;
  else document.getElementById('wicketbox').innerHTML =
    `<div class="card"><h3>Run Out — kaun out hua?</h3>
     <button class="btn danger" style="margin:4px" onclick="runoutWho('${inn.strikerId}')">Striker: ${pname(inn.strikerId)}</button>
     <button class="btn danger" style="margin:4px" onclick="runoutWho('${inn.nonStrikerId}')">Non-Striker: ${pname(inn.nonStrikerId)}</button></div>`;
}
function wicketFielder(kind, fielderId) {
  sendBall(wicketState.id, { type: 'wicket', kind, fielderId });
}
function runoutWho(outPlayerId) {
  wicketState.outPlayerId = outPlayerId;
  document.getElementById('wicketbox').innerHTML = `<div class="card"><h3>Run Out se pehle kitne run bane?</h3>
    ${[0, 1, 2, 3].map(n => `<button class="btn ghost" style="margin:4px" onclick="runoutRuns(${n})">${n} run</button>`).join('')}</div>`;
}
function runoutRuns(runs) {
  const { id, inn, cfg } = wicketState;
  const bowlTeam = inn.bowlingTeam === 'A' ? cfg.teamAPlayers : cfg.teamBPlayers;
  document.getElementById('wicketbox').innerHTML = `<div class="card"><h3>Run out kisne kiya?</h3>
    ${bowlTeam.map(pid => `<button class="btn ghost" style="margin:4px" onclick="sendBall('${id}',{type:'wicket',kind:'runout',runs:${runs},outPlayerId:'${wicketState.outPlayerId}',fielderId:'${pid}'})">${pavatar(pid)} ${pname(pid)}</button>`).join('')}
    <button class="btn ghost" style="margin:4px" onclick="sendBall('${id}',{type:'wicket',kind:'runout',runs:${runs},outPlayerId:'${wicketState.outPlayerId}'})">Pata nahi / seedha throw</button></div>`;
}
function secondInningsForm(m) {
  const first = m.state.innings[0];
  const batTeam = first.bowlingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
  const bowlTeam = first.bowlingTeam === 'A' ? m.config.teamBPlayers : m.config.teamAPlayers;
  const opts = ids => ids.map(pid => `<option value="${pid}">${pname(pid)}</option>`).join('');
  return `<div class="card"><h3>Pehli innings khatam — Target ${m.state.target}</h3>
    <label>Opener 1</label><select id="s-op1">${opts(batTeam)}</select>
    <label>Opener 2</label><select id="s-op2">${opts(batTeam)}</select>
    <label>Pehla Bowler</label><select id="s-fb">${opts(bowlTeam)}</select>
    <button class="btn ok" style="width:100%" onclick="startSecond('${m.id}')">Dusri Innings Shuru Karo</button></div>`;
}
async function startSecond(id) {
  const body = { openers: [document.getElementById('s-op1').value, document.getElementById('s-op2').value], firstBowler: document.getElementById('s-fb').value };
  try { await post(`/api/matches/${id}/second-innings`, body); viewMatch(id); }
  catch (e) {
    if (e.network) { const q = loadQueue(); q.push({ kind: 'second', matchId: id, body }); saveQueue(q);
      toast('Net nahi hai — dusri innings save ho gayi, net aate hi shuru ho jayegi'); }
    else toast(e.message);
  }
}
async function sendBall(id, event) {
  // Score dalte hi jawab mein aaya match seedha dikhao — dobara load karne
  // ka intezaar nahi, commentary aur prediction turant shuru hogi
  try { const d = await post(`/api/matches/${id}/ball`, { event });
    if (d.match) renderMatch(d.match, true); else viewMatch(id); }
  catch (e) {
    if (e.network) { const q = loadQueue(); q.push({ kind: 'ball', matchId: id, event }); saveQueue(q);
      toast('Net nahi hai — ball phone mein save ho gayi, net aate hi jud jayegi'); }
    else toast(e.message);
  }
}
async function undoBall(id) {
  const q = loadQueue();
  if (q.length && q[q.length - 1].matchId === id) {  // pehle save wali ball hatao
    q.pop(); saveQueue(q); toast('Save wali aakhri ball hata di'); return;
  }
  try { await post(`/api/matches/${id}/undo`, {}); viewMatch(id); }
  catch (e) {
    if (e.network) { q.push({ kind: 'undo', matchId: id }); saveQueue(q);
      toast('Net nahi hai — undo save ho gaya, net aate hi ho jayega'); }
    else toast(e.message);
  }
}
async function bandMatch(id) {
  if (!confirm('Pakka live band karna hai?\nBand karne ke baad scoring dobara nahi hogi.')) return;
  try { await post(`/api/matches/${id}/band`, {}); toast('Live band ho gaya hai'); viewMatch(id); }
  catch (e) { toast(e.message); }
}
async function cancelMatch(id) {
  if (!confirm('Pakka match cancel karna hai? Ye wapas nahi aayega.\nMatch list aur ginati mein nahi dikhega aur khiladiyon ke record mein nahi judega.')) return;
  try { await post(`/api/matches/${id}/cancel`, {}); toast('Match cancel ho gaya hai'); location.hash = '#/'; route(); }
  catch (e) { toast(e.message); }
}
function shareMatch() {
  const link = location.href;
  if (navigator.share) navigator.share({ title: 'Live Cricket Score', text: 'Live score dekho:', url: link });
  else { navigator.clipboard?.writeText(link); toast('Live link copy ho gaya, WhatsApp par bhej do'); }
}
// ---------- Result / Live poster card (WhatsApp par photo ke saath share) ----------
async function sharePoster(matchId) {
  try {
    toast('Poster ban raha hai…');
    const { match: m } = await api('/api/matches/' + matchId);
    await loadNames([...m.config.teamAPlayers, ...m.config.teamBPlayers]);
    const blob = await makePoster(m);
    const file = new File([blob], 'bihar-cricket-result.png', { type: 'image/png' });
    const text = `${m.config.teamA} vs ${m.config.teamB}${m.result ? ' — ' + m.result : ' — Live score dekho'}\n${location.href}`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Bihar Local Cricket Scoring', text });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'bihar-cricket-result.png'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      navigator.clipboard?.writeText(location.href);
      toast('Poster download ho gaya aur link copy ho gaya — WhatsApp par dono bhej do');
    }
  } catch (e) { if (e.name !== 'AbortError') toast('Poster nahi bana: ' + e.message); }
}
async function makePoster(m) {
  const W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0D1B36'); grad.addColorStop(1, '#070D1B');
  x.fillStyle = grad; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#FFCC25'; x.lineWidth = 10; x.strokeRect(28, 28, W - 56, H - 56);
  x.textAlign = 'center';
  x.fillStyle = '#FFCC25'; x.font = '900 54px Arial';
  x.fillText('BIHAR LOCAL', W / 2, 130);
  x.fillStyle = '#F4F7FF'; x.font = '900 64px Arial';
  x.fillText('CRICKET SCORING', W / 2, 205);
  const done = m.status === 'complete';
  x.fillStyle = done ? '#20C987' : '#FF5364'; x.font = '900 72px Arial';
  x.fillText(done ? '🏆 MATCH RESULT' : '🔴 LIVE MATCH', W / 2, 330);
  const innScore = team => {
    const inn = m.state.innings.find(i => i.battingTeam === team);
    return inn ? `${inn.runs}/${inn.wickets} (${overs(inn.legalBalls)} over)` : 'Batting baaki';
  };
  const teamBlock = (name, score, cy) => {
    x.beginPath(); x.arc(W / 2, cy, 74, 0, Math.PI * 2);
    x.fillStyle = '#172743'; x.fill();
    x.strokeStyle = '#FFCC25'; x.lineWidth = 6; x.stroke();
    x.fillStyle = '#FFCC25'; x.font = '900 64px Arial';
    x.fillText((name || '?').trim()[0].toUpperCase(), W / 2, cy + 24);
    x.fillStyle = '#F4F7FF'; x.font = '800 58px Arial';
    x.fillText(name, W / 2, cy + 150);
    x.fillStyle = '#FFCC25'; x.font = '900 66px Arial';
    x.fillText(score, W / 2, cy + 228);
  };
  teamBlock(m.config.teamA, innScore('A'), 450);
  x.fillStyle = '#A8B6D0'; x.font = '900 44px Arial';
  x.fillText('— VS —', W / 2, 735);
  teamBlock(m.config.teamB, innScore('B'), 835);
  let y = 1145;
  if (m.result) {
    x.fillStyle = '#20C987'; x.font = '900 52px Arial';
    x.fillText(m.result, W / 2, y); y += 66;
  }
  if (m.state.motm) {
    const p = playerInfo[m.state.motm.playerId] || {};
    x.fillStyle = '#FFB547'; x.font = '800 44px Arial';
    x.fillText(`⭐ Man of the Match: ${p.name || ''}${p.jerseyNumber ? ' #' + p.jerseyNumber : ''}`, W / 2, y);
  }
  x.fillStyle = '#A8B6D0'; x.font = '600 34px Arial';
  x.fillText('Founder & Owner: Affan Ansari, Gaya (Bihar)', W / 2, H - 110);
  x.fillStyle = '#FFCC25'; x.font = '700 32px Arial';
  x.fillText('bihar-local-cricket-scoring.affanakhtar020.workers.dev', W / 2, H - 58);
  return new Promise(resolve => c.toBlob(resolve, 'image/png'));
}
function voiceScore(id) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Is browser mein awaaz pehchan nahi hai. Button se score karo.');
  const rec = new SR(); rec.lang = 'hi-IN'; rec.interimResults = false;
  toast('Bolo: chauka, chhakka, ek run, wicket, wide, no ball…');
  rec.onresult = e => {
    const said = e.results[0][0].transcript.toLowerCase();
    const map = [
      [/chhakka|six|6/, { type: 'run', runs: 6 }], [/chauka|four|4/, { type: 'run', runs: 4 }],
      [/wicket|out|आउट/, { type: 'wicket', kind: 'bowled' }], [/wide|वाइड/, { type: 'wide', runs: 0 }],
      [/no ?ball|नो बॉल/, { type: 'noball', runs: 0 }], [/dot|zero|0/, { type: 'run', runs: 0 }],
      [/teen|three|3/, { type: 'run', runs: 3 }], [/do|two|2/, { type: 'run', runs: 2 }],
      [/ek|one|1/, { type: 'run', runs: 1 }],
    ];
    const hit = map.find(([re]) => re.test(said));
    if (hit) { toast('Suna: ' + said); sendBall(id, hit[1]); }
    else toast('Samajh nahi aaya: "' + said + '". Phir bolo.');
  };
  rec.onerror = () => toast('Awaaz nahi mili. Mic ki ijazat do ya button use karo.');
  rec.start();
}
// howOut mein khiladiyon ki ID hoti hai — naam mein badal kar dikhao (c Ram b Shyam)
function howOutText(b) {
  if (!b.out) return 'not out';
  return esc(String(b.howOut || 'out').replace(/BLCS-[A-Z0-9]+/g, id => (playerInfo[id] || {}).name || id));
}
function scorecardHtml(m) {
  return m.state.innings.map((inn, i) => `<div class="card"><h3>${i === 0 ? 'Pehli' : 'Dusri'} Innings — ${teamLogo(inn.battingTeam === 'A' ? m.config.teamALogo : m.config.teamBLogo, 'small')} ${esc(inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB)} ${inn.runs}/${inn.wickets} (${overs(inn.legalBalls)} over)</h3>
  <table><tr><th>Batsman</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr>
  ${Object.entries(inn.batting).map(([pid, b]) => `<tr><td>${pavatar(pid)} ${pname(pid)}<br><span class="muted" style="font-size:12px">${howOutText(b)}</span></td><td>${b.runs}</td><td>${b.balls}</td><td>${b.fours}</td><td>${b.sixes}</td><td>${b.balls ? (b.runs / b.balls * 100).toFixed(0) : 0}</td></tr>`).join('')}</table>
  <table style="margin-top:8px"><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th></tr>
  ${Object.entries(inn.bowling).map(([pid, bw]) => `<tr><td>${pavatar(pid)} ${pname(pid)}</td><td>${overs(bw.balls)}</td><td>${bw.maidens}</td><td>${bw.runs}</td><td>${bw.wickets}</td></tr>`).join('')}</table>
  <p class="muted">Extras: Wide ${inn.extras.wide}, No Ball ${inn.extras.noball}, Bye ${inn.extras.bye}, Leg Bye ${inn.extras.legbye}</p></div>`).join('');
}



// ---------- Team ranking + Orange/Purple Cap (asal record se) ----------
const capBadge = type => {
  const orange = type === 'orange';
  const color = orange ? '#FF8A1E' : '#9B5DE5';
  const label = orange ? 'Orange Cap — sabse zyada run' : 'Purple Cap — sabse zyada wicket';
  return `<span class="capbadge" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 15a8 8 0 0 1 16 0z" fill="${color}"/><rect x="2.5" y="15" width="19" height="2.6" rx="1.3" fill="${color}"/><circle cx="12" cy="6.4" r="1.6" fill="${color}"/></svg><small>${orange ? 'Orange Cap' : 'Purple Cap'}</small></span>`;
};
function bestPlayersHtml(players) {
  const list = (players || []).map(pl => ({ ...pl, c: pl.career || { matches: 0, runs: 0, wickets: 0, motm: 0 } }));
  const played = list.filter(pl => pl.c.matches > 0);
  const notPlayed = list.filter(pl => !(pl.c.matches > 0));
  if (!played.length) return `<div class="bestplayers"><h4>⭐ Best Players</h4><p class="muted">Abhi match nahi khela — pehla match hote hi yahan performance ke hisaab se ranking aur Orange/Purple Cap dikhega.</p></div>`;
  const score = pl => pl.c.runs + pl.c.wickets * 20 + pl.c.motm * 30;
  const ranked = [...played].sort((a, b) => score(b) - score(a) || b.c.runs - a.c.runs || b.c.wickets - a.c.wickets);
  const topBat = [...played].sort((a, b) => b.c.runs - a.c.runs)[0];
  const topBowl = [...played].sort((a, b) => b.c.wickets - a.c.wickets)[0];
  const row = (pl, i) => `<div class="rankrow">
    <span class="ranknum">${i + 1}</span>${avatar(pl, 'small')}
    <span class="grow"><a href="#/player/${pl.id}">${nameJersey(pl)}</a>
    ${topBat && topBat.c.runs > 0 && pl.id === topBat.id ? capBadge('orange') : ''}
    ${topBowl && topBowl.c.wickets > 0 && pl.id === topBowl.id ? capBadge('purple') : ''}
    <br><span class="muted">${pl.c.matches} match • ${pl.c.runs} run • ${pl.c.wickets} wicket • ${pl.c.motm} Man of the Match</span></span></div>`;
  return `<div class="bestplayers"><h4>⭐ Best Players — Performance Ranking</h4>
    ${ranked.map(row).join('')}
    ${notPlayed.length ? `<p class="muted" style="margin:8px 0 0">Abhi match nahi khela: ${notPlayed.map(pl => esc(pl.name)).join(', ')}</p>` : ''}
  </div>`;
}

// ---------- Meri Team (save ki hui team) ----------
let myTeams = [], editTeamId = null, chosenLogo = 'logo-01', chosenLogoPhoto = undefined;
async function loadMyTeams() {
  if (!me) { myTeams = []; return myTeams; }
  try { myTeams = (await api('/api/my/teams')).teams || []; } catch { myTeams = []; }
  return myTeams;
}
function logoGridHtml() {
  return `<div class="logogrid">${TEAM_LOGOS.map(l =>
    `<button type="button" class="logochoice ${chosenLogo === l.id && !chosenLogoPhoto ? 'selected' : ''}" title="${esc(l.name)}" onclick="pickLogo('${l.id}')">${teamLogo(l.id)}<span>${esc(l.name)}</span></button>`).join('')}</div>`;
}
function pickLogo(id) {
  chosenLogo = id; chosenLogoPhoto = null; // sticker chuna to gallery logo hat jayega
  document.getElementById('logogridbox').innerHTML = logoGridHtml();
  document.getElementById('teamlogopreview').innerHTML = teamLogo(id, 'big');
  const f = document.getElementById('teamlogofile'); if (f) f.value = '';
}
async function viewMyTeams() {
  if (!me) { app.innerHTML = '<div class="card">Apni team save karne ke liye pehle <a href="#/login">login</a> karo. Account nahi hai to <a href="#/register">free account banao</a>.</div>'; return; }
  await loadMyTeams();
  const editing = editTeamId ? myTeams.find(t => t.id === editTeamId) : null;
  chosen.myTeam = editing ? editing.players.map(pl => ({ id: pl.id, name: pl.name }))
    : [{ id: me.id, name: me.name }];
  chosenLogo = editing ? editing.logoId : 'logo-01';
  chosenLogoPhoto = undefined; // undefined = purana gallery logo waisa hi rahe
  app.innerHTML = `<h2>🛡️ Meri Team</h2>
  ${myTeams.length ? myTeams.map(t => `<div class="card"><div class="playerline">${teamLogo(t, 'big')}
    <span class="grow"><strong style="font-size:18px">${esc(t.name)}</strong><br>
    <span class="muted">${t.city ? esc(t.city) + ' • ' : ''}${t.players.length} khiladi: ${t.players.map(pl => esc(pl.name)).join(', ')}</span></span></div>
    ${bestPlayersHtml(t.players)}
    <div class="row" style="margin-top:10px">
      <button class="btn ghost" onclick="editTeamId='${t.id}';viewMyTeams()">✏️ Badlo</button>
      <button class="btn danger" onclick="deleteTeam('${t.id}')">🗑️ Mitao</button>
    </div></div>`).join('')
    : '<div class="card muted">Abhi koi team save nahi hai. Neeche apni pehli team banao!</div>'}
  <div class="card"><h3>${editing ? 'Team Badlo — ' + esc(editing.name) : 'Nayi Team Banao'}</h3>
    <label>Team ka Naam</label><input id="myteamname" placeholder="Jaise: Gaya Strikers" value="${editing ? esc(editing.name) : ''}">
    <label>Team ka Gaon / Sheher</label><input id="myteamcity" placeholder="Jaise: Gaya" value="${editing ? esc(editing.city || '') : esc(me.city || '')}">
    <label>Team ka Logo / DP chuno</label>
    <div class="center" id="teamlogopreview">${teamLogo(editing || chosenLogo, 'big')}</div>
    <p class="muted center">Ya to neeche bane hue sticker logo mein se choose karo (ek sticker kitni bhi team laga sakti hai), ya gallery se apna logo lagao — marzi tumhari hai.</p>
    <label>Gallery se Apna Logo (chaaho to)</label><input id="teamlogofile" type="file" accept="image/*">
    <div id="logogridbox">${logoGridHtml()}</div>
    ${playerPicker('myTeam', 'Team ke Khiladi')}
    <p class="muted">Khiladi sirf Player ID se judenge. Match/tournament mein lagane par har khiladi ko OTP approval dena hoga, wahi purana niyam rahega.</p>
    <div class="row"><button class="btn" onclick="saveTeam()">${editing ? 'Team Save Karo' : 'Team Banao, Save Karo'}</button>
    ${editing ? '<button class="btn ghost" onclick="editTeamId=null;viewMyTeams()">Cancel</button>' : ''}</div>
  </div>`;
  renderChosen('myTeam');
  const fileInput = document.getElementById('teamlogofile');
  fileInput.onchange = async () => {
    try {
      const cropped = await openCropper(fileInput.files[0]);
      if (!cropped) { fileInput.value = ''; return; }
      chosenLogoPhoto = cropped;
      document.getElementById('teamlogopreview').innerHTML = `<img class="teamlogo big" src="${chosenLogoPhoto}" alt="">`;
      document.getElementById('logogridbox').innerHTML = logoGridHtml();
      toast('Gallery wala logo chuna gaya');
    } catch (err) { toast(err.message); }
  };
}
async function saveTeam() {
  try {
    const body = { name: document.getElementById('myteamname').value,
      city: document.getElementById('myteamcity').value,
      logoId: chosenLogo, playerIds: chosen.myTeam.map(p => p.id) };
    if (chosenLogoPhoto !== undefined) body.logoPhoto = chosenLogoPhoto;
    if (editTeamId) await post('/api/my/teams/' + editTeamId, body);
    else await post('/api/my/teams', body);
    editTeamId = null; toast('Team save ho gayi!'); viewMyTeams();
  } catch (e) { toast(e.message); }
}
async function deleteTeam(id) {
  if (!confirm('Ye team mita dein?')) return;
  try { await post(`/api/my/teams/${id}/delete`, {}); editTeamId = null; toast('Team mita di gayi'); viewMyTeams(); }
  catch (e) { toast(e.message); }
}
// Save ki hui team chunne ka dropdown (match/tournament ke liye)
function savedTeamSelect(id, onchange) {
  if (!myTeams.length) return `<p class="muted">Save ki hui team nahi hai — <a href="#/my-teams">Meri Team</a> mein bana lo, phir yahan ek tap mein aa jayegi.</p>`;
  return `<label>Save ki hui team chuno (ek tap mein khiladi aa jayenge)</label>
    <select id="${id}" onchange="${onchange}"><option value="">— Haath se team banao —</option>
    ${myTeams.map(t => `<option value="${t.id}">${esc(t.name)} (${t.players.length} khiladi)</option>`).join('')}</select>`;
}

// ---------- Saari Team (public — sab team dekho, sirf dekhna) ----------
function teamRecordPill(t) {
  const r = t.record || { played: 0, won: 0, lost: 0, tied: 0 };
  if (!r.played) return '<span class="recordpill none">Abhi match nahi khela</span>';
  return `<span class="recordpill">${r.won} Jeet • ${r.lost} Haar${r.tied ? ' • ' + r.tied + ' Tie' : ''}</span>`;
}
function teamCard(t) {
  const bp = t.bestPlayer;
  return `<a class="teamcard" href="#/team/${esc(t.id)}">${teamLogo(t, 'big')}
    <span class="grow"><strong class="teamname">${esc(t.name)}</strong><br>
    <span class="muted">${t.city ? esc(t.city) + ' • ' : ''}${t.players.length} Khiladi</span><br>
    ${teamRecordPill(t)}</span>
    <span class="teambest">${bp ? `<span class="muted">Best Player</span><br><strong>${esc(bp.name)}</strong>${(bp.caps || []).map(capBadge).join('')}`
      : '<span class="muted">Best Player<br>match ke baad</span>'}
    <span class="go">›</span></span></a>`;
}
async function viewAllTeams() {
  const { teams, total } = await api('/api/teams');
  app.innerHTML = `<div class="teamhead"><span class="teamhead-ic">⭐</span>
    <span><h2>Saari Team</h2><p class="muted">Bihar Local Cricket Scoring</p></span></div>
  <div class="teamcount"><b>${Number(total) || 0}</b><span>Team Jud Chuki Hain<br>
    <small>Asal ginati hai — nayi team bante hi number apne aap badhega</small></span></div>
  <input id="teamq" type="search" autocomplete="off" placeholder="🔍 Team ka naam ya gaon likho...">
  <div id="teamlist"></div>
  <p class="muted center">Team par tap karte hi khiladi aur Best Players dikhenge</p>`;
  const list = document.getElementById('teamlist');
  const draw = q => {
    const shown = q ? teams.filter(t => t.name.toLowerCase().includes(q) || (t.city || '').toLowerCase().includes(q)) : teams;
    list.innerHTML = shown.length ? shown.map(teamCard).join('')
      : (teams.length ? '<div class="card muted">Is naam/gaon ki koi team nahi mili</div>'
        : `<div class="card center"><div style="font-size:40px">👥</div>
           <h3>Abhi koi team nahi bani hai</h3>
           <p class="muted">Pehli team aap banao, woh yahan sabko dikhegi.</p>
           <a class="btn" href="#/my-teams">Apni Team Banao</a></div>`);
  };
  draw('');
  document.getElementById('teamq').oninput = e => draw(e.target.value.trim().toLowerCase());
}
async function viewPublicTeam(id) {
  const { team: t } = await api('/api/teams/' + id);
  app.innerHTML = `<p><a href="#/teams">‹ Saari Team</a></p>
  <div class="card center">${teamLogo(t, 'big')}
    <h2 style="margin:8px 0 4px">${esc(t.name)}</h2>
    <p class="muted" style="margin:0">${t.city ? esc(t.city) + ' • ' : ''}${t.players.length} Khiladi</p>
    <p style="margin:10px 0 0">${teamRecordPill(t)}</p>
    ${t.owner ? `<p class="muted">Team banane wala: <a href="#/player/${esc(t.owner.id)}">${nameJersey(t.owner)}</a></p>` : ''}
  </div>
  <div class="card">${bestPlayersHtml(t.players)}
    <p class="muted" style="margin:8px 0 0">Orange Cap sabse zyada run wale ko, Purple Cap sabse zyada wicket wale ko — asal record se.</p></div>
  <div class="card"><h3>Team ke Khiladi (${t.players.length})</h3>
    ${t.players.map(pl => `<a class="searchresult" href="#/player/${esc(pl.id)}">${avatar(pl)}
      <span class="grow"><strong>${nameJersey(pl)}</strong> <span class="chip">${esc(pl.id)}</span><br>
      <span class="muted">${esc(pl.style)}${pl.city ? ' • ' + esc(pl.city) : ''}</span><br>
      <span class="muted">${pl.career.matches} match • ${pl.career.runs} run • ${pl.career.wickets} wicket • ${pl.career.motm} Man of the Match</span></span>
      <span class="go">›</span></a>`).join('') || '<p class="muted">Is team mein abhi koi khiladi nahi hai.</p>'}
  </div>
  <p class="muted center">Ye team sirf dekhne ke liye hai — badalna/mitana sirf team banane wala kar sakta hai.</p>`;
}

// ---------- Tournament ----------
async function viewTournaments() {
  const { tournaments } = await api('/api/tournaments');
  app.innerHTML = `<h2>🏆 Tournament</h2>
  ${me ? `<div class="card"><h3>Naya Tournament Banao</h3><form id="tform">
    <label>Tournament ka Naam</label><input name="name" required placeholder="Jaise: Gaya Premier League">
    <div class="row"><div><label>Gaon/Sheher</label><input name="city"></div>
    <div><label>Overs</label><input name="overs" type="number" value="10" min="1" max="50"></div></div>
    <button class="btn">Tournament Banao</button></form></div>` : '<div class="card">Tournament banane ke liye <a href="#/login">login</a> karo.</div>'}
  ${tournaments.map(t => `<div class="card"><strong>${esc(t.name)}</strong> <span class="chip">${esc(t.status)}</span>
    <div class="muted">${esc(t.city)} • ${t.overs} over</div>
    <a class="btn ghost" href="#/tournament/${t.id}" style="margin-top:8px">Kholo</a></div>`).join('') || '<div class="card muted">Abhi koi tournament nahi hai.</div>'}`;
  const f = document.getElementById('tform');
  if (f) f.onsubmit = async e => {
    e.preventDefault();
    try { const d = await post('/api/tournaments', Object.fromEntries(new FormData(e.target)));
      location.hash = '#/tournament/' + d.tournamentId; route(); } catch (err) { toast(err.message); }
  };
}
async function viewTournament(id) {
  const d = await api('/api/tournaments/' + id);
  const t = d.tournament;
  await loadMyTeams(); tourneyLogo = null;
  for (const team of d.teams) await loadNames(JSON.parse(team.player_ids));
  chosen.tourney = me ? [{ id: me.id, name: me.name }] : [];
  app.innerHTML = `<div class="card"><h2>🏆 ${esc(t.name)}</h2>
    <p class="muted">${esc(t.city)} • ${t.overs} over • ${esc(t.status)}</p>
    ${t.mots_player_id ? `<p>🌟 <strong>Man of the Series: ${pname(t.mots_player_id)}</strong></p>` : ''}
    <div class="row"><a class="btn" href="#/new-match?t=${t.id}">Tournament Match Khelo</a>
    ${me && me.id === t.creator_id && t.status !== 'complete' ? `<button class="btn ok" onclick="finishTournament('${t.id}')">Tournament Khatam Karo (Man of the Series)</button>` : ''}</div></div>
  <div class="card"><h3>Points Table</h3><table>
    <tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr>
    ${d.pointsTable.map(r => `<tr><td>${teamLogo(r.logoId, 'small')} ${esc(r.team)}</td><td>${r.played}</td><td>${r.won}</td><td>${r.lost}</td><td>${r.tied}</td><td><strong>${r.points}</strong></td><td>${r.nrr}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Team judne par table banegi</td></tr>'}</table>
    <p class="muted">Upar wali 4 team Semi-Final khelegi, jeetne wale Final.</p></div>
  ${fixturesHtml(d, t)}
  <div class="card">${bestPlayersHtml(d.leaderboard || [])}
    <p class="muted" style="margin:8px 0 0">Orange Cap sabse zyada run wale ko, Purple Cap sabse zyada wicket wale ko — is tournament ke asal record se.</p></div>
  <div class="card"><h3>Teams</h3>
    ${d.teams.map(team => { const approvals = JSON.parse(team.approvals || '{}');
      return `<div style="padding:10px 0;border-bottom:1px solid var(--border)"><span>${teamLogo(team.logo_id)} <strong>${esc(team.team_name)}</strong> <span class="chip">${team.status === 'approved' ? '✓ Pakki Team' : 'Approval Baaki'}</span></span>
      ${JSON.parse(team.player_ids).map(pid => `<div class="switch"><span class="playerline">${pavatar(pid)}<span>${pname(pid)}</span></span>
        ${approvals[pid] ? '<span style="color:var(--ok);font-weight:800">✓ Approved</span>'
          : `<span style="flex:0;text-align:right">
             ${me && me.id === pid ? `<button class="btn ok" onclick="approveTeamSelf('${t.id}','${team.id}')">✓ Ek Tap Approve</button><br>` : ''}
             <span class="row" style="flex:0;margin-top:6px"><input id="totp-${team.id}-${pid}" placeholder="OTP" maxlength="6" style="width:90px;margin:0">
             <button class="btn" onclick="approveTeamOtp('${t.id}','${team.id}','${pid}')">Approve</button></span>
             ${me && (me.id === team.captain_id || me.id === pid) ? `<button class="btn ghost" style="margin-top:6px" onclick="resendTeamOtp('${t.id}','${team.id}','${pid}')">OTP Dobara Bhejo</button>` : ''}
             </span>`}</div>`).join('')}</div>`; }).join('') || '<p class="muted">Abhi koi team nahi judi.</p>'}
    ${me ? `<hr><h3>Apni Team Jodo</h3>${savedTeamSelect('savedTourney', 'useSavedTeamTourney()')}
      <div class="center" id="logoTprev"></div>
      <label>Team ka Naam</label><input id="teamname" placeholder="Jaise: Gaya Strikers">
      ${playerPicker('tourney', 'Team ke Khiladi')}
      <p class="muted">Har khiladi ke email par OTP jayega, approve karne par hi team pakki hogi.</p>
      <button class="btn" onclick="joinTeam('${t.id}')">Team Jodo, OTP Bhejo</button>` : '<p>Team jodne ke liye <a href="#/login">login</a> karo.</p>'}
  </div>
  <h3>Tournament ke Match</h3>${d.matches.map(matchCard).join('') || '<div class="card muted">Abhi koi match nahi hua.</div>'}`;
  if (me) renderChosen('tourney');
}
function useSavedTeamTourney() {
  const team = myTeams.find(t => t.id === document.getElementById('savedTourney').value);
  if (!team) { tourneyLogo = null; document.getElementById('logoTprev').innerHTML = ''; return; }
  document.getElementById('teamname').value = team.name;
  chosen.tourney = team.players.map(pl => ({ id: pl.id, name: pl.name }));
  tourneyLogo = teamLogoRef(team);
  document.getElementById('logoTprev').innerHTML = teamLogo(team) + `<div class="muted">${esc(team.name)}</div>`;
  renderChosen('tourney');
  toast(team.name + ' ke khiladi aa gaye');
}
async function approveTeamOtp(tournamentId, teamId, pid) {
  try { await post(`/api/tournaments/${tournamentId}/approve-team`,
    { teamId, playerId: pid, code: document.getElementById(`totp-${teamId}-${pid}`).value });
    toast('Approve ho gaya'); updateBellBadge(); viewTournament(tournamentId); }
  catch (e) { toast(e.message); }
}
async function joinTeam(tid) {
  try {
    await post(`/api/tournaments/${tid}/teams`, { teamName: document.getElementById('teamname').value, playerIds: chosen.tourney.map(p => p.id), logoId: tourneyLogo });
    toast('Team jud gayi, khiladiyon ko OTP gaya hai'); viewTournament(tid);
  } catch (e) { toast(e.message); }
}
// Fixtures + Semi/Final bracket
function fixturesHtml(d, t) {
  const fx = d.fixtures || [];
  const isCreator = me && me.id === t.creator_id;
  const stageName = s => ({ league: 'League', semi: 'Semi-Final', final: '🏆 Final' })[s] || s;
  const row = f => `<div class="switch"><span>${teamLogo(f.teamA?.logoId, 'small')} <strong>${esc(f.teamA?.name || '?')}</strong>
      <span class="muted">vs</span> ${teamLogo(f.teamB?.logoId, 'small')} <strong>${esc(f.teamB?.name || '?')}</strong>
      <span class="chip">${stageName(f.stage)}</span><br>
      <span class="muted">${f.result ? esc(f.result) : f.matchStatus === 'live' ? 'Match live hai' : f.matchId ? 'Match bana hai, approval/shuruaat baaki' : 'Match baaki hai'}</span></span>
    <span style="flex:0">${f.matchId
      ? `<a class="btn ghost" href="#/match/${f.matchId}">${f.matchStatus === 'live' ? 'Live Dekho' : 'Match Kholo'}</a>`
      : isCreator ? `<a class="btn" href="#/new-match?t=${t.id}&fx=${f.id}">Match Khelo</a>` : ''}</span></div>`;
  const league = fx.filter(f => f.stage === 'league');
  const bracket = fx.filter(f => f.stage !== 'league');
  return `<div class="card"><h3>📅 Fixtures</h3>
    ${league.length ? league.map(row).join('')
      : '<p class="muted">Abhi fixtures nahi bane hain. Team pakki (approved) ho jayein to ek tap mein saare match ki list ban jayegi — har team har team se khelegi.</p>'}
    ${isCreator && !league.length ? `<button class="btn" style="width:100%" onclick="makeFixtures('${t.id}')">Fixtures Banao (Apne Aap)</button>` : ''}
    ${bracket.length ? `<h3 style="margin-top:14px">🏆 Semi-Final / Final</h3>${bracket.map(row).join('')}` : ''}
    ${isCreator && league.length ? `<button class="btn ok" style="width:100%;margin-top:10px" onclick="makeBracket('${t.id}')">${bracket.some(f => f.stage === 'semi') && !bracket.some(f => f.stage === 'final') ? 'Final Banao (Semi Jeetne Walon Se)' : 'Semi-Final Banao (Top 4 Se)'}</button>` : ''}
  </div>`;
}
async function makeFixtures(id) {
  try { const d = await post(`/api/tournaments/${id}/fixtures`, {}); toast(d.message); viewTournament(id); }
  catch (e) { toast(e.message); }
}
async function makeBracket(id) {
  try { const d = await post(`/api/tournaments/${id}/bracket`, {}); toast(d.message); viewTournament(id); }
  catch (e) { toast(e.message); }
}
async function finishTournament(id) {
  try { const d = await post(`/api/tournaments/${id}/finish`, {});
    toast(d.motsPlayerId ? 'Man of the Series tay ho gaya!' : 'Tournament khatam'); viewTournament(id); }
  catch (e) { toast(e.message); }
}

// ---------- Router ----------
async function route() {
  clearInterval(pollTimer);
  const hash = location.hash || '#/';
  const [pathPart, query] = hash.slice(2).split('?');
  const parts = pathPart.split('/').filter(Boolean);
  if (speechComm.on && !(parts[0] === 'match' && parts[1] === speechComm.matchId)) stopSpeechCommentary(true);
  nav();
  closePlayerSearch();
  try {
    if (!parts.length) return await viewHome();
    if (parts[0] === 'live') return await viewLive();
    if (parts[0] === 'notifications') return await viewNotifications();
    if (parts[0] === 'admin') return await viewAdmin();
    if (parts[0] === 'login') return authForm(false);
    if (parts[0] === 'forgot-password') return viewForgot();
    if (parts[0] === 'register') return authForm(true);
    if (parts[0] === 'players') return await viewPlayers();
    if (parts[0] === 'player') return await viewPlayer(parts[1]);
    if (parts[0] === 'profile') return me ? await viewPlayer(me.id) : authForm(false);
    if (parts[0] === 'new-match') { const q = new URLSearchParams(query || ''); return await viewNewMatch(q.get('t'), q.get('fx')); }
    if (parts[0] === 'match') return await viewMatch(parts[1]);
    if (parts[0] === 'my-teams') return await viewMyTeams();
    if (parts[0] === 'teams') return await viewAllTeams();
    if (parts[0] === 'team') return await viewPublicTeam(parts[1]);
    if (parts[0] === 'tournament' && !parts[1]) return await viewTournaments();
    if (parts[0] === 'tournament') return await viewTournament(parts[1]);
    return await viewHome();
  } catch (e) { app.innerHTML = `<div class="card">⚠️ ${esc(e.message)}</div>`; }
}
window.addEventListener('hashchange', route);
// ---------- PWA: phone par app jaisa install ----------
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
async function installApp() {
  if (installPrompt) {
    installPrompt.prompt();
    const choice = await installPrompt.userChoice.catch(() => null);
    if (choice && choice.outcome === 'accepted') toast('App lag gaya! Home screen par icon dekho');
    installPrompt = null;
    return;
  }
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  toast(isIos
    ? 'iPhone par: neeche Share (⬆) dabao, phir "Add to Home Screen" chuno'
    : 'Browser ke menu (⋮) mein "Add to Home screen" / "Install app" chuno');
}
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
(async () => { me = (await api('/api/me').catch(() => ({}))).user || null; route(); flushQueue(); })();

// version: 20261224-16-natural-awaaz
