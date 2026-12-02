// Giriş ve kapanış animasyonları. Video değil: her kare ekranın kendi çözünürlüğünde çizilir,
// bu yüzden büyük perdede (4K dahil) yazılar ve kenarlar net kalır.
// Koordinatlar 1920x1080 düzlemindedir; ölçeği wall.js ayarlar.
const W = 1920, H = 1080, CX = W / 2, CY = H / 2;

export const LIGHT = "rgb(232,242,255)";   // girişin bittiği ve duvarın açıldığı ışık

// ---------- Renkler ----------
const CREAM = "#f8efe2", INK = "#0b0908";
const PALE = [248, 239, 226];
const RED = [229, 67, 47], AMBER = [246, 178, 52], GREEN = [46, 160, 92], BLUE = [66, 133, 244];
const CORAL = [255, 138, 112];   // kırmızı zeminde vurgu rengi (sarı yerine)
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// ---------- Yardımcılar ----------
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ph = (t, a, b) => clamp((t - a) / (b - a));
const out = (s) => 1 - Math.pow(1 - s, 3);
const inn = (s) => s * s * s;
const io = (s) => s * s * (3 - 2 * s);
const back = (s) => (s <= 0 ? 0 : 1 + 2.4 * Math.pow(s - 1, 3) + 1.4 * Math.pow(s - 1, 2));
const win = (t, a, b, c, d) => io(ph(t, a, b)) * (1 - io(ph(t, c, d)));

let ctx;
const POP = (w, s, it = "") => `${it} ${w} ${s}px Poppins, sans-serif`;
const GOO = (w, s) => `${w} ${s}px "Google Sans", Poppins, sans-serif`;
const INT = (w, s) => `${w} ${s}px Inter, sans-serif`;

function fill(c) { ctx.fillStyle = c; ctx.fillRect(-W, -H, 3 * W, 3 * H); }
function measure(s, font) { ctx.font = font; return ctx.measureText(s).width; }
function text(s, x, y, font, color, a = 1) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a; ctx.font = font; ctx.fillStyle = color;
  ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(s, x, y); ctx.restore();
}
// Harfler soldan sağa belirir (k: 0→1)
function typed(s, x, y, font, color, k, rise = 14) {
  if (k <= 0) return;
  if (k >= 1) return text(s, x, y, font, color);
  for (let i = 0; i < s.length; i++) {
    const a = out(clamp(k * (s.length + 4) - i, 0, 4) / 4);
    if (a > 0) text(s[i], x + measure(s.slice(0, i + 1), font) - measure(s[i], font), y + (1 - a) * rise, font, color, a);
  }
}
// Yumuşak ışık lekesi
function glow(x, y, rx, ry, c, a, rot = 0) {
  if (a <= 0.003) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (let i = 0; i <= 8; i++) {
    const s = i / 8;
    g.addColorStop(s, rgba(c, (a * Math.pow(Math.max(0, Math.cos(s * Math.PI / 2)), 2.2)).toFixed(4)));
  }
  ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
}
// Dört Google renginden geçen yazı boyası
function fourColors(x, w) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  [[94, 151, 246], [240, 98, 84], [248, 190, 70], [76, 190, 112]].forEach((c, i) => g.addColorStop(i / 3, rgba(c)));
  return g;
}
// Bulanıktan netleşen harf (b: bulanıklık, px)
function soft(ch, x, y, font, color, a, b) {
  if (b < 0.6) return text(ch, x, y, font, color, a);
  for (let i = 0; i < 8; i++) text(ch, x + Math.cos(i * 0.785) * b, y + Math.sin(i * 0.785) * b, font, color, a * 0.16);
}
// Harflerin geliş biçimleri (satırın o.enter seçeneği)
const noise = (n) => { const q = Math.sin(n * 91.7 + 3.1) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; };
const FOUR = [[94, 151, 246], [240, 98, 84], [248, 190, 70], [76, 190, 112]];
const four = (u) => { const q = clamp(u) * 3, i = Math.min(2, Math.floor(q)); return mixc(FOUR[i], FOUR[i + 1], q - i); };
const ENTER = {
  // bulanıktan netleşir
  soft: ({ t, at, i, step, size }) => { const k = out(ph(t, at + i * step, at + i * step + 0.5)); return { k, dx: 0, dy: (1 - k) * size * 0.14, sc: 1, b: (1 - k) * size * 0.1 }; },
  // kelimeler farklı yüksekliklerden dalga gibi yerine oturur
  wave: ({ t, at, size, w }) => { const a = at + w * 0.17, k = out(ph(t, a, a + 0.85)); return { k, dx: 0, dy: (1 - k) * size * (w % 2 ? -1 : 1.1), sc: 1, b: (1 - k) * size * 0.08 }; },
  // kelimeler iki yandan renkli gelir, ortada birleşir
  slide: ({ t, at, size, w, words }) => { const a = at + w * 0.12, k = out(ph(t, a, a + 0.9)); return { k, dx: (1 - k) * size * (w < words / 2 ? -3.4 : 3.4), dy: 0, sc: 1, b: (1 - k) * size * 0.14 }; },
  // harfler ekranın her yerinden uçup yerini bulur
  scatter: ({ t, at, i, size }) => { const a = at + (noise(i + 9) + 1) * 0.2, k = io(ph(t, a, a + 0.95)); return { k: Math.min(1, k + (t > a ? 0.3 : 0)), dx: (1 - k) * noise(i) * 900, dy: (1 - k) * noise(i + 50) * 520, sc: 1, b: 0 }; },
  // harfler görünmez bir çizginin altından yükselir
  rise: ({ t, at, i, size }) => { const a = at + i * 0.04, k = out(ph(t, a, a + 0.7)); return { k: Math.min(1, k * 3), dx: 0, dy: (1 - k) * size * 1.15, sc: 1, b: 0, clip: 1 }; },
  // harfler sırayla bir yukarıdan bir aşağıdan gelip buluşur
  meet: ({ t, at, i, size }) => { const a = at + i * 0.045, k = out(ph(t, a, a + 0.7)); return { k, dx: 0, dy: (1 - k) * size * (i % 2 ? 2.2 : -2.2), sc: 1, b: 0 }; },
  // harfler dönerek büyür
  spin: ({ t, at, i }) => { const a = at + i * 0.055, p = ph(t, a, a + 0.6); return { k: io(clamp(p * 2.5)), dx: 0, dy: 0, sc: Math.max(0.01, back(p)), rot: -2.2 * (1 - out(p)), b: 0 }; },
  // geniş aralıklı harfler ortaya toplanır
  gather: ({ t, at, size, rel }) => { const k = out(ph(t, at, at + 1.4)); return { k, dx: rel * 1.5 * (1 - k), dy: 0, sc: 1, b: (1 - k) * size * 0.06 }; },
  // harfler ortadan iki yana açılır
  bloom: ({ t, at, size, rel }) => { const a = at + 0.7 + Math.abs(rel) / 1400, k = out(ph(t, a, a + 0.7)); return { k, dx: -rel * 0.3 * (1 - k), dy: 0, sc: 1, b: (1 - k) * size * 0.1 }; },
  // soldan sağa yazılıyormuş gibi açılır
  write: ({ t, at, i, step }) => ({ k: 1, dx: 0, dy: 0, sc: 1, b: 0, wipe: ph(t, at + i * step, at + (i + 1) * step) }),
  // dev harfler küçülerek yerine oturur
  zoom: ({ t, at, i, size, rel }) => { const a = at + i * 0.035, k = out(ph(t, a, a + 0.9)), sc = lerp(5, 1, k); return { k, dx: rel * (sc - 1) * 0.6, dy: 0, sc: k > 0.999 ? 1 : sc, b: (1 - k) * size * 0.02 }; },
};
// Ortalanmış satır. *kelime* ince italik yazılır. o.dot verilirse renkli nokta harflerin altından kayar,
// harflerin arkasından geri döner ve cümlenin noktası olarak yerine oturur.
function line(str, y, size, color, t, at, end, o = {}) {
  const off = io(ph(t, end - 0.45, end));
  if (t < at - 0.1 || off >= 1) return;
  const dot = o.dot && str.endsWith("."), src = dot ? str.slice(0, -1) : str;
  const sans = GOO(o.weight || 500, size), serif = `italic 400 ${size * 1.12}px "Instrument Serif", Georgia, serif`;
  let it = false, X = 0;
  const gl = [];
  for (const part of src.split("*")) {
    const font = it ? serif : sans;
    for (let i = 0; i < part.length; i++) gl.push({ ch: part[i], font, x: X + measure(part.slice(0, i + 1), font) - measure(part[i], font) });
    if (part) X += measure(part, font) + (it ? size * 0.03 : 0);
    it = !it;
  }
  let words = 1;
  gl.forEach((g) => { if (g.ch === " ") words++; g.w = words - 1; });
  const x0 = CX - (X + (dot ? size * 0.2 : 0)) / 2, step = o.step || 0.045, T = gl.length * step + 0.25;
  const paint = color === "four" ? fourColors(x0 + X * 0.12 * Math.sin(t * 1.6), X) : color;
  const r = size * 0.075, px = x0 + X + size * 0.12, py = y + size * 0.29, u = size, t1 = at + T;
  // noktanın yolu: alttan ileri → sağdan yukarı → harflerin arkasından geri → alttan öne → yerine
  const keys = [[at - 0.1, x0 - u * 0.9, y + u * 0.62], [at + 0.1, x0, y + u * 0.62], [t1, x0 + X, y + u * 0.6], [t1 + 0.16, x0 + X + u * 0.75, y + u * 0.1],
    [t1 + 0.32, x0 + X * 0.86, y - u * 0.3], [t1 + 0.6, x0 + X * 0.42, y - u * 0.05], [t1 + 0.78, x0 + X * 0.3, y + u * 0.5], [t1 + 0.98, x0 + X * 0.66, y + u * 0.72], [t1 + 1.2, px, py]];
  const keys2 = [[at - 0.1, x0 - u * 0.4, y], [at + T * 0.3, x0 + X * 0.3, y - u * 0.2], [at + T * 0.65, x0 + X * 0.65, y + u * 0.2], [t1, x0 + X * 0.8, y - u * 0.3], [t1 + 0.6, x0 + X * 0.6, y - u * 1.05], [t1 + 1.2, px, py]];
  const behind = o.move === "zoom" ? t < t1 + 0.12 : o.move === "join" ? t > at + 0.8 && t < at + 1.35 : !o.move && t > t1 + 0.22 && t < t1 + 0.7;
  const ball = () => {
    if (!dot) return;
    const A = io(ph(t, at - 0.1, at + 0.15)) * (1 - off);
    if (o.move === "pop" && t < t1 + 0.2) {          // kelimelerin üstünde ve altında kaybolup yeniden belirir
      const ws = gl.map((g, i) => i).filter((i) => i === 0 || gl[i - 1].ch === " ");
      const spots = [...ws.map((i, n) => { const e = ws[n + 1] ? ws[n + 1] - 1 : gl.length; return [at + i * step + 0.1, x0 + (gl[i].x + gl[e - 1].x) / 2, y + (n % 2 ? 0.62 : -0.66) * u]; }), [t1 + 0.05, px, py]];
      spots.forEach(([a, x, yy], n) => {
        const last = n === spots.length - 1, b = last ? 99 : spots[n + 1][0] - 0.12;
        ring(x, yy, ph(t, a, a + 0.5), o.dot, u * 0.4);
        disc(x, yy, r * (last ? 1 : 1.9) * back(ph(t, a, a + 0.2)) * (1 - io(ph(t, b - 0.12, b))), o.dot, A);
      });
      return;
    }
    if (o.move === "pop") ring(px, py, ph(t, t1 + 0.05, t1 + 0.55), o.dot, u * 0.4);
    if (o.move === "zoom" && t < t1 + 1.2) {         // harflerin arkasında küçük başlar, öne gelip büyür, nokta olur
      const p = along(keys2, t), z = t < t1 ? lerp(0.5, 1.5, ph(t, at, t1)) : t < t1 + 0.6 ? lerp(1.5, 6, io(ph(t, t1, t1 + 0.6))) : lerp(6, 1, io(ph(t, t1 + 0.6, t1 + 1.2)));
      return disc(p[0], p[1], r * z, o.dot, A);
    }
    if (o.move === "join") {                          // iki çizgi iki yandan gelip ortada buluşur; arkadan dolanıp nokta olur
      const my = y + u * 0.85, sweep = (d) => (v) => { const q = io(ph(v, at - 0.1, at + 0.8)); return [CX + d * (1 - q) * 900, my]; };
      if (t < at + 0.8) { brush(sweep(-1), t, 0.3, r * 2, BLUE, A); brush(sweep(1), t, 0.3, r * 2, RED, A); return; }
      ring(CX, my, ph(t, at + 0.8, at + 1.4), o.dot, u);
      const k3 = [[at + 0.8, CX, my], [at + 1.15, CX + X * 0.12, y], [at + 1.45, CX + X * 0.3, y - u * 0.95], [at + 1.8, x0 + X + u * 0.5, y - u * 0.4], [at + 2.1, px, py]];
      if (t < at + 2.1) return brush(k3, t, 0.28, r * 2, o.dot, A);
    }
    if (!o.move && t < t1 + 1.2) return brush(keys, t, 0.26, r * (behind ? 1.7 : 2), o.dot, A * (behind ? 0.8 : 1));
    ctx.save(); ctx.globalAlpha *= A; ctx.fillStyle = rgba(mixc(o.dot, [255, 255, 255], 0.18));
    ctx.beginPath(); ctx.arc(px, py - off * 16, r, 0, 7); ctx.fill(); ctx.restore();
  };
  if (behind) ball();
  gl.forEach((g, i) => {
    if (g.ch === " ") return;
    const d = ENTER[o.enter || "soft"];
    // scatter: uçan harfin arkasında soluk izler
    for (let j = o.enter === "scatter" ? 4 : 0; j >= 0; j--) {
      const e = d({ t: t - j * 0.035, at, i, step, size, w: g.w, words, rel: g.x - X / 2 });
      if (e.k <= 0 || (j && e.k > 0.985)) continue;
      const tint = o.enter === "slide" && color === CREAM && e.k < 1 ? rgba(mixc(o.dot || BLUE, PALE, e.k)) : paint;
      if (e.wipe === 0) continue;
      ctx.save();
      const gw = measure(g.ch, g.font);
      if (e.clip && e.dy > 0.5) { ctx.beginPath(); ctx.rect(x0 + g.x - size, y - size, gw + size * 2, size * 1.62); ctx.clip(); }
      if (e.wipe < 1) { ctx.beginPath(); ctx.rect(x0 + g.x - size * 0.1, y - size, (gw + size * 0.2) * e.wipe, size * 2); ctx.clip(); }
      ctx.translate(x0 + g.x + e.dx, y + e.dy - off * 16);
      if (e.rot !== undefined) { ctx.translate(gw / 2, 0); ctx.rotate(e.rot); ctx.scale(e.sc, e.sc); ctx.translate(-gw / 2, 0); }
      else ctx.scale(e.sc, e.sc);
      if (paint === tint && color === "four" && e.sc === 1) ctx.translate(-(x0 + g.x + e.dx), 0);
      const lx = paint === tint && color === "four" && e.sc === 1 ? x0 + g.x + e.dx : 0;
      const fill4 = color === "four" && e.sc !== 1 ? rgba(four(g.x / X)) : tint;
      if (o.shadow) for (let q = 1; q <= 5; q++) soft(g.ch, lx + q * 5, q * 9, g.font, o.shadow, e.k * (1 - off) * 0.13 / q, 3 + q * 3 + e.b);
      soft(g.ch, lx, 0, g.font, fill4, Math.min(1, e.k * 1.4) * (1 - off) * (j ? 0.16 : 1), e.b + off * size * 0.07);
      ctx.restore();
    }
  });
  if (!behind) ball();
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

// İnce gren: koyu geçişlerde perdede görünen renk basamaklarını (banding) kırar
let grain;
function drawGrain() {
  if (!grain) {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d"), d = g.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.random() < 0.5 ? 0 : 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 9;
    }
    g.putImageData(d, 0, 0); grain = c;
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = ctx.createPattern(grain, "repeat");
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
}

// Tam ekran geçici katman (çapraz geçişler için)
let lay;
function layer(draw) {
  lay ||= document.createElement("canvas");
  const c = ctx.canvas;
  if (lay.width !== c.width || lay.height !== c.height) { lay.width = c.width; lay.height = c.height; }
  const keep = ctx;
  ctx = lay.getContext("2d"); ctx.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
  draw(); ctx = keep; return lay;
}

// ---------- GDG işareti (vektör) ----------
function capsule(g, x1, y1, x2, y2, w, c) {
  g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round";
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}
// 80x44 birimlik işaret; üstteki kapsül alttakini ince bir boşlukla keser
let markCv;
function half(under, underColor, over, overColor) {
  const K = 14, c = document.createElement("canvas"); c.width = 80 * K; c.height = 44 * K;
  const g = c.getContext("2d"); g.scale(K, K);
  capsule(g, ...under, 16, underColor);
  g.globalCompositeOperation = "destination-out"; capsule(g, ...over, 18.4, "#000");
  g.globalCompositeOperation = "source-over"; capsule(g, ...over, 16, overColor);
  return c;
}
function gdgMark(x, y, h) {
  if (!markCv) {
    markCv = half([8, 22, 26.5, 8.4], "#ea4335", [8, 22, 26.5, 35], "#4285f4");
    markCv.getContext("2d").drawImage(half([53.5, 35, 72, 21.5], "#fbbc04", [53.5, 8.4, 72, 21.5], "#34a853"), 0, 0, 80, 44);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(markCv, x, y - h / 2, h * 80 / 44, h);
}
function gdgLogo(cx, cy, size) {
  const f = POP(500, size), w = measure("Google Developer Group", f), mh = size * 0.98, mw = mh * 80 / 44, gap = size * 0.3;
  const x = cx - (mw + gap + w) / 2;
  gdgMark(x, cy, mh);
  text("Google Developer Group", x + mw + gap, cy + 2, f, "#fff");
  text("Adana", x + mw + gap, cy + size * 0.98, POP(400, size * 0.6), "#c9c1b6");
}

// ---------- Fırça izi ----------
// Zamanlı noktalardan geçen yumuşak eğri (Catmull-Rom)
function along(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const p = (j) => keys[clamp(j, 0, keys.length - 1)];
  const a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2), s = clamp((t - b[0]) / (c[0] - b[0]));
  const f = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * s + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * s * s + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * s * s * s);
  return [f(1), f(2)];
}
function brush(keys, t, len, w, c, a = 1) {
  if (a <= 0) return;
  const N = 48, pts = [];
  for (let i = 0; i <= N; i++) pts.push(typeof keys === "function" ? keys(t - len * (1 - i / N)) : along(keys, Math.max(keys[0][0], t - len * (1 - i / N))));
  const L = [], R = [];
  for (let i = 0; i <= N; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(N, i + 1)];
    const dx = q[0] - p[0], dy = q[1] - p[1], m = Math.hypot(dx, dy) || 1, k = w / 2 * Math.pow(i / N, 0.7);
    L.push([pts[i][0] - dy / m * k, pts[i][1] + dx / m * k]);
    R.push([pts[i][0] + dy / m * k, pts[i][1] - dx / m * k]);
  }
  const e = pts[N], s = pts[0], tip = rgba(mixc(c, [255, 255, 255], 0.18));
  ctx.save(); ctx.globalAlpha *= a;
  glow(e[0], e[1], 90, 90, c, 0.35);
  const g = ctx.createLinearGradient(s[0], s[1], e[0] + 0.01, e[1]);
  g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.35, rgba(c, 0.85)); g.addColorStop(1, tip);
  ctx.fillStyle = g; ctx.beginPath();
  L.concat(R.reverse()).forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = tip; ctx.beginPath(); ctx.arc(e[0], e[1], w / 2, 0, 7); ctx.fill();
  ctx.restore();
}

// Duraklar arasında zıplayan yol: [zaman, x, y, o durağa gelirken zıplama yüksekliği]
const hopPath = (st) => (t) => {
  let i = 0;
  while (i < st.length - 2 && t > st[i + 1][0]) i++;
  const a = st[i], b = st[i + 1], k = clamp((t - a[0]) / (b[0] - a[0]));
  return [lerp(a[1], b[1], k), lerp(a[2], b[2], k) - 4 * b[3] * k * (1 - k)];
};
// Kaybolma / belirme halkası
function ring(x, y, p, c, R = 70) {
  if (p <= 0 || p >= 1) return;
  ctx.save(); ctx.globalAlpha *= 1 - p; ctx.strokeStyle = rgba(c); ctx.lineWidth = 7 * (1 - p) + 1;
  ctx.beginPath(); ctx.arc(x, y, 14 + R * out(p), 0, 7); ctx.stroke(); ctx.restore();
}
function disc(x, y, r, c, a = 1) {
  if (r <= 0 || a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a; glow(x, y, r * 5, r * 5, c, 0.3);
  ctx.fillStyle = rgba(mixc(c, [255, 255, 255], 0.18)); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.restore();
}

// ---------- GİRİŞ ----------
// Logo açılışı: neon kutuda GDG logosu belirir
function sceneBox(t) {
  fill(INK);
  const on = io(ph(t, 0.4, 1.6)) * (1 - io(ph(t, 4.7, 5.2)));
  const br = 0.85 + 0.15 * Math.sin(t * 2.2), bw = 1040, bh = 400, x = CX - bw / 2, y = CY - bh / 2;
  const s = lerp(0.86, 1, out(ph(t, 0.4, 1.6)));
  ctx.save(); ctx.translate(CX, CY); ctx.scale(s, s); ctx.translate(-CX, -CY);
  glow(x + 60, CY, 420, 330, RED, 0.6 * on * br);
  glow(CX, y + 20, 560, 260, AMBER, 0.42 * on * br);
  glow(x + bw - 60, CY, 420, 330, GREEN, 0.55 * on * br);
  glow(CX, y + bh, 520, 200, AMBER, 0.16 * on);
  ctx.globalAlpha = on;
  rr(x, y, bw, bh, 56); ctx.fillStyle = "#090706"; ctx.fill();
  const g = ctx.createLinearGradient(x, 0, x + bw, 0);
  g.addColorStop(0, rgba(RED)); g.addColorStop(0.5, rgba(AMBER)); g.addColorStop(1, rgba(GREEN));
  ctx.strokeStyle = g; ctx.lineWidth = 5; ctx.stroke();
  ctx.clip();
  // logo ortadan iki yana açılır
  const ly = CY - 22;
  const lg = ph(t, 0.9, 1.9);
  if (lg > 0) {
    const up = inn(ph(t, 4.3, 4.8)) * 360;
    const pic = layer(() => {
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H);
      gdgLogo(CX, ly - up, 66);
      if (lg < 1) {
        const r = lerp(1, 800, io(lg)), m = ctx.createRadialGradient(CX, ly, Math.max(0, r - 220), CX, ly, r);
        m.addColorStop(0, "#000"); m.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalCompositeOperation = "destination-in"; ctx.fillStyle = m; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = "source-over";
      }
    });
    ctx.globalAlpha = on; ctx.drawImage(pic, 0, 0, W, H);
  }
  ctx.restore();
}

// Diğer logo açılışı (şu an kullanılmıyor; INTRO listesinde [sceneBox, 0, 7.95] yerine [sceneOrb, 0, 10.95] yazılırsa döner): ışık izleri uçarak gelir, bir küre örer; ortadaki yıldız parlar, patlar ve logo belirir
const ORB_N = 9, ORB_FLASH = 5.5, ORB_R = 290, ORB_Y = CY - 10;
const orbits = Array.from({ length: ORB_N }, (_, i) => {
  // küre üzerine dağılmış büyük çemberler (n: çemberin normali)
  const z = 1 - 2 * (i + 0.5) / ORB_N, a = i * 2.39996, r = Math.sqrt(1 - z * z), n = [r * Math.cos(a), r * Math.sin(a), z];
  const h = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const u = cross(n, h), m = Math.hypot(...u), U = u.map((k) => k / m);
  return { U, V: cross(n, U), th: i * 1.7, w: 2.1 + (i % 3) * 0.35, at: 0.15 + (i * 5 % ORB_N) * 0.1, c: [RED, AMBER, GREEN, BLUE][i % 4] };
});
function orbPoint(o, t) {
  const e = out(ph(t, o.at, o.at + 2.0)), R = ORB_R * (1 + 4.2 * (1 - e)), th = o.th + o.w * t, c = Math.cos(th), s = Math.sin(th);
  const p = [0, 1, 2].map((k) => (o.U[k] * c + o.V[k] * s) * R);
  const ry = t * 0.35, x = p[0] * Math.cos(ry) + p[2] * Math.sin(ry), z = -p[0] * Math.sin(ry) + p[2] * Math.cos(ry);
  const k = 1400 / Math.max(500, 1400 - z);
  return [CX + x * k, ORB_Y + p[1] * k, clamp(0.5 + z / (2 * ORB_R))];
}
function flare(x, y, s, a) {
  if (a <= 0 || s <= 0) return;
  glow(x, y, 330 * s, 330 * s, AMBER, 0.45 * a); glow(x, y, 150 * s, 150 * s, [255, 226, 176], 0.8 * a);
  for (let i = 0; i < 9; i++) glow(x, y, (300 + 130 * ((i * 7) % 4)) * s, 7 * s, [255, 232, 196], 0.75 * a, i * 0.698 + 0.3);
  glow(x, y, 46 * s, 46 * s, [255, 255, 255], a);
}
function sceneOrb(t) {
  fill(INK);
  const bg = io(ph(t, 0, 1)) * (1 - io(ph(t, 10.2, 10.9)));
  glow(1650, 120, 1300, 900, [22, 52, 124], 0.5 * bg);
  glow(200, 1050, 1000, 620, [24, 74, 46], 0.4 * bg);
  const core = io(ph(t, 3.6, 5.2)), gone = io(ph(t, ORB_FLASH, ORB_FLASH + 0.35));
  glow(CX, 960, 420, 46, [255, 214, 160], 0.16 * io(ph(t, 1.6, 3)) * (1 - gone) * (1 + core));   // zemindeki yansıma
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "butt";
  if (gone < 1) {
    flare(CX, ORB_Y, 0.25 + 0.75 * core, core * (0.9 + 0.1 * Math.sin(t * 17)) * (1 - gone));
    for (const o of orbits) {
      if (t < o.at) continue;
      const N = 90, len = Math.min(t - o.at, lerp(0.55, 2.7, io(ph(t, 1.8, 4.6))));
      let p = orbPoint(o, t - len);
      for (let i = 1; i <= N; i++) {
        const q = orbPoint(o, t - len * (1 - i / N)), f = i / N, d = 0.35 + 0.65 * q[2], a = f * f * d * (1 - gone);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
        ctx.strokeStyle = rgba(o.c, (0.34 * a).toFixed(3)); ctx.lineWidth = 5 + 11 * f; ctx.stroke();
        ctx.strokeStyle = rgba(mixc(o.c, [255, 250, 240], 0.72), a.toFixed(3)); ctx.lineWidth = 1.2 + 2.4 * f * d; ctx.stroke();
        p = q;
      }
      const d = 0.5 + 0.5 * p[2];
      glow(p[0], p[1], 46 * d, 46 * d, o.c, 0.8 * (1 - gone)); glow(p[0], p[1], 15 * d, 15 * d, [255, 252, 244], 1 - gone);
    }
  }
  // patlama ve dışarı saçılan kıvılcımlar
  const f = t - ORB_FLASH;
  if (f > -0.15) {
    const k = io(ph(f, -0.15, 0.1)) * (1 - io(ph(f, 0.15, 1.2)));
    glow(CX, ORB_Y, 500 + 900 * out(ph(f, -0.15, 0.6)), 500 + 700 * out(ph(f, -0.15, 0.6)), [255, 206, 140], k);
    glow(CX, ORB_Y, 300 + 500 * out(ph(f, -0.15, 0.6)), 300 + 400 * out(ph(f, -0.15, 0.6)), [255, 250, 240], k);
    const r = ph(f, 0, 2.6);
    if (f > 0 && r < 1) for (let i = 0; i < 70; i++) {
      const rnd = (n) => { const q = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return q - Math.floor(q); };
      const an = rnd(1) * Math.PI * 2, v = 180 + rnd(2) * 1000, e = out(r);
      glow(CX + Math.cos(an) * v * e, ORB_Y + Math.sin(an) * v * e * 0.7 + 60 * r * r, 4 + 7 * rnd(3), 4 + 7 * rnd(3), [RED, AMBER, GREEN, BLUE][i % 4], (1 - r) * 0.9);
    }
  }
  ctx.restore();
  // logo ışığın içinden çıkar
  const on = io(ph(f, 0.15, 1.0)) * (1 - io(ph(t, 10.1, 10.6)));
  if (on > 0) {
    const br = 0.85 + 0.15 * Math.sin(t * 2);
    glow(CX - 640, CY, 520, 320, BLUE, 0.28 * on * br); glow(CX - 220, CY, 520, 300, RED, 0.2 * on * br);
    glow(CX + 220, CY, 520, 300, AMBER, 0.18 * on * br); glow(CX + 640, CY, 520, 320, GREEN, 0.28 * on * br);
    const k = lerp(1.22, 1, out(ph(f, 0.15, 1.6))) * (1 + 0.012 * ph(t, 7, 10.6));
    ctx.save(); ctx.translate(CX, CY - 30); ctx.scale(k, k); ctx.globalAlpha = on; gdgLogo(0, 0, 100); ctx.restore();
  }
}

// ---------- Sayfalara özel arka planlar ----------
// "It's about": yukarıda dalgalanan kutup ışığı
function aurora(t, a, c) {
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let j = 0; j < 3; j++) {
    const col = [c, mixc(c, BLUE, 0.45), mixc(c, [255, 255, 255], 0.25)][j];
    for (let i = 0; i <= 30; i++) {
      const x = i / 30 * (W + 200) - 100, w = Math.sin(x * 0.0032 + t * (0.5 + j * 0.17) + j * 2.1), v = Math.sin(x * 0.0013 - t * 0.35 + j);
      glow(x, 120 + j * 70 + w * 90, 74, 250 + 90 * v, col, a * (0.15 + 0.09 * v));
    }
  }
  ctx.restore();
}
// DevFest logosu: parıldayan yıldız tozu
function stardust(t, a) {
  const cols = [BLUE, RED, AMBER, GREEN];
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const x = CX + noise(i + 7) * 960, y = CY + noise(i + 77) * 540 - ((t * (4 + 4 * (noise(i) + 1))) % 40);
    ctx.globalAlpha = a * Math.pow(0.5 + 0.5 * Math.sin(t * (1 + noise(i + 3) * 0.5) * 1.8 + i * 1.7), 3) * 0.9;
    sparkle(x, y, 5 + 6 * (noise(i + 30) + 1), i % 5 ? "#fff" : rgba(mixc(cols[(i / 5) % 4 | 0], [255, 255, 255], 0.3)));
  }
  ctx.restore();
}

function sceneWords(t) {
  const bg = io(ph(t, 2.7, 3.2)) * (1 - io(ph(t, 10.4, 11.0)));
  const warm = io(ph(t, 6.8, 7.6)), accent = mixc(CORAL, AMBER, warm);   // zemin kırmızıdan sarıya döner, vurgu rengi de onu izler
  fill(INK);
  glow(CX + 120, CY + 60, 1300, 860, mixc([112, 26, 24], [122, 80, 14], warm), 0.72 * bg);
  glow(300, 1080, 900, 520, mixc([120, 40, 28], [130, 92, 24], warm), 0.28 * bg);
  const f = POP(700, 120), y = 560, pad = 34;
  const s2 = "We created the ", w2 = measure(s2, f), wE = measure("event.", f), x2 = CX - (w2 + wE + pad * 2) / 2, ex = x2 + w2;
  const s3 = "But", w3 = measure(s3, f), x3 = CX - (w3 + 130) / 2;
  const s5 = "unforgettable", w5 = measure(s5, f), x5 = 640, dot = [x5 + w5 + 22, 764];
  const lift = (a) => inn(ph(t, a, a + 0.4)), gone = (a) => 1 - io(ph(t, a + 0.1, a + 0.4));

  // Nokta her cümlede başka türlü hareket eder. back: harflerin arkasındaki kısım mı çiziliyor?
  const ink = 26, u5 = x5 + w5;
  const ballAt = (back) => {
    if (t > 2.9 && t < 5.5) {                       // 1: harflerin arasından dolanır, kutunun arkasında kaybolur, arkadan öne gelir
      const wave = (q) => { const k = clamp((q - 2.95) / 1.1); return [lerp(x2 - 70, ex + 40, k), y - 92 * Math.cos(k * 6 * Math.PI)]; };
      const seg = Math.floor(clamp((t - 2.95) / 1.1) * 6);
      if (t < 4.05) { if (back === (seg % 2 === 1 || t > 3.95)) brush(wave, t, 0.15, ink, accent, io(ph(t, 2.95, 3.1)) * (1 - io(ph(t, 3.95, 4.05)))); }
      const bx = ex + pad + wE, jump = hopPath([[4.4, bx - 60, y, 0], [4.85, ex + pad + wE * 0.72, y - 94, 150], [5.1, ex + pad + wE * 0.36, y - 94, 60], [5.3, ex + pad + wE * 0.12, y - 94, 26]]);
      if (t > 4.4 && t < 5.3 && back === (t < 4.62)) { const p = jump(t), big = Math.sin(Math.PI * ph(t, 4.4, 4.95)); disc(p[0], p[1], 13 + 17 * big, accent); }
      if (!back) { const p = jump(5.3); ring(p[0], p[1], ph(t, 5.3, 5.5), accent); }
    } else if (t > 6.1 && t < 7.4 && !back) {       // 2: üç top sırayla düşüp "..." olur
      ctx.save(); ctx.globalAlpha = gone(6.9); ctx.translate(0, -300 * lift(6.9));
      for (let i = 0; i < 3; i++) {
        const a = 6.0 + i * 0.16, x = x3 + w3 + 28 + i * 42, yy = y + 34;
        if (t > a) { const p = hopPath([[a, x, yy - 420, 0], [a + 0.26, x, yy, 0], [a + 0.48, x, yy, 70], [a + 0.62, x, yy, 22]])(t - 0); disc(x, p[1], 13, accent); }
      }
      ctx.restore();
    } else if (t > 7.5 && t < 9.15 && back === ((t > 7.95 && t < 8.48) || (t > 8.53 && t < 8.95))) { // 3: her satırın altını çizgiyle takip eder, sonda cümlenin noktası olur
      const bw = measure("made it", f), yw = measure("YOU", f) + 68;
      const k = [[7.5, 190, 470], [7.65, 250, 470], [7.95, 250 + yw, 470], [8.06, 360, 585], [8.14, 430, 638], [8.52, 430 + bw, 638], [8.6, x5 - 30, 740], [8.68, x5, 822], [8.95, u5, 822], [9.03, u5 + 56, 806], [9.15, dot[0], dot[1]]];
      brush(k, t, lerp(0.34, 0.03, io(ph(t, 8.98, 9.15))), ink, accent, io(ph(t, 7.5, 7.65)));
    }
  };
  ballAt(true);
  if (t > 2.9 && t < 5.8) {
    ctx.save(); ctx.globalAlpha = gone(5.3); ctx.translate(0, -420 * lift(5.3));
    typed(s2, x2, y, f, CREAM, ph(t, 3.0, 4.0));
    const p = ph(t, 3.95, 4.3);
    if (p > 0) {
      const k = lerp(0.8, 1, back(p));
      ctx.save(); ctx.globalAlpha *= io(p); ctx.translate(ex + pad + wE / 2, y); ctx.scale(k, k);
      ctx.fillStyle = CREAM; rr(-wE / 2 - pad, -80, wE + pad * 2, 152, 14); ctx.fill();
      ctx.fillStyle = rgba(accent); for (const q of [-1, 1]) ctx.fillRect(q * (wE / 2 + pad + 10) - 3, -94, 6, 180);
      ctx.restore();
      text("event.", ex + pad, y, f, "#4a0f12", io(p));
    }
    ctx.restore();
  }
  if (t > 5.7 && t < 7.4) { ctx.save(); ctx.globalAlpha = gone(6.9); typed(s3, x3, y - 300 * lift(6.9), f, CREAM, ph(t, 5.8, 6.3)); ctx.restore(); }

  ctx.save(); ctx.globalAlpha = 1 - io(ph(t, 10.4, 10.8));
  const yo = ph(t, 7.5, 7.85);
  if (yo > 0) {
    const w = measure("YOU", f), k = lerp(0.7, 1, back(yo));
    ctx.save(); ctx.globalAlpha *= io(yo); ctx.translate(250 + w / 2 + 34, 360); ctx.scale(k, k);
    ctx.fillStyle = rgba(accent); rr(-w / 2 - 34, -78, w + 68, 146, 18); ctx.fill();
    text("YOU", -w / 2, 2, f, "#2e1c04"); ctx.restore();
  }
  typed("made it", 430, 545, f, CREAM, ph(t, 7.9, 8.5));
  typed(s5, x5, 730, f, CREAM, ph(t, 8.6, 9.05));
  ctx.restore();

  if (t < 9.15) ballAt(false);
  else {
    const m = io(ph(t, 10.4, 11.1));
    ctx.fillStyle = rgba(accent); ctx.beginPath();
    ctx.arc(lerp(dot[0], CX, m), lerp(dot[1], CY, m), lerp(16, 9, m), 0, 7); ctx.fill();
  }
}

function sceneQuiet(t) {
  fill("#000");
  const d = 1 - io(ph(t, 0.1, 0.5));
  if (d > 0) { ctx.globalAlpha = d; ctx.fillStyle = rgba(mixc(AMBER, BLUE, io(ph(t, 0, 0.15)))); ctx.beginPath(); ctx.arc(CX, CY, 9 + 26 * (1 - d), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  line("This is our *story*.", CY, 110, CREAM, t, 0.4, 3.5, { dot: BLUE, move: "pop", enter: "scatter" });
  const a = win(t, 6.3, 7.0, 7.3, 7.8);
  glow(CX - 300, CY, 620, 300, BLUE, 0.2 * a); glow(CX + 300, CY, 620, 300, GREEN, 0.16 * a); glow(CX, CY, 520, 260, AMBER, 0.14 * a);
  // gezen ışık topu yalnızca yakınındaki harfleri aydınlatır; sonda bütün yazı yanar
  if (t > 3.5) {
    const b = along([[3.6, CX - 820, CY - 400], [4.4, CX - 330, CY - 195], [5.2, CX + 40, CY - 180], [5.9, CX + 430, CY - 250], [6.5, CX + 60, CY - 235], [6.9, CX, CY - 235]], t);
    const all = io(ph(t, 6.3, 7.0)), seen = io(ph(t, 3.6, 3.9)) * (1 - io(ph(t, 7.4, 7.8)));
    const lit = layer(() => {
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H);
      line("And *you*", CY, 190, "four", t, 3.6, 7.8, { weight: 700, step: 0.07, enter: "zoom" });
      const g = ctx.createRadialGradient(b[0], b[1], 0, b[0], b[1], 520);
      [[0, 1], [0.35, 0.85], [0.6, 0.4], [0.8, 0.12], [1, 0]].forEach(([q, v]) => g.addColorStop(q, `rgba(0,0,0,${lerp(v, 1, all)})`));
      ctx.globalCompositeOperation = "destination-in"; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = "source-over";
    });
    ctx.drawImage(lit, 0, 0, W, H);
    glow(b[0], b[1], 300, 300, [255, 244, 224], 0.22 * seen);
    disc(b[0], b[1], 26, [255, 255, 255], seen);
  }
}

// light: 1 aydınlık oda, 0 koyu oda
function lightRoom(light, glowUp = 0) {
  fill(rgba(mixc([22, 18, 16], [246, 237, 222], light)));
  glow(CX, -80, 1250, 560, mixc([4, 3, 3], [120, 96, 74], light), lerp(0.9, 0.75, light));
  const k = lerp(0.34, 0.6, light);
  glow(60, 1130, 900, 560, RED, k * 0.75);
  glow(CX, 1230, 900, 440, AMBER, k * 0.8);
  glow(W - 60, 1130, 900, 560, GREEN, k * 0.75);
  if (glowUp > 0) glow(CX, 1180, 1500, 1000, GREEN, 0.8 * glowUp);
}

function sceneReveal(t) {
  const up = io(ph(t, 17.5, 18.55)), room = io(ph(t, 18.15, 18.75)), dim = io(ph(t, 20.85, 21.5));
  fill("#000");
  const y = lerp(1350, -520, up);
  // ışık çatısı: yukarı doğru açılan geniş ok
  const roof = () => { ctx.beginPath(); ctx.moveTo(-200, y + 560); ctx.lineTo(CX, y); ctx.lineTo(W + 200, y + 560); };
  if (room < 1) {
    ctx.save(); roof(); ctx.lineTo(W + 200, H + 2000); ctx.lineTo(-200, H + 2000); ctx.closePath();
    const g = ctx.createLinearGradient(0, y, 0, y + 1150);
    g.addColorStop(0, rgba(AMBER)); g.addColorStop(0.3, rgba([252, 214, 128])); g.addColorStop(0.62, rgba([176, 216, 170])); g.addColorStop(1, rgba([246, 237, 222]));
    ctx.fillStyle = g; ctx.fill();
    ctx.lineJoin = "round";
    for (let i = 14; i >= 0; i--) { roof(); ctx.strokeStyle = rgba([255, 214, 130], 0.05 + (14 - i) * 0.012); ctx.lineWidth = 14 + i * 15; ctx.stroke(); }
    ctx.restore();
  }
  if (room > 0) {
    const l = layer(() => lightRoom(1 - dim));
    ctx.save(); ctx.globalAlpha = room; ctx.drawImage(l, 0, 0, W, H); ctx.restore();
  }
  line("are in *it*.", CY, 160, "#2b1d16", t, 18.6, 21.3, { dot: RED, move: "zoom", enter: "wave", shadow: "#6b3a1e" });
}

function sparkle(x, y, r, c) {
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y - r);
  for (const [px, py] of [[r, 0], [0, r], [-r, 0], [0, -r]]) ctx.quadraticCurveTo(x, y, x + px, y + py);
  ctx.fill();
}
const ARROW = new Path2D("M0 0 L0 46 L11 36 L18.5 53 L26 49.8 L18.8 33.4 L34 33.4 Z");
const HAND = new Path2D("M10 0 C6.7 0 4 2.7 4 6 L4 30 L1.5 27.5 C-1 25 -5 25 -7.2 27.4 C-9.2 29.7 -9 33 -7 35.4 L7 52 C9.5 55 12.5 56.5 16.5 56.5 L26 56.5 C33 56.5 37.5 51.5 37.5 45 L37.5 25.5 C37.5 22.4 35 20 32 20 C31 20 30 20.3 29.2 20.8 C28.4 18.5 26.2 17 23.8 17 C22.7 17 21.6 17.3 20.7 17.9 C19.8 16 18 14.8 16 14.8 L16 6 C16 2.7 13.3 0 10 0 Z");
function sceneButton(t) {
  const hot = io(ph(t, 21.5, 22.1));
  lightRoom(0, hot);
  const a = out(ph(t, 20.3, 20.7)), f = POP(500, 62), tw = measure("Generate Memories", f);
  const bw = tw + 220, bh = 148, press = 1 - 0.04 * Math.sin(Math.PI * ph(t, 22.3, 22.55)), bs = press * lerp(0.92, 1, a);
  ctx.save(); ctx.translate(CX, CY); ctx.scale(bs, bs); ctx.globalAlpha = a;
  glow(0, 20, bw * 0.75, 260, GREEN, 0.5 * hot);
  const g = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
  g.addColorStop(0, rgba(mixc([46, 38, 32], [62, 184, 110], hot))); g.addColorStop(1, rgba(mixc([28, 22, 19], [30, 128, 70], hot)));
  rr(-bw / 2, -bh / 2, bw, bh, 40); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = rgba(mixc(AMBER, [214, 255, 226], hot), 0.85); ctx.lineWidth = 3; ctx.stroke();
  sparkle(-bw / 2 + 80, 2, 34, CREAM); sparkle(-bw / 2 + 112, -30, 12, rgba(AMBER));
  typed("Generate Memories", -bw / 2 + 140, 3, f, CREAM, ph(t, 20.5, 21.1), 0);
  ctx.restore();
  if (t > 20.8) {
    const c = io(ph(t, 20.8, 21.5)), x = lerp(1640, CX + 190, c), y = lerp(1120, CY + 34, c), r = ph(t, 22.35, 22.8);
    if (r > 0) {
      ctx.strokeStyle = rgba([255, 240, 214], 0.8 * (1 - r)); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x + 8, y, 20 + 420 * out(r), 0, 7); ctx.stroke();
    }
    ctx.save(); ctx.translate(x, y); ctx.scale(1.25 * press, 1.25 * press);
    ctx.lineJoin = "round"; ctx.lineWidth = 3; ctx.strokeStyle = "#1a120d"; ctx.fillStyle = "#fff";
    const p = t < 21.5 ? ARROW : HAND; ctx.fill(p); ctx.stroke(p); ctx.restore();
  }
  const b = io(ph(t, 22.6, 22.85));
  if (b > 0) { ctx.globalAlpha = b; fill("#000"); ctx.globalAlpha = 1; }
}

function sceneWave(t) {
  fill("#000");
  const navy = io(ph(t, 22.85, 23.8));
  glow(CX, CY, 1500, 820, [18, 52, 140], 0.75 * navy); glow(1500, 60, 900, 560, [30, 84, 190], 0.35 * navy);
  const on = io(ph(t, 22.85, 23.4)), s = t - 22.85, cx = CX + 330 * Math.sin(s * 1.5), k = out(ph(t, 22.85, 23.6));
  const line = (x) => CY + 34 * Math.sin(x * 0.0022 + s * 1.3) * Math.sin(x * 0.0009 + s * 0.7);
  const band = (th, sg) => {
    const T = (x) => th * (0.05 + Math.exp(-Math.pow((x - cx) / sg, 2))) * (0.9 + 0.1 * Math.sin(s * 5));
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 8) ctx.lineTo(x, line(x) - T(x));
    for (let x = W + 20; x >= -20; x -= 8) ctx.lineTo(x, line(x) + T(x));
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, 0, W, 0), m = cx / W;
  g.addColorStop(0, rgba([52, 108, 240])); g.addColorStop(m - 0.12, rgba(BLUE)); g.addColorStop(m, rgba([120, 190, 255]));
  g.addColorStop(m + 0.12, rgba(BLUE)); g.addColorStop(1, rgba([52, 108, 240]));
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  glow(cx - 190, line(cx), 520, 190, [48, 104, 240], 0.5 * on);
  glow(cx + 190, line(cx), 520, 190, [48, 104, 240], 0.5 * on);
  glow(cx, line(cx), 420, 170, [110, 180, 255], 0.55 * on);
  ctx.fillStyle = g;
  for (let i = 9; i >= 0; i--) { ctx.globalAlpha = on * (0.05 + 0.012 * (9 - i)); band((40 + i * 8) * k, 150 + i * 16); ctx.fill(); }
  ctx.globalAlpha = on; ctx.fillStyle = "#f4f9ff"; band(36 * k, 130); ctx.fill();
  ctx.restore();
  const b = ph(t, 25.2, 26.0);
  if (b > 0) {
    const r = 2600 * inn(b);
    glow(cx, CY, 200 + r, 200 + r, BLUE, 0.9 * io(b));
    glow(cx, CY, 120 + r, 120 + r, [232, 242, 255], io(b));
    ctx.globalAlpha = io(ph(t, 25.6, 26.1)); fill(LIGHT); ctx.globalAlpha = 1;
  }
}

// Sahneler: [çizim, sahnenin kendi saatinin başı, sonu]
const INTRO = [[(t) => sceneBox(t * 1.35), 0, 3.9], [sceneWords, 2.7, 11.3], [sceneQuiet, 0, 8.1], [sceneReveal, 17.5, 21.55], [sceneButton, 20.3, 22.85], [sceneWave, 22.85, 26.4]];
export const INTRO_SECONDS = INTRO.reduce((n, [, a, b]) => n + b - a, 0);

// ---------- Sayfa geçişleri ve ışık ----------
// Her sayfa: a–b zamanı; enter/exit: kameranın giriş ve çıkış ölçeği (1'den büyük: yakından, küçük: uzaktan);
// light: vuran ışığın rengi; water: yansımanın su çizgisi (y); bloom: yazı parlaması
const INTRO_PAGES = new Map([
  [sceneWords, [
    { a: 2.75, b: 5.75, enter: 1.45, exit: 1.5, light: CORAL, bloom: 0.16 },
    { a: 5.75, b: 7.45, enter: 0.72, exit: 0.7, bloom: 0.4 },
    { a: 7.45, b: 99, enter: 1.4, bloom: 0.2 }]],
  [sceneQuiet, [
    { a: 0.3, b: 3.6, enter: 0.75, exit: 1.6, light: [120, 160, 255], bloom: 0.8 },
    { a: 3.6, b: 8.1, enter: 0.6, exit: 1.5, bloom: 0.8 }]],
  [sceneReveal, [{ a: 18.5, b: 21.55, enter: 1.12, exit: 1.35 }]],
  [sceneButton, [{ a: 20.3, b: 22.85, enter: 1.25, exit: 1.9, bloom: 0.4 }]],
]);
const CUT = 0.38;                                     // geçişin süresi (sn)
// Sayfanın o andaki kamera ölçeği
function camera(p, t) {
  const e = p.enter ?? 1, x = p.exit ?? 1;
  return lerp(e, 1, out(ph(t, p.a, p.a + 0.8))) * (1 + 0.03 * Math.min(1, (t - p.a) / 6)) * lerp(1, x, inn(ph(t, p.b - CUT, p.b)));
}
let sharp, blurry;
const small = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
function drawPage(pages, t, draw) {
  const p = pages && pages.find((q) => t >= q.a && t < q.b);
  if (!p) return draw();
  const z = camera(p, t), v = (z - camera(p, t - 0.02)) * (t - p.a > 0.02 ? 1 : 0);
  ctx.save(); ctx.translate(CX, CY); ctx.scale(z, z); ctx.translate(-CX, -CY); draw(); ctx.restore();
  const cv = ctx.canvas;
  // kamera hızlıyken ortadan dışa doğru bulanıklık
  if (Math.abs(v) > 0.004) for (let i = 1; i <= 4; i++) {
    const k = 1 + Math.min(0.05, Math.abs(v)) * i;
    ctx.save(); ctx.globalAlpha = 0.28 / i; ctx.translate(CX, CY); ctx.scale(k, k); ctx.drawImage(cv, -CX, -CY, W, H); ctx.restore();
  }
  // sayfa değişirken kısa kararma
  const dark = Math.max(io(ph(t, p.b - 0.22, p.b)), 1 - io(ph(t, p.a, p.a + 0.3)));
  if (dark > 0 && (p.enter !== 1 || t > p.a + 1)) { ctx.globalAlpha = 0.85 * dark; fill("#000"); ctx.globalAlpha = 1; }
  if (p.bloom) {
    // yalnızca parlak yerler (yazılar) ayrılır
    sharp ||= small(960, 540); blurry ||= small(320, 180);
    let g = sharp.getContext("2d");
    g.globalCompositeOperation = "copy"; g.filter = "brightness(0.95) contrast(3)"; g.drawImage(cv, 0, 0, 960, 540);
    g = blurry.getContext("2d");
    g.globalCompositeOperation = "copy"; g.filter = "blur(5px)"; g.drawImage(sharp, 0, 0, 320, 180);
    ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = p.bloom * (0.85 + 0.15 * Math.sin(t * 3));
    ctx.drawImage(blurry, 0, 0, W, H);
    // sudaki yansıma: su çizgisinin altına ters ve dalgalı
    if (p.water) {
      const depth = 190, n = 38, on = io(ph(t, p.a + 0.4, p.a + 1.2)) * (1 - io(ph(t, p.b - 0.6, p.b - 0.2)));
      for (let i = 0; i < n; i++) {
        const u = i / n, y = p.water + u * depth, sy = p.water - u * depth / 0.86 - depth / n;
        ctx.globalAlpha = 0.42 * on * Math.pow(1 - u, 1.6);
        const dx = Math.sin(t * 2.4 + i * 0.6) * (1 + u * 13);
        ctx.save(); ctx.translate(dx, y); ctx.scale(1, -1);
        ctx.drawImage(sharp, 0, sy / 2, 960, depth / n / 0.86 / 2, 0, -depth / n - 0.5, W, depth / n + 1); ctx.restore();
      }
      // su yüzeyinin parlak çizgisi
      ctx.globalAlpha = 1; glow(CX + 160 * Math.sin(t * 0.8), p.water + 4, 760, 7, p.light || PALE, 0.38 * on);
    }
    ctx.restore();
  }
  // vuran ışık: sol üstten çapraz süzülür, önce güçlü sonra sakin
  if (p.light) {
    const on = io(ph(t, p.a, p.a + 0.5)) * (1 - io(ph(t, p.b - 0.5, p.b - 0.1))), k = out(ph(t, p.a, p.a + 1.6)), hit = 1 - 0.55 * io(ph(t, p.a + 0.4, p.a + 2.2));
    const x = lerp(-260, 330, k) + 40 * Math.sin(t * 0.6);
    ctx.save(); ctx.globalCompositeOperation = "screen";
    glow(x, 190, 1150, 300, p.light, 0.5 * on * hit, 0.95);
    glow(x - 120, 60, 820, 120, mixc(p.light, [255, 255, 255], 0.6), 0.6 * on * hit, 0.95);
    glow(x + 520, 120, 1000, 46, p.light, 0.22 * on * hit, 0.95);
    glow(x + 760, 80, 900, 30, p.light, 0.16 * on * hit, 0.95);
    ctx.restore();
  }
}
export function drawIntro(c, t0) {
  ctx = c; ctx.save();
  let t = t0, i = 0;
  while (i < INTRO.length - 1 && t >= INTRO[i][2] - INTRO[i][1]) { t -= INTRO[i][2] - INTRO[i][1]; i++; }
  const lt = INTRO[i][1] + t;
  drawPage(INTRO_PAGES.get(INTRO[i][0]), lt, () => INTRO[i][0](lt));
  if (t0 < INTRO_SECONDS - 0.8) drawGrain();
  ctx.restore();
}

// ---------- KAPANIŞ ----------
// 48x48 kutuda çizilmiş simgeler: kamera, kalp, kod, sohbet, ampul, mikrofon, yıldız, insanlar
const ICONS = [
  "M6 16 a4 4 0 0 1 4 -4 h6 l4 -5 h8 l4 5 h6 a4 4 0 0 1 4 4 v20 a4 4 0 0 1 -4 4 h-28 a4 4 0 0 1 -4 -4 Z M32 25 a8 8 0 1 1 -16 0 a8 8 0 1 1 16 0",
  "M24 41 C10 31 5 24 5 17 A9.5 9.5 0 0 1 24 14 A9.5 9.5 0 0 1 43 17 C43 24 38 31 24 41 Z",
  "M16 13 L5 24 L16 35 M32 13 L43 24 L32 35 M27 8 L21 40",
  "M10 8 h28 a4 4 0 0 1 4 4 v18 a4 4 0 0 1 -4 4 h-16 l-9 8 v-8 h-3 a4 4 0 0 1 -4 -4 v-18 a4 4 0 0 1 4 -4 Z M15 18 h18 M15 25 h11",
  "M18 36 C18 31 11 28 11 19 A13 13 0 0 1 37 19 C37 28 30 31 30 36 Z M18.5 41 h11 M21 45.5 h6",
  "M24 5 a6 6 0 0 1 6 6 v12 a6 6 0 0 1 -12 0 v-12 a6 6 0 0 1 6 -6 Z M11 22 v2 a13 13 0 0 0 26 0 v-2 M24 37 v7 M17 44 h14",
  "M24 5 L29.7 17.2 L43 18.8 L33.2 28 L35.8 41.2 L24 34.6 L12.2 41.2 L14.8 28 L5 18.8 L18.3 17.2 Z",
  "M25 17 a7 7 0 1 1 -14 0 a7 7 0 1 1 14 0 M4 41 a14 12 0 0 1 28 0 M31 10.5 a7 7 0 0 1 0 13 M36 29.5 a13 12 0 0 1 8 11.5",
].map((d) => new Path2D(d));

const WORDS = ["Innovation", "Technology", "Networking", "Collaboration", "Community", "Connections"];
const TONES = [AMBER, GREEN, BLUE, RED, AMBER, GREEN];
const ABOUT = 5.7;                                    // "It's about..." başlar
const WHEEL = ABOUT + 2, STEP = 0.8;                  // kelime çarkının başlangıcı ve adımı
const WORDS_END = WHEEL + STEP * WORDS.length + 0.7;  // çark biter
const LOGO_AT = WORDS_END + 0.2;                         // DevFest Adana logosu
const END_AT = LOGO_AT + 8.6;                         // GDG Adana logosu (son kare)

// Arka plan ışığının o andaki rengi ("It's about •" noktası da bu rengi alır)
function tone(t) {
  let c = mixc(RED, AMBER, io(ph(t, ABOUT - 0.2, ABOUT + 1)));
  for (let i = 1; i < WORDS.length; i++) c = mixc(c, TONES[i], io(ph(t, WHEEL + STEP * i - 0.2, WHEEL + STEP * i + 0.4)));
  return c;
}
function beam(t) {
  fill(INK);
  const c = tone(t);
  const about = win(t, ABOUT - 0.3, ABOUT + 0.5, WORDS_END - 0.3, WORDS_END + 0.2);
  if (about > 0) aurora(t, about, c);
  const a = io(ph(t, 0, 0.8)) * (1 - io(ph(t, ABOUT - 0.3, ABOUT + 0.4))), sway = 30 * Math.sin(t * 0.5);
  glow(520 + sway, 260, 1700, 640, mixc(c, [0, 0, 0], 0.58), 0.85 * a, -0.5);
  glow(720 + sway, 60, 1250, 300, c, 0.75 * a, -0.5);
  glow(900 + sway, -20, 620, 170, mixc(c, [255, 236, 200], 0.35), 0.5 * a, -0.5);
}

function sceneMore(t) {
  const f = INT(500, 92), words = "DevFest is more than an event".split(" "), gap = measure(" ", f);
  const ws = words.map((w) => measure(w, f)), total = ws.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  const evO = 1 - io(ph(t, 5.3, 5.6));
  let x = CX - total / 2;
  // renkli seçim kutusu kelimeden kelimeye kayar; sonda çizgiye, sonra noktaya dönüşüp kaybolur
  const xs = words.map((w, i) => CX - total / 2 + ws.slice(0, i).reduce((a, b) => a + b + gap, 0));
  const q = clamp((t - 0.45) / 0.28, 0, words.length - 1), qi = Math.min(words.length - 2, Math.floor(q)), qk = io(q - qi);
  const bx = lerp(xs[qi], xs[qi + 1], qk) - 20, bw = lerp(ws[qi], ws[qi + 1], qk) + 40, flat = io(ph(t, 2.1, 2.45)), tiny = io(ph(t, 2.45, 2.8));
  const ba = io(ph(t, 0.3, 0.5)) * (1 - io(ph(t, 2.8, 2.95)));
  if (ba > 0) {
    const cw = lerp(bw, 22, tiny), ch = lerp(136, lerp(8, 22, tiny), flat), cy = lerp(CY, CY + 78, flat);
    ctx.save(); ctx.globalAlpha = ba * lerp(0.4, 1, flat); ctx.fillStyle = rgba(CORAL);
    rr(bx + bw / 2 - cw / 2, cy - ch / 2, cw, ch, Math.min(20, ch / 2)); ctx.fill(); ctx.restore();
  }
  ring(bx + bw / 2, CY + 78, ph(t, 2.8, 3.3), CORAL, 110);
  words.forEach((w, i) => {
    const at = 0.5 + i * 0.28, k = io(ph(t, at, at + 0.3));
    const col = CREAM;
    if (i === words.length - 1) {
      const m = io(ph(t, 2.9, 3.5)), s = lerp(1, 1.45, m);
      ctx.save(); ctx.translate(lerp(x + ws[i] / 2, CX, m), CY); ctx.scale(s, s); text(w, -ws[i] / 2, 0, f, col, k * evO); ctx.restore();
    } else text(w, x, CY + (1 - out(ph(t, at, at + 0.5))) * (i % 2 ? 90 : -90), f, col, k * (1 - io(ph(t, 2.7, 3.0))));
    x += ws[i] + gap;
  });
  // "event" etrafında eşit aralıkla dönen simgeler
  if (t > 3.2) {
    const n = ICONS.length, cols = [RED, AMBER, GREEN, BLUE];
    for (let i = 0; i < n; i++) {
      const p = back(ph(t, 3.25 + i * 0.07, 3.7 + i * 0.07)), o = io(ph(t, 5.1 + i * 0.03, 5.4 + i * 0.03));
      if (p <= 0 || o >= 1) continue;
      const an = -Math.PI / 2 + i / n * Math.PI * 2 + (t - 3.2) * 0.45, R = lerp(0.6, 1, out(ph(t, 3.25, 4.2))) * (1 - 0.5 * o), s = 1.7 * p * (1 - o);
      ctx.save(); ctx.translate(CX + Math.cos(an) * 470 * R, CY + Math.sin(an) * 250 * R); ctx.scale(s, s); ctx.translate(-24, -24);
      ctx.lineWidth = 3.2; ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = rgba(cols[i % 4]); ctx.stroke(ICONS[i]); ctx.restore();
    }
  }
}

function sceneAbout(t) {
  const L = t - ABOUT, f = INT(500, 88), fw = INT(600, 108), ab = "It's about", w = measure(ab, f), dw = measure("...", f);
  const o = 1 - io(ph(t, WORDS_END - 0.4, WORDS_END)), m = io(ph(L, 1.3, 1.9));
  const maxW = Math.max(...WORDS.map((s) => measure(s, fw)));
  const x = lerp(CX - (w + dw) / 2, CX - (w + 110 + maxW) / 2, m);
  for (let i = 0; i < 3; i++) {
    const dx = x + w + 16 + i * 26 * (1 - m) + m * 34, dy = lerp(CY + 30, CY + 4, m), a = 0.5 + i * 0.16, c = mixc(PALE, tone(t), m);
    if (L < a + 1.0) {
      const way = (v) => { const p = io(ph(v, a, a + 0.75)); return [lerp(x - 90, dx, p), dy - Math.sin(p * Math.PI * 2) * 70]; };
      ctx.save(); ctx.globalAlpha = o; brush(way, L, 0.2, 16 + 6 * m, c, io(ph(L, a, a + 0.12))); ctx.restore();
    } else {
      ctx.globalAlpha = o; ctx.fillStyle = rgba(c); ctx.beginPath(); ctx.arc(dx, dy, 8 + 3 * m, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  [["It's", x, 0], ["about", x + measure("It's ", f), 0.25]].forEach(([s, wx0, a]) => {
    const p = ph(L, a, a + 0.5);
    if (p <= 0) return;
    ctx.save(); ctx.translate(wx0, CY); ctx.scale(1, Math.max(0.01, back(p))); text(s, 0, 0, f, CREAM, o * io(clamp(p * 2))); ctx.restore();
  });
  if (t < WHEEL - 0.5) return;
  // çark: her kelimede kısa bir duruş
  const q = clamp((t - WHEEL) / STEP, 0, WORDS.length - 1), i0 = Math.floor(q), pos = Math.min(WORDS.length - 1, i0 + io(ph(q - i0, 0.6, 1)));
  const wx = x + w + 110, ent = io(ph(t, WHEEL - 0.4, WHEEL));
  WORDS.forEach((s, i) => {
    const d = i - pos, an = d * 0.42;
    if (Math.abs(an) > 1.4) return;
    const near = io(clamp(1 - Math.abs(d))), k = Math.cos(an), a = lerp(0.16 * k, 1, near);
    ctx.save(); ctx.translate(wx, CY + Math.sin(an) * 420); ctx.rotate(an * 0.16); ctx.scale(lerp(0.8, 1, k), k * lerp(0.82, 1, near));
    text(s, 0, 0, fw, rgba(mixc(PALE, TONES[i], 0.25 + 0.2 * near)), a * o * ent); ctx.restore();
  });
}
function sceneEnd(t) {
  const L = t - END_AT;
  if (L < 0) return;
  const a = io(ph(L, 0.2, 1.2)), br = 0.85 + 0.15 * Math.sin(L * 1.4);
  if (a <= 0) return;
  [BLUE, RED, AMBER, GREEN].forEach((c, i) => glow(CX + (i - 1.5) * 400, CY, 560, 340, c, 0.22 * a * br));
  const f = POP(500, 130), w = measure("GDG Adana", f), h = 130, mw = h * 80 / 44, k = lerp(1.12, 1, out(ph(L, 0.2, 1.8)));
  ctx.save(); ctx.translate(CX, CY); ctx.scale(k, k); ctx.globalAlpha = a;
  gdgMark(-(mw + 44 + w) / 2, 0, h); text("GDG Adana", -(mw + 44 + w) / 2 + mw + 44, 4, f, "#fff"); ctx.restore();
}

let logoImg, shCv;
// Logonun yalnızca içinden geçen ışık şeridi
function sheen(px) {
  shCv ||= Object.assign(document.createElement("canvas"), { width: logoImg.width, height: logoImg.height });
  const g = shCv.getContext("2d");
  g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, shCv.width, shCv.height); g.drawImage(logoImg, 0, 0);
  g.globalCompositeOperation = "source-in";
  const gr = g.createLinearGradient(px - 180, 0, px + 180, 90);
  gr.addColorStop(0, "rgba(255,240,210,0)"); gr.addColorStop(0.5, "rgba(255,240,210,.65)"); gr.addColorStop(1, "rgba(255,240,210,0)");
  g.fillStyle = gr; g.fillRect(0, 0, shCv.width, shCv.height);
  return shCv;
}

function sceneLogo(t) {
  const s = t - LOGO_AT, bye = 1 - io(ph(s, 7.6, 8.4));
  if (s < 0 || bye <= 0) return;
  ctx.globalAlpha = bye;
  // dört renkli ışık ortada buluşur
  if (s < 1.5) {
    const cols = [RED, AMBER, GREEN, BLUE], N = 60;
    for (let i = 0; i < 4; i++) for (let j = N; j >= 0; j--) {
      const u = clamp(s / 1.1 - j * 0.004), e = io(u), an = i * Math.PI / 2 + Math.PI / 4 + e * 3.2, R = 1050 * (1 - e);
      const a = Math.pow(1 - j / N, 2) * io(ph(s, 0, 0.25)) * (1 - io(ph(s, 1.0, 1.3))) * 0.5, r = 46 - j * 0.5;
      glow(CX + Math.cos(an) * R, 490 + Math.sin(an) * R * 0.6, r, r, cols[i], a);
    }
  }
  glow(CX, 490, 900, 420, [255, 232, 190], 0.85 * win(s, 0.9, 1.1, 1.1, 2.0));
  const on = io(ph(s, 1.05, 2.2)), br = 0.85 + 0.15 * Math.sin(s * 1.4);
  glow(CX - 560, 520, 620, 440, RED, 0.3 * on * br);
  glow(CX + 560, 520, 620, 440, GREEN, 0.28 * on * br);
  glow(CX, 330, 800, 330, AMBER, 0.16 * on);
  glow(CX, 900, 900, 300, BLUE, 0.2 * on * br);
  stardust(s, on * bye);
  const lw = 1060, lh = lw * 106 / 462, k = lerp(1.1, 1, out(ph(s, 1.0, 2.4)));
  if (logoImg && s > 1) {
    ctx.save(); ctx.translate(CX, 440); ctx.scale(k, k); ctx.globalAlpha = bye * io(ph(s, 1.0, 1.7)); ctx.imageSmoothingQuality = "high";
    ctx.drawImage(logoImg, -lw / 2, -lh / 2, lw, lh);
    const sw = ph(s, 1.9, 3.1);
    if (sw > 0 && sw < 1) {
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(sheen(lerp(-200, logoImg.width + 200, io(sw))), -lw / 2, -lh / 2, lw, lh);
    }
    ctx.restore();
  }
  text("2026", CX - measure("2026", GOO(500, 60)) / 2, 655, GOO(500, 60), CREAM, io(ph(s, 2.0, 2.7)));
  line("THE STORY *YOU* MADE.", 800, 84, CREAM, s, 2.8, 8.3, { dot: AMBER, move: "join", enter: "bloom" });
  ctx.globalAlpha = 1;
}

// GDG Adana logosu belirince kapanış o karede kalır (ışık hafifçe nefes alır); süre sınırı yoktur.
const OUTRO_PAGES = [
  { a: 0.1, b: 5.65, enter: 1.4, exit: 1.6, bloom: 0.22 },
  { a: 5.65, b: WORDS_END, enter: 0.7, exit: 1.5, bloom: 0.22 },
  { a: LOGO_AT, b: END_AT, enter: 1, exit: 1.4, bloom: 0.22 },
  { a: END_AT, b: 999, enter: 0.7, light: [140, 175, 255], water: CY + 98, bloom: 0.6 },
];
export function drawOutro(c, t) {
  ctx = c; ctx.save();
  drawPage(OUTRO_PAGES, t, () => {
    beam(t);
    if (t < 5.8) sceneMore(t);
    if (t > ABOUT - 0.1 && t < WORDS_END) sceneAbout(t);
    sceneLogo(t);
    sceneEnd(t);
  });
  drawGrain();
  ctx.restore();
}

// ---------- Hazırlık ----------
export async function loadStory() {
  const img = new Image(); img.src = "assets/logo-4x.png";
  const fonts = ["500 60px Poppins", "400 60px Poppins", "700 60px Poppins", "italic 400 60px Poppins", "400 60px Inter", "500 60px Inter", "600 60px Inter", '500 60px "Google Sans"', '700 60px "Google Sans"', 'italic 400 60px "Instrument Serif"'];
  await Promise.allSettled([img.decode().then(() => { logoImg = img; }), ...fonts.map((f) => document.fonts.load(f))]);
}
