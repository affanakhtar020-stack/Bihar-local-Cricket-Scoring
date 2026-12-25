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
      else if (item.kind === 'super') await post(`/api/matches/${item.matchId}/super-over`, item.body);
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

// BLC Award — website ka Number 1 performance wala khiladi. Badge automatic hai:
// server har baar asal record se hisaab karta hai, jaise hi koi aur aage nikle
// badge apne aap uske naam ke saath lag jata hai.
let blcAwardId = null, blcAwardData = null;
const blcBadge = pid => pid && blcAwardId && pid === blcAwardId
  ? '<span class="blcbadge" title="BLC Award — Website ka Number 1 Player"><img src="/blc-award-badge.png" alt="">BLC Award</span>' : '';
async function loadBlcAward() {
  try {
    blcAwardData = await api('/api/blc-award');
    blcAwardId = blcAwardData.blcAwardId || null;
  } catch { /* award na aaye to badge nahi dikhega, page phir bhi khulega */ }
  return blcAwardData;
}
const nameJersey = player => esc(player.name) + (player.jerseyNumber ? ` <span class="jersey">#${player.jerseyNumber}</span>` : '') + blcBadge(player.id);
// Captain ka sunehra gol C badge — naam ke saath chipka hua, har jagah wahi
const captainBadge = '<span class="captainbadge" title="Captain" aria-label="Captain">C</span>';
const captainMark = (captainId, pid) => captainId && pid === captainId ? captainBadge : '';
// Match mein dono team ke captain — naam ke aage badge lagane ke liye
const matchCaptainMark = (m, pid) => captainMark(m?.config?.teamACaptain, pid) || captainMark(m?.config?.teamBCaptain, pid);
const wkMark = (m, pid) => pid && (pid === m?.config?.teamAWicketKeeper || pid === m?.config?.teamBWicketKeeper)
  ? '<span class="wkbadge" title="Wicket Keeper">WK</span>' : '';
const pnameCap = (m, pid) => pname(pid) + matchCaptainMark(m, pid) + wkMark(m, pid);
// Captain chunne ki haalat har picker ke liye (teamA/teamB/myTeam/tourney)
const captainChoice = { teamA: null, teamB: null, tourney: null, myTeam: null };
function captainOf(id) {
  const list = chosen[id] || [];
  if (!list.length) return null;
  return list.some(p => p.id === captainChoice[id]) ? captainChoice[id] : list[0].id;
}
function captainSelectHtml(id) {
  const list = chosen[id] || [];
  if (!list.length) return '<p class="muted" style="margin:8px 0 0">Pehle khiladi jodo — phir unhi mein se captain chuna jayega.</p>';
  const cap = captainOf(id);
  return `<div class="captainpick"><label for="${id}-captain">👑 Captain chuno — is team ka captain kaun rahega?</label>
  <select id="${id}-captain" onchange="captainChoice['${id}']=this.value;renderChosen('${id}')">
  ${list.map(p => `<option value="${esc(p.id)}"${p.id === cap ? ' selected' : ''}>${esc(p.name)} (${esc(p.id)})</option>`).join('')}
  </select></div>`;
}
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
  document.getElementById('topnav').innerHTML = (me
    ? `<span class="topuser">${esc(me.name)} <small>(${esc(me.id)})</small></span><span class="topsep">|</span><button onclick="logout()">Logout</button>`
    : `<a href="#/login"><span class="toplic">➜</span> Login</a><span class="topsep">|</span><a href="#/player-banao"><span class="toplic">👤+</span> Player Banao</a>`)
    + `<span class="topsep">|</span><a href="#/privacy-help">Privacy/Help</a>`;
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
async function viewHome() {
  // Speed: homepage ka design turant dikhao, match/stats peeche se bharo.
  // Pehle API ka intezaar hota tha, isliye app khulne mein der lagti thi.
  const matchesP = (window.__bootMatches || api('/api/matches')).catch(() => ({ matches: [] }));
  window.__bootMatches = null;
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
          : '<a class="hp-cta" href="#/player-banao"><span class="hp-cta-ic">👤</span> Player Banao — Free <span>→</span></a>'}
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
  ${youtubeChannelCard}
  ${blcAwardCardHtml()}
  <div id="homeweekly"></div>
  <section class="hp-livecard">
    <div class="hp-livehead"><span class="hp-livepill"><i></i>Live</span><h2>Live aur haal ke match</h2>
      <a class="hp-viewall" href="#/live">View All →</a></div>
    <div id="homematches"><div class="hp-nomatch">Match load ho rahe hain…</div></div>
  </section>
  <div id="homeannounce"></div>
  <p class="center muted"><a href="#/privacy-help">Privacy aur Help — data suraksha aur website kaise use karein</a></p>
  ${window.matchMedia('(display-mode: standalone)').matches || navigator.standalone ? '' :
  `<section class="card installcard"><span style="font-size:26px">📱</span>
    <div class="grow"><h3>Phone par App Lagao</h3>
    <div class="muted">Home screen par icon aa jayega, net na ho to bhi scoring chalegi.</div></div>
    <button class="btn" onclick="installApp()">App Lagao</button></section>`}
  </div>`;
  matchesP.then(({ matches }) => {
    const box = document.getElementById('homematches');
    if (box) box.innerHTML = matches.length ? matches.slice(0, 3).map(homeMatchRow).join('')
      : '<div class="hp-nomatch"><span class="hp-quote">“</span> Abhi koi match nahi hai. Pehla match aap shuru karo!”</div>';
  });
  // Live ginati — asal database se. API fail ho to patti chhup jaye, error na dikhe.
  try {
    const statsP = window.__bootStats || api('/api/stats');
    window.__bootStats = null;
    const s = await statsP;
    const box = document.getElementById('homestats');
    if (box) box.innerHTML = `<div class="hp-stats">
      <div class="hp-stat gold"><span class="hp-stat-ic">👥</span><div><b>${Number(s.players) || 0}</b><span>Players Jud Chuke Hain</span></div></div>
      <div class="hp-stat blue"><span class="hp-stat-ic">🏆</span><div><b>${Number(s.matches) || 0}</b><span>Matches</span></div></div>
      <div class="hp-stat purple"><span class="hp-stat-ic">🗓️</span><div><b>${Number(s.tournaments) || 0}</b><span>Tournaments</span></div></div>
    </div>`;
  } catch { /* stats na aaye to kuch mat dikhao */ }
  announcementsHtml().then(html => {
    const box = document.getElementById('homeannounce');
    if (box) box.innerHTML = html;
  }).catch(() => {});
  loadWeeklyBest();
}
async function viewLive() {
  const { matches } = await api('/api/matches');
  const ann = await announcementsHtml().catch(() => '');
  app.innerHTML = ann + `<h2>Live Match</h2>` + (matches.filter(m => m.status === 'live').map(matchCard).join('') ||
    '<div class="card muted">Abhi koi match live nahi hai.</div>') +
    `<h2>Ho chuke match</h2>` + matches.filter(m => m.status !== 'live').map(matchCard).join('');
}

function authForm(isRegister) {
  if (isRegister) return viewPlayerBanao();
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
  <p class="muted center">${isRegister ? 'Code aapke email par jayega. Code dalne par hi account khulega.<br>Pehle se account hai? <a href="#/login"><strong>Sign In</strong></a>' : 'Password bhool gaye? <a href="#/forgot-password"><strong>Password Bhool Gaye?</strong></a><br>Account nahi hai? <a href="#/player-banao"><strong>Player Banao</strong></a>'}</p></div>`;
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

// ---------- Player Banao (ek hi page par poori jaankari — photo, naam, mobile,
// role, batting/bowling style, jersey; account email code se hi khulega) ----------
// Team/match/tournament mein khiladi jodte waqt "Naya Player Banao" dabane par
// yahi page khulta hai; player bante hi wapas usi list mein jud jata hai.
function openPlayerBanao(pick) {
  try { sessionStorage.setItem('blcs-player-banao-ctx',
    JSON.stringify({ pick: pick || null, from: location.hash || '#/' })); } catch {}
  location.hash = '#/player-banao';
}
function playerBanaoCtx() {
  try { return JSON.parse(sessionStorage.getItem('blcs-player-banao-ctx')) || {}; }
  catch { return {}; }
}
// Naya bana khiladi wapas team/match ki list mein apne aap jud jaye
function consumePendingPick(pickId) {
  let pend = null;
  try { pend = JSON.parse(sessionStorage.getItem('blcs-pending-pick')); } catch {}
  if (!pend || pend.pick !== pickId || !pend.player) return;
  try { sessionStorage.removeItem('blcs-pending-pick'); } catch {}
  if (!chosen[pickId].some(p => p.id === pend.player.id)) {
    chosen[pickId].push(pend.player);
    renderChosen(pickId);
    toast(`${pend.player.name} (${pend.player.id}) list mein jud gaya`);
  }
}
const newPlayerBtn = pick =>
  `<button type="button" class="btn ghost newplayerbtn" onclick="openPlayerBanao('${pick}')">➕ Naya Player Banao — yahin se Player ID milegi</button>`;
function viewPlayerBanao() {
  const ctx = playerBanaoCtx();
  const sel = (name, options) => `<select name="${name}">${options.map(([v, t]) =>
    `<option value="${v}">${t}</option>`).join('')}</select>`;
  app.innerHTML = `<div class="card pb-card">
  <div class="pb-head"><img class="pb-logo" src="/logo.png" alt="Bihar Local Cricket logo">
    <div><h2>👤 Player Banao</h2>
    <p class="muted">Ek hi page par poori jaankari bharo, Player ID mil jayegi — bilkul FREE.<br>
    <small>Founder &amp; Owner: Affan Ansari, Gaya (Bihar)</small></p></div></div>
  ${me ? `<p class="pb-note">Aap <strong>${esc(me.name)} (${esc(me.id)})</strong> se login hain. Dost ka naya player bana rahe ho to uska email likho — code usi ke email par jayega, usi se poochh kar dalo. Aapka login waisa hi rahega, naya khiladi Player ID se jud jayega.</p>` : ''}
  <form id="pbform">
    <div class="pb-photo">
      <button type="button" class="pb-dpbtn" id="pb-dpbtn" aria-label="Photo lagao">
        <span class="pb-dpwrap" id="pb-dpwrap"><span class="avatar big initial">?</span><span class="pf-cam">${pfCam}</span></span>
      </button>
      <p class="muted">Photo par tap karo — gallery se DP lagegi, crop bhi hoga (chaaho to)</p>
      <input id="pb-dpfile" type="file" accept="image/*" hidden>
    </div>
    <label>Poora Naam *</label><input name="name" required placeholder="Jaise: Rahul Kumar" autocomplete="name">
    <div class="row"><div><label>Mobile Number</label>
      <input name="mobile" type="tel" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="9876543210"></div>
    <div><label>Jersey Number (1-999)</label>
      <input name="jerseyNumber" type="number" min="1" max="999" inputmode="numeric" placeholder="Jaise: 18"></div></div>
    <p class="pb-hint">Jersey number ek baar choose kiya to wahi pakka, baad mein badlega nahi. Mobile sirf jaankari ke liye hai — phone par code nahi aayega, number sabko dikhega bhi nahi.</p>
    <div class="row"><div><label>Role</label>${sel('role', [['Batsman', 'Batsman'], ['Bowler', 'Bowler'], ['All-rounder', 'All-Rounder'], ['Wicket-keeper', 'Wicket-Keeper']])}</div>
    <div><label>Batting Style</label>${sel('battingHand', [['Right', 'Right-Hand'], ['Left', 'Left-Hand']])}</div></div>
    <div class="row"><div><label>Bowling Hand</label>${sel('bowlingHand', [['Right', 'Right-Arm'], ['Left', 'Left-Arm']])}</div>
    <div><label>Bowling Style</label>${sel('bowlingStyle', [['None', 'Bowling nahi karta'], ['Fast', 'Fast'], ['Medium', 'Medium'], ['Spin', 'Spin'], ['Off-Spin', 'Off-Spin'], ['Leg-Spin', 'Leg-Spin']])}</div></div>
    <div class="row"><div><label>Batting Position</label>${sel('battingPosition', [['Opener', 'Opener'], ['Middle Order', 'Middle Order'], ['Finisher', 'Finisher'], ['Tail Ender', 'Tail Ender']])}</div>
    <div><label>Gaon / Sheher</label><input name="city" placeholder="Jaise: Gaya"></div></div>
    <label>Email (Gmail) *</label><input name="email" type="email" required placeholder="Email ID likho" autocomplete="email">
    <label>Password * (kam se kam 6 akshar)</label>
    <input name="password" type="password" required minlength="6" placeholder="Password likho" autocomplete="new-password">
    <label>Apna 4-Ank Ka PIN (chaaho to abhi set karo)</label>
    <input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="4 ank ka PIN" autocomplete="new-password">
    <p class="pb-hint">🔐 PIN ground ke liye hai — phone na ho to captain ke phone par apna PIN daal kar match approve kar sakoge, Email OTP ki zaroorat nahi padegi. PIN sirf khiladi ko pata ho, kisi ko mat batao. Abhi na set karo to baad mein profile se set ho jayega.</p>
    <p class="pb-hint">Code email par jayega. Code dalne par hi account khulega aur Player ID milegi — bina Player ID koi match mein add nahi hoga.</p>
    <button class="btn authbtn" id="pb-submit">Email par Code Bhejo</button>
  </form>
  <div id="pb-codebox"></div>
  <p class="muted center">Pehle se account hai? <a href="#/login"><strong>Sign In Karo</strong></a></p>
  </div>`;
  let pendingDp = null;
  const dpFile = document.getElementById('pb-dpfile');
  document.getElementById('pb-dpbtn').onclick = () => dpFile.click();
  dpFile.onchange = async () => {
    const file = dpFile.files[0]; dpFile.value = '';
    if (!file) return;
    try {
      const data = await openCropper(file);
      if (!data) return;
      pendingDp = data;
      document.getElementById('pb-dpwrap').innerHTML =
        `<img class="avatar big" src="${data}" alt=""><span class="pf-cam">${pfCam}</span>`;
    } catch (err) { toast(err.message); }
  };
  const form = document.getElementById('pbform');
  form.onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(form));
    if (pendingDp) fd.photo = pendingDp;
    const btn = document.getElementById('pb-submit');
    btn.disabled = true; btn.textContent = 'Code bheja ja raha hai…';
    try {
      await post('/api/register', fd);
      toast('Code email par bheja gaya hai');
      document.getElementById('pb-codebox').innerHTML = `<hr>
        <label>${esc(fd.email)} par aaya 6-ank ka code dalo</label>
        <input id="pb-otp" inputmode="numeric" maxlength="6" placeholder="123456" autocomplete="one-time-code">
        <button class="btn ok" style="width:100%" id="pb-verify">Code Daal Kar Player Banao</button>
        <p class="muted center">Code nahi aaya? Ek minute baad upar wala button dobara dabao.</p>`;
      document.getElementById('pb-otp').focus();
      document.getElementById('pb-verify').onclick = async () => {
        try {
          const d = await post('/api/register/verify',
            { email: fd.email, code: document.getElementById('pb-otp').value, keepSession: !!me });
          if (!me) { me = d.user; nav(); }
          playerBanaoSuccess(d.user, ctx);
        } catch (err) { toast(err.message); }
      };
    } catch (err) { toast(err.message); }
    btn.disabled = false; btn.textContent = 'Email par Code Bhejo';
  };
}
function playerBanaoSuccess(user, ctx) {
  try { sessionStorage.removeItem('blcs-player-banao-ctx'); } catch {}
  if (ctx && ctx.pick)
    try { sessionStorage.setItem('blcs-pending-pick',
      JSON.stringify({ pick: ctx.pick, player: { id: user.id, name: user.name } })); } catch {}
  const back = ctx && ctx.from && ctx.from !== '#/player-banao' ? ctx.from : null;
  app.innerHTML = `<div class="card pb-card center">
    <div class="pb-tick">✓</div>
    <h2>Player Ban Gaya!</h2>
    <p><strong>${nameJersey(user)}</strong><br><span class="muted">${esc(user.style || '')}${user.mobile ? ' • 📱 ' + esc(user.mobile) : ''}</span></p>
    <p class="muted" style="margin-bottom:4px">Player ID — yehi ID se khiladi team/match mein judega</p>
    <div class="pb-id">${esc(user.id)}</div>
    <button type="button" class="btn ghost" onclick="copyPlayerId('${esc(user.id)}')">📋 Player ID Copy Karo</button>
    <p class="pb-note" style="text-align:left">Match ya tournament mein add karne par khiladi ko approve karna hoga — Email OTP se, ya ground par apne 4-ank ke PIN se. ${user.hasPin ? 'PIN set ho gaya hai.' : 'PIN abhi set nahi hai — khiladi apni profile se set kar le, tab tak Email OTP chalega.'} Password khiladi ko bata do, woh baad mein badal sakta hai. PIN kisi ko mat batao.</p>
    <div class="row">
      ${back ? `<a class="btn" href="${esc(back)}">↩ Wapas Jao, Khiladi Jodo</a>` : ''}
      <a class="btn ${back ? 'ghost' : ''}" href="#/player/${esc(user.id)}">Player ki Profile Dekho</a>
      ${back ? '' : '<a class="btn ghost" href="#/">Home</a>'}
    </div>
  </div>`;
  window.scrollTo(0, 0);
}
async function copyPlayerId(id) {
  try { await navigator.clipboard.writeText(id); toast('Player ID copy ho gayi: ' + id); }
  catch { toast('Player ID: ' + id); }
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
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePlayerSearch(); closeDotMenu(); } });

// ---------- 3 dot menu (⋮) — saare feature ek jagah ----------
// Aage nayi cheez add karni ho to bas is list mein ek line aur jod do:
// { icon: '🏏', label: 'Naam', small: 'chhoti jaankari', href: '#/page' }
// Search jaisi cheez ke liye href ki jagah action: 'search' rakho.
const DOT_MENU_ITEMS = [
  { icon: '🏆', label: 'BLC Award', small: 'Website ka Number 1 khiladi', href: '#/blc-award', highlight: true },
  { icon: '⭐', label: 'Top Ranking Player', small: 'Rank 1 par kaun, aap kitne rank par', href: '#/top-ranking' },
  { icon: '▶', label: 'YouTube Channel — Video Dekh Kar Seekho', small: 'Episode 1 se 9 tak sab samjhaya hai', href: 'https://www.youtube.com/@BiharLocalCricketScoring', external: true },
  { icon: '🟠', label: 'Orange Cap Race', small: 'Sabse zyada run wale khiladi', href: '#/players?cap=orange' },
  { icon: '🟣', label: 'Purple Cap Race', small: 'Sabse zyada wicket wale khiladi', href: '#/players?cap=purple' },
  { icon: '👑', label: 'Captain Wale Khiladi', small: 'Teamon ke captain, asal record se', href: '#/captains' },
  { icon: '⚖️', label: 'Khiladi Ki Tulna', small: 'Do khiladi ka record aamne-saamne', href: '#/compare' },
  { icon: '🏏', label: 'Tournament', small: 'Points table, fixtures, final', href: '#/tournament' },
  { icon: '👥', label: 'Saari Team', small: 'Sab team aur unke khiladi', href: '#/teams' },
  { icon: '🔍', label: 'Khiladi Search', small: 'Naam ya Player ID se dhundho', action: 'search' },
  { icon: '📺', label: 'YouTube Live', small: 'Live video wale match', href: '#/youtube-live' },
  { icon: '❓', label: 'Help / Madad', small: 'Website kaise use karein', href: '#/privacy-help?section=help' },
  { icon: '🔒', label: 'Privacy', small: 'Tumhara data surakshit hai', href: '#/privacy-help?section=privacy' },
];
function renderDotMenu() {
  const list = document.getElementById('dotmenulist');
  if (!list) return;
  list.innerHTML = DOT_MENU_ITEMS.map((item, i) =>
    `<button type="button" class="dotmenu-item${item.highlight ? ' highlight' : ''}" onclick="dotMenuGo(${i})">
      <span class="dotmenu-ic${item.external ? ' ytplay-ic' : ''}" aria-hidden="true">${item.icon}</span>
      <span class="dotmenu-label">${esc(item.label)}${item.small ? `<small>${esc(item.small)}</small>` : ''}</span>
      <span class="dotmenu-go" aria-hidden="true">›</span></button>`).join('');
}
function openDotMenu() {
  renderDotMenu();
  document.getElementById('dotmenu').hidden = false;
  document.body.classList.add('dotmenu-open');
  document.getElementById('dotmenubtn')?.setAttribute('aria-expanded', 'true');
}
function closeDotMenu() {
  const menu = document.getElementById('dotmenu');
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  document.body.classList.remove('dotmenu-open');
  document.getElementById('dotmenubtn')?.setAttribute('aria-expanded', 'false');
}
function toggleDotMenu() {
  document.getElementById('dotmenu').hidden ? openDotMenu() : closeDotMenu();
}
function dotMenuGo(i) {
  const item = DOT_MENU_ITEMS[i];
  closeDotMenu();
  if (!item) return;
  if (item.action === 'search') { openPlayerSearch(); return; }
  if (!item.href) return;
  if (item.external) { window.open(item.href, '_blank', 'noopener'); return; }
  if (location.hash === item.href) route();
  else location.hash = item.href;
}
renderDotMenu();

// YouTube channel card — homepage par Top Ranking button wali jagah, utna hi space.
// Jisko website samajh na aaye, woh video dekh kar sab samajh jaye.
const YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@BiharLocalCricketScoring';
const youtubeChannelCard = `<a class="toprankbtn ytchannelcard" href="${YOUTUBE_CHANNEL_URL}" target="_blank" rel="noopener"
  aria-label="YouTube Par Seekho — Bihar Local Cricket Scoring channel kholo">
  <span class="ytplay" aria-hidden="true"><span class="ytplay-tri"></span></span>
  <span class="grow"><b>YouTube Par Seekho — Video Dekh Kar Sab Samajh Jao</b><br><small>Bihar Local Cricket Scoring channel par har feature ka video hai</small></span>
  <span class="hp-arrow">→</span></a>`;
// Top Ranking Player ka saaf option — Khiladi page par (homepage par ab YouTube card hai,
// Top Ranking page aur 3 dot menu wala link waise hi hain)
const topRankingBtn = `<a class="toprankbtn" href="#/top-ranking"><span class="toprankbtn-ic">🏆</span>
  <span class="grow"><b>Top Ranking Player</b><br><small>Dekho Rank 1 par kaun hai — aur aap kitne rank par hain</small></span>
  <span class="hp-arrow">→</span></a>`;
// Homepage ka BLC Award card — trophy ke saath abhi ka Number 1 khiladi
function blcAwardCardHtml() {
  const h = blcAwardData && blcAwardData.holder;
  return `<a class="blcawardcard" id="blcawardcard" href="#/blc-award">
    <img class="blcawardcard-trophy" src="/blc-award-badge.png" alt="BLC Award trophy">
    <span class="grow"><b>BLC Award</b><br>
    <small>${h ? `Abhi Number 1: <strong>${esc(h.name)}</strong>${h.jerseyNumber ? ' #' + h.jerseyNumber : ''} — ${h.points} pts`
      : 'Website ka Number 1 khiladi kaun hoga? Pehla match khelte hi award banna shuru hoga'}</small></span>
    <span class="hp-arrow">→</span></a>`;
}
async function viewBlcAward() {
  app.innerHTML = `<div class="card muted">BLC Award load ho raha hai…</div>`;
  const d = await loadBlcAward();
  if (!d) { app.innerHTML = '<div class="card muted">BLC Award abhi load nahi ho paya. Thodi der mein phir try karo.</div>'; return; }
  const h = d.holder, mo = d.monthly || {};
  const monthCard = (title, pl, line) => `<div class="blcmonth">
      <div class="blcmonth-title">${title}</div>
      ${pl ? `<a class="blcmonth-player" href="#/player/${pl.id}">${avatar(pl, 'small')}
        <span class="grow"><strong>${nameJersey(pl)}</strong><br><span class="muted">${line(pl)}</span></span></a>`
        : '<p class="muted" style="margin:4px 0 0">Is mahine abhi koi record nahi — match khelte hi naam yahan aayega.</p>'}
    </div>`;
  app.innerHTML = `<div class="card blcawardpage">
    <img class="blcaward-trophy" src="/blc-award-trophy.png" alt="BLC Award trophy — Owner: Affan Ansari">
    <h2>BLC Award</h2>
    <p class="muted" style="margin:4px 0 0">Poori website mein sabse best performance wala khiladi — Number 1.<br>
    <small>Founder &amp; Owner: Affan Ansari, Gaya (Bihar)</small></p>
    ${h ? `<div class="blcholder">
      <a class="blcholder-player" href="#/player/${h.id}">${avatar(h, 'big')}
        <span class="grow"><strong>${nameJersey(h)}</strong><br>
        <span class="muted">${esc(h.style || '')}${h.city ? ' • ' + esc(h.city) : ''}</span></span></a>
      <div class="blcholder-stats">
        <div><b>${h.points}</b><span>Points</span></div>
        <div><b>${h.career.matches}</b><span>Match</span></div>
        <div><b>${h.career.runs}</b><span>Run</span></div>
        <div><b>${h.career.wickets}</b><span>Wicket</span></div>
        <div><b>${h.career.motm}</b><span>Man of the Match</span></div>
      </div>
      ${d.runnerUp ? `<p class="muted" style="margin:8px 0 0">Uske peeche Rank 2 par <strong>${esc(d.runnerUp.name)}</strong> — ${d.runnerUp.points} pts. Aage nikalte hi award apne aap uske paas chala jayega.</p>` : ''}
    </div>`
    : `<div class="blcholder"><p style="margin:0">Abhi kisi khiladi ke points nahi bane hain, isliye BLC Award abhi kisi ke paas nahi hai.</p>
      <p class="muted" style="margin:6px 0 0">Pehla match khelte hi award banna shuru hoga — jo sabse aage hoga, trophy usi ke profile par lagegi.</p></div>`}
    <div class="blcrules">
      <h3>Award ka Niyam</h3>
      <p>Points ka hisaab: <strong>Run + (Wicket × 20) + (Man of the Match × 30)</strong> — Top Ranking Player wala hi hisaab hai.</p>
      <p>Website par jitne bhi account bane hain, un sab mein se sabse zyada points wala khiladi Number 1 hota hai aur BLC Award ka badge uske profile, ranking, search aur scorecard mein naam ke saath lagta hai.</p>
      <p>Ye bilkul automatic hai — jaise hi koi naya khiladi usse behtar performance karke aage nikalta hai, badge apne aap uske profile par chala jata hai. Haath se kuch badalna nahi padta.</p>
      <p>Points barabar ho jayein to pehle zyada run, phir zyada wicket, phir zyada Man of the Match, phir zyada match khele hue khiladi aage rahega.</p>
      <p><a href="#/top-ranking"><strong>Top Ranking Player ki poori list dekho →</strong></a></p>
    </div>
  </div>
  <div class="card">
    <h3>🏆 ${esc(mo.monthLabel || 'Is Mahine')} ke Award</h3>
    <p class="muted" style="margin:4px 0 10px">Is mahine ke asal match record se — mahina badalte hi naye award banna shuru ho jate hain.</p>
    ${monthCard('Mahine Ka Best Batsman', mo.batsman, pl => `${pl.career.runs} run • ${pl.career.matches} match`)}
    ${monthCard('Mahine Ka Best Bowler', mo.bowler, pl => `${pl.career.wickets} wicket • ${pl.career.matches} match`)}
    ${monthCard('Mahine Ka Best All-Rounder', mo.allRounder, pl => `${pl.career.runs} run + ${pl.career.wickets} wicket • ${pl.points} pts`)}
    ${monthCard('Sabse Zyada Chauke-Chhakke — Power Hitter', mo.powerHitter, pl => `${pl.career.fours} chauke • ${pl.career.sixes} chhakke`)}
  </div>`;
}
async function viewTopRanking() {
  app.innerHTML = `<div class="card"><h2>🏆 Top Ranking Player</h2>
    <p class="muted" style="margin:4px 0 0">Poori website ke saare khiladi ek hi list mein — sabse best player Rank 1 par, phir 2, 3, 4…</p>
    <p class="muted" style="margin:4px 0 0;font-size:12.5px">Points ka hisaab: Run + (Wicket × 20) + (Man of the Match × 30)</p></div>
    <div id="topranking"><div class="card muted">Ranking load ho rahi hai…</div></div>`;
  const box = document.getElementById('topranking');
  try {
    const d = await api('/api/leaderboard');
    const list = d.topRanking || [];
    const medal = r => r === 1 ? '🥇 ' : r === 2 ? '🥈 ' : r === 3 ? '🥉 ' : '';
    const row = p => `<div class="rankrow${me && p.id === me.id ? ' merow' : ''}">
      <span class="ranknum">${p.rank}</span>${avatar(p, 'small')}
      <span class="grow"><a href="#/player/${p.id}">${medal(p.rank)}${nameJersey(p)}</a>${me && p.id === me.id ? ' <span class="meyou">Aap</span>' : ''}<br>
      <span class="muted">${p.career.matches} match • ${p.career.runs} run • ${p.career.wickets} wicket • ${p.career.motm} Man of the Match</span></span>
      <strong style="color:var(--yellow)">${p.points} pts</strong></div>`;
    const myHtml = d.myRank
      ? `<div class="card myrankcard">⭐ <b>Aapka Rank: ${d.myRank.rank}</b> <span class="muted">(${d.myRank.totalPlayers} khiladiyon mein • ${d.myRank.points} pts)</span></div>`
      : `<div class="card myrankcard">⭐ Apna rank dekhne ke liye <a href="#/login"><b>login karo</b></a> — phir yahan "Aapka Rank" saaf dikhega.</div>`;
    const emptyNote = !d.matchesPlayed
      ? `<p class="muted">Abhi koi match nahi khela gaya hai, isliye sabke points 0 hain. Pehla match khelte hi asal ranking banna shuru hogi — run, wicket aur Man of the Match ke hisaab se Rank 1, 2, 3 bante jayenge.</p>`
      : '';
    box.innerHTML = myHtml + `<div class="card"><h3>🏆 Top Ranking Player — Poori List</h3>
      ${emptyNote}
      ${list.length ? list.map(row).join('') : '<p class="muted">Abhi koi khiladi nahi hai. Pehla account bante hi naam yahan aayega.</p>'}
      </div>`;
  } catch {
    box.innerHTML = '<div class="card muted">Ranking abhi load nahi ho payi. Thodi der mein phir try karo.</div>';
  }
}
// Captain Wale Khiladi — save ki hui teamon ke captain, asal record se (nakli naam nahi)
async function viewCaptains() {
  app.innerHTML = `<div class="card"><h2>👑 Captain Wale Khiladi</h2>
    <p class="muted" style="margin:4px 0 0">Website par bani teamon ke captain — asal record se. Team bante hi captain ka naam yahan apne aap aa jayega.</p></div>
    <div id="captainlist"><div class="card muted">Captain load ho rahe hain…</div></div>`;
  const box = document.getElementById('captainlist');
  try {
    const { teams } = await api('/api/teams');
    const byCaptain = new Map();
    for (const t of teams) {
      if (!t.captain) continue;
      if (!byCaptain.has(t.captain.id)) byCaptain.set(t.captain.id, { captain: t.captain, teams: [] });
      byCaptain.get(t.captain.id).teams.push(t);
    }
    const list = [...byCaptain.values()];
    box.innerHTML = list.length
      ? `<div class="card">${list.map(({ captain, teams: capTeams }) =>
          `<a class="searchresult" href="#/player/${esc(captain.id)}">${avatar(captain)}
            <span class="grow"><strong>${nameJersey(captain)}</strong>${captainBadge} <span class="chip">${esc(captain.id)}</span><br>
            <span class="muted">👑 Captain: ${capTeams.map(t => esc(t.name) + (t.city ? ' (' + esc(t.city) + ')' : '')).join(', ')}</span></span>
            <span class="go">›</span></a>`).join('')}</div>`
      : `<div class="card center"><div style="font-size:40px">👑</div>
         <h3>Abhi koi team nahi bani hai</h3>
         <p class="muted">Pehli team bante hi uske captain ka naam yahan dikhega.</p>
         <a class="btn" href="#/my-teams">Apni Team Banao</a></div>`;
  } catch {
    box.innerHTML = '<div class="card muted">Captain abhi load nahi ho paye. Thodi der mein phir try karo.</div>';
  }
}
// YouTube Live — jin matchon par live video ka link laga hai, woh yahan dikhenge
async function viewYoutubeLive() {
  app.innerHTML = `<div class="card"><h2>📺 YouTube Live</h2>
    <p class="muted" style="margin:4px 0 0">Jis match par YouTube live ka link laga hoga, woh match yahan dikhega — dabate hi score ke saath live video khulega.</p>
    <p class="muted" style="margin:6px 0 0;font-size:12.5px">Apne match par live link lagana ho to match page kholo — match banane wala ya dusra scorer wahan YouTube Live panel mein link laga sakta hai.</p></div>
    <div id="ytlivelist"><div class="card muted">Live match load ho rahe hain…</div></div>`;
  const box = document.getElementById('ytlivelist');
  try {
    const { matches } = await api('/api/matches');
    const live = (matches || []).filter(m => m.youtubeUrl);
    box.innerHTML = live.length
      ? live.map(m => `<a class="card searchresult" href="#/match/${esc(m.id)}" style="margin-bottom:14px">
          <span style="font-size:26px">📺</span>
          <span class="grow"><strong>${esc(m.config?.teamA || 'Team A')} vs ${esc(m.config?.teamB || 'Team B')}</strong><br>
          <span class="muted">${m.status === 'live' ? '🔴 Live chal raha hai' : esc(m.result || 'Match dekho')}</span></span>
          <span class="go">›</span></a>`).join('')
      : `<div class="card center"><div style="font-size:40px">📺</div>
         <h3>Abhi kisi match par YouTube live nahi hai</h3>
         <p class="muted">Match banane wala match page par live link lagayega to woh match yahan dikhega.</p>
         <a class="btn" href="#/live">Live Match Dekho</a></div>`;
  } catch {
    box.innerHTML = '<div class="card muted">Live match abhi load nahi ho paye. Thodi der mein phir try karo.</div>';
  }
}
async function viewPlayers(cap) {
  app.innerHTML = topRankingBtn + blcAwardCardHtml() + `<button type="button" class="btn newplayerbtn big" onclick="openPlayerBanao(null)">➕ Naya Player Banao — Photo, Mobile, Role sab ek page par</button>` + `<div class="card"><h2>Khiladi Dhundho</h2>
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
      `<div class="card" id="orange-cap-race"><h3>🧢 Orange Cap Race — Sabse Zyada Run</h3>
       ${topRuns.length ? topRuns.map((p, i) => row(p, i, p.career.runs, 'run')).join('') : '<p class="muted">Abhi koi match nahi hua — pehla match hote hi yahan naam aayega.</p>'}</div>
       <div class="card" id="purple-cap-race"><h3>🧢 Purple Cap Race — Sabse Zyada Wicket</h3>
       ${topWickets.length ? topWickets.map((p, i) => row(p, i, p.career.wickets, 'wicket')).join('') : '<p class="muted">Abhi kisi ne wicket nahi liya hai.</p>'}</div>`;
    // 3 dot menu se Orange/Purple Cap dabaye to seedha wahi card dikhe
    if (cap === 'orange' || cap === 'purple')
      document.getElementById(cap + '-cap-race')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch { /* leaderboard na aaye to kuch mat dikhao */ }
}
const pfCam = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5 7.2 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.2L15 3.5H9zm3 4a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>';
async function viewPlayer(id) {
  const { player, career, recentMatches, followers, following } = await api('/api/players/' + id);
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
    Batting: ${esc(player.battingHand)}-hand • Bowling: ${esc(player.bowlingHand)}-arm ${esc(player.bowlingStyle)}${isMe && me.mobile ? `<br>📱 Mobile: ${esc(me.mobile)} <span class="muted">(sirf aapko dikhta hai)</span>` : ''}</p>
    ${blcAwardId && player.id === blcAwardId ? `<a class="pf-blcaward" href="#/blc-award">
      <img src="/blc-award-badge.png" alt=""><span><b>BLC Award</b> — Website ka Number 1 Player</span><span class="hp-arrow">→</span></a>` : ''}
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
    <div class="pf-actions">
      <button type="button" class="btn" onclick="shareDigitalCard('${player.id}')">🪪 Digital Card Banao / Share Karo</button>
      <a class="btn ghost" href="#/compare?a=${player.id}">⚖️ Tulna Karo</a>
    </div>
    ${!isMe ? `<div class="pf-actions" style="align-items:center">${followBtn('player', player.id, following, followers)}
      <span class="muted" style="font-size:12px">Follow karoge to iske match ki khabar ghanti mein milegi</span></div>` : ''}
    ${badgesHtml(career)}
    ${isMe ? `<div class="pf-actions"><a class="btn orange" href="#/my-teams">Meri Team</a>
      <button type="button" class="btn ghost" onclick="toggleEditProfile()">✏️ Profile Sudharo</button>
      <button type="button" class="btn ghost" onclick="downloadBackup()">⬇️ Mera Data Backup</button>
      ${me.isAdmin ? '<a class="btn" href="#/admin">👑 Admin Panel</a>' : ''}</div>
      <div id="editprofilebox" hidden>${editProfileForm({ ...player, mobile: me.mobile || '' })}</div>
      ${pinCardHtml()}
      <div class="card" id="mymatchesbox"><h3>🏏 Mere Match</h3>
      <p class="muted">Jin matchon mein aap jode gaye ho, woh yahan dikhenge. Koi match aapka nahi hai to "Ye Main Nahi Tha" dabao — woh aapke career record se hat jayega.</p>
      <div id="mymatcheslist"><p class="muted">Load ho raha hai…</p></div></div>` : ''}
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
  if (isMe) loadMyMatches();
}
// ---------- PIN card (profile par) — set / badlo, PIN kabhi dikhta nahi ----------
function pinCardHtml() {
  const has = !!(me && me.hasPin);
  return `<div class="card pincard"><h3>🔐 Mera PIN ${has ? '<span class="chip okchip">✓ PIN Set Hai</span>' : '<span class="chip warnchip">PIN Set Nahi Hai</span>'}</h3>
  <p class="muted">Ground par phone na ho to captain ke phone par apna 4-ank ka PIN daal kar match approve kar sakte ho — Email OTP ki zaroorat nahi. PIN sirf aapko pata ho, <strong>kisi ko mat batao</strong>. Galat PIN baar-baar dalne par PIN wala raasta kuch der band ho jata hai.</p>
  ${has ? `<label>Purana PIN (badalne ke liye)</label>
    <input id="pin-current" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="Purana 4-ank PIN" autocomplete="current-password">
    <p class="muted">Purana PIN yaad nahi? <a href="javascript:void(0)" onclick="sendPinCode()">Email par code mangao</a></p>
    <div id="pin-codebox" hidden><label>Email par aaya code</label>
    <input id="pin-emailcode" inputmode="numeric" maxlength="6" placeholder="6-ank ka code" autocomplete="one-time-code"></div>` : ''}
  <label>${has ? 'Naya PIN (4 ank)' : 'Apna PIN Chuno (4 ank)'}</label>
  <input id="pin-new" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="4 ank ka PIN" autocomplete="new-password">
  <button type="button" class="btn" style="width:100%;margin-top:8px" onclick="savePin()">${has ? 'PIN Badlo' : 'PIN Set Karo'}</button></div>`;
}
async function sendPinCode() {
  try {
    const d = await post('/api/me/pin/code', {});
    toast(d.message);
    const box = document.getElementById('pin-codebox');
    if (box) { box.hidden = false; document.getElementById('pin-emailcode').focus(); }
  } catch (e) { toast(e.message); }
}
async function savePin() {
  const newPin = document.getElementById('pin-new').value.trim();
  if (!/^\d{4}$/.test(newPin)) { toast('PIN sirf 4 ank ka rakho'); return; }
  const body = { newPin };
  const cur = document.getElementById('pin-current');
  const code = document.getElementById('pin-emailcode');
  if (cur && cur.value.trim()) body.currentPin = cur.value.trim();
  else if (code && code.value.trim()) body.emailCode = code.value.trim();
  try {
    const d = await post('/api/me/pin', body);
    me.hasPin = true; toast(d.message); viewPlayer(me.id);
  } catch (e) { toast(e.message); }
}
// ---------- Mere match + "Ye Main Nahi Tha" ----------
const approvalMethodText = m => ({ pin: '🔐 PIN se (ground par)', email_otp: '📧 Email OTP se',
  self: '✓ Ek-tap (apne account se)', creator: 'Match banane wala' })[m] || '';
async function loadMyMatches() {
  const box = document.getElementById('mymatcheslist');
  if (!box) return;
  try {
    const { matches } = await api('/api/my/joined-matches');
    if (!matches.length) { box.innerHTML = '<p class="muted">Abhi aap kisi match mein nahi jode gaye ho.</p>'; return; }
    box.innerHTML = matches.map(m => `<div class="mymatchrow">
      <span class="grow"><a href="#/match/${m.matchId}"><strong>${esc(m.teamA)} vs ${esc(m.teamB)}</strong></a><br>
      <span class="muted">${esc(m.result || m.status)} • Banaya: ${esc(m.creatorName)}${m.method ? ' • Approval: ' + approvalMethodText(m.method) : ''}${m.hasPhoto ? ' • 📷 ground photo' : ''}</span>
      ${m.disputed ? '<br><span class="chip warnchip">Record se hata hua hai</span>' : ''}</span>
      ${!m.disputed && m.creatorId !== me.id ? `<button type="button" class="btn ghost dangerbtn" onclick="notMeMatch('${m.matchId}')">Ye Main Nahi Tha</button>` : ''}
      </div>`).join('');
  } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
}
async function notMeMatch(matchId) {
  if (!confirm('Pakka? Ye match aapke career record se hat jayega aur match banane wale ko khabar jayegi.')) return;
  try {
    const d = await post(`/api/matches/${matchId}/not-me`, {});
    toast(d.message); viewPlayer(me.id);
  } catch (e) { toast(e.message); }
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
    <div class="row"><div><label>Mobile Number</label>
      <input name="mobile" type="tel" inputmode="numeric" maxlength="13" value="${esc(p.mobile || '')}" placeholder="9876543210"></div>
    <div><label>Gaon / Sheher</label><input name="city" value="${esc(p.city || '')}" placeholder="Jaise: Gaya"></div></div>
    <p class="muted">Mobile number sirf aapko dikhta hai, sabko nahi. Phone par code nahi aata.</p>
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
  <div id="${id}-results"></div><div id="${id}-chosen"></div><div id="${id}-captainbox"></div>
  ${newPlayerBtn(id)}`;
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
  <div id="${id}-results"></div><div id="${id}-chosen" class="nm-chosen"></div><div id="${id}-captainbox"></div>
  ${newPlayerBtn(id)}</section>`;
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
    || `<p class="muted">Nahi mila. Bina Player ID koi add nahi hoga.</p>${newPlayerBtn(id)}`;
}
function pickPlayer(id, pid, name) {
  if (!chosen[id].some(p => p.id === pid)) chosen[id].push({ id: pid, name });
  renderChosen(id);
}
function renderChosen(id) {
  const cap = captainOf(id);
  document.getElementById(id + '-chosen').innerHTML = chosen[id].map((p, i) =>
    `<span class="chip">${i + 1}. ${esc(p.name)}${captainMark(cap, p.id)} (${esc(p.id)}) <a href="javascript:void(0)" onclick="chosen['${id}'].splice(${i},1);renderChosen('${id}')">✕</a></span>`).join('');
  const box = document.getElementById(id + '-captainbox');
  if (box) box.innerHTML = captainSelectHtml(id);
}
let matchLogos = { A: null, B: null }, tourneyLogo = null;
function useSavedTeam(side) {
  const sel = document.getElementById('saved' + side);
  const team = myTeams.find(t => t.id === sel.value);
  const key = side === 'A' ? 'teamA' : 'teamB';
  if (!team) { matchLogos[side] = null; document.getElementById('logo' + side + 'prev').innerHTML = ''; return; }
  document.getElementById(key + 'name').value = team.name;
  chosen[key] = team.players.map(pl => ({ id: pl.id, name: pl.name }));
  captainChoice[key] = team.captainId || null;
  matchLogos[side] = teamLogoRef(team);
  document.getElementById('logo' + side + 'prev').innerHTML = teamLogo(team) + `<div class="muted">${esc(team.name)}</div>`;
  renderChosen(key); updateTossTeamLabels();
  toast(team.name + ' ke khiladi aa gaye');
}
let tossChoice = { mode: 'website', winner: null, callingTeam: 'A', call: 'heads', coinResult: null };
function localDateTimeValue() {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}
function tossTeamOptions() {
  const a = document.getElementById('teamAname')?.value.trim() || 'Team A';
  const b = document.getElementById('teamBname')?.value.trim() || 'Team B';
  return `<option value="A">${esc(a)}</option><option value="B">${esc(b)}</option>`;
}
function updateTossTeamLabels() {
  for (const id of ['toss-calling', 'toss-outside-winner', 'toss-skip-batting']) {
    const el = document.getElementById(id);
    if (!el) continue;
    const old = el.value;
    el.innerHTML = tossTeamOptions();
    el.value = old || 'A';
  }
  const result = document.getElementById('toss-result');
  if (result && tossChoice.winner) {
    const a = document.getElementById('teamAname')?.value.trim() || 'Team A';
    const b = document.getElementById('teamBname')?.value.trim() || 'Team B';
    result.innerHTML = `🪙 Coin: <strong>${tossChoice.coinResult === 'heads' ? 'Heads' : 'Tails'}</strong> — <strong>${esc(tossChoice.winner === 'A' ? a : b)}</strong> toss jeeta`;
  }
}
function setTossMode(mode) {
  tossChoice.mode = mode;
  for (const key of ['website', 'outside', 'skip']) {
    const panel = document.getElementById('toss-panel-' + key);
    if (panel) panel.hidden = key !== mode;
    const tab = document.getElementById('toss-tab-' + key);
    if (tab) tab.classList.toggle('on', key === mode);
  }
  updateTossTeamLabels();
}
function flipCoin() {
  const callingTeam = document.getElementById('toss-calling').value;
  const call = document.getElementById('toss-call').value;
  const coin = document.getElementById('coinbtn');
  coin.classList.remove('flipping');
  void coin.offsetWidth;
  coin.classList.add('flipping');
  coin.textContent = '🪙';
  setTimeout(() => {
    const coinResult = Math.random() < 0.5 ? 'heads' : 'tails';
    tossChoice = { ...tossChoice, mode: 'website', callingTeam, call, coinResult,
      winner: call === coinResult ? callingTeam : (callingTeam === 'A' ? 'B' : 'A') };
    coin.textContent = coinResult === 'heads' ? 'H' : 'T';
    updateTossTeamLabels();
    document.getElementById('toss-decision-wrap').hidden = false;
  }, 650);
}
function nmMatchDetails() {
  return `<section class="nm-details">
    <div class="nm-detailshead"><span aria-hidden="true">📍</span><h3>Ground, Tareekh aur Toss</h3></div>
    <div class="row">
      <div><label for="nm-venue">Ground / Jagah ka Naam</label>
      <input id="nm-venue" name="venue" maxlength="80" placeholder="Jaise: Gandhi Maidan, Gaya"></div>
      <div><label for="nm-datetime">Match ki Tareekh aur Samay</label>
      <input id="nm-datetime" name="matchDateTime" type="datetime-local" value="${localDateTimeValue()}"></div>
    </div>
    <label>Toss kaise hoga?</label>
    <div class="tosstabs" role="tablist">
      <button type="button" id="toss-tab-website" class="tosstab on" onclick="setTossMode('website')">🪙 Website mein Toss</button>
      <button type="button" id="toss-tab-outside" class="tosstab" onclick="setTossMode('outside')">🏏 Bahar Toss Hua</button>
      <button type="button" id="toss-tab-skip" class="tosstab" onclick="setTossMode('skip')">⏭️ Toss Skip</button>
    </div>
    <div id="toss-panel-website" class="tosspanel">
      <div class="row">
        <div><label for="toss-calling">Coin kaun mangega? (Calling Team)</label>
        <select id="toss-calling">${tossTeamOptions()}</select></div>
        <div><label for="toss-call">Heads ya Tails?</label>
        <select id="toss-call"><option value="heads">Heads</option><option value="tails">Tails</option></select></div>
      </div>
      <div class="coinrow"><button type="button" id="coinbtn" class="coinbtn" onclick="flipCoin()" aria-label="Coin toss karo">🪙</button>
      <div><strong>Coin par tap karo — toss yahi ho jayega</strong>
      <div id="toss-result" class="muted">Toss ke baad jeetne wali team batting ya bowling chune gi.</div></div></div>
      <div id="toss-decision-wrap" hidden><label for="toss-decision">Toss jeetne wali team ne kya chuna?</label>
      <select id="toss-decision"><option value="bat">Batting pehle</option><option value="bowl">Bowling pehle</option></select></div>
    </div>
    <div id="toss-panel-outside" class="tosspanel" hidden>
      <p class="muted">Maidan mein toss ho gaya hai? Yahan sirf uska result dal do.</p>
      <div class="row">
        <div><label for="toss-outside-winner">Bahar toss kaun jeeta?</label>
        <select id="toss-outside-winner">${tossTeamOptions()}</select></div>
        <div><label for="toss-outside-decision">Usne kya chuna?</label>
        <select id="toss-outside-decision"><option value="bat">Batting pehle</option><option value="bowl">Bowling pehle</option></select></div>
      </div>
    </div>
    <div id="toss-panel-skip" class="tosspanel" hidden>
      <p class="muted">Toss nahi karna hai? Koi baat nahi — seedha pehle batting karne wali team chuno.</p>
      <label for="toss-skip-batting">Pehle batting kaun karega?</label>
      <select id="toss-skip-batting">${tossTeamOptions()}</select>
    </div>
  </section>`;
}
async function viewNewMatch(tournamentId = null, fixtureId = null) {
  if (!me) { app.innerHTML = '<div class="card">Match karwane ke liye pehle <a href="#/login">login</a> karo. Account nahi hai to <a href="#/player-banao">Player Banao</a> se free account banao.</div>'; return; }
  await mfStart(tournamentId, fixtureId);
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
let currentMatchAccess = { id: null, isCreator: false, canScore: false };
async function viewMatch(id) {
  const { match: m } = await api('/api/matches/' + id);
  await loadNames([...m.config.teamAPlayers, ...m.config.teamBPlayers, m.config.teamA12thMan, m.config.teamB12thMan, m.creatorId, m.scorerId].filter(Boolean));
  const isCreator = !!(me && me.id === m.creatorId);
  const isScorer = !!(me && m.scorerId && me.id === m.scorerId);
  const canScore = isCreator || isScorer;
  currentMatchAccess = { id: m.id, isCreator, canScore };
  if (m.status === 'pending_approval') {
    const all = [...m.config.teamAPlayers, ...m.config.teamBPlayers, m.config.teamA12thMan, m.config.teamB12thMan].filter(Boolean);
    const fixedFirst = battingFirstFromToss(m.config);
    app.innerHTML = `<div class="card"><h2>${teamLogo(m.config.teamALogo)} ${esc(m.config.teamA)} vs ${teamLogo(m.config.teamBLogo)} ${esc(m.config.teamB)}</h2>
    ${matchMetaHtml(m.config)}
    ${captainsLineHtml(m)}
    <p>Har khiladi ko approve karna hai — <strong>Email OTP</strong> se, ya ground par phone na ho to <strong>apne 4-ank ke PIN</strong> se. Sab approve karein tab match shuru hoga.</p>
    ${all.map(pid => {
      const info = (m.approvalInfo || {})[pid];
      const canPinHere = !!(me && (isCreator || isScorer || me.id === m.config.teamACaptain || me.id === m.config.teamBCaptain));
      return `<div class="switch approverow"><span class="playerline">${pavatar(pid)}<span>${pnameCap(m, pid)} <span class="chip">${esc(pid)}</span>${pid === m.config.teamA12thMan || pid === m.config.teamB12thMan ? ' <span class="chip">12th Man</span>' : ''}</span></span>
      ${m.approvals[pid] ? `<span class="approvedbox"><span style="color:var(--ok);font-weight:800">✓ Approved</span>
          ${info ? `<br><span class="muted">${approvalMethodText(info.method)}</span>` : ''}
          ${info && info.hasPhoto && canPinHere ? `<br><img class="groundphoto" src="/api/matches/${m.id}/approval-photo/${pid}" alt="Ground photo">` : ''}
          ${info && info.disputed ? '<br><span class="chip warnchip">Khiladi ne mana kiya</span>' : ''}</span>`
        : `<span class="approvebox">
           ${me && me.id === pid ? `<button class="btn ok" onclick="approveMatchSelf('${m.id}')">✓ Ek Tap Approve</button>` : ''}
           <span class="approveway"><span class="approvewaylabel">📧 Email OTP se</span>
           <span class="row" style="flex:0"><input id="otp-${pid}" placeholder="OTP" inputmode="numeric" maxlength="6" style="width:90px;margin:0">
           <button class="btn" onclick="approvePlayer('${m.id}','${pid}')">Approve</button></span>
           ${isCreator || (me && me.id === pid) ? `<button class="btn ghost" style="margin-top:6px" onclick="resendMatchOtp('${m.id}','${pid}')">OTP Dobara Bhejo</button>` : ''}</span>
           <span class="approveway"><span class="approvewaylabel">🔐 PIN se (ground par, phone na ho to)</span>
           ${(m.pinSet || {})[pid]
             ? (canPinHere ? `<span class="row" style="flex:0"><input id="pin-${pid}" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="PIN" style="width:90px;margin:0" autocomplete="off">
                <button class="btn ok" onclick="approvePlayerPin('${m.id}','${pid}')">PIN Se Approve</button></span>
                <label class="groundphotolabel">📷 Ground photo (chaaho to)<input id="pinphoto-${pid}" type="file" accept="image/*" capture="environment"></label>
                <span class="muted">Khiladi khud apna PIN dale, kisi ko bataye nahi.</span>`
               : '<span class="muted">PIN approval captain / match banane wale ke phone se hoga.</span>')
             : '<span class="muted">Is khiladi ka PIN set nahi hai — pehle apne account ki profile se PIN set karo, tab tak Email OTP use karo.</span>'}
           </span>
           </span>`}</div>`; }).join('')}
    ${typeof youtubeBlockHtml === 'function' ? youtubeBlockHtml(m) : ''}
    ${typeof youtubePanel === 'function' ? youtubePanel(m, canScore) : ''}
    ${isCreator ? captainsPanel(m) : ''}
    ${scorerPanel(m, isCreator)}
    ${canScore ? startInningsHtml(m, fixedFirst) : ''}
    </div>`;
    startLiveWait(id, m, canScore, isCreator);
    return;
  }
  renderMatch(m, canScore, isCreator);
  startLiveWait(id, m, canScore, isCreator);
}
// Live viewer: long-poll se score badalte hi turant naya score dikhao.
// Pehle har 1.5 second mein poochhna + poora page dobara load hota tha.
let liveWaitToken = 0;
function startLiveWait(id, m, canScore, isCreator) {
  const token = ++liveWaitToken;
  if (!['live', 'innings_break', 'super_over', 'super_over_break', 'pending_approval'].includes(m.status)) return;
  (async () => {
    let cur = m;
    while (token === liveWaitToken && location.hash.startsWith('#/match/' + id)) {
      if (document.hidden) { await new Promise(r => setTimeout(r, 2000)); continue; }
      try {
        const w = await api(`/api/matches/${id}/wait?since=${cur.updatedAt || 0}`);
        if (token !== liveWaitToken || !location.hash.startsWith('#/match/' + id)) return;
        if (!w.changed) continue;
        if (document.activeElement?.id === 'yt-url-input') { cur = { ...cur, updatedAt: w.updatedAt }; continue; }
        const fresh = (await api('/api/matches/' + id)).match;
        if (token !== liveWaitToken || !location.hash.startsWith('#/match/' + id)) return;
        // Haalat badli ho (match shuru/khatam) to poora page, warna seedha score badlo
        if (fresh.status !== cur.status || !fresh.state) return viewMatch(id);
        cur = fresh;
        // Scorer ke apne phone par yehi score pehle se dikh raha ho to
        // dobara render mat karo — tez tap beech mein nahi rukega.
        if (lastMatchView && lastMatchView.id === id && lastMatchView.updatedAt === fresh.updatedAt) continue;
        loadNames([...fresh.config.teamAPlayers, ...fresh.config.teamBPlayers].filter(Boolean)).catch(() => {});
        renderMatch(fresh, canScore, isCreator);
      } catch {
        // Net gaya ya purana server — thodi der ruk kar phir try karo
        await new Promise(r => setTimeout(r, 1500));
      }
    }
  })();
}
function captainsLineHtml(m) {
  const a = m.config.teamACaptain, b = m.config.teamBCaptain;
  const lines = [];
  if (a || b) lines.push(`👑 Captain: ${esc(m.config.teamA)} — <strong>${pname(a)}</strong>${captainBadge} • ${esc(m.config.teamB)} — <strong>${pname(b)}</strong>${captainBadge}`);
  if (m.config.teamAWicketKeeper || m.config.teamBWicketKeeper)
    lines.push(`🧤 Wicket Keeper: ${esc(m.config.teamA)} — <strong>${pname(m.config.teamAWicketKeeper)}</strong> • ${esc(m.config.teamB)} — <strong>${pname(m.config.teamBWicketKeeper)}</strong>`);
  if (m.config.teamA12thMan || m.config.teamB12thMan)
    lines.push(`12th Man: ${esc(m.config.teamA)} — <strong>${pname(m.config.teamA12thMan)}</strong> • ${esc(m.config.teamB)} — <strong>${pname(m.config.teamB12thMan)}</strong>`);
  return lines.map(l => `<p class="matchmeta">${l}</p>`).join('');
}
function captainsPanel(m) {
  const opts = (ids, cap) => ids.map(pid => `<option value="${pid}"${pid === cap ? ' selected' : ''}>${esc((playerInfo[pid] || {}).name || pid)}</option>`).join('');
  return `<hr><h3>👑 Dono Team ke Captain</h3>
  <div class="row"><div><label>${esc(m.config.teamA)} ka Captain</label>
  <select id="cap-a">${opts(m.config.teamAPlayers, m.config.teamACaptain)}</select></div>
  <div><label>${esc(m.config.teamB)} ka Captain</label>
  <select id="cap-b">${opts(m.config.teamBPlayers, m.config.teamBCaptain)}</select></div></div>
  <button class="btn ghost" onclick="saveCaptains('${m.id}')">Captain Tay Karo</button>`;
}
async function saveCaptains(id) {
  try {
    await post(`/api/matches/${id}/captains`, { teamACaptain: document.getElementById('cap-a').value,
      teamBCaptain: document.getElementById('cap-b').value });
    toast('Dono team ke captain tay ho gaye'); viewMatch(id);
  } catch (e) { toast(e.message); }
}
let rulesOpenFor = null;
function startInningsHtml(m, fixedFirst) {
  const cur = innPick[''] || (innPick[''] = {});
  const first = fixedFirst || cur.batFirst || 'A';
  cur.batFirst = first;
  const batIds = first === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
  const bowlIds = first === 'A' ? m.config.teamBPlayers : m.config.teamAPlayers;
  const batName = first === 'A' ? m.config.teamA : m.config.teamB;
  const bowlName = first === 'A' ? m.config.teamB : m.config.teamA;
  const allApproved = [...m.config.teamAPlayers, ...m.config.teamBPlayers,
    m.config.teamA12thMan, m.config.teamB12thMan].filter(Boolean).every(pid => m.approvals[pid]);
  return `<hr><h3>Innings Shuru Karo</h3>
    ${fixedFirst ? `<p class="matchmeta">🏏 Toss ke hisaab se pehle batting: <strong>${esc(batName)}</strong></p>`
      : `<label>Pehle batting kaun karega?</label><select id="batfirst" onchange="innPick[''].batFirst=this.value;route()">
        <option value="A"${first === 'A' ? ' selected' : ''}>${esc(m.config.teamA)}</option>
        <option value="B"${first === 'B' ? ' selected' : ''}>${esc(m.config.teamB)}</option></select>`}
    <input type="hidden" id="batfirst-val" value="${first}">
    ${inningsPickerHtml('', batIds, bowlIds, batName, bowlName)}
    ${allApproved ? '' : '<p class="mf-note">Sab khiladiyon ka OTP approval poora hote hi Start Scoring chalega.</p>'}
    <div class="mf-bottombar">
      <button type="button" class="mf-schedule" onclick="rulesOpenFor=rulesOpenFor==='${m.id}'?null:'${m.id}';route()">Match Rules</button>
      <button type="button" class="mf-nextbar" onclick="startMatch('${m.id}')">Start Scoring ▶</button>
    </div>
    ${rulesOpenFor === m.id ? matchRulesHtml(m) : ''}`;
}
async function approvePlayer(matchId, pid) {
  try { await post(`/api/matches/${matchId}/approve`, { playerId: pid, code: document.getElementById('otp-' + pid).value });
    toast('Approve ho gaya'); viewMatch(matchId); } catch (e) { toast(e.message); }
}
// PIN se approve — khiladi captain ke phone par khud PIN dalta hai.
// Ground photo chaaho to saath jayegi (crop/chhoti karke).
async function approvePlayerPin(matchId, pid) {
  const pinInput = document.getElementById('pin-' + pid);
  const pin = pinInput.value.trim();
  if (!/^\d{4}$/.test(pin)) { toast('PIN sirf 4 ank ka dalo'); pinInput.focus(); return; }
  try {
    const body = { playerId: pid, pin };
    const fileInput = document.getElementById('pinphoto-' + pid);
    if (fileInput && fileInput.files[0]) {
      const data = await openCropper(fileInput.files[0]);
      if (data) body.photo = data;
    }
    const d = await post(`/api/matches/${matchId}/approve-pin`, body);
    pinInput.value = '';
    toast(d.message || 'PIN se approve ho gaya'); viewMatch(matchId);
  } catch (e) { pinInput.value = ''; toast(e.message); }
}
async function startMatch(id) {
  try {
    await post(`/api/matches/${id}/start`, { battingFirst: (document.getElementById('batfirst') || document.getElementById('batfirst-val')).value,
      openers: [document.getElementById('op1').value, document.getElementById('op2').value],
      firstBowler: document.getElementById('fb').value });
    viewMatch(id);
  } catch (e) { toast(e.message); }
}
function ballChip(b) {
  const cls = b === 'W' ? 'wicket' : (b === '4' || b === '6') ? 'boundary' : /[A-Za-z]/.test(b) ? 'extra' : '';
  return `<span class="ball ${cls}">${esc(b)}</span>`;
}
let lastMatchView = null, optimisticScore = null;
function renderMatch(m, canScore, isCreator = false) {
  lastMatchView = m; optimisticScore = null;
  const st = m.state, inn = st.innings[st.current];
  const teamName = inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const batRow = pid => { const b = inn.batting[pid] || { runs: 0, balls: 0 };
    return `<div class="${pid === inn.strikerId ? 'striker' : ''}">${pavatar(pid)} ${pid === inn.strikerId ? '🏏 ' : ''}${pnameCap(m, pid)}<br><strong>${b.runs}</strong> <span class="muted">(${b.balls})</span></div>`; };
  const bw = inn.bowling[inn.bowlerId] || { balls: 0, maidens: 0, runs: 0, wickets: 0 };
  const chaseTarget = inn.phase === 'super'
    ? (inn.superPart === 2 ? st.superTarget : null)
    : m.config.matchType === 'pair' ? null
    : m.config.matchType === 'test' ? (st.current === 3 ? st.target : null)
    : (st.current === 1 ? st.target : null);
  const needRun = chaseTarget ? chaseTarget - inn.runs : null;
  const maxBalls = inn.maxBalls || m.config.maxBallsPerInnings || m.config.overs * 6;
  const ballsLeft = maxBalls - inn.legalBalls;
  // Chalti YouTube video score update par band na ho — purana iframe bacha lo
  const oldYtFrame = document.getElementById('yt-frame');
  app.innerHTML = `<div class="scoring">
  <div class="scorehead">
    <button class="roundbtn" onclick="location.hash='#/'">‹</button>
    <strong>${teamLogo(inn.battingTeam === 'A' ? m.config.teamALogo : m.config.teamBLogo)} ${esc(teamName)}</strong>
    <span><button class="roundbtn" title="Live link share karo" onclick="shareMatch()">↗</button>
    <button class="roundbtn" title="Score chhota-bada" onclick="scoreSmall=!scoreSmall;viewMatch('${m.id}')">⚙</button></span>
  </div>
  <div class="center" style="margin-top:10px">
    ${m.status === 'live' ? `<span class="livebadge">${inn.phase === 'super' ? 'SUPER OVER LIVE' : 'LIVE'}</span>` : ['super_over','super_over_break'].includes(m.status) ? '<span class="livebadge">SUPER OVER</span>' : ''}
    <div class="scorebig ${scoreSmall ? 'small' : ''}">${inn.runs}/${inn.wickets} <span class="muted" style="font-size:.45em">(${overs(inn.legalBalls)}/${m.config.matchType === 'hundred' && inn.phase !== 'super' ? '100 ball' : maxBalls / 6})</span></div>
    ${m.config.powerplayOvers && inn.phase !== 'super' && inn.legalBalls < m.config.powerplayOvers * 6 && st.status === 'live'
      ? `<div class="ppwrap"><span class="livebadge" style="background:var(--orange)">POWERPLAY — pehle ${m.config.powerplayOvers} over</span></div>` : ''}
    ${matchMetaHtml(m.config)}
    ${captainsLineHtml(m)}
    <div class="muted">${teamLogo(m.config.teamALogo, 'small')} ${esc(m.config.teamA)} vs ${teamLogo(m.config.teamBLogo, 'small')} ${esc(m.config.teamB)}${inn.freeHit ? ' • <strong style="color:var(--warn)">FREE HIT</strong>' : ''}
    ${needRun !== null && st.status === 'live' ? ` • Jeetne ke liye ${needRun} run, ${ballsLeft} ball baaki` : ''}</div>
    <div class="muted" style="font-size:13px;margin-top:4px">Run Rate <strong style="color:var(--text)">${inn.legalBalls ? (inn.runs / (inn.legalBalls / 6)).toFixed(2) : '0.00'}</strong>
    ${needRun !== null && ballsLeft > 0 && st.status === 'live' ? ` • Chahiye Run Rate <strong style="color:var(--warn)">${(needRun / (ballsLeft / 6)).toFixed(2)}</strong>` : ''}
    • Partnership <strong style="color:var(--text)">${inn.partnership.runs} run (${inn.partnership.balls} ball)</strong></div>
    ${m.status === 'band' ? `<div class="card" style="border-color:var(--live)"><h3 style="color:var(--live);margin:0">⛔ Match band ho gaya hai</h3><p class="muted" style="margin:6px 0 0">Live scoring band kar di gayi hai. Scorecard neeche waisa hi hai jaisa band hone par tha.</p></div>` : ''}
    ${m.result ? `<h3 style="color:var(--ok)">${esc(m.result)}</h3>` : ''}
    ${st.motm ? `<div class="card" style="border-color:var(--warn)"><div style="font-size:34px">🏆</div>
      <strong>Man of the Match: ${pnameCap(m, st.motm.playerId)}</strong><div class="muted">${esc(st.motm.reason)}</div></div>` : ''}
    <div class="row" style="margin-top:10px;justify-content:center">
      <button class="btn" style="flex:0" onclick="whatsappShareMatch('${m.id}')">💬 WhatsApp Par Score Bhejo</button>
      <button class="btn ghost" style="flex:0" onclick="sharePoster('${m.id}')">🖼️ ${m.status === 'complete' ? 'Result Poster' : 'Live Poster'}</button>
      <a class="btn ghost" style="flex:0" href="/api/matches/${m.id}/scorecard.pdf" download>⬇️ Scorecard PDF</a>
    </div>
    ${['live', 'innings_break', 'super_over', 'super_over_break', 'complete'].includes(m.status) ? `<div class="speechbar">
      <button id="speechbtn" class="speechbtn ${speechComm.on && speechComm.matchId === m.id ? 'on' : ''}" onclick="toggleSpeechCommentary('${m.id}')">${speechComm.on && speechComm.matchId === m.id ? '🔇 Commentary Band Karo' : '🔊 Commentary Suno'}</button>
      <span class="muted">🎙️ Affan Ansari + Mohammad Nafees — do awaaz wali professional commentary</span>
      <span id="speechwho" class="speechwho" ${speechComm.on && speechComm.matchId === m.id ? '' : 'hidden'}>
        <span id="speechwho-0" class="speechperson">🎙️ Affan Ansari</span>
        <span id="speechwho-1" class="speechperson">🎙️ Mohammad Nafees</span>
        <span id="speechwhotext" class="muted">${speechComm.speakerName ? esc(speechComm.speakerName) + ' bol rahe hain' : 'Commentary taiyaar hai'}</span>
      </span></div>` : ''}
  </div>
  ${typeof youtubeBlockHtml === 'function' ? youtubeBlockHtml(m) : ''}
  <div id="queuebadge" class="queuebadge" hidden></div>
  <div class="batsmen">${batRow(inn.strikerId)}${batRow(inn.nonStrikerId)}</div>
  <div class="bowlerline"><span>${pavatar(inn.bowlerId)} ⚾ ${pnameCap(m, inn.bowlerId)}</span><strong>${overs(bw.balls)}-${bw.maidens}-${bw.runs}-${bw.wickets}</strong></div>
  <div class="center">${(inn.overBalls.length ? inn.overBalls : inn.lastOverBalls).map(ballChip).join('') || '<span class="muted">Over shuru hone wala hai</span>'}</div>
  ${typeof youtubePanel === 'function' ? youtubePanel(m, canScore) : ''}
  ${scorerPanel(m, isCreator)}
  ${canScore && st.status === 'live' ? scoringPad(m, inn) : ''}
  ${canScore && st.status === 'innings_break' ? (m.config.matchType === 'test' ? nextInningsForm(m) : secondInningsForm(m)) : ''}
  ${!canScore && st.status === 'innings_break' ? '<div class="card center"><h3>Innings Break</h3><p class="muted">Scorer agli innings shuru karega, score yahi live dikhega.</p></div>' : ''}
  ${canScore && ['super_over', 'super_over_break'].includes(st.status) ? superOverForm(m) : ''}
  ${!canScore && ['super_over', 'super_over_break'].includes(st.status) ? '<div class="card center"><h3>⚡ Match Tie — Super Over hoga</h3><p class="muted">Scorer Super Over shuru karega, score yahi live dikhega.</p></div>' : ''}
  ${isCreator && ['live', 'innings_break', 'super_over', 'super_over_break'].includes(m.status) ? `<div class="matchactions">
    <button id="livebandbtn" class="bandbtn" onclick="bandMatch('${m.id}')">⛔ Live Band Karo</button>
    <button id="matchcancelbtn" class="cancelbtn" onclick="cancelMatch('${m.id}')">✕ Match Cancel Karo</button></div>
    <p class="matchactions-note"><strong>Live Band</strong> = match ruk jayega, scorecard waisa hi rahega.<br><strong>Cancel</strong> = match hi radd, list/ginati mein nahi dikhega aur record mein nahi judega.</p>` : ''}
  ${mvpHtml(m)}
  ${wormHtml(m)}
  ${manhattanHtml(m)}
  ${wagonHtml(m)}
  ${commentaryHtml(m)}
  ${scorecardHtml(m)}
  <div id="matchgallery"></div>
  </div>`;
  if (oldYtFrame && m.youtubeVideoId && oldYtFrame.dataset.vid === m.youtubeVideoId) {
    const freshFrame = document.getElementById('yt-frame');
    if (freshFrame && freshFrame !== oldYtFrame) freshFrame.replaceWith(oldYtFrame);
  }
  updateQueueBadge();
  syncSpeechCommentary(m);
  loadGallery(m.id);
}
// Over-wise graph (Manhattan) — har over mein kitne run bane
function manhattanHtml(m) {
  const blocks = m.state.innings.map((inn, i) => {
    const list = [...(inn.overRunsList || [])];
    if (inn.currentOverRuns > 0 || (inn.legalBalls % 6 !== 0 && !inn.complete)) list.push(inn.currentOverRuns || 0);
    if (!list.length) return '';
    const max = Math.max(...list, 6);
    return `<div class="manh"><div class="muted" style="font-size:12px;margin-bottom:4px">${inn.phase === 'super' ? `Super Over ${inn.superRound || 1}` : (['Pehli','Dusri','Teesri','Chauthi'][i] || (i + 1) + 'vi') + ' Innings'} — ${esc(inn.battingTeam === 'A' ? m.config.teamA : m.config.teamB)}</div>
    <div class="manh-bars">${list.map((r, o) => `<span class="manh-col" title="Over ${o + 1}: ${r} run">
      <b>${r}</b><i style="height:${Math.max(6, Math.round(r / max * 64))}px"></i><small>${o + 1}</small></span>`).join('')}</div></div>`;
  }).join('');
  return blocks ? `<div class="card"><h3>📊 Over-wise Graph</h3>${blocks}</div>` : '';
}
// Ball-by-ball commentary — aakhri ball sabse upar
function commentaryHtml(m) {
  const list = (m.state.commentary || []).slice(-40).reverse();
  if (!list.length) return '';
  const named = t => esc(t.replace(/BLCS-[A-Z0-9]+/g, id => (playerInfo[id] || {}).name || id));
  return `<div class="card"><h3>🎙️ Ball-by-Ball Commentary</h3>
    ${list.map(c => `<div class="commrow"><span class="commball">${c.phase === 'super' ? 'SO ' : ''}${esc(c.ball)}</span>
      <span class="grow">${named(c.text)}</span><span class="commscore">${esc(c.score)}</span></div>`).join('')}</div>`;
}
function scoringPad(m, inn) {
  if (inn.needPair) {
    const team = inn.battingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
    const avail = team.filter(pid => !inn.batting[pid]);
    return `<div class="card"><h3>👥 Jodi ${inn.pairIndex + 1} ke ${m.config.overs} over poore — nayi jodi chuno</h3>
      <p class="muted">Do khiladi chuno jo abhi tak batting nahi kiye. Pehle chuna khiladi striker hoga.</p>
      <div class="row"><div><label>Striker</label><select id="pair-1">${avail.map(pid => `<option value="${pid}">${esc((playerInfo[pid] || {}).name || pid)}</option>`).join('')}</select></div>
      <div><label>Non-Striker</label><select id="pair-2">${avail.map((pid, i) => `<option value="${pid}"${i === 1 ? ' selected' : ''}>${esc((playerInfo[pid] || {}).name || pid)}</option>`).join('')}</select></div></div>
      <button class="btn" style="width:100%" onclick="sendNewPair('${m.id}')">Nayi Jodi Shuru Karo ▶</button></div>`;
  }
  if (inn.needBatsman) {
    const team = inn.battingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
    const creaseAlive = [inn.strikerId, inn.nonStrikerId].filter(pid => inn.batting[pid] && !inn.batting[pid].out);
    const avail = team.filter(pid => !creaseAlive.includes(pid) && !(inn.batting[pid] && inn.batting[pid].out));
    return `<div class="card"><h3>Naya batsman chuno</h3>
      ${avail.map(pid => `<button class="btn ghost" style="margin:4px" onclick="sendBall('${m.id}',{type:'new_batsman',playerId:'${pid}'})">${pname(pid)}${inn.batting[pid]?.retiredHurt ? ' (retired hurt — wapas)' : ''}</button>`).join('')}</div>`;
  }
  if (inn.needBowler) {
    const team = inn.bowlingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
    const limit = m.config.oversPerBowler || 0;
    const avail = team.filter(pid => pid !== inn.prevBowlerId
      && !(limit && (inn.bowling[pid]?.balls || 0) >= limit * 6));
    return `<div class="card"><h3>Over khatam! Naya bowler chuno${limit ? ` (ek bowler ${limit} over tak)` : ''}</h3>
      ${avail.length ? avail.map(pid => `<button class="btn ghost" style="margin:4px" onclick="sendBall('${m.id}',{type:'new_bowler',playerId:'${pid}'})">${pname(pid)}${inn.bowling[pid] ? ` <small>(${overs(inn.bowling[pid].balls)} over)</small>` : ''}</button>`).join('')
        : '<p class="muted">Sab bowler ki hadd poori ho gayi hai — setting mein overs per bowler badha kar naya match banao, ya Undo karo.</p>'}</div>`;
  }
  const r = m.config.rules;
  return `<div class="pad">
    <button onclick="sendBall('${m.id}',{type:'run',runs:0})">0</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:1})">1</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:2})">2</button>
    <button class="undo" onclick="undoBall('${m.id}')">UNDO</button>
    <button onclick="sendBall('${m.id}',{type:'run',runs:3})">3</button>
    <button onclick="wagonMenu('${m.id}',4,${m.config.wagonWheel !== false})">4<small>FOUR</small></button>
    <button onclick="wagonMenu('${m.id}',6,${m.config.wagonWheel !== false})">6<small>SIX</small></button>
    <button class="out" onclick="wicketMenu('${m.id}')">OUT</button>
    <button class="extra" onclick="extraMenu('${m.id}','wide')">Wide</button>
    <button class="extra" onclick="extraMenu('${m.id}','noball')">No Ball</button>
    ${r.bye ? `<button class="extra" onclick="extraMenu('${m.id}','bye')">Bye</button>` : '<button class="extra" disabled>Bye nahi hai</button>'}
    <button class="extra" onclick="extraMenu('${m.id}','legbye')">Leg Bye</button>
    <button class="mic" style="grid-column:span 4" onclick="voiceScore('${m.id}')">🎤 Bol Ke Score Karo — "chauka", "chhakka", "wicket", "wide"</button>
    ${m.config.matchType === 'pair'
      ? '<button class="extra" style="grid-column:span 4" disabled>👥 Pair Cricket — out par 5 run kate, khiladi crease par rahega</button>'
      : m.config.matchType === 'test'
      ? `<button class="extra" style="grid-column:span 2" onclick="retiredMenu('${m.id}')">🏥 Retired Hurt/Out</button>
         <button class="extra" style="grid-column:span 2" onclick="declareInnings('${m.id}')">🏳️ Innings Declare Karo</button>`
      : `<button class="extra" style="grid-column:span 2" onclick="retiredMenu('${m.id}')">🏥 Retired Hurt/Out</button>
         <button class="extra" style="grid-column:span 2" onclick="rainMenu('${m.id}')">🌧️ Baarish — Overs Kam</button>`}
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
  let bowlTeam = inn.bowlingTeam === 'A' ? cfg.teamAPlayers : cfg.teamBPlayers;
  const wkId = inn.bowlingTeam === 'A' ? cfg.teamAWicketKeeper : cfg.teamBWicketKeeper;
  if (kind === 'stumped' && wkId) bowlTeam = [wkId, ...bowlTeam.filter(pid => pid !== wkId)];
  const fielderBtns = bowlTeam.map(pid =>
    `<button class="btn ghost" style="margin:4px" onclick="wicketFielder('${kind}','${pid}')">${pavatar(pid)} ${pname(pid)}</button>`).join('');
  if (kind === 'caught') document.getElementById('wicketbox').innerHTML =
    `<div class="card"><h3>Catch kisne liya?</h3>${fielderBtns}
     <button class="btn" style="margin:4px" onclick="substituteFielder('caught')">🔄 Substitute Fielder ne liya</button></div>`;
  else if (kind === 'stumped') document.getElementById('wicketbox').innerHTML =
    `<div class="card"><h3>Stump kisne kiya (wicket-keeper)?</h3>${fielderBtns}
     <button class="btn" style="margin:4px" onclick="substituteFielder('stumped')">🔄 Substitute Keeper ne kiya</button></div>`;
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
    <button class="btn" style="margin:4px" onclick="substituteRunout(${runs})">🔄 Substitute Fielder ne kiya</button>
    <button class="btn ghost" style="margin:4px" onclick="sendBall('${id}',{type:'wicket',kind:'runout',runs:${runs},outPlayerId:'${wicketState.outPlayerId}'})">Pata nahi / seedha throw</button></div>`;
}
function secondInningsForm(m) {
  const first = m.state.innings[0];
  const batTeam = first.bowlingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
  const bowlTeam = first.bowlingTeam === 'A' ? m.config.teamBPlayers : m.config.teamAPlayers;
  const batName = first.bowlingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const bowlName = first.bowlingTeam === 'A' ? m.config.teamB : m.config.teamA;
  return `<div class="card"><h3>Pehli innings khatam — Target ${m.state.target}</h3>
    <p class="muted">Dusri innings: <strong>${esc(batName)}</strong> batting karegi.</p>
    ${inningsPickerHtml('s-', batTeam, bowlTeam, batName, bowlName)}
    <div class="mf-bottombar">
      <button type="button" class="mf-schedule" onclick="rulesOpenFor=rulesOpenFor==='${m.id}'?null:'${m.id}';route()">Match Rules</button>
      <button type="button" class="mf-nextbar" onclick="startSecond('${m.id}')">Start Scoring ▶</button>
    </div>
    ${rulesOpenFor === m.id ? matchRulesHtml(m) : ''}</div>`;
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
function superOverForm(m) {
  const prev = m.state.innings[m.state.current];
  const battingTeam = m.status === 'super_over_break' ? prev.bowlingTeam : prev.battingTeam;
  const batTeam = battingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
  const bowlTeam = battingTeam === 'A' ? m.config.teamBPlayers : m.config.teamAPlayers;
  const batName = battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const bowlName = battingTeam === 'A' ? m.config.teamB : m.config.teamA;
  const title = m.status === 'super_over_break'
    ? `Super Over — ${esc(batName)} ko jeet ke liye ${m.state.superTarget} run chahiye`
    : `⚡ Match Tie — Super Over ${m.state.superRound > 1 ? m.state.superRound + ' ' : ''}shuru karo`;
  return `<div class="card superovercard"><h3>${title}</h3>
    <p class="muted">1 over, zyada se zyada 2 wicket. Pehle batting: <strong>${esc(batName)}</strong>. Super Over ke run/wicket career record mein nahi judenge.</p>
    ${inningsPickerHtml('so-', batTeam, bowlTeam, batName, bowlName)}
    <div class="mf-bottombar">
      <button type="button" class="mf-schedule" onclick="rulesOpenFor=rulesOpenFor==='${m.id}'?null:'${m.id}';route()">Match Rules</button>
      <button type="button" class="mf-nextbar" onclick="startSuperOver('${m.id}')">⚡ Super Over Shuru Karo</button>
    </div>
    ${rulesOpenFor === m.id ? matchRulesHtml(m) : ''}</div>`;
}
async function startSuperOver(id) {
  const op1 = document.getElementById('so-op1').value;
  const op2 = document.getElementById('so-op2').value;
  if (op1 === op2) { toast('Do alag opener chuno'); return; }
  const body = { openers: [op1, op2], firstBowler: document.getElementById('so-fb').value };
  try { await post(`/api/matches/${id}/super-over`, body); viewMatch(id); }
  catch (e) {
    if (e.network) { const q = loadQueue(); q.push({ kind: 'super', matchId: id, body }); saveQueue(q);
      toast('Net nahi hai — Super Over save ho gaya, net aate hi shuru ho jayega'); }
    else toast(e.message);
  }
}
// Scoring click turant: bada score usi pal badal do, server peeche confirm
// karega aur poori screen sahi kar dega. Pehle score server ke jawab ke
// baad badalta tha, isliye click dheema lagta tha.
function optimisticBall(id, event) {
  const m = lastMatchView;
  if (!m || m.id !== id || !m.state) return;
  const inn = m.state.innings[m.state.current];
  if (!inn) return;
  if (!optimisticScore || optimisticScore.id !== id)
    optimisticScore = { id, runs: inn.runs, wickets: inn.wickets, legalBalls: inn.legalBalls };
  const r = m.config.rules || {};
  const runs = event.runs || 0;
  if (event.type === 'run') { optimisticScore.runs += runs; optimisticScore.legalBalls++; }
  else if (event.type === 'wide') optimisticScore.runs += (r.wideRun ? 1 : 0) + runs;
  else if (event.type === 'noball') optimisticScore.runs += (r.noBallRun ? 1 : 0) + runs;
  else if (event.type === 'bye' || event.type === 'legbye') { optimisticScore.runs += runs; optimisticScore.legalBalls++; }
  else if (event.type === 'wicket') { optimisticScore.wickets++; optimisticScore.runs += runs - (m.config.matchType === 'pair' ? 5 : 0); optimisticScore.legalBalls++; }
  else return;
  const el = document.querySelector('.scorebig');
  if (!el) return;
  const maxBalls = inn.maxBalls || m.config.maxBallsPerInnings || m.config.overs * 6;
  const overTxt = m.config.matchType === 'hundred' && inn.phase !== 'super'
    ? `${overs(optimisticScore.legalBalls)}/100 ball` : `${overs(optimisticScore.legalBalls)}/${maxBalls / 6}`;
  el.innerHTML = `${optimisticScore.runs}/${optimisticScore.wickets} <span class="muted" style="font-size:.45em">(${overTxt})</span>`;
  el.style.transition = 'transform .12s';
  el.style.transform = 'scale(1.07)';
  setTimeout(() => { el.style.transform = ''; }, 130);
  if (navigator.vibrate) navigator.vibrate(25);
}
async function sendBall(id, event) {
  optimisticBall(id, event);
  // Score dalte hi khabar line mein laga do — server ke jawab ka intezaar
  // nahi. Chalti baat kabhi beech mein nahi kategi; woh poori hogi, tabhi
  // nayi ball ki khabar bolegi (2-3 second late chalega). Prediction aur
  // charcha jawab aate hi usi ke peeche jud jayegi.
  if (speechComm.on && speechComm.matchId === id && speechComm.match
      && ['run', 'wicket', 'wide', 'noball', 'bye', 'legbye'].includes(event.type)) {
    const inn = speechComm.match.state.innings[speechComm.match.state.current];
    const mainWho = Math.floor((inn ? inn.legalBalls : 0) / 6) % 2;
    const headline = instantHeadline({ type: event.type, runs: event.runs || 0, kind: event.kind || '' });
    if (headline) {
      speechComm.instantCount = speechComm.lastCount;
      speechComm.instantQueue = (speechComm.instantQueue || 0) + 1;
      speechComm.instantAt = Date.now();
      speakSegments([{ who: mainWho, text: headline.text, energy: headline.energy, headline: true, essential: true }],
        'ball', { ballIdx: speechComm.lastCount + speechComm.instantQueue - 1 });
    }
  }
  // Score dalte hi jawab mein aaya match seedha dikhao — dobara load karne
  // ka intezaar nahi, commentary aur prediction turant shuru hogi
  try { const d = await post(`/api/matches/${id}/ball`, { event });
    if (d.match) renderMatch(d.match, currentMatchAccess.canScore, currentMatchAccess.isCreator); else viewMatch(id); }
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
// ---------- Router ----------
async function route() {
  clearInterval(pollTimer);
  liveWaitToken++;
  const hash = location.hash || '#/';
  const [pathPart, query] = hash.slice(2).split('?');
  const parts = pathPart.split('/').filter(Boolean);
  if (speechComm.on && !(parts[0] === 'match' && parts[1] === speechComm.matchId)) stopSpeechCommentary(true);
  nav();
  closePlayerSearch();
  closeDotMenu();
  // Speed: BLC Award peeche load ho, page uska intezaar na kare.
  // Aa jaye to homepage wala card wahi bhar do.
  loadBlcAward().then(() => {
    const card = document.getElementById('blcawardcard');
    if (card) card.outerHTML = blcAwardCardHtml();
  });
  try {
    if (!parts.length) return await viewHome();
    if (parts[0] === 'live') return await viewLive();
    if (parts[0] === 'privacy-help') return viewPrivacyHelp(new URLSearchParams(query || '').get('section'));
    if (parts[0] === 'notifications') return await viewNotifications();
    if (parts[0] === 'announce') return viewAnnounce();
    if (parts[0] === 'admin') return await viewAdmin();
    if (parts[0] === 'login') return authForm(false);
    if (parts[0] === 'forgot-password') return viewForgot();
    if (parts[0] === 'register' || parts[0] === 'player-banao') return viewPlayerBanao();
    if (parts[0] === 'players') return await viewPlayers(new URLSearchParams(query || '').get('cap'));
    if (parts[0] === 'top-ranking') return await viewTopRanking();
    if (parts[0] === 'blc-award') return await viewBlcAward();
    if (parts[0] === 'captains') return await viewCaptains();
    if (parts[0] === 'compare') { const q = new URLSearchParams(query || ''); return await viewCompare(q.get('a'), q.get('b')); }
    if (parts[0] === 'youtube-live') return await viewYoutubeLive();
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
  // Registration index.html ke self-heal script mein hai (force update ke saath).
  // App dobara saamne aaye to bhi naya version check karo.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible')
      navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
  });
}
// Speed: app khulte hi saari zaroori API ek saath shuru karo (pehle ek ke
// baad ek chalti thi, isliye homepage der se banta tha).
window.__bootMatches = api('/api/matches');
window.__bootStats = api('/api/stats');
window.__bootMatches.catch(() => {}); window.__bootStats.catch(() => {});
(async () => { me = (await api('/api/me').catch(() => ({}))).user || null; route(); flushQueue(); })();

// ---------- Pair / Test ke scorer function ----------
function sendNewPair(id) {
  const a = document.getElementById('pair-1').value;
  const b = document.getElementById('pair-2').value;
  if (a === b) { toast('Jodi mein do alag khiladi chuno'); return; }
  sendBall(id, { type: 'new_pair', playerIds: [a, b] });
}
function declareInnings(id) {
  if (!confirm('Pakka innings declare karni hai?\nDeclare ke baad ye innings khatam ho jayegi aur dusri team batting karegi.')) return;
  sendBall(id, { type: 'declare' });
}
let followOnChoice = false;
function nextInningsForm(m) {
  const st = m.state, prev = st.innings[st.current];
  const followOnPossible = st.current === 1 && st.followOnAvailable;
  const batSide = prev.bowlingTeam;
  const batTeam = batSide === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
  const bowlTeam = batSide === 'A' ? m.config.teamBPlayers : m.config.teamAPlayers;
  const batName = batSide === 'A' ? m.config.teamA : m.config.teamB;
  const bowlName = batSide === 'A' ? m.config.teamB : m.config.teamA;
  const foBatTeam = prev.battingTeam === 'A' ? m.config.teamAPlayers : m.config.teamBPlayers;
  const foBowlTeam = prev.battingTeam === 'A' ? m.config.teamBPlayers : m.config.teamAPlayers;
  const foBatName = prev.battingTeam === 'A' ? m.config.teamA : m.config.teamB;
  const foBowlName = prev.battingTeam === 'A' ? m.config.teamB : m.config.teamA;
  const innNo = st.current + 2;
  return `<div class="card"><h3>Test Match — Innings ${innNo} Shuru Karo</h3>
    <p class="muted">${esc(m.result || '')}</p>
    ${followOnPossible ? `<div class="card" style="border-color:var(--warn)"><h3 style="margin-top:0">🔁 Follow-On ka mauka hai</h3>
      <p class="muted">Badhat follow-on hadd (${m.config.followOnLead || 200} run) se zyada hai. Captain chahe to <strong>${esc(foBatName)}</strong> ko dobara batting karwa sakta hai (follow-on), ya aam tareeke se <strong>${esc(batName)}</strong> batting karegi.</p>
      <label class="switch"><span>Follow-on dena hai?</span>
      <input type="checkbox" id="followon-check" ${followOnChoice ? 'checked' : ''} onchange="followOnChoice=this.checked;document.getElementById('fo-box').hidden=!this.checked;document.getElementById('normal-box').hidden=this.checked"></label>
      <div id="fo-box" ${followOnChoice ? '' : 'hidden'}><p class="muted">Follow-on: <strong>${esc(foBatName)}</strong> dobara batting karegi.</p>
      ${inningsPickerHtml('fo-', foBatTeam, foBowlTeam, foBatName, foBowlName)}</div></div>` : ''}
    <div id="normal-box" ${followOnPossible && followOnChoice ? 'hidden' : ''}><p class="muted">Batting: <strong>${esc(batName)}</strong>${st.current === 2 && st.target ? ` — jeet ke liye <strong>${st.target} run</strong> chahiye` : ''}</p>
    ${inningsPickerHtml('nx-', batTeam, bowlTeam, batName, bowlName)}</div>
    <button type="button" class="btn" style="width:100%" onclick="startNextInnings('${m.id}')">Innings Shuru Karo ▶</button></div>`;
}
async function startNextInnings(id) {
  const fo = document.getElementById('followon-check');
  const followOn = !!(fo && fo.checked);
  const pre = followOn ? 'fo-' : 'nx-';
  const openers = [document.getElementById(pre + 'op1').value, document.getElementById(pre + 'op2').value];
  if (openers[0] === openers[1]) { toast('Do alag opener chuno'); return; }
  const body = { openers, firstBowler: document.getElementById(pre + 'fb').value, followOn };
  try { await post(`/api/matches/${id}/next-innings`, body); followOnChoice = false; viewMatch(id); }
  catch (e) { toast(e.message); }
}

// version: 20261226-42-nau-feature
