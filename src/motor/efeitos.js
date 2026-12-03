// Polimento visual: céu em degradê, faíscas de impacto, rastro do golpe, tremor de câmera,
// aura de arma refinada (+7), retículo de mira no chão.
import { alturaEm } from './terreno.js?v=20261203095404';

let texPonto;
function pontoTex(cena) {
  if (texPonto && !texPonto.isDisposed?.()) return texPonto;
  const t = new BABYLON.DynamicTexture('ponto', 64, cena, false);
  const c = t.getContext(), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); t.hasAlpha = true; t.update();
  return (texPonto = t);
}

export function ceuDegrade(cena, cor) {
  const ceu = BABYLON.MeshBuilder.CreateSphere('ceu', { diameter: 800, segments: 16, sideOrientation: BABYLON.Mesh.BACKSIDE }, cena);
  const pos = ceu.getVerticesData(BABYLON.VertexBuffer.PositionKind), cores = [];
  for (let i = 0; i < pos.length; i += 3) {
    const t = Math.max(0, pos[i + 1] / 400);
    cores.push(cor[0] * (1 - t * 0.5) + 0.25 * (1 - t), cor[1] * (1 - t * 0.35) + 0.15 * (1 - t), cor[2] * (1 - t * 0.15), 1);
  }
  ceu.setVerticesData(BABYLON.VertexBuffer.ColorKind, cores);
  const m = new BABYLON.StandardMaterial('matCeu', cena);
  m.emissiveColor = BABYLON.Color3.White(); m.disableLighting = true; m.fogEnabled = false;
  ceu.material = m; ceu.infiniteDistance = true; ceu.isPickable = false;
  return ceu;
}

export function faisca(cena, pos, forte) {
  const ps = new BABYLON.ParticleSystem('faisca', forte ? 40 : 18, cena);
  ps.particleTexture = pontoTex(cena);
  ps.emitter = pos.add(new BABYLON.Vector3(0, 1.1, 0));
  ps.minEmitBox = ps.maxEmitBox = BABYLON.Vector3.Zero();
  ps.color1 = new BABYLON.Color4(1, 0.9, 0.5, 1); ps.color2 = new BABYLON.Color4(1, forte ? 0.5 : 0.8, 0.2, 1); ps.colorDead = new BABYLON.Color4(1, 0.3, 0, 0);
  ps.minSize = 0.08; ps.maxSize = forte ? 0.3 : 0.18; ps.minLifeTime = 0.15; ps.maxLifeTime = 0.35;
  ps.minEmitPower = 3; ps.maxEmitPower = forte ? 8 : 5; ps.direction1 = new BABYLON.Vector3(-1, 1, -1); ps.direction2 = new BABYLON.Vector3(1, 1.5, 1);
  ps.gravity = new BABYLON.Vector3(0, -12, 0); ps.manualEmitCount = forte ? 40 : 18; ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
  ps.disposeOnStop = true; ps.targetStopDuration = 0.4; ps.start();
}

export function rastroArco(cena, pos, dir, alcance) {
  const d = BABYLON.MeshBuilder.CreateDisc('rastro', { radius: alcance + 0.3, tessellation: 24, arc: 1 / 3 }, cena);
  d.bakeTransformIntoVertices(BABYLON.Matrix.RotationZ(Math.PI / 2 - Math.PI / 3));
  d.rotation.x = Math.PI / 2; d.rotation.y = Math.atan2(dir.x, dir.z);
  d.position.set(pos.x, pos.y + 1.0, pos.z);
  const m = new BABYLON.StandardMaterial('matRastro', cena);
  m.emissiveColor = new BABYLON.Color3(1, 1, 0.9); m.disableLighting = true; m.alpha = 0.35; m.backFaceCulling = false;
  d.material = m; d.isPickable = false;
  let t = 0;
  const obs = cena.onBeforeRenderObservable.add(() => {
    t += cena.getEngine().getDeltaTime() / 1000; m.alpha = 0.35 * (1 - t / 0.18);
    if (t > 0.18) { cena.onBeforeRenderObservable.remove(obs); d.dispose(); m.dispose(); }
  });
}

export function criarTremor(camera) {
  let forca = 0;
  camera.getScene().onBeforeRenderObservable.add(() => {
    if (forca <= 0) return;
    forca = Math.max(0, forca - camera.getScene().getEngine().getDeltaTime() / 1000);
    camera.target.x += (Math.random() - 0.5) * forca; camera.target.y += (Math.random() - 0.5) * forca;
  });
  return f => (forca = Math.max(forca, f));
}

export function criarAura(cena, no) {
  const ps = new BABYLON.ParticleSystem('aura', 60, cena);
  ps.particleTexture = pontoTex(cena); ps.emitter = no;
  ps.minEmitBox = new BABYLON.Vector3(-0.4, 0.2, -0.4); ps.maxEmitBox = new BABYLON.Vector3(0.4, 1.8, 0.4);
  ps.color1 = new BABYLON.Color4(1, 0.8, 0.3, 0.8); ps.color2 = new BABYLON.Color4(0.6, 0.7, 1, 0.7); ps.colorDead = new BABYLON.Color4(1, 1, 1, 0);
  ps.minSize = 0.05; ps.maxSize = 0.14; ps.minLifeTime = 0.5; ps.maxLifeTime = 1.2; ps.emitRate = 30;
  ps.direction1 = new BABYLON.Vector3(0, 0.6, 0); ps.direction2 = new BABYLON.Vector3(0, 1.2, 0); ps.minEmitPower = 0.3; ps.maxEmitPower = 0.8;
  ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
  return { ligar: on => (on ? ps.start() : ps.stop()) };
}

export function criarRetículo(cena, entrada) {
  const r = BABYLON.MeshBuilder.CreateTorus('mira', { diameter: 0.7, thickness: 0.05, tessellation: 24 }, cena);
  const m = new BABYLON.StandardMaterial('matMira', cena);
  m.emissiveColor = new BABYLON.Color3(1, 0.95, 0.7); m.disableLighting = true; m.alpha = 0.7;
  r.material = m; r.isPickable = false;
  cena.onBeforeRenderObservable.add(() => {
    const p = entrada.mira; r.isVisible = !!p;
    if (p) r.position.set(p.x, alturaEm(p.x, p.z) + 0.06, p.z);
  });
}

export function criarPortal(cena, x, z) {
  const y = alturaEm(x, z);
  const anel = BABYLON.MeshBuilder.CreateTorus('portal', { diameter: 3, thickness: 0.25, tessellation: 32 }, cena);
  anel.position.set(x, y + 1.7, z); anel.rotation.x = Math.PI / 2; anel.isPickable = false;
  const m = new BABYLON.StandardMaterial('matPortal', cena); m.emissiveColor = new BABYLON.Color3(0.4, 0.7, 1); m.disableLighting = true;
  anel.material = m;
  const disco = BABYLON.MeshBuilder.CreateDisc('portalDisco', { radius: 1.35, tessellation: 32 }, cena);
  disco.position.copyFrom(anel.position); disco.isPickable = false;
  const md = new BABYLON.StandardMaterial('matPortalD', cena); md.emissiveColor = new BABYLON.Color3(0.3, 0.5, 1); md.alpha = 0.35; md.disableLighting = true; md.backFaceCulling = false;
  disco.material = md;
  const ps = new BABYLON.ParticleSystem('portalP', 80, cena);
  ps.particleTexture = pontoTex(cena); ps.emitter = anel.position.clone();
  ps.minEmitBox = new BABYLON.Vector3(-1.2, -1.2, -0.2); ps.maxEmitBox = new BABYLON.Vector3(1.2, 1.2, 0.2);
  ps.color1 = new BABYLON.Color4(0.5, 0.8, 1, 1); ps.color2 = new BABYLON.Color4(0.8, 0.6, 1, 1); ps.colorDead = new BABYLON.Color4(0, 0, 1, 0);
  ps.minSize = 0.05; ps.maxSize = 0.15; ps.minLifeTime = 0.6; ps.maxLifeTime = 1.2; ps.emitRate = 40;
  ps.direction1 = new BABYLON.Vector3(0, 0.5, 0); ps.direction2 = new BABYLON.Vector3(0, 1, 0); ps.minEmitPower = 0.2; ps.maxEmitPower = 0.5;
  ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD; ps.start();
  let t = 0;
  cena.onBeforeRenderObservable.add(() => { t += 0.03; md.alpha = 0.3 + Math.sin(t) * 0.1; });
  return anel;
}
