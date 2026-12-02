// Memory Wall — giriş animasyonu (story.js) bitince fotoğraflar yavaşça akan galeri sıralarına dizilir;
// arada bir kare öne gelip büyür.
// WALL_SECONDS sonra duvar kararır ve kapanış animasyonu oynar; sonunda DevFest Adana logosu ekranda kalır.
// Her şey ekranın kendi çözünürlüğünde çizilir (en fazla 4K).
// Fotoğraflar Firestore "memories" koleksiyonundan canlı gelir: yeni yüklenen fotoğraf duvarda belirir,
// admin panelinden gizlenen fotoğraf duvardan kalkar.
// Deneme: show.html?demo  → giriş yapmadan, örnek karelerle duvarı gösterir.
import { db } from "./firebase.js";
import { drawIntro, drawOutro, loadStory, INTRO_SECONDS, LIGHT } from "./story.js";
import { requireAdmin } from "./admin-auth.js";
import { collection, onSnapshot, orderBy, query } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const W = 1920, H = 1080;
const $ = (id) => document.getElementById(id);
const canvas = $("wall"), ctx = canvas.getContext("2d", { alpha: false });

// Canvas, pencereye sığan 16:9 alanın gerçek piksel sayısı kadar büyük olur
let K = 1;
function resize() {
  const w = Math.min(innerWidth, innerHeight * W / H) * (devicePixelRatio || 1);
  canvas.width = Math.round(Math.max(1280, Math.min(3840, w)));
  canvas.height = Math.round(canvas.width * H / W);
  K = canvas.width / W;
}
resize();
addEventListener("resize", resize);

// Gösterimin hızı: 1 normal, büyüdükçe hızlanır
const TEMPO = { intro: 1.4, wall: 1.25, outro: 1.4 };

// ---------- Duvar ayarları ----------
const ROW_H = 330, GAP = 26;         // sıra yüksekliği ve kareler arası boşluk
const ROWS = [-2, -1, 0, 1, 2];      // ekranı (eğimle birlikte) dolduran sıralar
const TILT = -0.07;                  // duvarın eğimi (radyan)
const SPEED = 42;                    // sıraların akış hızı (piksel/sn); komşu sıralar ters yöne akar
const HERO_PICK = 0.6, HERO_IN = 1.0, HERO_HOLD = 2.1, HERO_OUT = 1.0;   // çerçeve kareyi seçer → ortaya gelir → bekler → döner
const HERO_TIME = HERO_PICK + HERO_IN + HERO_HOLD + HERO_OUT;
const HERO_W = 1320, HERO_H = 830;   // öne çıkan karenin en büyük boyutu
const FRAME = 24;                    // öne çıkan karenin çerçeve kalınlığı
const ROUNDS = 3, HEROES = 2;        // 2 seçim → hızlı kayma → 2 seçim → hızlı kayma → 2 seçim → kapanış
const SLIDE_TIME = 2.2, SLIDE_DIST = 2700;   // hızlı kayma: süre ve mesafe (tüm kareler değişir)
const HERO_AT = [], SLIDE_AT = [];
let WALL_SECONDS = 2.8;              // zaman çizelgesi buradan kurulur
for (let r = 0; r < ROUNDS; r++) {
  for (let i = 0; i < HEROES; i++) { HERO_AT.push(WALL_SECONDS); WALL_SECONDS += HERO_TIME + 0.5; }
  if (r < ROUNDS - 1) { SLIDE_AT.push(WALL_SECONDS); WALL_SECONDS += SLIDE_TIME + 0.4; }
}
const CLOSE_SECONDS = 2.2;              // duvarın yavaşça kararma süresi
const SPRITE_H = Math.round(ROW_H * Math.max(1, Math.min(2, screen.width * (devicePixelRatio || 1) / W)));

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOut = (s) => 1 - Math.pow(1 - s, 3);
const smooth = (s) => s * s * s * (s * (6 * s - 15) + 10);
const mix = (a, b, k) => a + (b - a) * k;

// ---------- Fotoğraflar ----------
const tiles = [];            // { id, img, sprite, w, used, hero }
const byId = new Map();
const featured = new Map();  // id → seçim sırası: admin panelinden öne çıkması istenen fotoğraflar

// Fotoğrafı kendi en-boy oranıyla, köşeleri yuvarlatılmış olarak hazırlar (çok uzun/geniş olanlar kırpılır)
function makeTile(id, img) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const ar = clamp(iw / ih, 0.72, 1.6), c = document.createElement("canvas");
  c.height = SPRITE_H; c.width = Math.round(SPRITE_H * ar);
  const g = c.getContext("2d"), k = Math.max(c.width / iw, c.height / ih), r = SPRITE_H * 0.06;
  g.beginPath(); g.roundRect(0, 0, c.width, c.height, r); g.clip();
  g.imageSmoothingQuality = "high";
  g.drawImage(img, (c.width - iw * k) / 2, (c.height - ih * k) / 2, iw * k, ih * k);
  return { id, img, iw, ih, sprite: c, w: ROW_H * ar, used: 0, hero: 0 };
}

async function addPhoto(id, url) {
  if (byId.has(id)) return;
  byId.set(id, null);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!byId.has(id)) return;             // bu arada gizlendiyse
    const t = makeTile(id, img);
    byId.set(id, t); tiles.push(t);
    updateCount();
  } catch { byId.delete(id); }
}

function removePhoto(id) {
  const t = byId.get(id);
  byId.delete(id);
  const i = tiles.indexOf(t);
  if (i >= 0) tiles.splice(i, 1);
  updateCount();
}

function updateCount() {
  $("count").textContent = `${tiles.length} anı`;
  const info = $("setupInfo");
  if (info) info.textContent = tiles.length ? `${tiles.length} anı hazır. Yeni gelenler canlı eklenecek.` : "Henüz anı yok — yine de başlatabilirsin, gelenler duvara eklenir.";
  $("playBtn").disabled = false;
}

function listenFirestore() {
  const q = query(collection(db, "memories"), orderBy("createdAt", "asc"));
  onSnapshot(q, (snap) => {
    snap.docChanges().forEach((ch) => {
      const d = ch.doc.data();
      const show = !d.hidden && d.url;
      if (ch.type === "removed" || !show) removePhoto(ch.doc.id);
      else addPhoto(ch.doc.id, d.url);
      if (ch.type !== "removed" && show && d.featured) featured.set(ch.doc.id, d.featured); else featured.delete(ch.doc.id);
    });
    updateCount();
  }, (err) => { $("setupInfo").textContent = "Fotoğraflar okunamadı: " + err.code; });
}

function demoPhotos(n = 36) {
  for (let i = 0; i < n; i++) {
    const c = document.createElement("canvas"); c.width = i % 3 ? 300 : 520; c.height = 400;
    const g = c.getContext("2d");
    const h = (i * 47) % 360;
    const gr = g.createLinearGradient(0, 0, c.width, 400);
    gr.addColorStop(0, `hsl(${h},55%,55%)`); gr.addColorStop(1, `hsl(${(h + 60) % 360},60%,25%)`);
    g.fillStyle = gr; g.fillRect(0, 0, c.width, 400);
    g.fillStyle = "rgba(255,255,255,.85)"; g.font = "600 64px Inter, sans-serif"; g.textAlign = "center";
    g.fillText(`Anı ${i + 1}`, c.width / 2, 220);
    const t = makeTile("demo" + i, c);
    byId.set(t.id, t); tiles.push(t);
  }
  updateCount();
}

// ---------- Galeri duvarı ----------
// Her sıra bir taşıyıcı bant gibidir: kareler bir kenardan çıkar, diğer kenardan yenileri girer.
// En az gösterilen fotoğraf önce gelir; bu yüzden yeni yüklenenler kısa sürede görünür.
let clock = 0, last = 0, playing = false, wallStart = 0, closeStart = null;
let rows = [], hero = null, heroNo = 0, planned = 0, wallLast = 0, useNo = 0;
const EDGE = W / 2 + 160;

function resetWall() {
  rows = ROWS.map((r) => ({ y: r * (ROW_H + GAP), dir: r % 2 ? -1 : 1, items: [] }));
  hero = null; heroNo = 0; planned = 0; wallLast = clock;
  tiles.forEach((t) => { t.used = 0; t.hero = 0; });
}

// Admin panelinden seçilmiş, henüz öne çıkmamış fotoğraflar (seçim sırasıyla)
function waiting() {
  if (!featured.size) return [];
  return tiles.filter((t) => featured.has(t.id) && !t.hero).sort((a, b) => featured.get(a.id) - featured.get(b.id));
}

function pick() {
  let best = null, score = Infinity;
  const wait = waiting(), keep = tiles.length > wait.length + 8 ? new Set(wait) : new Set();   // sırası gelmemiş seçilenler rastgele dağıtılmaz
  for (const t of tiles) {
    if (keep.has(t)) continue;
    const v = t.used + Math.random() * 3;      // hafif karışıklık: sıra ezber gibi görünmesin
    if (v < score) { score = v; best = t; }
  }
  best.used = ++useNo;
  return best;
}

function fillRow(row) {
  const it = row.items;
  if (!it.length) { const t = pick(); it.push({ t, x: -EDGE - Math.random() * 200, w: t.w }); }
  for (let e = it[it.length - 1]; e.x + e.w < EDGE; e = it[it.length - 1]) { const t = pick(); it.push({ t, x: e.x + e.w + GAP, w: t.w }); }
  for (let e = it[0]; e.x > -EDGE; e = it[0]) { const t = pick(); it.unshift({ t, x: e.x - GAP - t.w, w: t.w }); }
}

// Sıraların wt anına kadar aldığı yol: hızlı girer, yumuşakça yavaşlar; aralarda hızlı kaymalar
const travel = (wt) => SPEED * wt - 375 * Math.exp(-wt * 2.4) + SLIDE_AT.reduce((d, a) => d + SLIDE_DIST * smooth(clamp((wt - a) / SLIDE_TIME)), 0);

// Seçilen fotoğraflar, sıraları gelince ekranda olacak biçimde kareler görünmeden (duvar açılırken ya da kaymanın
// başında ekran dışında) duvara yerleştirilir; böylece ekrandaki hiçbir kare sonradan değişmez.
function planRound(r, wt) {
  const want = waiting();
  if (r > 0) rows.forEach((row) => {
    const it = row.items;
    const add = () => { const t = pick(), e = it[it.length - 1]; return row.dir > 0 ? it.unshift({ t, x: it[0].x - GAP - t.w, w: t.w }) : it.push({ t, x: e.x + e.w + GAP, w: t.w }); };
    while (row.dir > 0 ? it[0].x > -EDGE - SLIDE_DIST : it[it.length - 1].x + it[it.length - 1].w < EDGE + SLIDE_DIST) add();
  });
  const taken = new Set();
  for (let n = 0; n < HEROES && n < want.length; n++) {
    const go = travel(HERO_AT[r * HEROES + n] + HERO_PICK) - travel(wt), aim = (n % 2 ? 1 : -1) * 330;
    let best = null, score = Infinity;
    rows.slice(1, 4).forEach((row) => row.items.forEach((i, k) => {
      if (taken.has(i) || (r > 0 && (row.dir > 0 ? i.x + i.w > -EDGE : i.x < EDGE))) return;
      const cx = i.x + i.w / 2 + row.dir * go, v = Math.hypot(cx - aim, row.y * 0.5) + Math.abs(i.w - want[n].w);
      if (Math.abs(cx) < 640 && v < score) { score = v; best = { i, k, row }; }
    }));
    if (!best) continue;
    const { i, k, row } = best, grow = want[n].w - i.w;
    // kare fotoğrafın kendi genişliğini alır; giriş tarafındaki komşular yer açar
    row.items.forEach((o, q) => { if (row.dir > 0 ? q <= k : q > k) o.x += row.dir > 0 ? -grow : grow; });
    i.t = want[n]; i.w = want[n].w; i.t.used = ++useNo;
    taken.add(i);
  }
}

function stepWall(dt, wt) {
  const v = travel(wt) - travel(wt - dt);
  for (const row of rows) {
    for (const i of row.items) {
      i.x += v * row.dir;
      if (!byId.has(i.t.id)) i.t = pick();                // gizlenen fotoğrafın yerine başkası gelir
    }
    row.items = row.items.filter((i) => (row.dir > 0 ? i.x < EDGE + 40 : i.x + i.w > -EDGE - 40) || i === hero?.item);
    fillRow(row);
  }
}

// Admin panelinden seçilenler sırayla öne çıkar; yoksa ortaya yakın, daha önce çıkmamış bir kare seçilir
function startHero(wt) {
  const find = (ok, reach) => {
    let best = null, score = Infinity;
    rows.slice(1, 4).forEach((row) => row.items.forEach((i) => {
      const cx = i.x + i.w / 2 + row.dir * SPEED * 2;
      if (Math.abs(cx) > reach || !ok(i)) return;
      const v = i.t.hero * 5000 + Math.hypot(cx, row.y) - i.t.used;
      if (v < score) { score = v; best = { item: i, row, t: i.t, at: wt }; }
    }));
    return best;
  };
  const want = waiting();
  let h = null;
  for (const t of want) if ((h = find((i) => i.t === t, 850))) break;
  h ||= find(() => true, 620);
  if (!h) return;
  h.t.hero++;
  h.t.img.decode?.().catch(() => {});
  hero = h;
}

function drawWall(t) {
  ctx.fillStyle = "#0b0908"; ctx.fillRect(0, 0, W, H);
  if (!tiles.length) return;
  const wt = t - wallStart, ce = closeStart === null ? 0 : clamp((t - closeStart) / CLOSE_SECONDS);
  stepWall(Math.max(0, t - wallLast), wt); wallLast = t;
  if (planned < ROUNDS && wt >= (planned ? SLIDE_AT[planned - 1] : 0)) planRound(planned++, wt);
  if (hero && (wt > hero.at + HERO_TIME || !byId.has(hero.t.id))) hero = null;
  if (!hero && closeStart === null && wt >= HERO_AT[heroNo]) { startHero(wt); heroNo++; }

  // h: öne çıkan karenin açılma oranı (0 → 1 → 0)
  const h = hero ? smooth(clamp((wt - hero.at - HERO_PICK) / HERO_IN)) * (1 - smooth(clamp((wt - hero.at - HERO_PICK - HERO_IN - HERO_HOLD) / HERO_OUT))) : 0;
  const zoom = mix(1.16, 1, easeOut(clamp(wt / 2.6))) * (1 + 0.012 * Math.sin(wt * 0.22)) * (1 - 0.06 * h) * (1 - 0.1 * smooth(ce));
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(TILT); ctx.scale(zoom, zoom);
  for (const row of rows) for (const i of row.items) {
    if (i === hero?.item) continue;
    if (i.x > EDGE + 60 || i.x + i.w < -EDGE - 60) continue;
    const s = i.t.sprite, k = Math.max(i.w / s.width, ROW_H / s.height), sw = i.w / k, sh = ROW_H / k;
    ctx.drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, i.x, row.y - ROW_H / 2, i.w, ROW_H);
  }
  ctx.restore();

  // kenarlara doğru kararma; kare öne çıkınca duvar geri çekilir
  const g = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1180);
  g.addColorStop(0, "rgba(11,9,8,0)"); g.addColorStop(0.6, "rgba(11,9,8,.28)"); g.addColorStop(1, "rgba(11,9,8,.86)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (hero) {
    ctx.fillStyle = `rgba(11,9,8,${0.74 * h})`; ctx.fillRect(0, 0, W, H);
    drawHero(h, wt, zoom);
  }
  if (ce > 0) { ctx.fillStyle = `rgba(0,0,0,${smooth(ce)})`; ctx.fillRect(0, 0, W, H); }
  // girişin ışığından duvara geçiş
  const fade = 1 - clamp(wt / 1.1);
  if (fade > 0) { ctx.globalAlpha = fade; ctx.fillStyle = LIGHT; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}

// Kare duvardaki yerinden ortaya gelir, yavaşça büyür ve yerine döner
function drawHero(h, wt, zoom) {
  const { item, row, t } = hero;
  const c = Math.cos(TILT), n = Math.sin(TILT), lx = (item.x + item.w / 2) * zoom, ly = row.y * zoom;
  const fit = Math.min(HERO_W / t.iw, HERO_H / t.ih), drift = 1 + 0.035 * clamp((wt - hero.at) / HERO_TIME);
  const w = mix(item.w * zoom, t.iw * fit * drift, h), hh = mix(ROW_H * zoom, t.ih * fit * drift, h);
  ctx.save();
  ctx.translate(W / 2 + (lx * c - ly * n) * (1 - h), H / 2 + (lx * n + ly * c) * (1 - h));
  ctx.rotate(TILT * (1 - h));
  const r = mix(20, 14, h);
  // yumuşak gölge (shadowBlur 4K'da yavaş olduğu için iç içe saydam dikdörtgenler)
  ctx.fillStyle = `rgba(0,0,0,${0.07 * h})`;
  for (let p = 60; p > 0; p -= 6) { ctx.beginPath(); ctx.roundRect(-w / 2 - p, -hh / 2 - p + 22, w + 2 * p, hh + 2 * p, r + p); ctx.fill(); }
  // çerçeve: krem paspartu ve dört Google renginde ince dış çizgi; önce kareyi duvarda seçer, sonra onunla ortaya gelir
  const box = (p) => { ctx.beginPath(); ctx.roundRect(-w / 2 - p, -hh / 2 - p, w + 2 * p, hh + 2 * p, r + p); };
  const age = wt - hero.at, pick = easeOut(clamp(age / 0.45)) * (1 - smooth(clamp((age - HERO_TIME + 0.35) / 0.35))), thick = mix(0.35, 1, h);
  ctx.globalAlpha = pick;
  box(FRAME * thick * pick); ctx.fillStyle = "#f8f1e6"; ctx.fill();
  const g = ctx.createLinearGradient(-w / 2, -hh / 2, w / 2, hh / 2);
  ["#4285f4", "#ea4335", "#fbbc04", "#34a853"].forEach((c, i) => g.addColorStop(i / 3, c));
  box((FRAME + 14) * thick * mix(1.8, 1, pick)); ctx.strokeStyle = g; ctx.lineWidth = 6; ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.roundRect(-w / 2, -hh / 2, w, hh, r); ctx.clip();
  const put = (p) => { const k = Math.max(w / p.iw, hh / p.ih); ctx.drawImage(p.img, -p.iw * k / 2, -p.ih * k / 2, p.iw * k, p.ih * k); };
  put(t);
  ctx.restore();
}

// ---------- Akış: giriş → duvar → kapanış ----------
let scene = "intro", sceneT = 0;      // sceneT: giriş/kapanış animasyonunun saati

function loop(ts) {
  const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
  last = ts;
  if (playing) { clock += dt * TEMPO[scene]; sceneT += dt * TEMPO[scene]; }
  if (scene === "intro" && sceneT >= INTRO_SECONDS) showWall();
  if (scene === "wall") {
    if (closeStart === null && clock - wallStart > WALL_SECONDS) closeWall();
    if (closeStart !== null && clock - closeStart > CLOSE_SECONDS) playOutro();
  }
  ctx.setTransform(K, 0, 0, K, 0, 0);
  if (scene === "intro") drawIntro(ctx, sceneT);
  else if (scene === "wall") drawWall(clock);
  else drawOutro(ctx, sceneT);
  requestAnimationFrame(loop);
}

function go(name) { scene = name; sceneT = 0; playing = true; }
function showWall() { go("wall"); wallStart = clock; closeStart = null; resetWall(); }
function closeWall() { if (closeStart === null) closeStart = clock; }   // duvar kararır, ardından kapanış gelir
function playOutro() { go("outro"); }
function playIntro() { go("intro"); }

async function start() {
  $("playBtn").disabled = true;
  await document.documentElement.requestFullscreen?.().catch(() => {});
  await loadStory();
  $("setup").hidden = true; canvas.hidden = false;
  document.body.classList.add("playing");
  playIntro();
  requestAnimationFrame(loop);
}
$("playBtn").addEventListener("click", start);

document.addEventListener("keydown", (e) => {
  if (canvas.hidden) return;
  const k = e.key.toLowerCase();
  if (k === " ") { e.preventDefault(); playing = !playing; }
  else if (k === "r") playIntro();
  else if (k === "w") showWall();
  else if (k === "o") { if (scene === "wall") closeWall(); else playOutro(); }
});

// ---------- Başlat ----------
if (new URLSearchParams(location.search).has("demo")) {
  $("gate").hidden = true; $("setup").hidden = false;
  demoPhotos();
} else {
  requireAdmin($("gate"), () => { $("setup").hidden = false; listenFirestore(); });
}
