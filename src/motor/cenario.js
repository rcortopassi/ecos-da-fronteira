// Cenário rico por mapa (dados/mapas.json): rios com correnteza, pontes, cachoeiras, moinho, cercas,
// lavouras, feno, jardins, poço, torre em ruínas, cavernas, fogueiras e tochas (luz que tremula),
// cristais mágicos, círculos de runas, cogumelos luminosos, tendas, barricadas, bandeiras, barris.
import { alturaEm, alturaChao, paramsTerreno, nivelRio, naAgua } from './terreno.js?v=20261203095106';
import { texOndas, texPedra } from './texturas.js?v=20261203095106';
import { alturaSol } from './tempo.js?v=20261203095106';

const V3 = BABYLON.Vector3;
let texBrilho;
const ponto = cena => {
  if (texBrilho && texBrilho.getScene() === cena) return texBrilho;
  const t = new BABYLON.DynamicTexture('brilhoC', 64, cena, false), c = t.getContext(), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); t.hasAlpha = true; t.update(); return (texBrilho = t);
};
function particulas(cena, { n = 60, emissor, caixa = [0.3, 0.1, 0.3], c1, c2, cm = [0, 0, 0, 0], tam = [0.1, 0.3], vida = [0.4, 1], taxa = 40, dir1 = [-0.2, 1, -0.2], dir2 = [0.2, 2, 0.2], forca = [0.5, 1.5], grav = [0, 0, 0], aditivo = true }) {
  const ps = new BABYLON.ParticleSystem('p', n, cena); ps.particleTexture = ponto(cena); ps.emitter = emissor;
  ps.minEmitBox = new V3(-caixa[0], -caixa[1], -caixa[2]); ps.maxEmitBox = new V3(...caixa);
  ps.color1 = new BABYLON.Color4(...c1); ps.color2 = new BABYLON.Color4(...c2); ps.colorDead = new BABYLON.Color4(...cm);
  ps.minSize = tam[0]; ps.maxSize = tam[1]; ps.minLifeTime = vida[0]; ps.maxLifeTime = vida[1]; ps.emitRate = taxa;
  ps.direction1 = new V3(...dir1); ps.direction2 = new V3(...dir2); ps.minEmitPower = forca[0]; ps.maxEmitPower = forca[1]; ps.gravity = new V3(...grav);
  ps.blendMode = aditivo ? BABYLON.ParticleSystem.BLENDMODE_ADD : BABYLON.ParticleSystem.BLENDMODE_STANDARD; ps.start(); return ps;
}
const mat = (cena, c, e, opts = {}) => { const m = new BABYLON.StandardMaterial('mc', cena); m.diffuseColor = new BABYLON.Color3(...c); m.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05); if (e) m.emissiveColor = new BABYLON.Color3(...e); Object.assign(m, opts); return m; };

export function construirCenario(cena, sombras, M) {
  const obst = [], livres = [], atualizacoes = [], fogos = [];
  const P = paramsTerreno();
  const sombra = m => { sombras.addShadowCaster(m); m.receiveShadows = true; m.isPickable = false; return m; };
  const madeira = mat(cena, [0.42, 0.28, 0.16]), madeiraEsc = mat(cena, [0.28, 0.18, 0.1]), pedra = mat(cena, [0.62, 0.6, 0.56]);
  pedra.diffuseTexture = texPedra(cena);
  const caixa = (w, h, d, x, y, z, m, pai) => { const b = BABYLON.MeshBuilder.CreateBox('c', { width: w, height: h, depth: d }, cena); b.position.set(x, y, z); b.material = m; if (pai) b.parent = pai; return sombra(b); };
  const cil = (dt, db, h, x, y, z, m, pai, tess = 10) => { const b = BABYLON.MeshBuilder.CreateCylinder('c', { diameterTop: dt, diameterBottom: db, height: h, tessellation: tess }, cena); b.position.set(x, y, z); b.material = m; if (pai) b.parent = pai; return sombra(b); };
  const no = (x, z, ang = 0) => { const n = new BABYLON.TransformNode('decor', cena); n.position.set(x, alturaEm(x, z), z); n.rotation.y = ang; return n; };

  // ---------- rios: faixa de água que acompanha o leito, com correnteza ----------
  const matRio = mat(cena, [0.1, 0.3, 0.42], [0.03, 0.09, 0.13], { alpha: 0.85, specularPower: 96 });
  matRio.specularColor = new BABYLON.Color3(0.9, 0.9, 0.85);
  const ondas = texOndas(cena); ondas.uScale = 2; ondas.vScale = 30; matRio.bumpTexture = ondas; matRio.bumpTexture.level = 0.7;
  atualizacoes.push(dt => { ondas.vOffset -= dt * 0.25; });
  for (const rio of P.rios) {
    const pts = []; // reamostra a cada 2 m
    for (let i = 0; i + 1 < rio.pontos.length; i++) { const [ax, az] = rio.pontos[i], [bx, bz] = rio.pontos[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2); for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); }
    pts.push(rio.pontos.at(-1));
    const caminho = [[], []], meia = rio.largura / 2 + 0.8;
    pts.forEach(([x, z], i) => {
      const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
      let dx = nx - px, dz = nz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const y = nivelRio(x, z, rio);
      caminho[0].push(new V3(x - dz * meia, y, z + dx * meia)); caminho[1].push(new V3(x + dz * meia, y, z - dx * meia));
    });
    const fita = BABYLON.MeshBuilder.CreateRibbon('rio', { pathArray: caminho, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, cena);
    fita.material = matRio; fita.isPickable = false;
    // espuma e brilho na água
    particulas(cena, { n: 120, emissor: new V3(pts[Math.floor(pts.length / 2)][0], nivelRio(...pts[Math.floor(pts.length / 2)], rio) + 0.05, pts[Math.floor(pts.length / 2)][1]), caixa: [rio.largura / 2, 0, 30], c1: [1, 1, 1, 0.35], c2: [0.8, 0.9, 1, 0.2], tam: [0.08, 0.2], vida: [1, 2], taxa: 50, dir1: [0, 0.05, 0], dir2: [0, 0.1, 0], forca: [0.1, 0.2] });
  }
  // ---------- pontes onde as estradas cruzam rios ----------
  const cruza = (a, b, c, d) => { const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(den) < 1e-9) return null;
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])] : null; };
  for (const cam of P.caminhos) for (let i = 0; i + 3 < cam.length; i += 2) for (const rio of P.rios) for (let k = 0; k + 1 < rio.pontos.length; k++) {
    const pt = cruza([cam[i], cam[i + 1]], [cam[i + 2], cam[i + 3]], rio.pontos[k], rio.pontos[k + 1]); if (!pt) continue;
    const ang = Math.atan2(cam[i + 2] - cam[i], cam[i + 3] - cam[i + 1]), comp = rio.largura + 8, larg = 3.4;
    // cada ponta apoiada no chão da sua margem (antes as duas usavam a mais alta e a ponta baixa virava degrau)
    const yPos = alturaChao(pt[0] + Math.sin(ang) * comp / 2, pt[1] + Math.cos(ang) * comp / 2) + 0.05;
    const yNeg = alturaChao(pt[0] - Math.sin(ang) * comp / 2, pt[1] - Math.cos(ang) * comp / 2) + 0.05;
    const yBase = (yPos + yNeg) / 2, incl = t => (yPos - yNeg) * (t / comp); // altura extra da rampa em relação ao meio
    const arcoP = (t) => { const k2 = 1 - Math.abs(t) / (comp / 2); return Math.sin(Math.min(1, k2 * 1.6) * Math.PI / 2) * 0.9; };
    const ponte = new BABYLON.TransformNode('ponte', cena); ponte.position.set(pt[0], yBase, pt[1]); ponte.rotation.y = ang;
    for (let t = -comp / 2; t <= comp / 2; t += 0.55) caixa(larg, 0.12, 0.5, 0, arcoP(t) + incl(t), t, (Math.round(t * 2) % 2) ? madeira : madeiraEsc, ponte);
    for (const lado of [-1, 1]) for (let t = -comp / 2; t <= comp / 2 + 0.01; t += comp / 6) caixa(0.16, 1.1, 0.16, lado * larg / 2, arcoP(t) + incl(t) + 0.55, t, madeiraEsc, ponte);
    for (const lado of [-1, 1]) { const cr = caixa(0.1, 0.1, Math.hypot(comp, yPos - yNeg), lado * larg / 2, 1.5, 0, madeira, ponte); cr.rotation.x = -Math.atan2(yPos - yNeg, comp); }
    P.plataformas.push({ x: pt[0], z: pt[1], w: larg + 0.5, d: comp + 0.4, ang, y: yBase, arco: 0.9, incl: (yPos - yNeg) / comp });
    // corrimãos seguram: obstáculos ao longo das duas laterais (entra-se só pelas pontas)
    const c0 = Math.cos(ang), s0 = Math.sin(ang);
    for (const lado of [-1, 1]) for (let t = -comp / 2 + 0.4; t <= comp / 2 - 0.4; t += 0.5) {
      const lx = lado * (larg / 2 + 0.15); obst.push({ x: pt[0] + lx * c0 + t * s0, z: pt[1] - lx * s0 + t * c0, r: 0.22 });
    }
    livres.push({ x: pt[0], z: pt[1], r: comp / 2 + 2 });
  }
  // ---------- cachoeiras ----------
  for (const c of M.cachoeiras || []) {
    const topo = new V3(c.x, alturaChao(c.x, c.z) + c.altura, c.z);
    const queda = particulas(cena, { n: 900, emissor: topo, caixa: [c.largura / 2, 0.1, 0.2], c1: [0.85, 0.92, 1, 0.75], c2: [0.7, 0.85, 1, 0.55], cm: [0.8, 0.9, 1, 0], tam: [0.25, 0.6], vida: [0.8, 1.1], taxa: 700, dir1: [0, -1, 0.3], dir2: [0, -1, 0.6], forca: [2, 3], grav: [0, -14, 0], aditivo: false });
    queda.isLocal = false;
    particulas(cena, { n: 200, emissor: new V3(c.x, alturaChao(c.x, c.z + 2) + 0.3, c.z + 2), caixa: [c.largura / 2, 0.2, 1], c1: [1, 1, 1, 0.4], c2: [0.85, 0.9, 1, 0.25], tam: [0.6, 1.4], vida: [1, 2], taxa: 90, dir1: [-0.5, 0.6, -0.5], dir2: [0.5, 1.2, 0.5], forca: [0.5, 1.2], aditivo: false });
  }
  // ---------- moinho de vento ----------
  for (const m of M.moinhos || []) {
    const n = no(m.x, m.z, m.ang || 0);
    cil(3, 4.2, 9, 0, 4.5, 0, pedra, n, 8);
    const teto = cil(0, 4.4, 2.5, 0, 10.2, 0, mat(cena, [0.55, 0.22, 0.16]), n, 8); void teto;
    const eixo = new BABYLON.TransformNode('pas', cena); eixo.parent = n; eixo.position.set(0, 8.4, 2.3);
    for (let i = 0; i < 4; i++) { const pa = caixa(0.9, 7, 0.1, 0, 3.6, 0, mat(cena, [0.85, 0.8, 0.7]), null); const piv = new BABYLON.TransformNode('pa', cena); piv.parent = eixo; piv.rotation.z = i * Math.PI / 2; pa.parent = piv; }
    caixa(1.2, 2, 0.15, 0, 1, 2.1, madeiraEsc, n);
    atualizacoes.push(dt => { eixo.rotation.z += dt * 0.6; });
    obst.push({ x: m.x, z: m.z, r: 2.3 }); livres.push({ x: m.x, z: m.z, r: 6 });
  }
  // ---------- cercas ----------
  for (const c of M.cercas || []) for (let i = 0; i + 1 < c.length; i++) {
    const [ax, az] = c[i], [bx, bz] = c[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 2.2), ang = Math.atan2(bx - ax, bz - az);
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; caixa(0.15, 1.1, 0.15, x, alturaEm(x, z) + 0.55, z, madeiraEsc); }
    for (const h of [0.45, 0.85]) { const mx = (ax + bx) / 2, mz = (az + bz) / 2, t = caixa(0.08, 0.1, l, mx, alturaEm(mx, mz) + h, mz, madeira); t.rotation.y = ang; }
  }
  // ---------- lavouras (trigo dourado) ----------
  for (const l of P.lavouras) {
    const planta = BABYLON.MeshBuilder.CreateCylinder('trigo', { height: 1, diameterTop: 0.18, diameterBottom: 0.04, tessellation: 4 }, cena);
    planta.material = mat(cena, l.cor || [0.85, 0.72, 0.3], [0.12, 0.1, 0.03]); planta.isPickable = false;
    const lista = [];
    for (let x = -l.w / 2 + 0.5; x < l.w / 2; x += 0.8) for (let z = -l.d / 2 + 0.3; z < l.d / 2; z += 0.35) {
      const wx = l.x + x + (Math.random() - 0.5) * 0.2, wz = l.z + z;
      lista.push(BABYLON.Matrix.Compose(new V3(1, 0.7 + Math.random() * 0.5, 1), BABYLON.Quaternion.RotationYawPitchRoll(Math.random() * 6, (Math.random() - 0.5) * 0.2, 0), new V3(wx, alturaEm(wx, wz) + 0.4, wz)));
    }
    const buf = new Float32Array(lista.length * 16); lista.forEach((m, i) => m.copyToArray(buf, i * 16)); planta.thinInstanceSetBuffer('matrix', buf, 16);
    livres.push({ x: l.x, z: l.z, r: Math.max(l.w, l.d) / 2 });
  }
  // ---------- montes de feno, barris, caixotes ----------
  const feno = mat(cena, [0.85, 0.72, 0.38], [0.08, 0.06, 0.02]);
  for (const [x, z] of M.feno || []) { const f = cil(2.2, 2.4, 1.6, x, alturaEm(x, z) + 0.8, z, feno); f.rotation.z = Math.PI / 2; obst.push({ x, z, r: 1.2 }); }
  for (const [x, z] of M.barris || []) { cil(0.75, 0.75, 1, x, alturaEm(x, z) + 0.5, z, madeira); obst.push({ x, z, r: 0.45 }); }
  for (const [x, z] of M.caixotes || []) { const c = caixa(0.9, 0.9, 0.9, x, alturaEm(x, z) + 0.45, z, madeiraEsc); c.rotation.y = Math.random(); obst.push({ x, z, r: 0.55 }); }
  // ---------- jardins: sebes, canteiros de flores, banco ----------
  const sebe = mat(cena, [0.2, 0.42, 0.18]), terraJ = mat(cena, [0.36, 0.25, 0.16]);
  for (const g of M.jardins || []) {
    const n = no(g.x, g.z);
    for (let i = 0; i < 12; i++) { if (i === 0 || i === 6) continue; const a = i / 12 * Math.PI * 2, s = caixa(2.2, 1, 0.8, Math.cos(a) * g.raio, 0.5, Math.sin(a) * g.raio, sebe, n); s.rotation.y = -a + Math.PI / 2; }
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4, cx = Math.cos(a) * g.raio * 0.5, cz = Math.sin(a) * g.raio * 0.5;
      cil(2.4, 2.4, 0.25, cx, 0.12, cz, terraJ, n, 16);
      for (let k = 0; k < 10; k++) { const b = BABYLON.MeshBuilder.CreateSphere('f', { diameter: 0.3, segments: 4 }, cena); b.parent = n; b.position.set(cx + (Math.random() - 0.5) * 1.8, 0.35, cz + (Math.random() - 0.5) * 1.8); b.material = mat(cena, [[1, 0.4, 0.5], [1, 0.85, 0.3], [0.7, 0.5, 1], [1, 1, 1]][k % 4], [0.2, 0.15, 0.15]); b.isPickable = false; }
    }
    caixa(1.8, 0.12, 0.5, 0, 0.5, -g.raio * 0.75, madeira, n); caixa(1.8, 0.5, 0.1, 0, 0.75, -g.raio * 0.75 - 0.22, madeira, n);
    livres.push({ x: g.x, z: g.z, r: g.raio + 1 });
  }
  // ---------- poços ----------
  for (const [x, z] of M.pocos || []) { const n = no(x, z); cil(1.8, 1.9, 0.9, 0, 0.45, 0, pedra, n, 14); cil(1.4, 1.4, 0.05, 0, 0.85, 0, mat(cena, [0.05, 0.1, 0.15], [0.02, 0.05, 0.08]), n, 14);
    for (const lx of [-0.8, 0.8]) caixa(0.15, 2, 0.15, lx, 1.4, 0, madeiraEsc, n); const t = cil(0.25, 0.25, 1.8, 0, 2.3, 0, madeira, n, 6); t.rotation.z = Math.PI / 2; const tel = caixa(2.2, 0.1, 1.4, 0, 2.5, 0, mat(cena, [0.55, 0.22, 0.16]), n); tel.rotation.x = 0;
    obst.push({ x, z, r: 1.1 }); }
  // ---------- torre em ruínas ----------
  for (const t of M.torres || []) {
    const n = no(t.x, t.z); const raio = t.raio || 4;
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, h = i % 4 === 1 ? 1.5 + Math.random() * 2 : 5 + Math.random() * (t.altura || 9);
      const b = caixa(2, h, 0.9, Math.cos(a) * raio, h / 2, Math.sin(a) * raio, pedra, n); b.rotation.y = -a + Math.PI / 2;
      if (i % 4 !== 1 && h > 8) caixa(0.8, 0.8, 0.95, Math.cos(a) * raio, h + 0.4, Math.sin(a) * raio, pedra, n).rotation.y = -a; }
    for (let i = 0; i < 8; i++) { const b = caixa(0.6 + Math.random(), 0.5 + Math.random() * 0.6, 0.6 + Math.random(), (Math.random() - 0.5) * 12, 0.3, (Math.random() - 0.5) * 12, pedra, n); b.rotation.set(Math.random(), Math.random() * 3, Math.random()); }
    for (let i = 0; i < 14; i++) { if (i % 4 === 1) continue; const a = i / 14 * Math.PI * 2; obst.push({ x: t.x + Math.cos(a) * raio, z: t.z + Math.sin(a) * raio, r: 0.9 }); }
    livres.push({ x: t.x, z: t.z, r: raio + 3 });
  }
  // ---------- cavernas: arco de rochas, boca escura, cristais e névoa saindo ----------
  for (const c of M.cavernas || []) {
    const n = no(c.x, c.z, c.ang || 0);
    for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10, r = BABYLON.MeshBuilder.CreateIcoSphere('c', { radius: 1.6 + Math.random() * 0.8, subdivisions: 1, flat: true }, cena);
      r.parent = n; r.position.set(Math.cos(a) * 4, Math.sin(a) * 4.2, 0); r.scaling.set(1, 1.2, 1.4); r.material = pedra; sombra(r); }
    const boca = BABYLON.MeshBuilder.CreateDisc('boca', { radius: 3.4, tessellation: 24, arc: 0.5 }, cena); boca.parent = n; boca.position.set(0, 0, 0.6); boca.rotation.y = Math.PI; boca.material = mat(cena, [0, 0, 0], [0.01, 0.01, 0.02]); boca.isPickable = false;
    const fundo = caixa(9, 7, 6, 0, 2, 3.5, pedra, n); void fundo;
    for (let i = 0; i < 5; i++) { const cr = cil(0, 0.35, 1 + Math.random(), (Math.random() - 0.5) * 4, 0.5, 0.2, mat(cena, [0.4, 0.8, 1], [0.3, 0.7, 1]), n, 5); cr.rotation.z = (Math.random() - 0.5) * 0.6; }
    particulas(cena, { n: 60, emissor: new V3(c.x, alturaEm(c.x, c.z) + 0.6, c.z), caixa: [2.5, 0.2, 0.5], c1: [0.6, 0.65, 0.75, 0.25], c2: [0.4, 0.45, 0.55, 0.15], tam: [1, 2.2], vida: [2, 4], taxa: 12, dir1: [-0.2, 0.2, -0.6], dir2: [0.2, 0.4, -1], forca: [0.2, 0.5], aditivo: false });
    obst.push({ x: c.x - Math.cos(c.ang || 0) * 4, z: c.z + Math.sin(c.ang || 0) * 4, r: 2 }, { x: c.x + Math.cos(c.ang || 0) * 4, z: c.z - Math.sin(c.ang || 0) * 4, r: 2 }, { x: c.x, z: c.z, r: 2.6 });
    livres.push({ x: c.x, z: c.z, r: 8 });
  }
  // ---------- fogueiras e tochas ----------
  const chama = (pos, escala = 1, cor = 'fogo') => {
    const c = cor === 'azul' ? [[0.4, 0.7, 1, 1], [0.2, 0.4, 1, 1]] : cor === 'verde' ? [[0.5, 1, 0.5, 1], [0.1, 0.8, 0.3, 1]] : [[1, 0.75, 0.25, 1], [1, 0.35, 0.05, 1]];
    particulas(cena, { n: 140 * escala, emissor: pos, caixa: [0.25 * escala, 0.05, 0.25 * escala], c1: c[0], c2: c[1], cm: [0.3, 0.05, 0, 0], tam: [0.3 * escala, 0.7 * escala], vida: [0.3, 0.7], taxa: 120 * escala, dir1: [-0.2, 1.5, -0.2], dir2: [0.2, 2.5, 0.2], forca: [0.8, 1.4] });
    particulas(cena, { n: 30, emissor: pos, caixa: [0.2, 0.05, 0.2], c1: [1, 0.8, 0.3, 1], c2: [1, 0.5, 0.1, 1], tam: [0.04, 0.08], vida: [0.8, 1.6], taxa: 12 * escala, dir1: [-0.5, 2, -0.5], dir2: [0.5, 3.5, 0.5], forca: [0.6, 1.2] });
    if (cor === 'fogo') particulas(cena, { n: 40, emissor: pos.add(new V3(0, 1.2 * escala, 0)), caixa: [0.2, 0.1, 0.2], c1: [0.3, 0.3, 0.3, 0.25], c2: [0.2, 0.2, 0.2, 0.15], tam: [0.6, 1.4], vida: [2, 3.5], taxa: 10 * escala, dir1: [-0.2, 1, -0.2], dir2: [0.3, 1.5, 0.3], forca: [0.3, 0.6], aditivo: false });
    fogos.push({ pos, cor });
  };
  for (const f of M.fogueiras || []) {
    const [x, z, cor] = f, n = no(x, z);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, s = BABYLON.MeshBuilder.CreateIcoSphere('c', { radius: 0.22, subdivisions: 1, flat: true }, cena); s.parent = n; s.position.set(Math.cos(a) * 0.75, 0.1, Math.sin(a) * 0.75); s.material = pedra; s.isPickable = false; }
    for (let i = 0; i < 4; i++) { const t = cil(0.16, 0.16, 1.2, 0, 0.18, 0, madeiraEsc, n, 6); t.rotation.set(Math.PI / 2 - 0.35, i * Math.PI / 2, 0); }
    chama(new V3(x, alturaEm(x, z) + 0.3, z), 1, cor);
    obst.push({ x, z, r: 0.8 });
  }
  for (const [x, z, cor] of M.tochas || []) { cil(0.12, 0.16, 2.2, x, alturaEm(x, z) + 1.1, z, madeiraEsc); chama(new V3(x, alturaEm(x, z) + 2.25, z), 0.4, cor); obst.push({ x, z, r: 0.2 }); }
  // tochas ao longo das estradas: acendem ao anoitecer; as 3 mais próximas do jogador iluminam o chão
  const tochasCaminho = [], ferro = mat(cena, [0.12, 0.11, 0.1], null);
  const ocupado = (x, z) => naAgua(x, z, 2.5) || livres.some(l => Math.hypot(x - l.x, z - l.z) < l.r + 1) || obst.some(o => Math.hypot(x - o.x, z - o.z) < (o.r || 0.5) + 1.2)
    || tochasCaminho.some(t => Math.hypot(x - t.pos.x, z - t.pos.z) < 9) || Math.abs(x) > 90 || Math.abs(z) > 90;
  const largC = (paramsTerreno?.().larguraCaminho) || 2.6;
  for (const cam of M.caminhos || []) {
    let resto = 5, lado = 1;
    for (let i = 0; i + 3 < cam.length; i += 2) {
      const ax = cam[i], az = cam[i + 1], L = Math.hypot(cam[i + 2] - ax, cam[i + 3] - az); if (L < 1e-3) continue;
      const ux = (cam[i + 2] - ax) / L, uz = (cam[i + 3] - az) / L; let d = resto;
      for (; d < L; d += 15) {
        lado = -lado; const off = largC / 2 + 1.1, x = ax + ux * d - uz * off * lado, z = az + uz * d + ux * off * lado;
        if (ocupado(x, z)) continue;
        const y = alturaEm(x, z);
        cil(0.1, 0.15, 2.1, x, y + 1.05, z, madeiraEsc); cil(0.34, 0.14, 0.22, x, y + 2.17, z, ferro);
        const pos = new V3(x, y + 2.32, z);
        const ps = [particulas(cena, { n: 60, emissor: pos, caixa: [0.1, 0.03, 0.1], c1: [1, 0.75, 0.25, 1], c2: [1, 0.35, 0.05, 1], cm: [0.3, 0.05, 0, 0], tam: [0.14, 0.32], vida: [0.25, 0.55], taxa: 55, dir1: [-0.1, 1.2, -0.1], dir2: [0.1, 2, 0.1], forca: [0.7, 1.1] }),
          particulas(cena, { n: 10, emissor: pos, caixa: [0.08, 0.03, 0.08], c1: [1, 0.8, 0.3, 1], c2: [1, 0.5, 0.1, 1], tam: [0.03, 0.06], vida: [0.6, 1.2], taxa: 5, dir1: [-0.3, 1.5, -0.3], dir2: [0.3, 2.5, 0.3], forca: [0.5, 1] })];
        ps.forEach(p => p.stop());
        tochasCaminho.push({ pos, ps }); obst.push({ x, z, r: 0.25 });
      }
      resto = d - L;
    }
  }
  const luzesTocha = [0, 1, 2].map(i => { const l = new BABYLON.PointLight('luzTocha' + i, new V3(0, -100, 0), cena); l.range = 14; l.intensity = 0; l.diffuse = new BABYLON.Color3(1, 0.6, 0.28); return l; });
  let acesas = false;
  atualizacoes.push((dt, alvo) => {
    if (!tochasCaminho.length) return;
    const alt = alturaSol(), k = Math.max(0, Math.min(1, (0.1 - alt) / 0.15)); // acende no crepúsculo
    if ((k > 0) !== acesas) { acesas = k > 0; tochasCaminho.forEach(t => t.ps.forEach(p => acesas ? p.start() : p.stop())); }
    if (!alvo) return;
    const perto = acesas ? tochasCaminho.map(t => [V3.Distance(t.pos, alvo), t]).filter(([d]) => d < 32).sort((a, b) => a[0] - b[0]).slice(0, 3) : [];
    const agora = performance.now();
    luzesTocha.forEach((l, i) => {
      const e = perto[i]; if (!e) { l.intensity = 0; return; }
      l.position.copyFrom(e[1].pos); l.position.y -= 0.1;
      l.intensity = k * 2.6 * (0.92 + Math.sin(agora / 63 + i * 2) * 0.06 + Math.sin(agora / 21 + i) * 0.04) * Math.min(1, (32 - e[0]) / 8);
    });
  });
  // materiais aceitam mais luzes (sol, ambiente, fogueira e 3 tochas)
  const maisLuzes = m => { if ('maxSimultaneousLights' in m) m.maxSimultaneousLights = 7; };
  cena.materials.forEach(maisLuzes); cena.onNewMaterialAddedObservable.add(maisLuzes);
  // luz quente que acompanha a fogueira mais próxima do jogador (uma só luz: leve)
  const luz = new BABYLON.PointLight('luzFogo', new V3(0, -100, 0), cena); luz.range = 12; luz.intensity = 0;
  atualizacoes.push((dt, alvo) => {
    if (!alvo || !fogos.length) return;
    let melhor = null, dm = 22; for (const f of fogos) { const d = V3.Distance(f.pos, alvo); if (d < dm) { dm = d; melhor = f; } }
    if (!melhor) { luz.intensity = 0; return; }
    luz.position.copyFrom(melhor.pos).addInPlace(new V3(0, 0.8, 0));
    luz.diffuse = melhor.cor === 'azul' ? new BABYLON.Color3(0.4, 0.6, 1) : melhor.cor === 'verde' ? new BABYLON.Color3(0.4, 1, 0.5) : new BABYLON.Color3(1, 0.6, 0.3);
    luz.intensity = (0.9 + Math.sin(performance.now() / 70) * 0.12 + Math.sin(performance.now() / 23) * 0.08) * (1 - dm / 22) * 1.4;
  });
  // ---------- cristais mágicos ----------
  for (const c of M.cristais || []) {
    const cor = c.cor || [0.4, 0.8, 1], n = no(c.x, c.z), m = mat(cena, cor.map(v => v * 0.6), cor.map(v => v * 0.9), { alpha: 0.92 });
    const grupo = new BABYLON.TransformNode('crist', cena); grupo.parent = n;
    for (let i = 0; i < (c.qtd || 6); i++) { const h = 1 + Math.random() * 2.5, k = BABYLON.MeshBuilder.CreatePolyhedron('k', { type: 1, size: 0.4 }, cena); k.scaling.set(0.6, h, 0.6); k.parent = grupo; k.position.set((Math.random() - 0.5) * 2.2, h * 0.35, (Math.random() - 0.5) * 2.2); k.rotation.set((Math.random() - 0.5) * 0.7, Math.random() * 3, (Math.random() - 0.5) * 0.7); k.material = m; sombra(k); }
    const flutua = BABYLON.MeshBuilder.CreatePolyhedron('k', { type: 1, size: 0.35 }, cena); flutua.parent = n; flutua.material = m; flutua.scaling.y = 2; flutua.isPickable = false;
    particulas(cena, { n: 50, emissor: new V3(c.x, alturaEm(c.x, c.z) + 1, c.z), caixa: [1.5, 1, 1.5], c1: [...cor, 1], c2: [1, 1, 1, 0.8], tam: [0.05, 0.14], vida: [1, 2.5], taxa: 18, dir1: [0, 0.3, 0], dir2: [0, 0.8, 0], forca: [0.2, 0.5] });
    let t = Math.random() * 6; atualizacoes.push(dt => { t += dt; flutua.position.y = 3.6 + Math.sin(t * 1.5) * 0.3; flutua.rotation.y += dt; m.emissiveColor = new BABYLON.Color3(...cor.map(v => v * (0.75 + Math.sin(t * 2) * 0.2))); });
    obst.push({ x: c.x, z: c.z, r: 1.4 });
  }
  // ---------- círculos de runas: pedras eretas e disco luminoso girando ----------
  const texRunas = cor => { const t = new BABYLON.DynamicTexture('runas', 512, cena, true), c = t.getContext(); c.clearRect(0, 0, 512, 512);
    c.strokeStyle = cor; c.lineWidth = 6; c.shadowColor = cor; c.shadowBlur = 18;
    for (const r of [240, 200, 120]) { c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); }
    c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 * 2; c.lineTo(256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200); } c.closePath(); c.stroke();
    c.font = 'bold 34px serif'; c.fillStyle = cor; const runas = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗ';
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; c.save(); c.translate(256 + Math.cos(a) * 220, 256 + Math.sin(a) * 220); c.rotate(a + Math.PI / 2); c.fillText(runas[i], -10, 10); c.restore(); }
    t.hasAlpha = true; t.update(); return t; };
  for (const c of M.circulos || []) {
    const cor = c.cor || '#7fd0ff', disco = BABYLON.MeshBuilder.CreateGround('runa', { width: c.raio * 2, height: c.raio * 2 }, cena);
    disco.position.set(c.x, alturaEm(c.x, c.z) + 0.08, c.z);
    const m = new BABYLON.StandardMaterial('mRuna', cena); m.diffuseTexture = texRunas(cor); m.diffuseTexture.hasAlpha = true; m.useAlphaFromDiffuseTexture = true;
    m.emissiveTexture = m.diffuseTexture; m.emissiveColor = new BABYLON.Color3(1, 1, 1); m.disableLighting = true; m.alpha = 0.9; disco.material = m; disco.isPickable = false;
    atualizacoes.push(dt => { disco.rotation.y += dt * 0.15; m.alpha = 0.7 + Math.sin(performance.now() / 600) * 0.2; });
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, x = c.x + Math.cos(a) * (c.raio + 1.2), z = c.z + Math.sin(a) * (c.raio + 1.2);
      const p = caixa(0.9, 2.6 + Math.random(), 0.5, x, alturaEm(x, z) + 1.3, z, pedra); p.rotation.y = -a; obst.push({ x, z, r: 0.5 }); }
    particulas(cena, { n: 80, emissor: new V3(c.x, alturaEm(c.x, c.z) + 0.2, c.z), caixa: [c.raio * 0.8, 0, c.raio * 0.8], c1: [0.5, 0.8, 1, 1], c2: [0.8, 0.6, 1, 1], tam: [0.05, 0.12], vida: [1.5, 3], taxa: 25, dir1: [0, 1, 0], dir2: [0, 2, 0], forca: [0.3, 0.6] });
    livres.push({ x: c.x, z: c.z, r: c.raio + 2 });
  }
  // ---------- cogumelos luminosos (bosque) ----------
  if (M.cogumelos) {
    const pe = BABYLON.MeshBuilder.CreateCylinder('cog', { height: 0.5, diameterTop: 0.12, diameterBottom: 0.18, tessellation: 6 }, cena); pe.position.y = 0.25;
    const chapeu = BABYLON.MeshBuilder.CreateSphere('cog', { diameter: 0.6, segments: 6, slice: 0.5 }, cena); chapeu.position.y = 0.48;
    const merged = BABYLON.Mesh.MergeMeshes([pe, chapeu], true, true, undefined, true, false);
    merged.material = new BABYLON.MultiMaterial('mmCog', cena);
    merged.material.subMaterials.push(mat(cena, [0.85, 0.82, 0.75], [0.2, 0.2, 0.18]), mat(cena, [0.2, 0.6, 0.9], [0.15, 0.6, 1]));
    merged.isPickable = false;
    const lista = []; for (let i = 0; i < M.cogumelos * 6 && lista.length < M.cogumelos; i++) { const x = (Math.random() - 0.5) * 170, z = (Math.random() - 0.5) * 170; if (naAgua(x, z, 1)) continue;
      for (let k = 0; k < 4; k++) { const xx = x + (Math.random() - 0.5) * 2, zz = z + (Math.random() - 0.5) * 2, s = 0.5 + Math.random() * 1.2; lista.push(BABYLON.Matrix.Compose(new V3(s, s, s), BABYLON.Quaternion.RotationYawPitchRoll(Math.random() * 6, (Math.random() - 0.5) * 0.3, 0), new V3(xx, alturaEm(xx, zz), zz))); } }
    const buf = new Float32Array(lista.length * 16); lista.forEach((m, i) => m.copyToArray(buf, i * 16)); merged.thinInstanceSetBuffer('matrix', buf, 16);
  }
  // ---------- acampamento de guerra: tendas, barricadas, bandeiras ----------
  for (const [x, z, cor] of M.tendas || []) { const t = cil(0, 4.2, 3, x, alturaEm(x, z) + 1.5, z, mat(cena, cor || [0.75, 0.68, 0.5]), null, 6); void t; cil(0.08, 0.08, 3.6, x, alturaEm(x, z) + 1.8, z, madeiraEsc); obst.push({ x, z, r: 2 }); }
  for (const b of M.barricadas || []) for (let i = 0; i + 1 < b.length; i++) {
    const [ax, az] = b[i], [bx, bz] = b[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.9), ang = Math.atan2(bx - ax, bz - az);
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, e = cil(0, 0.3, 2.4, x, alturaEm(x, z) + 0.8, z, madeira, null, 5); e.rotation.x = 0.5; e.rotation.y = ang + Math.PI / 2; obst.push({ x, z, r: 0.4 }); }
  }
  for (const [x, z, fac] of M.bandeiras || []) {
    cil(0.12, 0.14, 6, x, alturaEm(x, z) + 3, z, madeiraEsc);
    const pano = BABYLON.MeshBuilder.CreatePlane('band', { width: 1.8, height: 1.2, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, cena);
    pano.position.set(x + 0.95, alturaEm(x, z) + 5.2, z); pano.material = mat(cena, fac === 'pacto' ? [0.45, 0.25, 0.6] : [0.95, 0.8, 0.3], fac === 'pacto' ? [0.12, 0.05, 0.18] : [0.25, 0.2, 0.05]); pano.isPickable = false;
    let t = Math.random() * 5; atualizacoes.push(dt => { t += dt; pano.rotation.y = Math.sin(t * 2) * 0.25; });
  }
  // ---------- respingos da natação ----------
  const respingo = (pos, forte) => {
    const ps = new BABYLON.ParticleSystem('resp', forte ? 80 : 25, cena); ps.particleTexture = ponto(cena); ps.emitter = pos.clone();
    ps.minEmitBox = new V3(-0.4, 0, -0.4); ps.maxEmitBox = new V3(0.4, 0, 0.4);
    ps.color1 = new BABYLON.Color4(0.9, 0.95, 1, 0.8); ps.color2 = new BABYLON.Color4(0.7, 0.85, 1, 0.6); ps.colorDead = new BABYLON.Color4(1, 1, 1, 0);
    ps.minSize = 0.08; ps.maxSize = forte ? 0.3 : 0.18; ps.minLifeTime = 0.3; ps.maxLifeTime = 0.6; ps.manualEmitCount = forte ? 80 : 25;
    ps.direction1 = new V3(-1, 2, -1); ps.direction2 = new V3(1, 3.5, 1); ps.minEmitPower = 0.8; ps.maxEmitPower = forte ? 2.2 : 1.2; ps.gravity = new V3(0, -9, 0);
    ps.targetStopDuration = 0.7; ps.disposeOnStop = true; ps.start();
    const anel = BABYLON.MeshBuilder.CreateTorus('onda', { diameter: 1, thickness: 0.05, tessellation: 24 }, cena); anel.position.copyFrom(pos); anel.isPickable = false;
    const ma = mat(cena, [1, 1, 1], [0.7, 0.8, 0.9], { alpha: 0.6 }); anel.material = ma; let k = 0;
    const o = cena.onBeforeRenderObservable.add(() => { k += cena.getEngine().getDeltaTime() / 1000; anel.scaling.setAll(1 + k * 4); ma.alpha = 0.6 * (1 - k); if (k > 1) { cena.onBeforeRenderObservable.remove(o); anel.dispose(); ma.dispose(); } });
  };
  return { obst, livres, respingo, atualizar: (dt, alvo) => atualizacoes.forEach(f => f(dt, alvo)) };
}
