// Oyun kuralları, bölüm üretimi ve çözücü. Ekranla ilgili hiçbir şey bilmez.
const Motor = (() => {
  const havuzKur = (liste) => liste.map((c, i) => ({
    i, ad: c.ad, ipucu: c.ipucu || '', r: c.r, k: c.k.split(','),
    hepsi: new Set([...c.k.split(','), ...c.da.split(',').filter(Boolean)]), e: c.e.split(' '),
  }));
  // Her dilin kendi kelime havuzu ve 1. bölümde gelen üç başlığı
  const DILLER = {
    tr: { havuz: havuzKur(typeof KELIMELER !== 'undefined' ? KELIMELER : require('./kelimeler.js')), ilk: ['Meyveler', 'Vahşi hayvanlar', 'Toplu taşıma'] },
    en: { havuz: havuzKur(typeof KELIMELER_EN !== 'undefined' ? KELIMELER_EN : require('./kelimeler-en.js')), ilk: ['Fruits', 'Wild animals', 'Getting around'] },
  };
  let HAVUZ = DILLER.tr.havuz, ILK = DILLER.tr.ilk;
  const YUVA = 4, SUTUN = 4;

  const rng = (a) => () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const karistir = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const metinTohumu = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  // ---- kategori seçimi ----
  const uyumlu = (a, b) => !a.e.some((t) => b.e.includes(t));
  // Kategori a'nın, eldeki diğer başlıklara da uyabilecek kelimelerini ayıklar.
  const temizKelimeler = (a, secili) => a.k.filter((w) => secili.every((b) => b === a || !b.hepsi.has(w)));

  function sec(kuyruk, n, enAz) {
    const s = [];
    for (const c of kuyruk) {
      if (s.length === n) break;
      if (!s.every((b) => uyumlu(b, c))) continue;
      const dene = [...s, c];
      if (dene.every((x) => temizKelimeler(x, dene).length >= enAz)) s.push(c);
    }
    return s;
  }

  // Bölüm büyüdükçe kategori ve kelime sayısı artar; her 5. bölüm bir nefes payı bırakır.
  function zorluk(no) {
    if (no === 1) return { kat: 3, min: 3, max: 3, acik: [1, 2, 2, 2], pay: 1.7 };
    if (no === 2) return { kat: 4, min: 3, max: 3, acik: [1, 2, 3, 3], pay: 1.5 };
    if (no === 3) return { kat: 4, min: 3, max: 4, acik: [2, 2, 3, 4], pay: 1.4 };
    if (no <= 6) return { kat: 5, min: 3, max: 4, acik: [2, 3, 4, 4], pay: 1.3 };
    if (no <= 10) return { kat: 6, min: 3, max: 5, acik: [3, 3, 4, 5], pay: 1.22 };
    const nefes = no % 5 === 0;
    if (no <= 18) return { kat: nefes ? 6 : 7, min: 3, max: 5, acik: [3, 4, 5, 5], pay: 1.16 };
    return { kat: nefes ? 6 : 8, min: 3, max: no > 30 ? 6 : 5, acik: [3, 4, 5, 6], pay: 1.12 };
  }

  let secimler = [], kuyruk = null;
  function dilSec(dil) { HAVUZ = DILLER[dil].havuz; ILK = DILLER[dil].ilk; secimler = []; kuyruk = null; }
  function bolumKategorileri(no) {
    if (!kuyruk) kuyruk = karistir(HAVUZ.filter((c) => !ILK.includes(c.ad)), rng(1907));
    while (secimler.length < no) {
      const n = secimler.length + 1, z = zorluk(n);
      // İlk bölümlerde ek tamlamalı (Kara + …) başlıklar gelmez.
      const aday = n < 4 ? kuyruk.filter((c) => !c.ipucu) : kuyruk;
      const s = n === 1 ? ILK.map((ad) => HAVUZ.find((c) => c.ad === ad)) : sec(aday, z.kat, z.min);
      kuyruk = [...kuyruk.filter((c) => !s.includes(c)), ...karistir(s.slice(), rng(n * 31))];
      secimler.push(s);
    }
    return secimler[no - 1];
  }

  // ---- el dağıtma ----
  function dagit(secili, z, r) {
    const kat = secili.map((c) => {
      const w = karistir(temizKelimeler(c, secili), r);
      const n = Math.min(w.length, z.min + (r() * (z.max - z.min + 1) | 0));
      return { ad: c.ad, ipucu: c.ipucu, n, k: w.slice(0, n), r: c.r };
    });
    const kart = [];
    kat.forEach((c, ci) => {
      kart.push({ c: ci, b: 1, y: c.ad });
      c.k.forEach((w) => kart.push({ c: ci, b: 0, y: w, r: c.r[w] && r() < 0.6 ? c.r[w] : '' }));
      delete c.k; delete c.r;
    });
    const sira = karistir(kart.map((_, i) => i), r);
    const sut = z.acik.map((n) => { const d = sira.splice(0, n); return { k: d.slice(0, -1), a: d.slice(-1) }; });
    karistir(sut, r);
    return { kat, kart, ilk: { sut, deste: sira, acik: [], yuva: Array(YUVA).fill(null), yapilan: 0 } };
  }

  const kopya = (d) => ({
    sut: d.sut.map((s) => ({ k: s.k.slice(), a: s.a.slice() })),
    deste: d.deste.slice(), acik: d.acik.slice(),
    yuva: d.yuva.map((y) => y && { c: y.c, n: y.n, k: y.k.slice() }), yapilan: d.yapilan,
  });

  // ---- kurallar ----
  // nereden: 'a' (açık kart) ya da sütun no · nereye: {y: yuva no} ya da {s: sütun no}
  const grup = (d, n) => n === 'a' ? d.acik.slice(-1) : d.sut[n].a;
  const bitti = (d, el) => d.sut.every((s) => !s.a.length) && !d.deste.length && !d.acik.length;

  // 'tamam' | 'yanlis' (kategori tutmadı) | 'baslik' (boş yuva başlık ister) | 'bos' (anlamsız hamle)
  function denetle(el, d, n, h) {
    const g = grup(d, n);
    if (!g.length) return 'bos';
    const c = el.kart[g[0]].c;
    if (h.y != null) {
      const y = d.yuva[h.y];
      if (!y) return g.some((i) => el.kart[i].b) ? 'tamam' : 'baslik';
      return y.c === c ? 'tamam' : 'yanlis';
    }
    if (h.s === n) return 'bos';
    const hedef = d.sut[h.s];
    if (!hedef.a.length) return n !== 'a' && !d.sut[n].k.length ? 'bos' : 'tamam';
    return el.kart[hedef.a[0]].c === c ? 'tamam' : 'yanlis';
  }

  // Hamleyi uygular; {acilan, tamamlanan} döner. Önce denetle() ile onaylanmış olmalı.
  function oyna(el, d, n, h) {
    const g = n === 'a' ? [d.acik.pop()] : d.sut[n].a;
    const sonuc = { acilan: null, tamamlanan: null };
    d.yapilan++;
    if (n !== 'a') {
      d.sut[n].a = [];
      if (d.sut[n].k.length) { sonuc.acilan = d.sut[n].k.pop(); d.sut[n].a = [sonuc.acilan]; }
    }
    if (h.y != null) {
      const c = el.kart[g[0]].c;
      const y = d.yuva[h.y] || (d.yuva[h.y] = { c, n: 0, k: [] });
      y.k.push(...[...g].sort((a, b) => el.kart[b].b - el.kart[a].b));
      y.n += g.filter((i) => !el.kart[i].b).length;
      if (y.n === el.kat[c].n) { sonuc.tamamlanan = c; d.yuva[h.y] = null; }
    } else {
      // Başlık kartı grubun hep en önünde durur ki adı görünsün.
      const t = d.sut[h.s].a.concat(g);
      d.sut[h.s].a = [...t.filter((i) => !el.kart[i].b), ...t.filter((i) => el.kart[i].b)];
    }
    return sonuc;
  }

  function cek(d) {
    d.yapilan++;
    if (d.deste.length) { d.acik.push(d.deste.pop()); return 'cek'; }
    d.deste = d.acik.reverse(); d.acik = [];
    return 'cevir';
  }
  // Joker: boş yuva varsa saklı bir başlığı, yoksa açık başlıklardan birinin saklı bir kelimesini getirir.
  // Hamle harcamaz. {id, y, tamamlanan} ya da işe yaramıyorsa null döner; sadeceBak ile durum değişmez.
  function joker(el, d, sadeceBak) {
    const sakli = [...d.acik.slice(0, -1), ...d.deste].reverse().concat(...d.sut.map((s) => s.k.slice().reverse()));
    const bos = d.yuva.indexOf(null);
    let id = bos >= 0 ? sakli.find((i) => el.kart[i].b) : undefined, y = bos;
    if (id === undefined) {
      id = sakli.find((i) => !el.kart[i].b && d.yuva.some((q) => q && q.c === el.kart[i].c));
      if (id === undefined) return null;
      y = d.yuva.findIndex((q) => q && q.c === el.kart[id].c);
    }
    if (sadeceBak) return { id, y };
    for (const dizi of [d.acik, d.deste, ...d.sut.map((s) => s.k)]) { const i = dizi.indexOf(id); if (i >= 0) dizi.splice(i, 1); }
    const q = d.yuva[y] || (d.yuva[y] = { c: el.kart[id].c, n: 0, k: [] });
    q.k.push(id); q.n += el.kart[id].b ? 0 : 1;
    const tamam = q.n === el.kat[q.c].n;
    if (tamam) d.yuva[y] = null;
    return { id, y, tamamlanan: tamam ? q.c : null };
  }
  const cekilebilir = (d) => d.deste.length > 0 || d.acik.length > 1;

  // Masada ve destede oynanacak tek bir kart bile kalmadıysa el tıkanmıştır.
  function tikandi(el, d) {
    if (bitti(d)) return false;
    const hedefler = [...d.yuva.map((_, y) => ({ y })), ...d.sut.map((_, s) => ({ s }))];
    const olur = (n, dd) => hedefler.some((h) => denetle(el, dd, n, h) === 'tamam');
    if (d.sut.some((s, n) => s.a.length && olur(n, d))) return false;
    return ![...d.deste, ...d.acik].some((i) => olur('a', { ...d, acik: [i] }));
  }

  // ---- çözücü ----
  // Yalnızca görünen kartlara bakarak oynayan rastgele bir oyuncu. Çok kez oynatıp en iyisini alırız.
  function birOyun(el, bas, r, tavan) {
    const d = kopya(bas), iz = [], kart = el.kart;
    let bosCekis = 0;
    const yap = (n, h) => { oyna(el, d, n, h); iz.push([n, h]); bosCekis = 0; };
    const basVar = (g) => g.some((i) => kart[i].b);
    dongu: while (!bitti(d)) {
      if (d.yapilan - bas.yapilan >= tavan) return null;
      const kaynak = [];
      d.sut.forEach((s, n) => s.a.length && kaynak.push(n));
      if (d.acik.length) kaynak.push('a');
      karistir(kaynak, r);
      const c = (n) => kart[grup(d, n)[0]].c;
      for (const n of kaynak) { const y = d.yuva.findIndex((q) => q && q.c === c(n)); if (y >= 0) { yap(n, { y }); continue dongu; } }
      const bosYuva = d.yuva.indexOf(null);
      if (bosYuva >= 0 && r() < 0.93) for (const n of kaynak) if (basVar(grup(d, n))) { yap(n, { y: bosYuva }); continue dongu; }
      if (r() < 0.95) for (const n of kaynak) {
        const s = d.sut.findIndex((q, i) => i !== n && q.a.length && kart[q.a[0]].c === c(n));
        if (s >= 0) { yap(n, { s }); continue dongu; }
      }
      const bosSutun = d.sut.findIndex((s) => !s.a.length);
      if (bosSutun >= 0) {
        const aday = kaynak.filter((n) => n === 'a' || d.sut[n].k.length);
        if (aday.length && (r() < 0.45 || !cekilebilir(d))) { yap(aday[0], { s: bosSutun }); continue; }
      }
      if (!cekilebilir(d) || ++bosCekis > 2 * (d.deste.length + d.acik.length) + 3) return null;
      cek(d); iz.push(['c']);
    }
    return iz;
  }

  function coz(el, d, kac, tohum, tavan = 400) {
    const r = rng(tohum), boylar = [];
    let iyi = null;
    for (let i = 0; i < kac; i++) {
      const iz = birOyun(el, d, r, iyi ? Math.max(iyi.length * 2, 20) : tavan);
      if (!iz) continue;
      boylar.push(iz.length);
      if (!iyi || iz.length < iyi.length) iyi = iz;
    }
    boylar.sort((a, b) => a - b);
    return { iyi, boylar, oran: boylar.length / kac };
  }

  function uret(secili, z, tohum) {
    for (let deneme = 0; ; deneme++) {
      const r = rng(tohum + deneme * 7919);
      const el = dagit(secili, z, r);
      const s = coz(el, el.ilk, 160, tohum + deneme);
      if (!s.iyi || (s.oran < 0.35 && deneme < 25)) continue;
      const orta = s.boylar[s.boylar.length >> 1];
      el.enIyi = s.iyi.length;
      el.hak = Math.max(Math.ceil(orta * z.pay), el.enIyi + 6);
      el.oran = s.oran; el.deneme = deneme;
      return el;
    }
  }

  const bolum = (no) => ({ ...uret(bolumKategorileri(no), zorluk(no), no * 104729), no, anahtar: 'b' + no });
  function gunluk(tarih) { // tarih: 'YYYY-AA-GG'
    const t = metinTohumu('kiraathane ' + tarih), z = { ...zorluk(12), kat: 7 };
    return { ...uret(sec(karistir(HAVUZ.slice(), rng(t)), z.kat, z.min), z, t % 1e9), no: 0, anahtar: 'g' + tarih };
  }

  // Kaç küp şeker kazanıldı: en iyi çözüme yakınlık.
  function seker(el, yapilan, tazelendi) {
    if (tazelendi) return 1;
    const pay = el.hak - el.enIyi;
    return yapilan <= el.enIyi + pay * 0.5 ? 3 : yapilan <= el.enIyi + pay * 0.8 ? 2 : 1;
  }

  return { get HAVUZ() { return HAVUZ; }, dilSec, YUVA, SUTUN, bolum, gunluk, kopya, grup, denetle, oyna, cek, joker, cekilebilir, bitti, tikandi, coz, seker, bolumKategorileri, temizKelimeler };
})();
if (typeof module !== 'undefined') module.exports = Motor;
