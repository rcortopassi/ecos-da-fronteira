// Árvores mais realistas sem baixar modelos: tronco com casca texturizada e copa feita de "cartões" de
// folhas recortadas (alpha), com normais apontando para fora da copa (luz macia) e vento no vertex shader.
const cache = new WeakMap();
const porCena = cena => { if (!cache.has(cena)) cache.set(cena, {}); return cache.get(cena); };

function texFolhas(cena, tipo) {
  const C = porCena(cena), k = 'folhas_' + tipo; if (C[k]) return C[k];
  const t = new BABYLON.DynamicTexture(k, { width: 512, height: 512 }, cena, true), g = t.getContext();
  g.clearRect(0, 0, 512, 512);
  const r = Math.random;
  if (tipo === 'agulha') { // ramo de pinheiro: eixo e agulhas
    for (let b = 0; b < 5; b++) {
      const x0 = 40 + b * 95, inc = (r() - 0.5) * 0.25;
      g.strokeStyle = 'rgba(70,50,30,1)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, 500); g.lineTo(x0 + inc * 480, 20); g.stroke();
      for (let i = 0; i < 160; i++) {
        const y = 20 + r() * 470, x = x0 + inc * (500 - y), lado = r() < 0.5 ? -1 : 1, L = 18 + r() * 26 * (y / 500 + 0.4);
        const v = 70 + r() * 60; g.strokeStyle = `rgba(${v * 0.35 | 0},${v | 0},${v * 0.45 | 0},1)`; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + lado * L, y - L * 0.55); g.stroke();
      }
    }
  } else { // folhas largas em cachos
    g.strokeStyle = 'rgba(80,55,30,1)'; g.lineWidth = 6;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(256, 512); g.quadraticCurveTo(256 + (r() - 0.5) * 300, 300, r() * 512, r() * 220); g.stroke(); }
    for (let i = 0; i < 520; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 230, x = 256 + Math.cos(a) * d, y = 240 + Math.sin(a) * d * 0.95;
      const v = 0.55 + r() * 0.55, s = 9 + r() * 11;
      g.save(); g.translate(x, y); g.rotate(r() * Math.PI * 2);
      g.fillStyle = `rgb(${(60 * v) | 0},${(125 * v) | 0},${(45 * v) | 0})`;
      g.beginPath(); g.ellipse(0, 0, s, s * 0.48, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = `rgba(${(30 * v) | 0},${(70 * v) | 0},${(25 * v) | 0},0.9)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke();
      g.restore();
    }
  }
  t.update(); t.hasAlpha = true; t.wrapU = t.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
  return (C[k] = t);
}

function texCasca(cena) {
  const C = porCena(cena); if (C.casca) return C.casca;
  const t = new BABYLON.DynamicTexture('casca', { width: 256, height: 512 }, cena, true), g = t.getContext();
  g.fillStyle = '#5a4030'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 256, w = 2 + Math.random() * 6, v = Math.random();
    g.fillStyle = v < 0.5 ? `rgba(30,20,12,${0.25 + v * 0.5})` : `rgba(140,110,80,${(v - 0.5) * 0.5})`;
    g.fillRect(x, Math.random() * 512, w, 40 + Math.random() * 220);
  }
  t.update(); t.wrapU = t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
  return (C.casca = t);
}

// Material com balanço de vento (folhas e grama). Usa CustomMaterial se existir; senão Standard parado.
export function materialVento(cena, nome, forca = 0.12) {
  let m;
  if (BABYLON.CustomMaterial) {
    m = new BABYLON.CustomMaterial(nome, cena);
    m.AddUniform('tempoVento', 'float');
    m.Vertex_After_WorldPosComputed(`worldPos.x += sin(tempoVento * 1.6 + worldPos.x * 0.21 + worldPos.z * 0.17) * ${forca.toFixed(3)} * max(position.y, 0.0);
      worldPos.z += cos(tempoVento * 1.3 + worldPos.x * 0.13) * ${(forca * 0.6).toFixed(3)} * max(position.y, 0.0);`);
    const t0 = performance.now();
    m.onBindObservable.add(() => m.getEffect()?.setFloat('tempoVento', (performance.now() - t0) / 1000));
  } else m = new BABYLON.StandardMaterial(nome, cena);
  return m;
}

function matFolhas(cena, tipo, cor) {
  const m = materialVento(cena, 'folhas', tipo === 'agulha' ? 0.025 : 0.04);
  m.diffuseTexture = texFolhas(cena, tipo); m.useAlphaFromDiffuseTexture = true;
  m.transparencyMode = BABYLON.Material.MATERIAL_ALPHATEST; m.alphaCutOff = 0.45; m.backFaceCulling = false;
  m.diffuseColor = new BABYLON.Color3(...cor); m.specularColor = new BABYLON.Color3(0.08, 0.1, 0.05); m.specularPower = 12;
  m.emissiveColor = new BABYLON.Color3(cor[0] * 0.12, cor[1] * 0.14, cor[2] * 0.1);
  return m;
}
function matTronco(cena) {
  const C = porCena(cena); if (C.matTronco) return C.matTronco;
  const m = new BABYLON.StandardMaterial('tronco', cena); m.diffuseTexture = texCasca(cena);
  m.diffuseTexture.uScale = 2; m.specularColor = new BABYLON.Color3(0.03, 0.03, 0.03);
  return (C.matTronco = m);
}

// cartões: lista de [centro, tamanho, normal da luz]; cada cartão é um quadrado orientado ao acaso
function malhaCartoes(cena, cartoes) {
  const pos = [], nor = [], uv = [], ind = [];
  const V = BABYLON.Vector3;
  for (const { c, s, n, dir } of cartoes) {
    const ax = dir || new V(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).normalize();
    let up = V.Cross(ax, new V(0, 1, 0)); if (up.lengthSquared() < 0.01) up = new V(1, 0, 0); up.normalize();
    const b = V.Cross(ax, up).normalize(), base = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const p = c.add(up.scale((u - 0.5) * s)).add(b.scale((v - 0.5) * s));
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, v);
    }
    ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const m = new BABYLON.Mesh('copa', cena), vd = new BABYLON.VertexData();
  vd.positions = pos; vd.normals = nor; vd.uvs = uv; vd.indices = ind; vd.applyToMesh(m);
  return m;
}

export function arvoreFrondosa(cena, rnd, corCopa) {
  const V = BABYLON.Vector3, alt = 3 + rnd() * 0.8;
  const tronco = BABYLON.MeshBuilder.CreateCylinder('tronco', { height: alt, diameterTop: 0.3, diameterBottom: 0.62, tessellation: 10 }, cena);
  tronco.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, alt / 2, 0));
  const galhos = [];
  for (let i = 0; i < 3; i++) { const g = BABYLON.MeshBuilder.CreateCylinder('g', { height: 1.8, diameterTop: 0.08, diameterBottom: 0.2, tessellation: 6 }, cena); const a = i * 2.1 + rnd(); g.rotation.set(0, a, 0.75); g.position.set(Math.cos(a) * 0.45, alt - 0.5 + i * 0.25, -Math.sin(a) * 0.45); g.bakeCurrentTransformIntoVertices(); galhos.push(g); }
  const t = BABYLON.Mesh.MergeMeshes([tronco, ...galhos], true); t.material = matTronco(cena); t.isVisible = false;
  const centro = new V(0, alt + 1.3, 0), cartoes = [];
  const blobs = [[0, 1.1, 0, 1.9], [1.2, 0.3, 0.3, 1.35], [-1.1, 0.4, -0.3, 1.4], [0.2, 0.2, 1.2, 1.3], [-0.2, 0.1, -1.2, 1.3], [0, 2.0, 0, 1.2]];
  for (const [bx, by, bz, br] of blobs) for (let i = 0; i < 16; i++) {
    const d = new V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().scale(br * (0.45 + rnd() * 0.6));
    const c = new V(bx, alt + by, bz).add(d), n = c.subtract(centro).normalize().add(new V(0, 0.5, 0)).normalize();
    cartoes.push({ c, s: 1.5 + rnd() * 0.8, n });
  }
  const copa = malhaCartoes(cena, cartoes); copa.material = matFolhas(cena, 'larga', corCopa); copa.isVisible = false;
  return { tronco: t, copa };
}

export function pinheiro(cena, rnd, cor) {
  const V = BABYLON.Vector3, alt = 6 + rnd() * 1.5;
  const t = BABYLON.MeshBuilder.CreateCylinder('tronco', { height: alt, diameterTop: 0.08, diameterBottom: 0.5, tessellation: 9 }, cena);
  t.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, alt / 2, 0)); t.material = matTronco(cena); t.isVisible = false;
  const cartoes = [], niveis = 9;
  for (let k = 0; k < niveis; k++) {
    const y = 1.3 + k * (alt - 1.6) / niveis, raio = 2.3 * (1 - k / niveis) + 0.35, n = 9 - Math.floor(k / 3);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rnd() * 0.5 + k, dirH = new V(Math.cos(a), -0.35, Math.sin(a)).normalize();
      const c = new V(0, y, 0).add(dirH.scale(raio * 0.55)), nor = new V(Math.cos(a), 0.7, Math.sin(a)).normalize();
      // cartão deitado ao longo do galho (normal quase vertical), caído para fora
      const lado = new V(-Math.sin(a), 0, Math.cos(a));
      cartoes.push({ c, s: raio * 1.15, n: nor, dir: V.Cross(dirH, lado).normalize() });
    }
  }
  const copa = malhaCartoes(cena, cartoes); copa.material = matFolhas(cena, 'agulha', cor); copa.isVisible = false;
  return { tronco: t, copa };
}
