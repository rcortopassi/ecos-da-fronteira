// Montarias animadas do Sketchfab (ver CREDITOS.md): cavalo realista com sela, parado, passo, galope e nado
// ("Horse", Henry S, CC-BY) e lobo com corrida ("Wolf with Animations", dennish2010, CC-BY-NC-SA).
// O modelo é escalado pela altura medida e fica preso ao pivô do jogador; 'assento' é a altura do quadril do cavaleiro.
const MODELOS = {
  cavalo: { arquivo: 'modelos/cavalo.glb?v=20261203104413', altura: 2.3, assento: 1.9, osso: /Spine_01/, parado: /1 Ilde$/, andar: /\|Walk$/, correr: /\|Gallop$/, nadar: /\|Swim$/, girar: 0 },
  lobo: { arquivo: 'modelos/lobo.glb?v=20261203104413', altura: 1.55, assento: 1.4, recuo: -0.25, porOssos: true, osso: /Bauch_001/, girar: -Math.PI / 2, parado: /Idle$/, andar: /walk$/i, correr: /Run$/ },
};
const conts = new WeakMap();
function carregar(cena, tipo) {
  if (!conts.has(cena)) conts.set(cena, {});
  const C = conts.get(cena);
  if (!C[tipo]) C[tipo] = (async () => {
    const r = await fetch(MODELOS[tipo].arquivo); if (!r.ok) throw new Error(MODELOS[tipo].arquivo);
    return BABYLON.SceneLoader.LoadAssetContainerAsync('', new Uint8Array(await r.arrayBuffer()), cena, null, '.glb');
  })().catch(e => { delete C[tipo]; throw e; });
  return C[tipo];
}
export function criarCorcel(cena, sombras, cor = [0.45, 0.3, 0.18], { lobo = false, tintaDireta = false, altura = 0 } = {}) {
  const cfg = MODELOS[lobo ? 'lobo' : 'cavalo'], no = new BABYLON.TransformNode('corcel', cena);
  let anims = null, atual = null, vivo = true;
  const corcel = { no, assento: cfg.assento, pronto: false };
  carregar(cena, lobo ? 'lobo' : 'cavalo').then(c => {
    if (!vivo) return;
    const inst = c.instantiateModelsToScene(n => n, true, { doNotInstantiate: true });
    const raiz = new BABYLON.TransformNode('corcelModelo', cena); raiz.parent = no;
    inst.rootNodes.forEach(n => (n.parent = raiz));
    const malhas = raiz.getChildMeshes(false);
    // tom da montaria: o pelo principal recebe uma leve tinta da cor do item
    const tinta = new BABYLON.Color3(...cor.map(v => tintaDireta ? Math.min(1, v) : 0.55 + Math.min(1, v * 1.6) * 0.45));
    for (const m of malhas) {
      m.isPickable = false; m.receiveShadows = true; sombras?.addShadowCaster(m); m.alwaysSelectAsActiveMesh = true;
      const mt = m.material; if (!mt) continue;
      if (/horse|fur|wolf/i.test(mt.name) && mt.albedoColor) mt.albedoColor = tinta;
      if (mt.metallic !== undefined && !/shoe|saddle/i.test(mt.name)) mt.metallic = 0;
    }
    // escala pela altura do modelo no repouso
    for (const m of malhas) if (/^Plane/.test(m.name) && !m.skeleton) m.setEnabled(false); // plano de sombra falso do arquivo
    raiz.rotation.y = cfg.girar;
    const medir = () => {
      raiz.computeWorldMatrix(true); raiz.getDescendants(false).forEach(d => d.computeWorldMatrix?.(true));
      let mn = 1e9, mx = -1e9;
      if (cfg.porOssos) { // o esqueleto do lobo tem escala própria: mede pelos ossos (patas à cabeça)
        for (const m of malhas) for (const b of m.skeleton?.bones || []) { const t = b.getTransformNode(); if (!t) continue; const y = t.getAbsolutePosition().y; mn = Math.min(mn, y); mx = Math.max(mx, y); }
      } else for (const m of malhas) { if (!m.getTotalVertices()) continue; m.refreshBoundingInfo({ applySkeleton: true }); const b = m.getBoundingInfo().boundingBox; mn = Math.min(mn, b.minimumWorld.y); mx = Math.max(mx, b.maximumWorld.y); }
      return [mn - no.getAbsolutePosition().y, mx - no.getAbsolutePosition().y];
    };
    let [mn, mx] = medir(); const k = mx > mn ? (altura || cfg.altura) / (mx - mn) : 1;
    raiz.scaling.scaleInPlace(k); [mn] = medir(); raiz.position.y -= mn; raiz.position.z += altura ? 0 : cfg.recuo || 0;
    anims = {};
    for (const g of inst.animationGroups) { g.stop(); for (const a of ['parado', 'andar', 'correr', 'nadar']) if (cfg[a]?.test(g.name)) anims[a] = g; }
    // osso do dorso sob a sela: o cavaleiro sobe e desce com ele no galope
    const osso = malhas.find(m => m.skeleton)?.skeleton.bones.find(b => cfg.osso.test(b.name))?.getTransformNode();
    if (osso) corcel.alturaDorso = () => BABYLON.Vector3.TransformCoordinates(osso.getAbsolutePosition(), BABYLON.Matrix.Invert(no.getWorldMatrix())).y;
    corcel.pronto = true; tocar('parado', 1);
  }).catch(e => console.warn('montaria', e));
  function tocar(nome, vel) {
    const g = anims?.[nome]; if (!g) return;
    if (atual !== g) { atual?.stop(); g.start(true, vel); atual = g; } else g.speedRatio = vel;
  }
  corcel.animar = (dt, vel, nadando) => {
    if (!anims) return;
    if (nadando && anims.nadar) tocar('nadar', 1);
    else if (vel < 0.4) tocar('parado', 1);
    else if (vel < 5) tocar('andar', Math.max(0.6, vel / 3));
    else tocar('correr', Math.min(1.6, Math.max(0.8, vel / (lobo ? 9 : 10))));
  };
  corcel.destruir = () => { vivo = false; for (const g of new Set(Object.values(anims || {}))) g.dispose(); no.getChildMeshes(false).forEach(m => m.material?.dispose(false, false)); no.dispose(); }; // texturas são do container compartilhado: não descartar
  return corcel;
}
