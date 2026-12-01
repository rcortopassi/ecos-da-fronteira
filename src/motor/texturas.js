// Texturas geradas por código (canvas): sem arquivos externos. Cacheadas por cena.
const ruido2 = (() => { // value noise suave
  const p = new Uint8Array(512); for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const f = t => t * t * (3 - 2 * t), h = (x, y) => p[p[x & 255] + (y & 255)] / 255;
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1), u = f(xf), v = f(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
})();
export const fbm = (x, y, oit = 4) => { let s = 0, a = 0.5, fr = 1; for (let i = 0; i < oit; i++) { s += a * ruido2(x * fr, y * fr); a *= 0.5; fr *= 2; } return s; };

function tex(cena, nome, tam, desenhar, opts = {}) {
  const t = new BABYLON.DynamicTexture(nome, tam, cena, true);
  const c = t.getContext(); desenhar(c, tam); t.update(); t.wrapU = t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
  if (opts.alpha) t.hasAlpha = true;
  t.anisotropicFilteringLevel = 8;
  return t;
}
// Pinta pixel a pixel com função cor(x,y) -> [r,g,b] (tileável via ruído periódico aproximado)
function pixels(c, tam, cor) {
  const img = c.createImageData(tam, tam), d = img.data;
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    const [r, g, b, a = 255] = cor(x, y), i = (y * tam + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a;
  }
  c.putImageData(img, 0, 0);
}
const tile = (fn, tam, esc) => (x, y) => { // mistura 4 amostras para ficar tileável
  const u = x / tam, v = y / tam, X = x * esc, Y = y * esc, T = tam * esc;
  return fn(X, Y) * (1 - u) * (1 - v) + fn(X - T, Y) * u * (1 - v) + fn(X, Y - T) * (1 - u) * v + fn(X - T, Y - T) * u * v;
};

export function texGrama(cena, base = [70, 130, 45]) {
  return tex(cena, 'texGrama', 256, (c, t) => {
    const n = tile((x, y) => fbm(x, y, 5), t, 0.05), m = tile((x, y) => ruido2(x, y), t, 0.6);
    pixels(c, t, (x, y) => { const v = n(x, y) * 0.8 + m(x, y) * 0.35; return [base[0] * (0.7 + v * 0.6), base[1] * (0.75 + v * 0.5), base[2] * (0.7 + v * 0.6)]; });
    for (let i = 0; i < 1400; i++) { // fiapos de grama
      const x = Math.random() * t, y = Math.random() * t, l = 2 + Math.random() * 4, cl = 0.8 + Math.random() * 0.6;
      c.strokeStyle = `rgba(${base[0] * cl | 0},${base[1] * cl * 1.1 | 0},${base[2] * cl | 0},0.6)`; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 2, y - l); c.stroke();
    }
  });
}
export function texTerra(cena, base = [120, 92, 62]) {
  return tex(cena, 'texTerra', 256, (c, t) => {
    const n = tile((x, y) => fbm(x, y, 5), t, 0.06), m = tile((x, y) => ruido2(x, y), t, 0.9);
    pixels(c, t, (x, y) => { const v = n(x, y) * 0.7 + m(x, y) * 0.4; return [base[0] * (0.7 + v * 0.5), base[1] * (0.7 + v * 0.5), base[2] * (0.7 + v * 0.5)]; });
    for (let i = 0; i < 120; i++) { const x = Math.random() * t, y = Math.random() * t, r = 1 + Math.random() * 2.5;
      c.fillStyle = `rgba(${150 + Math.random() * 40 | 0},${140 + Math.random() * 30 | 0},${120 + Math.random() * 30 | 0},0.7)`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  });
}
export function texPedra(cena, base = [128, 126, 120]) {
  return tex(cena, 'texPedra', 256, (c, t) => {
    const n = tile((x, y) => fbm(x, y, 6), t, 0.04), m = tile((x, y) => Math.abs(ruido2(x, y) - 0.5) * 2, t, 0.12);
    pixels(c, t, (x, y) => { const v = n(x, y) * 0.8 + (1 - m(x, y)) * 0.25; return [base[0] * (0.6 + v * 0.6), base[1] * (0.6 + v * 0.6), base[2] * (0.6 + v * 0.62)]; });
  });
}
export function texAreia(cena, base = [196, 176, 128]) {
  return tex(cena, 'texAreia', 128, (c, t) => {
    const n = tile((x, y) => fbm(x, y, 4), t, 0.08);
    pixels(c, t, (x, y) => { const v = n(x, y); return [base[0] * (0.85 + v * 0.3), base[1] * (0.85 + v * 0.3), base[2] * (0.85 + v * 0.3)]; });
  });
}
// Lâminas de grama (alpha) para os tufos
export function texLaminas(cena) {
  return tex(cena, 'texLaminas', 128, (c, t) => {
    c.clearRect(0, 0, t, t);
    for (let i = 0; i < 22; i++) {
      const x = 8 + Math.random() * (t - 16), h = t * (0.45 + Math.random() * 0.55), w = 3 + Math.random() * 4, curva = (Math.random() - 0.5) * 22;
      const g = c.createLinearGradient(0, t, 0, t - h); g.addColorStop(0, '#4a7f2c'); g.addColorStop(0.6, '#78b444'); g.addColorStop(1, '#c4e27a');
      c.fillStyle = g; c.beginPath(); c.moveTo(x - w / 2, t); c.quadraticCurveTo(x + curva * 0.3, t - h * 0.5, x + curva, t - h); c.quadraticCurveTo(x + curva * 0.3 + 1, t - h * 0.5, x + w / 2, t); c.fill();
    }
  }, { alpha: true });
}
export function texFlor(cena, cor) {
  return tex(cena, 'texFlor' + cor, 64, (c, t) => {
    c.clearRect(0, 0, t, t); c.strokeStyle = '#3d7a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(32, 64); c.lineTo(32, 26); c.stroke();
    c.fillStyle = cor; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; c.beginPath(); c.ellipse(32 + Math.cos(a) * 8, 20 + Math.sin(a) * 8, 7, 5, a, 0, 7); c.fill(); }
    c.fillStyle = '#ffe680'; c.beginPath(); c.arc(32, 20, 5, 0, 7); c.fill();
  }, { alpha: true });
}
// Normal map de ondas para a água
export function texOndas(cena) {
  return tex(cena, 'texOndas', 256, (c, t) => {
    const n = tile((x, y) => fbm(x, y, 4), t, 0.03);
    const h = []; for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) h.push(n(x, y));
    pixels(c, t, (x, y) => { const H = (a, b) => h[((b + t) % t) * t + (a + t) % t];
      const dx = (H(x + 1, y) - H(x - 1, y)) * 6, dy = (H(x, y + 1) - H(x, y - 1)) * 6;
      return [128 + dx * 127, 128 + dy * 127, 255]; });
  });
}
// Mapa de mistura do terreno (R grama, G terra, B pedra, A areia). RawTexture para não perder o alfa.
// peso(u, v) com u = x e v = z normalizados (0..1).
export function texMistura(cena, tam, peso) {
  const d = new Uint8Array(tam * tam * 4);
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    const w = peso(x / (tam - 1), y / (tam - 1)), s = w[0] + w[1] + w[2] + w[3] || 1, i = (y * tam + x) * 4;
    d[i] = w[0] / s * 255; d[i + 1] = w[1] / s * 255; d[i + 2] = w[2] / s * 255; d[i + 3] = 255 - w[3] / s * 255; // MixMaterial usa (1 - alfa) para a 4ª textura
  }
  const t = BABYLON.RawTexture.CreateRGBATexture(d, tam, tam, cena, true, false, BABYLON.Texture.BILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
  return t;
}

// Carrega uma foto e puxa os tons de folha seca (vermelho a amarelo) para o verde, saturando um pouco.
// força 0..1; alvo em graus (matiz). Usa canvas, então a imagem precisa vir do mesmo site.
export function texVerdejada(cena, url, { forca = 0.8, alvo = 100, sat = 1.25, brilho = 0.9 } = {}) {
  const t = new BABYLON.DynamicTexture('verde_' + url, 1024, cena, true);
  t.wrapU = t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 8;
  const img = new Image();
  img.onload = () => {
    const c = t.getContext(), tam = t.getSize().width;
    c.drawImage(img, 0, 0, tam, tam);
    const d = c.getImageData(0, 0, tam, tam), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn;
      let h = 0; if (dl) h = mx === r ? 60 * (((g - b) / dl) % 6) : mx === g ? 60 * ((b - r) / dl + 2) : 60 * ((r - g) / dl + 4); if (h < 0) h += 360;
      let s = mx ? dl / mx : 0, v = mx;
      if (h <= 80 || h >= 340) { const hh = h >= 340 ? h - 360 : h; h = hh + (alvo - hh) * forca; if (h < 0) h += 360; }
      s = Math.min(1, s * sat); v = Math.min(1, v * brilho);
      const C = v * s, X = C * (1 - Math.abs((h / 60) % 2 - 1)), m = v - C;
      const [r2, g2, b2] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
      p[i] = (r2 + m) * 255; p[i + 1] = (g2 + m) * 255; p[i + 2] = (b2 + m) * 255;
    }
    c.putImageData(d, 0, 0); t.update();
  };
  img.src = url;
  return t;
}
