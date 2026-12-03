// Magias elementais dos magos da guerra: fogo (bola com rastro e explosão), gelo (lança de cristal,
// estilhaços e espinhos no chão) e vento (tornado que empurra). Partículas aditivas, sem arquivos.
import { alturaEm } from './terreno.js?v=20261203101523';

const cacheTex = new WeakMap();
function texPonto(cena) {
  if (cacheTex.has(cena)) return cacheTex.get(cena);
  const t = new BABYLON.DynamicTexture('pontoMagia', 64, cena, false), c = t.getContext(), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.65)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); t.hasAlpha = true; t.update();
  cacheTex.set(cena, t); return t;
}
const C4 = (r, g, b, a = 1) => new BABYLON.Color4(r, g, b, a);
const V3 = (x, y, z) => new BABYLON.Vector3(x, y, z);

function particulas(cena, n, o) {
  const ps = new BABYLON.ParticleSystem('magia', n, cena);
  ps.particleTexture = texPonto(cena); ps.blendMode = o.normal ? BABYLON.ParticleSystem.BLENDMODE_STANDARD : BABYLON.ParticleSystem.BLENDMODE_ADD;
  ps.emitter = o.emissor; ps.minEmitBox = o.caixa?.[0] || V3(0, 0, 0); ps.maxEmitBox = o.caixa?.[1] || V3(0, 0, 0);
  if (o.esfera) ps.createSphereEmitter(o.esfera, 1);
  if (o.cilindro) ps.createCylinderEmitter(o.cilindro[0], o.cilindro[1], 0, 0.3);
  [ps.color1, ps.color2, ps.colorDead] = o.cores;
  [ps.minSize, ps.maxSize] = o.tam; [ps.minLifeTime, ps.maxLifeTime] = o.vida;
  [ps.minEmitPower, ps.maxEmitPower] = o.forca || [0, 0];
  if (o.dir) { ps.direction1 = o.dir[0]; ps.direction2 = o.dir[1]; }
  ps.gravity = o.gravidade || V3(0, 0, 0);
  if (o.giro) { ps.minAngularSpeed = -o.giro; ps.maxAngularSpeed = o.giro; }
  ps.minInitialRotation = 0; ps.maxInitialRotation = Math.PI * 2;
  if (o.rajada) { ps.manualEmitCount = o.rajada; ps.targetStopDuration = o.vida[1] + 0.1; ps.disposeOnStop = true; setTimeout(() => { if (cena.particleSystems.includes(ps)) ps.dispose(); }, (o.vida[1] + 1.5) * 1000); }
  else ps.emitRate = o.taxa;
  ps.start(); return ps;
}
// halo que sempre encara a câmera
function halo(cena, pai, tam, cor) {
  const p = BABYLON.MeshBuilder.CreatePlane('halo', { size: tam }, cena), m = new BABYLON.StandardMaterial('halo', cena);
  m.emissiveColor = new BABYLON.Color3(...cor); m.diffuseTexture = texPonto(cena); m.opacityTexture = texPonto(cena);
  m.disableLighting = true; m.alphaMode = BABYLON.Engine.ALPHA_ADD; m.backFaceCulling = false;
  p.material = m; p.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL; p.parent = pai; p.isPickable = false;
  return p;
}
function matBrilho(cena, cor, alfa = 1) {
  const m = new BABYLON.StandardMaterial('brilho', cena); m.emissiveColor = new BABYLON.Color3(...cor); m.disableLighting = true;
  m.alpha = alfa; if (alfa < 1) m.alphaMode = BABYLON.Engine.ALPHA_ADD; m.backFaceCulling = false; return m;
}
// anima por 'dur' segundos chamando passo(t de 0 a 1); ao fim, fim()
function animar(cena, dur, passo, fim) {
  let t = 0;
  const obs = cena.onBeforeRenderObservable.add(() => {
    t += Math.min(0.05, cena.getEngine().getDeltaTime() / 1000);
    const k = Math.min(1, t / dur); passo(k);
    if (k >= 1) { cena.onBeforeRenderObservable.remove(obs); fim?.(); }
  });
}
// anel que se expande no chão
function onda(cena, pos, raio, cor, dur = 0.45, alfa = 0.8) {
  const a = BABYLON.MeshBuilder.CreateTorus('onda', { diameter: 1, thickness: 0.08, tessellation: 40 }, cena);
  a.position.set(pos.x, alturaEm(pos.x, pos.z) + 0.15, pos.z); a.material = matBrilho(cena, cor, alfa); a.isPickable = false;
  animar(cena, dur, k => { a.scaling.setAll(0.4 + k * raio * 2); a.material.alpha = alfa * (1 - k); }, () => { a.material.dispose(); a.dispose(); });
}

export const CORES = { fogo: [1, 0.45, 0.1], gelo: [0.45, 0.8, 1], vento: [0.6, 1, 0.75] };

// Brilho nas mãos e runas em volta do mago enquanto conjura
export function conjurar(cena, no, elemento, dur) {
  const cor = CORES[elemento], e = new BABYLON.TransformNode('conj', cena); e.parent = no; e.position.set(0, 1.35, 0.45);
  const h = halo(cena, e, 0.5, cor);
  const ps = particulas(cena, 120, { emissor: e, esfera: 0.6, taxa: 90, tam: [0.05, 0.16], vida: [0.25, 0.5], forca: [-1.4, -0.8],
    cores: [C4(...cor, 1), C4(1, 1, 1, 0.9), C4(...cor, 0)] });
  const circ = BABYLON.MeshBuilder.CreateTorus('runa', { diameter: 1.8, thickness: 0.04, tessellation: 48 }, cena);
  circ.parent = no; circ.position.y = 0.08; circ.material = matBrilho(cena, cor, 0.7); circ.isPickable = false;
  animar(cena, dur, k => { h.scaling.setAll(0.6 + k * 1.4); circ.rotation.y += 0.05; circ.scaling.setAll(0.5 + k * 0.6); },
    () => { ps.stop(); setTimeout(() => ps.dispose(), 600); h.material.dispose(); h.dispose(); circ.material.dispose(); circ.dispose(); e.dispose(); });
}

// o: { elemento, origem, dir, alcance, vel, alvos: () => [...], aoAtingir(ent, pos), aoFim(pos) }
export function lancarMagia(cena, o) {
  const el = o.elemento, raiz = new BABYLON.TransformNode('magia', cena); raiz.position.copyFrom(o.origem);
  const giro = new BABYLON.TransformNode('magiaGiro', cena); giro.parent = raiz;
  const extras = [], pss = [];
  let raio = 0.55, vel = o.vel || 16;
  if (el === 'fogo') {
    const nucleo = BABYLON.MeshBuilder.CreateSphere('fogo', { diameter: 0.38, segments: 10 }, cena); nucleo.parent = giro; nucleo.material = matBrilho(cena, [1, 0.75, 0.3]); extras.push(nucleo);
    extras.push(halo(cena, raiz, 1.6, [1, 0.45, 0.08]));
    pss.push(particulas(cena, 300, { emissor: raiz, esfera: 0.2, taxa: 220, tam: [0.25, 0.65], vida: [0.2, 0.45], forca: [0.2, 0.8], giro: 3,
      cores: [C4(1, 0.85, 0.35, 1), C4(1, 0.35, 0.05, 1), C4(0.25, 0.05, 0, 0)], gravidade: V3(0, 3, 0) }));
    pss.push(particulas(cena, 80, { emissor: raiz, esfera: 0.2, taxa: 35, tam: [0.4, 0.9], vida: [0.6, 1.1], normal: true, gravidade: V3(0, 1.5, 0),
      cores: [C4(0.2, 0.18, 0.16, 0.45), C4(0.1, 0.1, 0.1, 0.35), C4(0.05, 0.05, 0.05, 0)] }));
  } else if (el === 'gelo') {
    vel = (o.vel || 16) * 1.25; raio = 0.5;
    const cristal = BABYLON.MeshBuilder.CreatePolyhedron('gelo', { type: 1, size: 0.2 }, cena); cristal.scaling.set(1, 1, 3.2);
    cristal.parent = giro; const mc = matBrilho(cena, [0.55, 0.88, 1]); mc.alpha = 0.92; cristal.material = mc; extras.push(cristal);
    for (const a of [0, 2.1, 4.2]) { const c = BABYLON.MeshBuilder.CreatePolyhedron('gelo2', { type: 1, size: 0.09 }, cena); c.scaling.set(1, 1, 2.4); c.parent = giro; c.position.set(Math.cos(a) * 0.18, Math.sin(a) * 0.18, -0.25); c.material = mc; extras.push(c); }
    extras.push(halo(cena, raiz, 1.1, [0.35, 0.7, 1]));
    pss.push(particulas(cena, 200, { emissor: raiz, esfera: 0.18, taxa: 140, tam: [0.05, 0.17], vida: [0.4, 0.85], forca: [0.1, 0.5], gravidade: V3(0, -2.5, 0),
      cores: [C4(0.9, 0.97, 1, 1), C4(0.5, 0.85, 1, 1), C4(0.4, 0.7, 1, 0)] }));
  } else { // vento
    vel = (o.vel || 16) * 0.8; raio = 0.95;
    raiz.position.y -= 1.1; // o tornado corre rente ao chão
    const mv = matBrilho(cena, [0.7, 1, 0.82], 0.42);
    [[0.55, 0.25], [0.85, 0.7], [1.2, 1.15], [1.55, 1.6]].forEach(([d, y], i) => { const t = BABYLON.MeshBuilder.CreateTorus('vento', { diameter: d, thickness: 0.06 + i * 0.015, tessellation: 28 }, cena); t.parent = giro; t.position.set(Math.sin(i) * 0.08, y, Math.cos(i) * 0.08); t.rotation.x = 0.15 * (i % 2 ? 1 : -1); t.material = mv; extras.push(t); });
    pss.push(particulas(cena, 260, { emissor: raiz, cilindro: [0.55, 1.6], taxa: 170, tam: [0.06, 0.2], vida: [0.3, 0.6], forca: [1.5, 3], giro: 6,
      dir: [V3(-1, 2, -1), V3(1, 3, 1)], cores: [C4(0.85, 1, 0.9, 0.9), C4(0.55, 0.95, 0.65, 0.7), C4(0.6, 0.9, 0.7, 0)] }));
    pss.push(particulas(cena, 60, { emissor: raiz, caixa: [V3(-0.6, 0, -0.6), V3(0.6, 0.2, 0.6)], taxa: 30, tam: [0.3, 0.7], vida: [0.5, 0.9], normal: true, forca: [0.5, 1.2],
      dir: [V3(-1, 0.3, -1), V3(1, 0.6, 1)], cores: [C4(0.6, 0.55, 0.45, 0.35), C4(0.5, 0.45, 0.35, 0.25), C4(0.5, 0.45, 0.35, 0)] }));
  }
  raiz.rotation.y = Math.atan2(o.dir.x, o.dir.z);
  let percorrido = 0, acabou = false;
  const fim = pos => {
    acabou = true; cena.onBeforeRenderObservable.remove(obs);
    for (const ps of pss) { ps.stop(); setTimeout(() => ps.dispose(), 1200); }
    for (const x of extras) { x.material?.dispose?.(); x.dispose(); }
    setTimeout(() => raiz.dispose(), 1300);
    impacto(cena, el, pos, o.dir);
  };
  const obs = cena.onBeforeRenderObservable.add(() => {
    if (acabou) return;
    const dt = Math.min(0.05, cena.getEngine().getDeltaTime() / 1000), passo = vel * dt;
    raiz.position.addInPlace(o.dir.scale(passo)); percorrido += passo;
    if (el === 'fogo') giro.rotation.z += dt * 6;
    else if (el === 'gelo') giro.rotation.z += dt * 9;
    else { giro.rotation.y += dt * 14; raiz.position.y = alturaEm(raiz.position.x, raiz.position.z) + 0.05; }
    const yRef = el === 'vento' ? raiz.position.y + 1.1 : raiz.position.y;
    for (const e of o.alvos()) {
      if (e.morto || e.invulneravel) continue;
      const ep = e.no.position;
      if (Math.hypot(ep.x - raiz.position.x, ep.z - raiz.position.z) < (e.raio || 0.5) + raio && Math.abs(ep.y + 1 - yRef) < 1.7) {
        const pos = raiz.position.clone(); fim(pos); o.aoAtingir?.(e, pos); return;
      }
    }
    if (percorrido >= o.alcance) { const pos = raiz.position.clone(); fim(pos); o.aoFim?.(pos); }
  });
}

export function impacto(cena, el, pos, dir) {
  const e = new BABYLON.TransformNode('imp', cena); e.position.copyFrom(pos);
  const chao = alturaEm(pos.x, pos.z);
  if (el === 'fogo') {
    particulas(cena, 160, { emissor: e, esfera: 0.3, rajada: 160, tam: [0.35, 1.0], vida: [0.25, 0.6], forca: [3, 8], giro: 4, gravidade: V3(0, 4, 0),
      cores: [C4(1, 0.9, 0.45, 1), C4(1, 0.4, 0.05, 1), C4(0.3, 0.05, 0, 0)] });
    particulas(cena, 60, { emissor: e, esfera: 0.4, rajada: 50, tam: [0.6, 1.4], vida: [0.8, 1.5], forca: [1, 3], normal: true, gravidade: V3(0, 2, 0),
      cores: [C4(0.22, 0.2, 0.18, 0.5), C4(0.12, 0.12, 0.12, 0.4), C4(0.05, 0.05, 0.05, 0)] });
    particulas(cena, 50, { emissor: e, esfera: 0.2, rajada: 40, tam: [0.05, 0.12], vida: [0.5, 1], forca: [5, 10], gravidade: V3(0, -12, 0),
      cores: [C4(1, 0.9, 0.5, 1), C4(1, 0.6, 0.2, 1), C4(1, 0.3, 0, 0)] });
    const bola = BABYLON.MeshBuilder.CreateSphere('expl', { diameter: 1, segments: 12 }, cena); bola.position.copyFrom(pos); bola.material = matBrilho(cena, [1, 0.6, 0.15], 0.85); bola.isPickable = false;
    animar(cena, 0.3, k => { bola.scaling.setAll(0.5 + k * 3.2); bola.material.alpha = 0.85 * (1 - k); }, () => { bola.material.dispose(); bola.dispose(); });
    onda(cena, pos, 2.4, [1, 0.5, 0.1]);
  } else if (el === 'gelo') {
    particulas(cena, 90, { emissor: e, esfera: 0.25, rajada: 80, tam: [0.07, 0.22], vida: [0.4, 0.9], forca: [3, 7], giro: 8, gravidade: V3(0, -11, 0),
      cores: [C4(0.95, 1, 1, 1), C4(0.5, 0.85, 1, 1), C4(0.4, 0.7, 1, 0)] });
    particulas(cena, 40, { emissor: e, esfera: 0.4, rajada: 35, tam: [0.5, 1.1], vida: [0.6, 1.2], forca: [0.3, 1], gravidade: V3(0, -0.5, 0),
      cores: [C4(0.8, 0.92, 1, 0.5), C4(0.7, 0.85, 1, 0.4), C4(0.7, 0.85, 1, 0)] });
    // espinhos de gelo brotam do chão e derretem
    const mc = matBrilho(cena, [0.6, 0.88, 1]); mc.alpha = 0.85; const espinhos = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + Math.random() * 0.4, d = 0.5 + Math.random() * 0.6, h = 0.7 + Math.random() * 0.8;
      const c = BABYLON.MeshBuilder.CreateCylinder('espinho', { height: h, diameterTop: 0, diameterBottom: 0.22 + Math.random() * 0.12, tessellation: 5 }, cena);
      c.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, h / 2, 0));
      c.position.set(pos.x + Math.cos(a) * d, chao, pos.z + Math.sin(a) * d); c.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      c.material = mc; c.isPickable = false; c.scaling.y = 0.01; espinhos.push(c);
    }
    const disco = BABYLON.MeshBuilder.CreateDisc('geada', { radius: 1.6, tessellation: 32 }, cena); disco.rotation.x = Math.PI / 2; disco.position.set(pos.x, chao + 0.06, pos.z);
    disco.material = matBrilho(cena, [0.55, 0.8, 1], 0.5); disco.isPickable = false;
    animar(cena, 1.4, k => {
      const s = k < 0.1 ? k / 0.1 : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      espinhos.forEach(c => (c.scaling.y = Math.max(0.01, s))); disco.material.alpha = 0.5 * (1 - k);
    }, () => { espinhos.forEach(c => c.dispose()); mc.dispose(); disco.material.dispose(); disco.dispose(); });
    onda(cena, pos, 1.8, [0.5, 0.85, 1]);
  } else {
    particulas(cena, 120, { emissor: e, cilindro: [0.4, 1.2], rajada: 110, tam: [0.08, 0.25], vida: [0.3, 0.7], forca: [5, 10], giro: 8,
      dir: [V3(-1, 0.4, -1), V3(1, 1.2, 1)], cores: [C4(0.9, 1, 0.92, 0.9), C4(0.55, 0.95, 0.7, 0.7), C4(0.6, 0.9, 0.7, 0)] });
    particulas(cena, 60, { emissor: e, caixa: [V3(-0.4, 0, -0.4), V3(0.4, 0.2, 0.4)], rajada: 50, tam: [0.5, 1.2], vida: [0.6, 1.1], forca: [3, 6], normal: true,
      dir: [V3(-1, 0.1, -1), V3(1, 0.4, 1)], cores: [C4(0.6, 0.55, 0.45, 0.4), C4(0.5, 0.45, 0.38, 0.3), C4(0.5, 0.45, 0.35, 0)] });
    onda(cena, pos, 2.8, [0.7, 1, 0.8], 0.5, 0.6); onda(cena, pos, 1.8, [0.9, 1, 0.9], 0.35, 0.5);
  }
  setTimeout(() => e.dispose(), 2500);
}
