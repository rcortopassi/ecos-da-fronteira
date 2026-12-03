// Corcel montável: modelo de primitivas (corpo, pescoço, cabeça, crina, cauda, sela, patas animadas).
// Fica preso ao pivô do jogador; o personagem senta (animação) 0,9 m acima.
// Cavalo de verdade: modelo animado do Quaternius (CC0) com parado, passo e galope; o lobo segue de primitivas.
const contCavalo = new WeakMap();
function carregarCavalo(cena) {
  if (!contCavalo.has(cena)) contCavalo.set(cena, (async () => {
    const r = await fetch('modelos/cavalo.glb?v=20261203095404'); if (!r.ok) throw new Error('cavalo.glb');
    const c = await BABYLON.SceneLoader.LoadAssetContainerAsync('', new Uint8Array(await r.arrayBuffer()), cena, null, '.glb');
    for (const g of [...c.animationGroups]) if (!g.name.includes('|')) { c.animationGroups.splice(c.animationGroups.indexOf(g), 1); g.dispose(); } // cópias repetidas
    return c;
  })().catch(e => { contCavalo.delete(cena); throw e; }));
  return contCavalo.get(cena);
}
export function criarCorcel(cena, sombras, cor = [0.45, 0.3, 0.18], { lobo = false } = {}) {
  if (!lobo) return cavaloAnimado(cena, sombras, cor);
  return corcelPrimitivo(cena, sombras, cor, { lobo });
}
function cavaloAnimado(cena, sombras, cor) {
  const no = new BABYLON.TransformNode('corcel', cena);
  let anims = null, atual = null, vivo = true;
  const tons = { Main: 1, Main_Dark: 0.55, Main_Light: 1.35, Hair: 0.35, Muzzle: 0.7 };
  carregarCavalo(cena).then(c => {
    if (!vivo) return;
    const inst = c.instantiateModelsToScene(n => n, true, { doNotInstantiate: true });
    const raiz = inst.rootNodes[0]; raiz.parent = no;
    const malhas = raiz.getChildMeshes(false);
    for (const m of malhas) {
      m.isPickable = false; m.receiveShadows = true; sombras?.addShadowCaster(m); m.alwaysSelectAsActiveMesh = true;
      const mt = m.material; if (!mt) continue;
      const k = tons[mt.name.replace(/\.\d+$/, '').split(' ')[0]];
      if (k && mt.albedoColor) mt.albedoColor = new BABYLON.Color3(...cor.map(v => Math.min(1, v * k * 1.25)));
      if (mt.metallic !== undefined) { mt.metallic = 0; mt.roughness = 0.75; }
    }
    raiz.scaling.scaleInPlace(ESCALA); // modelo vem com ~4,9 unidades até a cabeça (caixa com esqueleto não é confiável)
    // sela: manta, assento com patilha e cabeçote, abas e estribos; presa ao osso do dorso para acompanhar o galope
    raiz.computeWorldMatrix(true); raiz.getDescendants(false).forEach(d => d.computeWorldMatrix?.(true));
    const osso = raiz.getDescendants(false).find(d => d.name === 'Torso2');
    if (osso) {
      const sela = new BABYLON.TransformNode('sela', cena); sela.parent = no;
      const M = (c, sp = 0.15) => { const t = new BABYLON.StandardMaterial('matSela', cena); t.diffuseColor = new BABYLON.Color3(...c); t.specularColor = new BABYLON.Color3(sp, sp, sp); return t; };
      const couro = M([0.36, 0.2, 0.1], 0.25), manta = M([0.55, 0.12, 0.1], 0.05), metal = M([0.85, 0.72, 0.35], 0.6);
      const peca = (malha, x, y, z, mt) => { malha.parent = sela; malha.position.set(x, y, z); malha.material = mt; malha.isPickable = false; sombras?.addShadowCaster(malha); return malha; };
      const B = (w, h, d, x, y, z, mt) => peca(BABYLON.MeshBuilder.CreateBox('sela', { width: w, height: h, depth: d }, cena), x, y, z, mt);
      B(0.66, 0.04, 0.86, 0, 1.53, -0.05, manta);
      for (const l of [-1, 1]) B(0.03, 0.36, 0.74, l * 0.33, 1.36, -0.05, manta).rotation.z = l * 0.18;
      B(0.44, 0.09, 0.66, 0, 1.59, -0.05, couro);
      const pat = B(0.4, 0.16, 0.08, 0, 1.67, -0.37, couro); pat.rotation.x = -0.35;
      const cab = B(0.2, 0.16, 0.08, 0, 1.66, 0.28, couro); cab.rotation.x = 0.3;
      for (const l of [-1, 1]) {
        B(0.03, 0.3, 0.42, l * 0.36, 1.42, -0.02, couro).rotation.z = l * 0.2;
        B(0.02, 0.46, 0.035, l * 0.37, 1.1, 0.02, couro).rotation.z = l * 0.08;
        const e = peca(BABYLON.MeshBuilder.CreateTorus('sela', { diameter: 0.14, thickness: 0.025, tessellation: 12 }, cena), l * 0.39, 0.86, 0.02, metal); e.rotation.z = Math.PI / 2;
      }
      sela.computeWorldMatrix(true); sela.setParent(osso);
    }
    anims = {}; for (const g of inst.animationGroups) { g.stop(); anims[g.name.replace(/.*\|/, '')] = g; }
    tocar('Idle', 1);
  }).catch(e => console.warn('cavalo', e));
  function tocar(nome, vel) {
    const g = anims?.[nome]; if (!g) return;
    if (atual !== g) { atual?.stop(); g.start(true, vel); atual = g; } else g.speedRatio = vel;
  }
  return {
    no,
    animar(dt, vel) {
      if (!anims) return;
      if (vel < 0.4) tocar('Idle', 1);
      else if (vel < 5) tocar('Walk', Math.max(0.6, vel / 3));
      else tocar('Gallop', Math.min(1.6, Math.max(0.8, vel / 10)));
    },
    destruir() { vivo = false; for (const g of Object.values(anims || {})) g.dispose(); no.dispose(false, true); },
  };
}
const ESCALA = 0.47;
function corcelPrimitivo(cena, sombras, cor, { lobo }) {
  const no = new BABYLON.TransformNode('corcel', cena);
  const m = (c, k = 1) => { const t = new BABYLON.StandardMaterial('matCorcel', cena); t.diffuseColor = new BABYLON.Color3(...c.map(v => v * k)); t.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1); return t; };
  const pelo = m(cor), escuro = m(cor, 0.45), sela = m([0.55, 0.12, 0.1]), metal = m([0.8, 0.7, 0.35]);
  const partes = [], patas = [];
  const add = (malha, x, y, z, mt) => { malha.position.set(x, y, z); malha.material = mt; malha.parent = no; malha.isPickable = false; sombras.addShadowCaster(malha); partes.push(malha); return malha; };
  const corpo = add(BABYLON.MeshBuilder.CreateCapsule('cc', { height: 1.9, radius: 0.42, tessellation: 12 }, cena), 0, 1.15, 0, pelo); corpo.rotation.x = Math.PI / 2;
  const pescoco = add(BABYLON.MeshBuilder.CreateCylinder('cc', { height: 0.9, diameterTop: 0.32, diameterBottom: 0.5, tessellation: 10 }, cena), 0, 1.65, 0.75, pelo); pescoco.rotation.x = 0.6;
  if (lobo) { // lobo de guerra: cabeça com focinho, orelhas altas, juba e olhos acesos
    add(BABYLON.MeshBuilder.CreateSphere('cc', { diameter: 0.55, segments: 10 }, cena), 0, 1.95, 1.05, pelo);
    add(BABYLON.MeshBuilder.CreateCylinder('cc', { height: 0.45, diameterTop: 0.16, diameterBottom: 0.3, tessellation: 8 }, cena), 0, 1.86, 1.38, escuro).rotation.x = Math.PI / 2;
    for (const x of [-0.14, 0.14]) add(BABYLON.MeshBuilder.CreateCylinder('cc', { height: 0.3, diameterTop: 0, diameterBottom: 0.14, tessellation: 4 }, cena), x, 2.3, 0.98, pelo);
    add(BABYLON.MeshBuilder.CreateSphere('cc', { diameter: 0.85, segments: 8 }, cena), 0, 1.6, 0.6, escuro).scaling.set(1, 0.9, 0.7);
    const olho = new BABYLON.StandardMaterial('olhoL', cena); olho.emissiveColor = new BABYLON.Color3(1, 0.3, 0.1); olho.disableLighting = true;
    for (const x of [-0.12, 0.12]) add(BABYLON.MeshBuilder.CreateSphere('cc', { diameter: 0.07 }, cena), x, 2.02, 1.3, olho);
  } else {
    const cabeca = add(BABYLON.MeshBuilder.CreateBox('cc', { width: 0.3, height: 0.32, depth: 0.7 }, cena), 0, 2.0, 1.15, pelo); cabeca.rotation.x = 0.5;
    add(BABYLON.MeshBuilder.CreateBox('cc', { width: 0.08, height: 0.5, depth: 0.7 }, cena), 0, 1.85, 0.62, escuro).rotation.x = 0.6; // crina
    for (const x of [-0.09, 0.09]) add(BABYLON.MeshBuilder.CreateCylinder('cc', { height: 0.18, diameterTop: 0, diameterBottom: 0.08, tessellation: 4 }, cena), x, 2.22, 0.92, pelo);
  }
  const cauda = add(BABYLON.MeshBuilder.CreateCylinder('cc', { height: 0.9, diameterTop: 0.15, diameterBottom: 0.04, tessellation: 6 }, cena), 0, 1.0, -1.05, escuro); cauda.rotation.x = -0.4;
  add(BABYLON.MeshBuilder.CreateBox('cc', { width: 0.9, height: 0.12, depth: 0.7 }, cena), 0, 1.58, -0.05, sela);
  add(BABYLON.MeshBuilder.CreateTorus('cc', { diameter: 0.25, thickness: 0.04 }, cena), 0.42, 1.2, 0, metal).rotation.z = Math.PI / 2;
  for (const [x, z] of [[-0.22, 0.6], [0.22, 0.6], [-0.22, -0.6], [0.22, -0.6]]) {
    const piv = new BABYLON.TransformNode('pata', cena); piv.parent = no; piv.position.set(x, 0.95, z);
    const p = BABYLON.MeshBuilder.CreateCylinder('cc', { height: 0.95, diameterTop: 0.17, diameterBottom: 0.11, tessellation: 8 }, cena);
    p.position.y = -0.47; p.parent = piv; p.material = pelo; p.isPickable = false; sombras.addShadowCaster(p);
    const casco = BABYLON.MeshBuilder.CreateCylinder('cc', { height: 0.12, diameter: 0.15, tessellation: 8 }, cena); casco.position.y = -0.95; casco.parent = piv; casco.material = escuro;
    patas.push(piv);
  }
  let fase = 0;
  return {
    no,
    animar(dt, vel) { fase += dt * vel * 1.6; patas.forEach((p, i) => (p.rotation.x = vel > 0.1 ? Math.sin(fase + [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5][i]) * 0.7 : 0)); corpo.position.y = 1.15 + (vel > 0.1 ? Math.abs(Math.sin(fase)) * 0.06 : 0); },
    destruir() { no.dispose(false, true); },
  };
}
