// Ekran, dokunma, kayıt ve ödüller. Kurallar motor.js'te.
{
const $ = (s) => document.querySelector(s);
const masa = $('#masa'), pencere = $('#pencere');
const FIYAT = { ipucu: 100, geri: 60, joker: 200, hamle: 150 };
const EK_HAMLE = 8;
const svg = (id, c = '') => `<svg class="${c}" aria-hidden="true"><use href="#${id}"/></svg>`;
const TAC = '<svg class="tac" viewBox="0 0 24 18" aria-hidden="true"><use href="#tac"/></svg>';
const kacis = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---- kayıt ----
const ANAHTAR = 'kelime-destesi';
// Bölüm, yıldız ve yarım kalan el dile özeldir; öbür dilinki K.diger'de bekler. Altın ve ses ortaktır.
const ILERLEME = () => ({ bolum: 1, yildiz: {}, gun: {}, oyun: null });
let K = { v: 1, dil: '', altin: 300, ses: true, ...ILERLEME(), diger: {} };
let M = METIN.tr;
// Uygulamada kayıt ve titreşim iPhone tarafına (OyunView.swift) gider; tarayıcıda localStorage kullanılır.
const telefon = (kanal, veri) => { const k = window.webkit?.messageHandlers?.[kanal]; k?.postMessage(veri); return !!k; };
const kaydet = () => { const s = JSON.stringify(K); if (!telefon('kayit', s)) try { localStorage.setItem(ANAHTAR, s); } catch {} };
const bugun = () => { const t = new Date(); return [t.getFullYear(), t.getMonth() + 1, t.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };

// ---- ses ----
let ctx;
function cal(...notalar) { // [frekans, gecikme, süre]
  if (!K.ses) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    for (const [f, g = 0, s = .09] of notalar) {
      const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime + g;
      o.type = 'triangle'; o.frequency.value = f;
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.12, t + .008); v.gain.exponentialRampToValueAtTime(.0008, t + s);
      o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + s + .02);
    }
  } catch {}
}
const titre = (tur) => telefon('titre', tur); // 'hafif' | 'hata' | 'basari'

// ---- kart çizimi ----
const enUzun = (s) => Math.max(...s.split(' ').map((w) => w.length));
const kartHTML = (k, sayi = '') => `<div class="ic"><div class="on">${k.b ? TAC : ''}<div class="yazi" style="--f:min(calc(var(--w)*.205),calc(var(--w)*${(1.72 / Math.max(enUzun(k.y), 4)).toFixed(3)}))">${kacis(k.r || k.y)}</div><div class="sayi">${sayi}</div></div><div class="arka"></div></div>`;
const kartSinif = (k) => `kart${k.b ? ' baslik' : ''}${k.r ? ' resim' : ''}`;

// ---- oyun durumu ----
let O = null;            // {el, d, ek, hata, ipucu, geri, joker, gecmis}
let kartlar = [], zemin = {}, G = {}, secili = null, cikan = new Map(), bekle = false;
const kalan = () => O.el.hak + O.ek - O.d.yapilan;

function baslat(el, kayitli) {
  O = kayitli || { el, d: Motor.kopya(el.ilk), ek: 0, hata: 0, ipucu: 3, geri: 3, joker: 1, gecmis: [] };
  K.oyun = O; kaydet();
  secili = null; cikan.clear(); bekle = false;
  $('#ev').hidden = true; $('#oyun').hidden = false;
  $('#ad').textContent = O.el.no ? M.bolum(O.el.no) : M.gununEli;
  masa.querySelectorAll('.kart,.zemin,.etiket,.flama,.rozet').forEach((e) => e.remove());
  const ekle = (h) => { masa.insertAdjacentHTML('beforeend', h); return masa.lastElementChild; };
  zemin = {
    flama: ekle(`<div class="flama"><span>${M.hamle}</span><strong></strong></div>`),
    deste: ekle('<button class="zemin" data-b="deste"><svg class="don" viewBox="0 0 24 24" stroke-width="2.600" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.600-5.900M20 3v4.500h-4.500"/></svg></button>'),
    acik: ekle('<button class="zemin" data-b="acik" style="background:none;box-shadow:none"></button>'),
    yuva: [0, 1, 2, 3].map((i) => ekle(`<button class="zemin" data-b="yuva" data-i="${i}">${TAC}</button>`)),
    sutun: [0, 1, 2, 3].map((i) => ekle(`<button class="zemin" data-b="sutun" data-i="${i}"></button>`)),
    etiket: [0, 1, 2, 3].map(() => ekle('<div class="etiket"></div>')),
    rozet: ekle('<div class="rozet"></div>'),
  };
  kartlar = O.el.kart.map((k) => { const e = document.createElement('div'); e.className = kartSinif(k) + ' ters'; e.innerHTML = kartHTML(k); masa.append(e); return { e }; });
  olc();
  // Kartlar desteden dağıtılır.
  kartlar.forEach((k) => { k.e.style.transition = 'none'; k.e.style.transform = `translate3d(${G.sx[3]}px,${G.y1}px,0)`; });
  masa.offsetWidth;
  let sira = 0;
  O.d.sut.forEach((s) => [...s.k, ...s.a].forEach((i) => { kartlar[i].gec = sira++ * 28; }));
  kartlar.forEach((k) => { k.e.style.transition = ''; k.e.style.transitionDelay = (k.gec || 0) + 'ms'; });
  ciz();
  setTimeout(() => kartlar.forEach((k) => { k.e.style.transitionDelay = ''; }), sira * 28 + 250);
  if (kayitli) elBitti(); // uygulama bitiş penceresindeyken kapatılmış olabilir
}

function olc() {
  const W = masa.clientWidth, H = masa.clientHeight, ic = Math.min(W, 520);
  const bosluk = Math.max(6, ic * .02);
  const w = Math.min((ic - 24 - 3 * bosluk) / 4, H / 4.5 / 1.34), h = w * 1.34;
  const x0 = (W - 4 * w - 3 * bosluk) / 2;
  const y1 = 4, y2 = y1 + h + 34, y3 = y2 + h + 12;
  G = { W, H, w, h, y1, y2, y3, serit: h * .25, kapali: h * .115, yan: w * .33, sx: [0, 1, 2, 3].map((i) => x0 + i * (w + bosluk)), bosluk };
  G.ax = G.sx[3] - bosluk - w - 2 * G.yan;
  for (const [a, v] of [['--w', w], ['--h', h], ['--s', G.serit], ['--p', G.yan]]) masa.style.setProperty(a, v + 'px');
}

// Her kartın ekranda nerede durduğu
function yerler() {
  const P = [], d = O.d;
  d.deste.forEach((id, i) => { P[id] = { x: G.sx[3], y: G.y1, z: 10 + i, ters: 1, altta: i < d.deste.length - 2 }; });
  d.acik.forEach((id, i) => {
    const t = Math.min(d.acik.length - 1 - i, 2);
    P[id] = { x: G.ax + t * G.yan, y: G.y1, z: 60 + i, kip: t ? 'yan' : '', altta: i < d.acik.length - 4 };
  });
  d.yuva.forEach((y, n) => y && y.k.forEach((id, i) => { P[id] = { x: G.sx[n], y: G.y2, z: 110 + i, kip: 'yuvada', sayi: `${y.n}/${O.el.kat[y.c].n}` }; }));
  d.sut.forEach((s, n) => {
    const doga = s.k.length * G.kapali + Math.max(0, s.a.length - 1) * G.serit, yer = G.H - G.y3 - G.h - 6;
    const o = doga > yer ? yer / doga : 1;
    s.k.forEach((id, i) => { P[id] = { x: G.sx[n], y: G.y3 + i * G.kapali * o, z: 160 + i, ters: 1 }; });
    s.a.forEach((id, i) => { P[id] = { x: G.sx[n], y: G.y3 + (s.k.length * G.kapali + i * G.serit) * o, z: 180 + i, kip: i < s.a.length - 1 ? 'serit' : '' }; });
  });
  cikan.forEach((c, id) => { P[id] = { x: G.sx[c.y], y: G.y2, z: 220 + c.z, kip: 'yuvada', sayi: c.sayi }; });
  return P;
}

function ciz() {
  const P = yerler(), d = O.d, grup = secili == null ? [] : Motor.grup(d, secili);
  kartlar.forEach((k, id) => {
    const p = P[id], c = k.e.classList;
    c.toggle('gitti', !p);
    if (!p) { k.e.style.visibility = ''; return; }
    const y = p.y - (grup.includes(id) ? 6 : 0), t = `translate3d(${p.x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    c.toggle('ters', !!p.ters); c.toggle('secili', grup.includes(id));
    for (const s of ['serit', 'yan', 'yuvada']) c.toggle(s, p.kip === s);
    k.e.style.visibility = p.altta ? 'hidden' : ''; // altta kalanların gölgesi birikmesin
    const kt = O.el.kart[id];
    k.e.querySelector('.sayi').textContent = p.sayi || (kt.b ? `0/${O.el.kat[kt.c].n}` : '');
    if (k.t !== t) { // hareket eden kart, yerine varana kadar üstte uçar
      k.t = t; k.e.style.transform = t; k.e.style.zIndex = 400 + p.z;
      clearTimeout(k.z); k.z = setTimeout(() => { k.e.style.zIndex = p.z; }, 260 + (k.gec || 0)); k.gec = 0;
    } else k.e.style.zIndex = p.z;
  });
  const koy = (e, x, y) => { e.style.transform = `translate(${x}px,${y}px)`; };
  koy(zemin.flama, G.sx[0], 0); koy(zemin.deste, G.sx[3], G.y1); koy(zemin.acik, G.ax, G.y1);
  koy(zemin.rozet, 0, 0); zemin.rozet.style.left = 'auto'; zemin.rozet.style.right = G.W - G.sx[3] - G.w + 'px'; zemin.rozet.style.top = G.y1 + 'px';
  zemin.rozet.hidden = !d.deste.length; zemin.rozet.textContent = d.deste.length;
  zemin.flama.lastElementChild.textContent = Math.max(0, kalan());
  zemin.flama.classList.toggle('az', kalan() <= 5);
  const ad = (i) => O.el.kart[i].y, son = d.acik.at(-1);
  zemin.deste.setAttribute('aria-label', d.deste.length ? M.desteCek(d.deste.length) : M.desteCevir);
  zemin.acik.setAttribute('aria-label', son != null ? M.acikKart(ad(son)) : M.acikYok);
  d.yuva.forEach((q, i) => {
    koy(zemin.yuva[i], G.sx[i], G.y2); koy(zemin.etiket[i], G.sx[i], G.y2 - 25);
    const e = zemin.etiket[i], c = q ? q.c : [...cikan.values()].find((v) => v.y === i)?.c;
    e.style.opacity = c == null ? 0 : 1;
    if (c != null) { const t = O.el.kat[c].ad; e.textContent = t; e.style.fontSize = (t.length > 13 ? Math.min(12.5, G.w * 1.8 / enUzun(t)) : Math.min(15, G.w * 1.85 / t.length)) + 'px'; }
    zemin.yuva[i].setAttribute('aria-label', q ? `${O.el.kat[q.c].ad}, ${q.n}/${O.el.kat[q.c].n}` : M.bosYuva);
  });
  d.sut.forEach((s, i) => { koy(zemin.sutun[i], G.sx[i], G.y3); zemin.sutun[i].setAttribute('aria-label', M.sutun(i + 1, s.a.map(ad).join(', '), s.k.length)); });
  for (const [b, n] of [['#bIpucu', 'ipucu'], ['#bGeri', 'geri'], ['#bJoker', 'joker']]) {
    const e = $(b + ' em'); e.className = O[n] ? '' : 'fiyat';
    e.innerHTML = O[n] ? O[n] : svg('para', 'para') + FIYAT[n];
  }
  altinYaz(); kocluk();
}
const altinYaz = () => document.querySelectorAll('[data-altin]').forEach((e) => { e.textContent = K.altin; });

// İlk iki bölümde ne yapılacağını anlatan satır
function kocluk() {
  const e = $('#koc'), d = O.d;
  if (!O.el.no || O.el.no > 2 || Motor.bitti(d)) { e.hidden = true; return; }
  const g = [0, 1, 2, 3].filter((n) => d.sut[n].a.length); if (d.acik.length) g.push('a');
  const kat = (n) => O.el.kart[Motor.grup(d, n)[0]].c;
  e.hidden = false;
  e.textContent =
    d.yuva.includes(null) && g.some((n) => Motor.grup(d, n).some((i) => O.el.kart[i].b)) ? M.kocBaslik
    : g.some((n) => d.yuva.some((y) => y && y.c === kat(n))) ? M.kocYuva
    : g.some((a) => g.some((b) => b !== 'a' && a !== b && kat(a) === kat(b))) ? M.kocMasa
    : M.kocDeste;
}

let haberZ;
function haber(m) { const e = $('#haber'); e.textContent = m; e.classList.add('gor'); clearTimeout(haberZ); haberZ = setTimeout(() => e.classList.remove('gor'), 1900); }

// ---- hamleler ----
const sakla = () => { O.gecmis.push({ d: Motor.kopya(O.d), joker: O.joker }); if (O.gecmis.length > 40) O.gecmis.shift(); };
const hareketAz = matchMedia('(prefers-reduced-motion: reduce)');

function pirilti(x, y) {
  if (hareketAz.matches) return;
  for (let i = 0; i < 12; i++) {
    const p = document.createElement('div'), a = i / 12 * 6.283, r = G.w * (.7 + (i % 3) * .2);
    p.className = 'pirilti'; masa.append(p);
    p.animate([{ transform: `translate(${x}px,${y}px) scale(.3)`, opacity: 1 }, { transform: `translate(${x + Math.cos(a) * r}px,${y + Math.sin(a) * r}px) scale(1.2)`, opacity: 1, offset: .6 }, { transform: `translate(${x + Math.cos(a) * r * 1.2}px,${y + Math.sin(a) * r * 1.2}px) scale(0)`, opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => p.remove();
  }
}

// Biten başlığın kartlarını yuvada kısa süre tutup uğurlar.
function ugurla(c, y) {
  const n = O.el.kat[c].n, ids = O.el.kart.map((_, i) => i).filter((i) => O.el.kart[i].c === c);
  ids.forEach((i) => cikan.set(i, { y, c, z: i === O.sonKart ? 99 : 0, sayi: `${n}/${n}` }));
  const o = O;
  setTimeout(() => { if (o !== O) return; pirilti(G.sx[y] + G.w / 2 - 8, G.y2 + G.h / 2 - 8); cal([660], [880, .08], [1175, .16, .2]); titre('basari'); }, 230);
  setTimeout(() => { if (o !== O) return; ids.forEach((i) => cikan.delete(i)); ciz(); }, 620);
}

function sonrasi() { secili = null; ciz(); kaydet(); elBitti(); }

// Kazanma, hamle bitmesi ve tıkanma kontrolü
function elBitti() {
  if (Motor.bitti(O.d)) { bekle = true; const o = O; setTimeout(() => o === O && kazandi(), 950); return; }
  if (kalan() <= 0) { bekle = true; const o = O; setTimeout(() => o === O && hamleBitti(), 500); return; }
  if (Motor.tikandi(O.el, O.d)) { bekle = true; const o = O; setTimeout(() => o === O && elTikandi(), 600); }
}

function hamle(n, h) {
  sakla();
  O.sonKart = Motor.grup(O.d, n)[0];
  const s = Motor.oyna(O.el, O.d, n, h);
  if (s.tamamlanan != null) ugurla(s.tamamlanan, h.y); else { cal([h.y != null ? 587 : 440]); titre('hafif'); }
  sonrasi();
}

function olmadi(n, neden) {
  if (neden === 'yanlis') { O.hata++; cal([196, 0, .14]); titre('hata'); haber(M.yanlis); }
  if (neden === 'baslik') { cal([247, 0, .12]); haber(M.baslikGerek); }
  secili = null; ciz();
  if (neden !== 'bos') Motor.grup(O.d, n).forEach((i) => kartlar[i].e.firstElementChild.animate([0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), 280));
}

function desteye() {
  if (!Motor.cekilebilir(O.d)) { haber(M.desteBitti); secili = null; return ciz(); }
  sakla(); cal(Motor.cek(O.d) === 'cek' ? [330, 0, .06] : [262, 0, .12]); sonrasi();
}

// ---- dokunma ----
// b: bölge adı, i: sıra · parmağın altındaki bölgeyi koordinattan bulur
function bolge(x, y) {
  const s = G.sx.findIndex((sx) => x >= sx - G.bosluk / 2 && x < sx + G.w + G.bosluk / 2);
  if (y < G.y1 + G.h + 5) return x >= G.sx[3] - G.bosluk / 2 ? { b: 'deste' } : x >= G.ax - 8 ? { b: 'acik' } : null;
  if (s < 0) return null;
  return y < G.y3 - 6 ? { b: 'yuva', i: s } : { b: 'sutun', i: s };
}
const kaynak = (z) => !z ? null : z.b === 'acik' && O.d.acik.length ? 'a' : z.b === 'sutun' && O.d.sut[z.i].a.length ? z.i : null;
const hedef = (z) => !z ? null : z.b === 'yuva' ? { y: z.i } : z.b === 'sutun' ? { s: z.i } : null;

function dokun(z) {
  if (bekle || !z) { secili = null; return O && ciz(); }
  if (z.b === 'deste') return desteye();
  const k = kaynak(z), h = hedef(z);
  if (secili == null) { if (k != null) { secili = k; cal([392, 0, .05]); } return ciz(); }
  if (k === secili) { // ikinci dokunuş: başlık kartıysa boş yuvaya gider
    const y = O.d.yuva.indexOf(null);
    if (y >= 0 && Motor.denetle(O.el, O.d, k, { y }) === 'tamam') return hamle(k, { y });
    secili = null; return ciz();
  }
  if (h) {
    const s = Motor.denetle(O.el, O.d, secili, h);
    if (s === 'tamam') return hamle(secili, h);
    if (h.y != null) return olmadi(secili, s);
  }
  secili = k; ciz();
}

let su = null; // sürükleme
const nokta = (e) => { const r = masa.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
masa.addEventListener('pointerdown', (e) => {
  if (su || bekle || !O || e.button) return;
  const [x, y] = nokta(e), z = bolge(x, y);
  su = { p: e.pointerId, x, y, z, n: kaynak(z) };
  try { masa.setPointerCapture(e.pointerId); } catch {}
});
masa.addEventListener('pointermove', (e) => {
  if (!su || e.pointerId !== su.p || su.n == null) return;
  const [x, y] = nokta(e), dx = x - su.x, dy = y - su.y;
  if (!su.g) {
    if (Math.hypot(dx, dy) < 8) return;
    secili = null; ciz();
    const P = yerler(); su.g = Motor.grup(O.d, su.n).map((id) => ({ id, ...P[id] }));
    su.g.forEach((q) => { clearTimeout(kartlar[q.id].z); kartlar[q.id].e.classList.add('surukle'); });
  }
  su.dx = dx; su.dy = dy;
  su.g.forEach((q, i) => { const s = kartlar[q.id].e.style; s.transform = `translate3d(${q.x + dx}px,${q.y + dy}px,0) rotate(2deg) scale(1.05)`; s.zIndex = 1000 + i; });
});
function birak(e, iptal) {
  if (!su || e.pointerId !== su.p) return;
  const s = su; su = null;
  if (!s.g) return iptal ? undefined : dokun(s.z);
  s.g.forEach((q) => { kartlar[q.id].e.classList.remove('surukle'); kartlar[q.id].t = ''; });
  if (iptal || bekle) return ciz();
  // Parmağın ve kartın ortasının gösterdiği yerlerden kurala uyanı seç.
  const [x, y] = nokta(e), q = s.g[0];
  const aday = [bolge(x, y), bolge(q.x + s.dx + G.w / 2, q.y + s.dy + G.h * .4), bolge(q.x + s.dx + G.w / 2, q.y + s.dy + 8)].map(hedef).filter(Boolean);
  const sonuc = aday.map((h) => [h, Motor.denetle(O.el, O.d, s.n, h)]);
  const iyi = sonuc.find((r) => r[1] === 'tamam');
  if (iyi) return hamle(s.n, iyi[0]);
  const kotu = sonuc.find((r) => r[1] !== 'bos');
  if (kotu) olmadi(s.n, kotu[1]); else ciz();
}
masa.addEventListener('pointerup', (e) => birak(e));
masa.addEventListener('pointercancel', (e) => birak(e, true));
masa.addEventListener('click', (e) => { // klavye ve ekran okuyucu; parmak dokunuşları yukarıda işlenir
  const z = e.target.closest('[data-b]');
  if (z && e.detail === 0) dokun({ b: z.dataset.b, i: +z.dataset.i });
});
masa.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- güçler ----
function ode(ad) { // hakkı varsa hakkından, yoksa altından düşer
  if (O[ad]) { O[ad]--; return true; }
  if (K.altin < FIYAT[ad]) { haber(M.altinYok(FIYAT[ad], K.altin)); return false; }
  K.altin -= FIYAT[ad]; return true;
}
$('#bIpucu').onclick = () => {
  if (bekle) return;
  const s = Motor.coz(O.el, O.d, 200, O.d.yapilan + 1);
  if (!s.iyi) return haber(M.cikisYok);
  if (!ode('ipucu')) return;
  secili = null; ciz(); kaydet(); cal([523], [784, .09]);
  const [n, h] = s.iyi[0], e = [];
  if (n === 'c') e.push(O.d.deste.length ? kartlar[O.d.deste.at(-1)].e : zemin.deste);
  else {
    Motor.grup(O.d, n).forEach((i) => e.push(kartlar[i].e));
    const c = h.y != null ? O.d.yuva[h.y]?.k.at(-1) : O.d.sut[h.s].a.at(-1);
    e.push(c != null ? kartlar[c].e : h.y != null ? zemin.yuva[h.y] : zemin.sutun[h.s]);
  }
  document.querySelectorAll('.parla').forEach((q) => q.classList.remove('parla'));
  masa.offsetWidth;
  e.forEach((q) => q.classList.add('parla'));
  setTimeout(() => e.forEach((q) => q.classList.remove('parla')), 2200);
};
function geriAl() {
  if (!O.gecmis.length) return haber(M.geriYok);
  if (!ode('geri')) return;
  const g = O.gecmis.pop(); O.d = g.d; O.joker = g.joker; K.altin += g.iade || 0; cikan.clear(); secili = null; bekle = false;
  cal([349, 0, .06], [294, .07, .08]); ciz(); kaydet(); return true;
}
$('#bGeri').onclick = () => { if (!bekle) geriAl(); };
function jokerOyna() {
  if (!Motor.joker(O.el, O.d, true)) return haber(M.jokerYok);
  const once = Motor.kopya(O.d), vardi = O.joker, altin = K.altin;
  if (!ode('joker')) return;
  O.gecmis.push({ d: once, joker: vardi, iade: altin - K.altin }); // geri alınca joker de altını da iade edilir
  const s = Motor.joker(O.el, O.d); O.sonKart = s.id; bekle = false;
  cal([523], [659, .07], [784, .14], [1047, .21, .16]);
  if (s.tamamlanan != null) ugurla(s.tamamlanan, s.y);
  sonrasi(); return true;
}
$('#bJoker').onclick = () => { if (!bekle) jokerOyna(); };

// ---- pencereler ----
function ac(html, dugmeler, kapanir = true) {
  pencere.innerHTML = html + dugmeler.map((b, i) => `<button class="dugme${b.ana ? ' ana' : ''}" data-d="${i}"${b.kapali ? ' disabled' : ''}>${b.y}</button>`).join('');
  pencere.onclick = (e) => {
    const b = e.target.closest('[data-d]');
    if (b) { const is = dugmeler[b.dataset.d]; if (!is.kalsin) pencere.close(); is.f?.(); } else if (kapanir && e.target === pencere) pencere.close();
  };
  pencere.oncancel = (e) => { if (!kapanir) e.preventDefault(); };
  if (!pencere.open) pencere.showModal();
  pencere.scrollTop = 0;
}
const yeniden = () => baslat(O.el);
const eve = () => { O = null; $('#oyun').hidden = true; $('#ev').hidden = false; evCiz(); };

function kazandi() {
  const el = O.el, y = Motor.seker(el, O.d.yapilan, O.ek > 0), eski = el.no ? K.yildiz[el.no] || 0 : K.gun[el.anahtar] || 0;
  const satir = eski ? [[M.tekrarOdul, 10]] : [[M.bolumOdul, 40], [M.yildiz(y), y * 20]];
  if (!eski && !O.hata) satir.push([M.hatasiz, 30]);
  if (!eski && !el.no) satir.push([M.gununEli, 60]);
  K.altin += satir.reduce((a, s) => a + s[1], 0);
  if (el.no) { K.yildiz[el.no] = Math.max(eski, y); K.bolum = Math.max(K.bolum, el.no + 1); } else K.gun[el.anahtar] = Math.max(eski, y);
  K.oyun = null; kaydet(); altinYaz();
  cal([523, 0, .14], [659, .12, .14], [784, .24, .14], [1047, .36, .35]); titre('basari');
  ac(`<div class="yildizlar" role="img" aria-label="${M.ucteYildiz(y)}">${[1, 2, 3].map((i) => svg('yildiz', i <= y ? 'dolu' : '')).join('')}</div><h2>${M.kazandin}</h2><p>${M.hamledeBitti(O.d.yapilan)}</p><div class="odul">${satir.map((s) => `<div><span>${s[0]}</span><b>${M.artiAltin(s[1])}</b></div>`).join('')}</div>`,
    [el.no ? { y: M.bolum(el.no + 1), ana: 1, f: () => baslat(Motor.bolum(el.no + 1)) } : { y: M.anaSayfa, ana: 1, f: eve }, { y: M.tekrarOyna, f: yeniden }, ...(el.no ? [{ y: M.anaSayfa, f: eve }] : [])], false);
}
const geriDugme = () => ({ y: M.sonGeri + (O.geri ? '' : M.ucret(FIYAT.geri)), kapali: !O.gecmis.length || (!O.geri && K.altin < FIYAT.geri), f: geriAl });
function hamleBitti() {
  const n = O.el.kart.length - O.d.yuva.reduce((a, y) => a + (y ? y.k.length : 0), 0) - O.el.kat.reduce((a, k, c) => a + (kartBitti(c) ? k.n + 1 : 0), 0);
  cal([294, 0, .16], [247, .15, .16], [196, .3, .3]);
  ac(`<h2>${M.hamleBitti}</h2><p>${M.kalmisti(n)}</p>`, [
    { y: M.hamleEkle(EK_HAMLE) + M.ucret(FIYAT.hamle), ana: 1, kapali: K.altin < FIYAT.hamle, f: () => { K.altin -= FIYAT.hamle; O.ek += EK_HAMLE; bekle = false; ciz(); kaydet(); } },
    { y: M.yenidenBasla, f: yeniden }, { y: M.anaSayfa, f: eve }], false);
}
const kartBitti = (c) => { const d = O.d, var_ = (i) => O.el.kart[i].c === c; return !d.yuva.some((y) => y && y.c === c) && ![...d.deste, ...d.acik, ...d.sut.flatMap((s) => [...s.k, ...s.a])].some(var_); };
function elTikandi() {
  const j = Motor.joker(O.el, O.d, true) && (O.joker || K.altin >= FIYAT.joker);
  ac(`<h2>${M.tikandi}</h2><p>${M.tikandiNeden}</p>`, [
    ...(j ? [{ y: M.jokerKullan + (O.joker ? '' : M.ucret(FIYAT.joker)), ana: 1, f: jokerOyna }] : []), geriDugme(), { y: M.yenidenBasla, f: yeniden }, { y: M.anaSayfa, f: eve }], false);
}
function kurallar(f) {
  const k = (o, s) => `<div class="${kartSinif(o)}" aria-hidden="true">${kartHTML(o, s)}</div>`;
  ac(`<h2>${M.nasil}</h2><ul class="kural">
    <li>${k({ b: 1, y: M.ornek.baslik }, '0/4')}<span>${M.kural[0]}</span></li>
    <li>${k({ y: M.ornek.resimli[0], r: M.ornek.resimli[1] })}<span>${M.kural[1]}</span></li>
    <li>${k({ y: M.ornek.kelime })}<span>${M.kural[2]}</span></li>
    <li><div class="kart ters" aria-hidden="true">${kartHTML({ y: '' })}</div><span>${M.kural[3]}</span></li></ul>
    <p>${M.kuralJoker}</p>`, [{ y: M.anladim, ana: 1, f }]);
}
function menu() {
  ac(`<h2>${M.mola}</h2>`, [{ y: M.devam, ana: 1 }, { y: M.yenidenBasla, f: yeniden }, { y: M.nasil, kalsin: 1, f: () => kurallar() },
    { y: M.ses(K.ses), kalsin: 1, f: () => { K.ses = !K.ses; kaydet(); menu(); } }, { y: M.anaSayfa, f: eve }]);
}
$('#bMenu').onclick = () => { if (!bekle) menu(); };

// ---- ana sayfa ----
const yelpazeCiz = ([vapur, aslan, cilek] = M.ornek.yelpaze) => { $('#yelpaze').innerHTML = [[{ y: '', t: 1 }, -74, 34, -22], [{ y: vapur }, -72, -34, -13], [{ y: aslan[0], r: aslan[1] }, 0, -60, 1], [{ y: cilek[0], r: cilek[1] }, 72, -30, 13], [{ b: 1, y: M.ornek.baslik }, 2, 50, -3]]
  .map(([k, x, y, a]) => `<div class="${kartSinif(k)}${k.t ? ' ters' : ''}" style="transform:translate(calc(-50% + var(--w)*${x / 100}),calc(-50% + var(--w)*${y / 100})) rotate(${a}deg)">${kartHTML(k, k.b ? '0/4' : '')}</div>`).join(''); };
// Dili kurar: kelime havuzu ve ekrandaki sabit yazılar
function dilKur() {
  M = METIN[K.dil]; Motor.dilSec(K.dil);
  document.documentElement.lang = K.dil; document.title = M.oyunAdi;
  $('#evAd').innerHTML = M.baslikHTML; $('#bMenu').setAttribute('aria-label', M.menu);
  document.querySelectorAll('[data-m]').forEach((e) => { e.textContent = M[e.dataset.m]; });
  const obur = K.dil === 'tr' ? 'en' : 'tr', e = $('#evDil');
  e.textContent = obur === 'tr' ? 'Türkçe' : 'English'; e.lang = obur;
  yelpazeCiz(); evCiz();
}
function dilDegistir(dil) {
  const { bolum, yildiz, gun, oyun } = K;
  K.diger[K.dil] = { bolum, yildiz, gun, oyun };
  Object.assign(K, ILERLEME(), K.diger[dil]); delete K.diger[dil];
  K.dil = dil; kaydet(); dilKur();
}
$('#evDil').onclick = () => dilDegistir(K.dil === 'tr' ? 'en' : 'tr');
function evCiz() {
  altinYaz();
  const o = K.oyun;
  $('#bOyna').textContent = o ? (o.el.no ? M.bolumDevam(o.el.no) : M.gunDevam) : M.bolum(K.bolum);
  const g = K.gun['g' + bugun()], top = Object.values(K.yildiz).reduce((a, b) => a + b, 0);
  $('#bGun small').textContent = g ? M.yildizlaBitti(g) : new Date().toLocaleDateString(M.yerel, { day: 'numeric', month: 'long' });
  $('#bBolumler small').textContent = M.yildiz(top);
}
$('#bOyna').onclick = () => K.oyun ? baslat(null, K.oyun) : baslat(Motor.bolum(K.bolum));
$('#bGun').onclick = () => { const a = 'g' + bugun(); K.oyun?.el.anahtar === a ? baslat(null, K.oyun) : baslat(Motor.gunluk(bugun())); };
$('#evKural').onclick = () => kurallar();
// Metin gizlilik.html'dedir; aynı sayfa Play'e verilen adreste de yayınlanır.
$('#bGizlilik').onclick = async () => {
  const s = new DOMParser().parseFromString(await (await fetch('gizlilik.html')).text(), 'text/html').getElementById(K.dil);
  ac(`<div class="gizlilik">${s.innerHTML}</div>`, [{ y: M.kapat, ana: 1 }]);
};
$('#bBolumler').onclick = () => {
  ac(`<h2>${M.bolumler}</h2><div id="liste">${Array.from({ length: K.bolum }, (_, i) => K.bolum - i).map((n) => `<button data-n="${n}" aria-label="${M.bolum(n)}, ${M.yildiz(K.yildiz[n] || 0)}">${n}<small>${'★'.repeat(K.yildiz[n] || 0)}</small></button>`).join('')}</div>`, [{ y: M.kapat }]);
  $('#liste').onclick = (e) => { const b = e.target.closest('[data-n]'); if (b) { pencere.close(); baslat(Motor.bolum(+b.dataset.n)); } };
};

const ro = new ResizeObserver(() => { if (O && masa.clientWidth) { olc(); ciz(); } });
ro.observe(masa);

try { const s = JSON.parse(window.KAYITLI || localStorage.getItem(ANAHTAR)); if (s?.v === 1) K = { ...K, dil: 'tr', ...s }; } catch {} // dil seçimi gelmeden önceki kayıtlar Türkçedir
if (!METIN[K.dil]) K.dil = /^tr/i.test(navigator.language) ? 'tr' : 'en';
dilKur();
}
