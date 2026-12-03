// Pet: Raposa de Brasa. Segue o jogador, morde o alvo que o jogador está atacando e,
// enquanto está fora, o saque é recolhido num raio maior (ela busca).
import { alturaEm } from '../motor/terreno.js?v=20261203101523';

export function criarPet(cena, sombras, j) {
  const no = new BABYLON.TransformNode('pet', cena);
  const m = (c, e) => { const t = new BABYLON.StandardMaterial('matPet', cena); t.diffuseColor = new BABYLON.Color3(...c); t.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1); if (e) t.emissiveColor = new BABYLON.Color3(...e); return t; };
  const laranja = m([0.95, 0.45, 0.12], [0.2, 0.06, 0]), branco = m([0.95, 0.92, 0.88]), escuro = m([0.15, 0.1, 0.08]), brasa = m([1, 0.7, 0.2], [1, 0.45, 0.05]);
  const add = (malha, x, y, z, mt) => { malha.position.set(x, y, z); malha.material = mt; malha.parent = no; malha.isPickable = false; sombras.addShadowCaster(malha); return malha; };
  const corpo = add(BABYLON.MeshBuilder.CreateCapsule('p', { height: 0.75, radius: 0.17 }, cena), 0, 0.38, 0, laranja); corpo.rotation.x = Math.PI / 2;
  add(BABYLON.MeshBuilder.CreateSphere('p', { diameter: 0.3 }, cena), 0, 0.52, 0.36, laranja);
  add(BABYLON.MeshBuilder.CreateCylinder('p', { height: 0.2, diameterTop: 0.03, diameterBottom: 0.13, tessellation: 8 }, cena), 0, 0.48, 0.55, branco).rotation.x = Math.PI / 2;
  for (const x of [-0.08, 0.08]) add(BABYLON.MeshBuilder.CreateCylinder('p', { height: 0.16, diameterTop: 0, diameterBottom: 0.1, tessellation: 4 }, cena), x, 0.7, 0.34, laranja);
  const cauda = add(BABYLON.MeshBuilder.CreateCapsule('p', { height: 0.55, radius: 0.1 }, cena), 0, 0.5, -0.45, laranja); cauda.rotation.x = -0.9;
  add(BABYLON.MeshBuilder.CreateSphere('p', { diameter: 0.14 }, cena), 0, 0.68, -0.66, brasa);
  const patas = [[-0.08, 0.2], [0.08, 0.2], [-0.08, -0.2], [0.08, -0.2]].map(([x, z]) => add(BABYLON.MeshBuilder.CreateCylinder('p', { height: 0.26, diameter: 0.06 }, cena), x, 0.13, z, escuro));
  const fogo = new BABYLON.ParticleSystem('brasa', 40, cena);
  const t = new BABYLON.DynamicTexture('pbr', 16, cena, false); const c = t.getContext(); const g = c.createRadialGradient(8, 8, 0, 8, 8, 8); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 16, 16); t.hasAlpha = true; t.update();
  fogo.particleTexture = t; fogo.emitter = new BABYLON.Vector3(); fogo.color1 = new BABYLON.Color4(1, 0.7, 0.2, 1); fogo.color2 = new BABYLON.Color4(1, 0.3, 0.05, 1); fogo.colorDead = new BABYLON.Color4(1, 0, 0, 0);
  fogo.minSize = 0.04; fogo.maxSize = 0.1; fogo.minLifeTime = 0.3; fogo.maxLifeTime = 0.7; fogo.emitRate = 25; fogo.direction1 = new BABYLON.Vector3(0, 1, 0); fogo.direction2 = new BABYLON.Vector3(0, 1.5, 0);
  fogo.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD; fogo.start();
  no.position.copyFrom(j.pivo.position).addInPlace(new BABYLON.Vector3(1, 0, -1));
  let fase = 0, mordida = 0;
  const obs = cena.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.05, cena.getEngine().getDeltaTime() / 1000);
    mordida = Math.max(0, mordida - dt);
    const alvo = j.alvo && !j.alvo.morto && performance.now() - j.ultimoCombate < 4000 ? j.alvo : null;
    const p = no.position;
    let destino, dist;
    if (alvo) destino = alvo.no.position; else { const a = j.pivo.rotation.y; destino = j.pivo.position.add(new BABYLON.Vector3(Math.sin(a + 2.3) * 1.6, 0, Math.cos(a + 2.3) * 1.6)); }
    const v = destino.subtract(p); v.y = 0; dist = v.length();
    const parar = alvo ? 1.2 + (alvo.raio || 0.5) : 0.4;
    let andou = 0;
    if (dist > parar) { const vel = dist > 12 ? 14 : alvo ? 7 : Math.min(8, 2 + dist * 2); v.normalize(); p.addInPlace(v.scale(vel * dt)); no.rotation.y = Math.atan2(v.x, v.z); andou = vel; }
    else if (alvo && mordida === 0) { mordida = 1.5; no.rotation.y = Math.atan2(v.x, v.z); j.golpearAlvo(alvo, 0.3); }
    if (dist > 40) p.copyFrom(j.pivo.position);
    p.y = alturaEm(p.x, p.z);
    fase += dt * andou * 2.5;
    patas.forEach((q, i) => (q.rotation.x = andou ? Math.sin(fase + (i % 2) * Math.PI) * 0.7 : 0));
    cauda.rotation.z = Math.sin(performance.now() / 250) * 0.3;
    fogo.emitter.copyFrom(p).addInPlace(new BABYLON.Vector3(0, 0.7, 0));
  });
  return { no, destruir() { cena.onBeforeRenderObservable.remove(obs); fogo.dispose(); no.dispose(false, true); } };
}
