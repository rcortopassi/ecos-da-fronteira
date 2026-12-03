// Terreno procedural por mapa: relevo, centro plano, lagos rebaixados, caminhos de terra.
// Material com mistura de 4 texturas (grama, terra, pedra, areia) por inclinação, ruído e caminhos.
// Cenário: árvores estilizadas (copas em cachos), pinheiros e pedras com relevo, todos instanciados.
import { texGrama, texTerra, texPedra, texAreia, texMistura, fbm, texVerdejada } from './texturas.js?v=20261203094105';
import { DADOS } from '../sistemas/dados.js?v=20261203094105';
import { arvoreFrondosa as arvoreNova, pinheiro as pinheiroNovo } from './arvores.js?v=20261203094105';

let P = { amp: 1, plano: 15, semente: 0, lagos: [], caminhos: [], rios: [], montanhas: [], penhascos: [], plataformas: [], lavouras: [] };
export function configurarTerreno(p) {
  P = { amp: 1, plano: 15, semente: 0, lagos: [], caminhos: [], rios: [], montanhas: [], penhascos: [], plataformas: [], lavouras: [], ...p };
  P.lagos = P.lagos.map(l => ({ ...l })); P.rios = P.rios.map(r => ({ ...r }));
  // Lagos: nível um pouco abaixo do ponto mais baixo da borda (a água nunca "vaza" nem fica suspensa)
  for (const l of P.lagos) { let min = Infinity; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; min = Math.min(min, relevo(l.x + Math.cos(a) * (l.raio + 2), l.z + Math.sin(a) * (l.raio + 2))); } l.nivel = min - 0.35; }
  // Rios: amostras a cada 2 m com nível de água que só desce na direção da correnteza
  for (const rio of P.rios) {
    const am = [];
    for (let i = 0; i + 1 < rio.pontos.length; i++) { const [ax, az] = rio.pontos[i], [bx, bz] = rio.pontos[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2)); for (let k = 0; k < n; k++) am.push({ x: ax + (bx - ax) * k / n, z: az + (bz - az) * k / n }); }
    am.push({ x: rio.pontos.at(-1)[0], z: rio.pontos.at(-1)[1] });
    const meia = rio.largura / 2;
    for (const a of am) { let mn = relevo(a.x, a.z); for (const s2 of [-1, 1]) mn = Math.min(mn, relevo(a.x + s2 * (meia + 2), a.z), relevo(a.x, a.z + s2 * (meia + 2))); a.wl = mn - 0.45;
      for (const l of P.lagos) if (Math.hypot(a.x - l.x, a.z - l.z) < l.raio + 3) a.wl = Math.min(a.wl, l.nivel); }
    for (let i = 1; i < am.length; i++) am[i].wl = Math.min(am[i].wl, am[i - 1].wl);
    for (let k = 0; k < 2; k++) for (let i = 1; i + 1 < am.length; i++) am[i].wl = Math.min(am[i].wl, (am[i - 1].wl + am[i].wl + am[i + 1].wl) / 3);
    rio._am = am;
  }
}
export const paramsTerreno = () => P;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function relevo(x, z) {
  const s = P.semente, d = Math.hypot(x, z);
  const plano = P.plano > 0 ? Math.min(1, Math.max(0, (d - P.plano) / 25)) : 1;
  let h = P.amp * plano * (2.2 * Math.sin(x * 0.06 + s) * Math.cos(z * 0.05 - s) + 1.2 * Math.sin((x + z) * 0.11 + s * 2) + 0.5 * Math.cos(x * 0.2 - z * 0.13));
  h += P.amp * (fbm(x * 0.03 + s, z * 0.03, 3) - 0.5) * 1.5;
  const borda = Math.max(Math.abs(x), Math.abs(z)); // morros nas bordas do mapa
  h += sstep(80, 100, borda) * (9 + fbm(x * 0.05, z * 0.05, 3) * 10);
  for (const m of P.montanhas) { // picos com cristas
    const d = Math.hypot(x - m.x, z - m.z) / m.raio; if (d > 1.6) continue;
    const crista = 0.75 + 0.5 * Math.abs(fbm(x * 0.08 + m.x, z * 0.08, 4) - 0.5) * 2;
    h += m.altura * Math.exp(-d * d * 2.2) * crista;
  }
  for (const p of P.penhascos) { // planaltos de paredão íngreme
    const ang = Math.atan2(z - p.z, x - p.x), rr = p.raio * (0.85 + 0.3 * fbm(Math.cos(ang) * 2 + p.x, Math.sin(ang) * 2, 2));
    h += p.altura * sstep(rr + 1.5, rr - 1.5, Math.hypot(x - p.x, z - p.z)) + (fbm(x * 0.3, z * 0.3, 2) - 0.5) * 0.6 * sstep(rr, rr - 2, Math.hypot(x - p.x, z - p.z));
  }
  return h;
}
function distPolyline(px, pz, pts) {
  let m = Infinity, t = 0;
  for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const d = distSeg(px, pz, ax, az, bx, bz); if (d < m) { m = d; t = i; } }
  return [m, t];
}
// Distância ao rio mais próximo e o rio
export function rioMaisProximo(x, z) {
  let melhor = { d: Infinity, rio: null };
  for (const rio of P.rios) { const [d] = distPolyline(x, z, rio.pontos); if (d < melhor.d) melhor = { d, rio }; }
  return melhor;
}
// Nível da água do rio no ponto (interpolado na amostra mais próxima)
export function nivelRio(x, z, rio) {
  const am = rio._am; if (!am) return relevo(x, z) - 1;
  let bi = 0, bd = Infinity; for (let i = 0; i < am.length; i++) { const d = (am[i].x - x) ** 2 + (am[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  return am[bi].wl;
}
// Fundo e margem a partir do nível da água: leito sempre abaixo, margem sempre um pouco acima
function moldarAgua(h, d, meia, nivel, prof, largMargem) {
  if (d < meia) return Math.min(h, nivel - 0.3 - (prof - 0.3) * (1 - (d / meia) ** 2));
  if (d < meia + largMargem) { const k = sstep(meia + largMargem, meia, d), margem = nivel + 0.12 + (d - meia) * 0.32; return h * (1 - k) + Math.max(margem, Math.min(h, margem + 1.5)) * k; }
  return h;
}
const relevoBase = (x, z) => { let h = relevo(x, z); for (const l of P.lagos) { const d = Math.hypot(x - l.x, z - l.z); if (d < l.raio + 9) h = moldarAgua(h, d, l.raio, l.nivel, 1.8, 9); } return h; };
export function alturaChao(x, z) {
  let h = relevoBase(x, z);
  for (const rio of P.rios) { const [d] = distPolyline(x, z, rio.pontos), meia = rio.largura / 2; if (d < meia + 8) h = moldarAgua(h, d, meia, nivelRio(x, z, rio), rio.profundidade || 1.8, 8); }
  return h;
}
export function alturaEm(x, z) {
  let h = alturaChao(x, z);
  for (const p of P.plataformas) { // pontes e passarelas: retângulo girado
    // inverso da rotação Y do Babylon (mundo -> local da ponte)
    const c = Math.cos(p.ang), s = Math.sin(p.ang), lx = (x - p.x) * c - (z - p.z) * s, lz = (x - p.x) * s + (z - p.z) * c;
    if (Math.abs(lx) <= p.w / 2 && Math.abs(lz) <= p.d / 2) { const k = 1 - Math.abs(lz) / (p.d / 2); h = Math.max(h, p.y + (p.incl || 0) * lz + Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) * (p.arco || 0.6)); }
  }
  return h;
}
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}
export function distCaminho(x, z) {
  let m = Infinity;
  for (const c of P.caminhos) for (let i = 0; i + 3 < c.length; i += 2) m = Math.min(m, distSeg(x, z, c[i], c[i + 1], c[i + 2], c[i + 3]));
  return m;
}
export const naAgua = (x, z, folga = 0) => P.lagos.some(l => Math.hypot(x - l.x, z - l.z) < l.raio + folga) || P.rios.some(r => distPolyline(x, z, r.pontos)[0] < r.largura / 2 + folga);
// Água no ponto: nível da superfície e profundidade (lagos e rios); null se seco
export function aguaEm(x, z) {
  // profundidade medida a partir de onde se pisa (alturaEm inclui pontes): em cima da ponte não há água
  for (const l of P.lagos) if (Math.hypot(x - l.x, z - l.z) < l.raio + 3) { const prof = l.nivel - alturaEm(x, z); if (prof > 0.05) return { nivel: l.nivel, prof }; }
  for (const rio of P.rios) { const [d] = distPolyline(x, z, rio.pontos); if (d < rio.largura / 2 + 1) { const nivel = nivelRio(x, z, rio), prof = nivel - alturaEm(x, z); if (prof > 0.05) return { nivel, prof }; } }
  return null;
}
// Ponto seco mais perto (para quem ficou preso na água): busca em anéis até maxR metros
export function margemProxima(x, z, maxR = 12) {
  const ag = aguaEm(x, z), teto = (ag?.nivel ?? alturaEm(x, z)) + 3.5;
  for (let r = 1; r <= maxR; r += 0.75) for (let i = 0; i < 20; i++) {
    const a = i / 20 * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (Math.abs(px) > 94 || Math.abs(pz) > 94) continue;
    if ((aguaEm(px, pz)?.prof || 0) < 0.4 && alturaEm(px, pz) <= teto) return { x: px, z: pz };
  }
  return null;
}
export const naLavoura = (x, z) => P.lavouras.some(l => Math.abs(x - l.x) < l.w / 2 && Math.abs(z - l.z) < l.d / 2);

export function criarTerreno(cena, tamanho = 200, subdiv = 200) {
  const chao = BABYLON.MeshBuilder.CreateGround('chao', { width: tamanho, height: tamanho, subdivisions: subdiv, updatable: true }, cena);
  const pos = chao.getVerticesData(BABYLON.VertexBuffer.PositionKind);
  for (let i = 0; i < pos.length; i += 3) pos[i + 1] = alturaChao(pos[i], pos[i + 2]);
  chao.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos);
  const norm = []; BABYLON.VertexData.ComputeNormals(pos, chao.getIndices(), norm);
  chao.updateVerticesData(BABYLON.VertexBuffer.NormalKind, norm);
  // mistura
  const larg = P.larguraCaminho || 2.6, sujo = P.terra ?? 0.25;
  const peso = (u, v) => {
    const x = (u - 0.5) * tamanho, z = (v - 0.5) * tamanho, e = 0.8;
    const inc = Math.hypot(alturaEm(x + e, z) - alturaEm(x - e, z), alturaEm(x, z + e) - alturaEm(x, z - e)) / (2 * e);
    const n = fbm(x * 0.05 + 3, z * 0.05 - 2, 4), n2 = fbm(x * 0.2, z * 0.2, 2);
    const cam = 1 - sstep(larg * 0.6, larg * 1.3 + n2, distCaminho(x, z));
    let pedra = sstep(0.45, 0.8, inc) + sstep(0.62, 0.8, n) * 0.5 * (P.rochoso || 0.3);
    let terra = Math.max(cam, sstep(0.58 - sujo * 0.3, 0.75, n * 0.7 + n2 * 0.5) * sujo * 2);
    let areia = 0;
    for (const l of P.lagos) areia = Math.max(areia, sstep(l.raio + 5, l.raio + 1, Math.hypot(x - l.x, z - l.z)));
    for (const rio of P.rios) areia = Math.max(areia, sstep(rio.largura / 2 + 3.5, rio.largura / 2 + 0.5, distPolyline(x, z, rio.pontos)[0]));
    if (naLavoura(x, z)) terra = Math.max(terra, 0.95);
    let grama = Math.max(0.05, 1 - pedra - terra - areia);
    return [grama, terra * (1 - areia), pedra, areia];
  };
  const mat = new BABYLON.MixMaterial('matChao', cena);
  mat.mixTexture1 = texMistura(cena, 256, peso);
  // Texturas fotográficas CC0 (Poly Haven) quando disponíveis; senão, as geradas por código
  const base = DADOS.modelos?._texturas;
  const real = (nome, rep) => { const t = new BABYLON.Texture(base + nome + '.jpg', cena); t.uScale = t.vScale = rep; t.anisotropicFilteringLevel = 8; return t; };
  const grama = () => { const t = P.verdejar === false ? real(P.texGrama || 'leafy_grass', 40) : texVerdejada(cena, base + (P.texGrama || 'leafy_grass') + '.jpg', { forca: P.texGrama ? 0.45 : 0.85 }); t.uScale = t.vScale = 40; return t; };
  const ts = base ? [grama(), real(P.texTerra || 'brown_mud_leaves_01', P.texTerra === 'cobblestone_floor_01' ? 70 : 45), real('rocks_ground_02', 30), real('sand_01', 45)]
    : [texGrama(cena, P.corGrama || [72, 128, 46]), texTerra(cena, P.corTerra), texPedra(cena, P.corPedra), texAreia(cena)].map(t => ((t.uScale = t.vScale = 36), t));
  ts.forEach((t, i) => { mat['diffuseTexture' + (i + 1)] = t; });
  mat.specularColor = new BABYLON.Color3(0.04, 0.04, 0.04);
  mat.diffuseColor = new BABYLON.Color3(...(P.tinta || [1, 1, 1]));
  chao.material = mat; chao.receiveShadows = true;
  chao.metadata = { pesoMistura: peso };
  return chao;
}

// ---------- cenário ----------
function malhaColorida(m, cor, varia = 0.08) {
  const n = m.getTotalVertices(), c = [];
  for (let i = 0; i < n; i++) { const v = 1 - varia + Math.random() * varia * 2; c.push(cor[0] * v, cor[1] * v, cor[2] * v, 1); }
  m.setVerticesData(BABYLON.VertexBuffer.ColorKind, c);
  return m;
}
function arvoreFrondosa(cena, mat, corCopa, rnd) {
  const partes = [];
  const tronco = BABYLON.MeshBuilder.CreateCylinder('p', { height: 3, diameterTop: 0.35, diameterBottom: 0.7, tessellation: 8 }, cena);
  tronco.position.y = 1.5; partes.push(malhaColorida(tronco, [0.4, 0.27, 0.16]));
  const galho = BABYLON.MeshBuilder.CreateCylinder('p', { height: 1.6, diameterTop: 0.12, diameterBottom: 0.25, tessellation: 6 }, cena);
  galho.position.set(0.5, 2.6, 0); galho.rotation.z = -0.8; partes.push(malhaColorida(galho, [0.4, 0.27, 0.16]));
  const cachos = [[0, 4.2, 0, 2.6], [1.1, 3.7, 0.4, 1.8], [-1, 3.8, -0.3, 1.9], [0.2, 3.6, 1.1, 1.7], [-0.3, 5.0, -0.2, 1.7], [0.4, 3.8, -1.0, 1.6]];
  for (const [x, y, z, d] of cachos) {
    const s = BABYLON.MeshBuilder.CreateIcoSphere('p', { radius: d / 2 * (0.9 + rnd() * 0.25), subdivisions: 2, flat: true }, cena);
    s.position.set(x, y, z);
    const k = 0.85 + rnd() * 0.3; partes.push(malhaColorida(s, corCopa.map(c => c * k), 0.12));
  }
  const m = BABYLON.Mesh.MergeMeshes(partes, true); m.material = mat; m.isVisible = false;
  return m;
}
function pinheiro(cena, mat, cor) {
  const partes = [];
  const tronco = BABYLON.MeshBuilder.CreateCylinder('p', { height: 2, diameterTop: 0.25, diameterBottom: 0.5, tessellation: 7 }, cena);
  tronco.position.y = 1; partes.push(malhaColorida(tronco, [0.36, 0.24, 0.15]));
  [[2.9, 1.8, 3.2], [2.2, 3.0, 2.8], [1.5, 4.1, 2.4], [0.8, 5.0, 1.8]].forEach(([d, y, h], i) => {
    const c = BABYLON.MeshBuilder.CreateCylinder('p', { height: h, diameterTop: 0, diameterBottom: d, tessellation: 8 }, cena);
    c.position.y = y + h / 2 - 0.3; partes.push(malhaColorida(c, cor.map(v => v * (0.85 + i * 0.07)), 0.1));
  });
  const m = BABYLON.Mesh.MergeMeshes(partes, true); m.material = mat; m.isVisible = false;
  return m;
}
function rocha(cena, mat, rnd, cor) {
  const r = BABYLON.MeshBuilder.CreateIcoSphere('p', { radius: 1, subdivisions: 2, flat: true }, cena);
  const pos = r.getVerticesData(BABYLON.VertexBuffer.PositionKind);
  const seed = rnd() * 100;
  for (let i = 0; i < pos.length; i += 3) {
    const k = 0.75 + fbm(pos[i] * 1.5 + seed, pos[i + 2] * 1.5 + pos[i + 1], 3) * 0.6;
    pos[i] *= k * 1.2; pos[i + 1] *= k * 0.75; pos[i + 2] *= k;
  }
  r.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos);
  const n = r.getTotalVertices(), c = [];
  for (let i = 0; i < n; i++) { const y = pos[i * 3 + 1], musgo = y > 0.35 ? 1 : 0, v = 0.85 + Math.random() * 0.2;
    c.push((cor[0] * (1 - musgo) + 0.32 * musgo) * v, (cor[1] * (1 - musgo) + 0.45 * musgo) * v, (cor[2] * (1 - musgo) + 0.22 * musgo) * v, 1); }
  r.setVerticesData(BABYLON.VertexBuffer.ColorKind, c);
  const nn = []; BABYLON.VertexData.ComputeNormals(pos, r.getIndices(), nn); r.updateVerticesData(BABYLON.VertexBuffer.NormalKind, nn);
  r.material = mat; r.isVisible = false; // sombreamento suave + textura de rocha (antes era facetado)
  return r;
}

// Árvores (instâncias) e pedras, evitando o centro, portais, caminhos, água e construções. Devolve obstáculos.
export function espalharCenario(cena, sombras, { arvores = 40, pedras = 20, livres = [], escuro = false, seco = false }) {
  const obst = [], rnd = semeado(P.semente * 1000 + 7);
  const livre = (x, z, r) => livres.every(l => Math.hypot(x - l.x, z - l.z) > l.r + r) && distCaminho(x, z) > 3.5 + r && !naAgua(x, z, 3 + r);
  const mat = new BABYLON.StandardMaterial('matCenario', cena); mat.specularColor = new BABYLON.Color3(0.06, 0.06, 0.06);
  mat.diffuseTexture = texPedra(cena); mat.diffuseTexture.uScale = mat.diffuseTexture.vScale = 1.5; mat.diffuseColor = new BABYLON.Color3(1.8, 1.8, 1.75);
  const copa = escuro ? [0.62, 0.8, 0.66] : seco ? [1.25, 1.0, 0.45] : [0.95, 1.08, 0.85];
  const modelosArv = [arvoreNova(cena, rnd, copa), arvoreNova(cena, rnd, copa.map(c => c * 1.12)), pinheiroNovo(cena, rnd, escuro ? [0.55, 0.75, 0.6] : [0.75, 0.95, 0.75])];
  const modelosPed = [rocha(cena, mat, rnd, [0.52, 0.5, 0.47]), rocha(cena, mat, rnd, [0.45, 0.44, 0.42]), rocha(cena, mat, rnd, [0.55, 0.52, 0.48])];
  for (let i = 0, n = 0; n < arvores && i < arvores * 12; i++) {
    const x = (rnd() - 0.5) * 185, z = (rnd() - 0.5) * 185;
    if (!livre(x, z, 2)) continue;
    n++;
    const s = 0.8 + rnd() * 0.6, modelo = modelosArv[Math.floor(rnd() * (seco ? 2 : 3))];
    const ry = rnd() * 6.28;
    for (const parte of [modelo.tronco, modelo.copa]) { const a = parte.createInstance('c'); a.position.set(x, alturaEm(x, z) - 0.1, z); a.scaling.setAll(s); a.rotation.y = ry; a.isPickable = parte === modelo.tronco; sombras.addShadowCaster(a); a.receiveShadows = true; }
    obst.push({ x, z, r: 0.45 * s });
  }
  for (let i = 0, n = 0; n < pedras && i < pedras * 10; i++) {
    const s = 0.5 + rnd() * 1.8, x = (rnd() - 0.5) * 175, z = (rnd() - 0.5) * 175;
    if (!livre(x, z, s)) continue;
    n++;
    const p = modelosPed[Math.floor(rnd() * 3)].createInstance('c');
    p.position.set(x, alturaEm(x, z) - s * 0.15, z); p.scaling.setAll(s); p.rotation.y = rnd() * 6.28;
    p.isPickable = true; sombras.addShadowCaster(p); p.receiveShadows = true;
    obst.push({ x, z, r: s * 0.95 });
  }
  return obst;
}

function semeado(s) { s = Math.floor(Math.abs(s)) % 2147483646 + 1; return () => { s = (s * 16807) % 2147483647; return (s & 0xffff) / 0x10000; }; }
