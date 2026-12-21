// Mağaza görsellerini oyunun kendisinden üretir: node magaza/gorsel-uret.js [tr|en]
// Bilgisayardaki Chrome'u boş bir profille, görünmeden açar. Başka bir şey kurmak gerekmez (Node 22+).
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');
const KOK = path.dirname(__dirname), CIKTI = path.join(__dirname, 'gorseller');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const YAZI = {
  tr: { ad: 'Kelime<br>Destesi', alt: 'Kartları başlıklarına diz', kartlar: ['Vapur', 'Ayva', 'Aslan'], taç: 'Meyveler',
    baslik: ['Kelimeleri başlığına taşı', 'Kelimeler ve resimler bir arada', 'Her gün başka bir el', 'Az hamleyle bitir,<br>üç yıldızı al', 'Kurallar dört karta sığıyor'] },
  en: { ad: 'Crowned<br>Words', alt: 'Sort the cards into categories', kartlar: ['Ferry', 'Plum', 'Lion'], taç: 'Fruits',
    baslik: ['Match words to their category', 'Words and pictures together', 'A different deal every day', 'Finish in few moves, earn three stars', 'The rules fit on four cards'] },
};

// Sayfada çalışır: istenen eli, en dolu göründüğü ana kadar oynanmış olarak kayda yazar.
function hazirla(dil, sahne) {
  Motor.dilSec(dil);
  const el = sahne.gun ? Motor.gunluk(sahne.gun) : Motor.bolum(sahne.bolum);
  const iz = Motor.coz(el, el.ilk, 600, 7).iyi, d = Motor.kopya(el.ilk);
  let iyi = null;
  const adim = ([n, h]) => { n === 'c' ? Motor.cek(d) : Motor.oyna(el, d, n, h); };
  const resim = (i) => el.kart[i].r ? 1 : 0;
  iz.forEach((a) => {
    adim(a);
    const yuva = d.yuva.filter(Boolean), sutun = d.sut.filter((s) => s.a.length).length;
    const gorunen = [...d.acik.slice(-3), ...d.sut.flatMap((s) => s.a), ...yuva.map((y) => y.k.at(-1))];
    const puan = yuva.length * 3 + sutun * 3 + Math.min(d.acik.length, 3) + Math.min(gorunen.length, 11) * .5
      + gorunen.reduce((t, i) => t + resim(i), 0) * (sahne.resimli ? 2 : .3) + (d.deste.length > 3 ? 2 : 0);
    if (!iyi || puan > iyi.puan) iyi = { puan, d: Motor.kopya(d) };
  });
  const O = { el, d: sahne.bitmis ? d : iyi.d, ek: 0, hata: 0, ipucu: 3, geri: 3, joker: 1, gecmis: [] };
  const yildiz = {}; for (let i = 1; i < (el.no || 24); i++) yildiz[i] = i % 4 ? 3 : 2;
  localStorage.setItem('kelime-destesi', JSON.stringify({ v: 1, dil, altin: 640, ses: false, bolum: el.no || 24, yildiz, gun: {}, oyun: O, diger: {} }));
}
const SAHNELER = [{ bolum: 24 }, { bolum: 9, resimli: 1 }, { gun: '2026-12-21' }, { bolum: 16, bitmis: 1 }, { bolum: 24, kural: 1 }];

(async () => {
  const tur = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  const sunucu = http.createServer((q, r) => {
    const ad = q.url.split('?')[0];
    if (ad === '/bos') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<!DOCTYPE html><meta charset=utf-8>'); }
    const f = path.join(KOK, path.normalize(ad === '/' ? '/index.html' : ad));
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': tur[path.extname(f)] || 'text/plain' }); r.end(b); });
  });
  await new Promise((r) => sunucu.listen(0, '127.0.0.1', r));
  const adres = `http://127.0.0.1:${sunucu.address().port}`;
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'magaza-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profil}`, '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
  try {
    const kapi = path.join(profil, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !fs.existsSync(kapi); i++) await bekle(100);
    await bekle(200);
    const port = fs.readFileSync(kapi, 'utf8').split('\n')[0];
    const hedef = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
    const ws = new WebSocket(hedef.webSocketDebuggerUrl);
    await new Promise((r, h) => { ws.onopen = r; ws.onerror = h; });
    let no = 0; const bekleyen = new Map();
    ws.onmessage = (m) => { const v = JSON.parse(m.data); if (v.id) { const [r, h] = bekleyen.get(v.id); bekleyen.delete(v.id); v.error ? h(Error(v.error.message)) : r(v.result); } };
    const cdp = (method, params = {}) => new Promise((r, h) => { bekleyen.set(++no, [r, h]); ws.send(JSON.stringify({ id: no, method, params })); });
    const calistir = async (kod) => { const s = await cdp('Runtime.evaluate', { expression: kod, awaitPromise: true, returnByValue: true }); if (s.exceptionDetails) throw Error(s.exceptionDetails.exception?.description || s.exceptionDetails.text); return s.result.value; };
    const git = async (u) => { await cdp('Page.navigate', { url: adres + u }); await bekle(700); };
    const boyut = (width, height, deviceScaleFactor, mobile) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile });
    const cek = async () => (await cdp('Page.captureScreenshot', { format: 'png' })).data;
    const yaz = (f, b64) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(b64, 'base64')); console.log(path.relative(KOK, f)); };
    await cdp('Page.enable'); await cdp('Runtime.enable');
    const stil = fs.readFileSync(path.join(KOK, 'index.html'), 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];
    const TAC = '<path d="M2 4.5 7 8.6 12 1.5l5 7.1 5-4.1-1.8 9.8H3.8z"/><rect x="3.8" y="15.4" width="16.4" height="2.4" rx="1"/>';
    const sayfa = async (en, boy, govde) => {
      await git('/bos'); await boyut(en, boy, 1, false);
      await calistir(`document.head.innerHTML='<meta charset=utf-8><style>'+${JSON.stringify(stil)}+'</style>';document.body.innerHTML=${JSON.stringify(govde)};Promise.all([...document.images].map(i=>i.decode())).then(()=>document.fonts.ready).then(()=>1)`);
      await bekle(250); return cek();
    };

    for (const dil of process.argv[2] ? [process.argv[2]] : ['tr', 'en']) {
      for (const [i, sahne] of SAHNELER.entries()) {
        await boyut(405, 720, 1080 / 405, true); // 1080 x 1920
        await git('/');
        await calistir(`(${hazirla})(${JSON.stringify(dil)},${JSON.stringify(sahne)})`);
        await git('/');
        await calistir(`document.querySelector('#bOyna').click()`);
        await bekle(sahne.bitmis ? 3200 : 2600);
        if (sahne.kural) { await calistir(`document.querySelector('#bMenu').click();document.querySelector('#pencere [data-d="2"]').click()`); await bekle(300); }
        await calistir(`document.activeElement?.blur()`);
        const ham = await cek();
        yaz(path.join(CIKTI, dil, `${i + 1}.png`), await sayfa(1080, 1920, `<div style="position:fixed;inset:0;background:var(--baklava) 50% 0/180px 180px,var(--mavi)"></div>
          <div style="position:fixed;left:0;right:0;top:0;height:300px;display:grid;place-items:center;padding:0 70px;text-align:center;text-wrap:balance;font:800 76px/1.1 var(--yuvarlak);text-shadow:0 4px 0 #1c5fc4,0 0 22px #1c5fc4">${YAZI[dil].baslik[i]}</div>
          <img src="data:image/png;base64,${ham}" style="position:fixed;left:90px;top:300px;width:900px;height:1600px;border-radius:44px;box-shadow:0 14px 44px #04260f88">`));
      }
      const y = YAZI[dil], kart = (ic, x, yy, a, c = '') => `<div class="kart ${c}" style="transform:translate(${x}px,${yy}px) rotate(${a}deg)"><div class="ic"><div class="on">${ic}</div><div class="arka"></div></div></div>`;
      const soz = (s, pay = 0) => `<div class="yazi" style="padding-right:${pay}px">${s}</div>`;
      yaz(path.join(CIKTI, dil, 'tanitim-1024x500.png'), await sayfa(1024, 500, `<div style="position:fixed;inset:0;background:radial-gradient(90% 130% at 60% 35%,#1fa656,var(--cuha) 50%,var(--cuha2))"></div>
        <div style="position:fixed;left:64px;top:112px"><h1 style="font-size:${dil === 'en' ? 94 : 104}px;line-height:.95;font-weight:800;text-shadow:0 4px 0 var(--mavi2),0 -3px 0 var(--mavi2),4px 0 0 var(--mavi2),-4px 0 0 var(--mavi2),3px 3px 0 var(--mavi2),-3px 3px 0 var(--mavi2),0 10px 16px #0006">${y.ad}</h1>
        <p style="font-size:29px;font-weight:700;margin-top:26px">${y.alt}</p></div>
        <div style="position:fixed;left:0;top:0;--w:176px;--h:236px;--f:38px;--s:66px">
        ${kart('', 556, 142, -19, 'ters')}${kart(soz(y.kartlar[0], 48), 616, 72, -12, 'serit')}${kart(soz(y.kartlar[1], 40), 716, 44, 1, 'serit')}${kart(soz(y.kartlar[2]), 814, 76, 14, 'serit')}
        ${kart(`<svg class="tac" viewBox="0 0 24 18">${TAC}</svg><div class="yazi">${y.taç}</div><div class="sayi">0/4</div>`, 700, 200, -3, 'baslik')}</div>`));
    }
    await cdp('Browser.close').catch(() => {}); ws.close();
  } finally {
    chrome.kill(); sunucu.close(); sunucu.closeAllConnections();
    await bekle(800); try { fs.rmSync(profil, { recursive: true, force: true }); } catch {}
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
