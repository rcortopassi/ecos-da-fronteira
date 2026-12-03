// Construções estilizadas (KayKit Medieval Hexagon, CC0, Kay Lousberg), usadas no mundo e na tela inicial.
const caches = new WeakMap();
// O modelo ocupa a área w x d e vira de frente para o centro (0, 0).
export function casaModelo(cena, sombras, c, y) {
    const url = `modelos/casas/${c.modelo}.glb`;
    if (!caches.has(cena)) caches.set(cena, {}); const C = caches.get(cena);
    C[url] ||= fetch(url).then(r => r.arrayBuffer()).then(b => BABYLON.SceneLoader.LoadAssetContainerAsync('', new Uint8Array(b), cena, null, '.glb'));
    C[url].then(cont => {
      if (cena.isDisposed) return;
      const inst = cont.instantiateModelsToScene(n => n, false, { doNotInstantiate: true });
      const raiz = new BABYLON.TransformNode('casa', cena); inst.rootNodes.forEach(n => (n.parent = raiz));
      const malhas = raiz.getChildMeshes(false);
      raiz.computeWorldMatrix(true); malhas.forEach(m => m.computeWorldMatrix(true));
      let mn = new BABYLON.Vector3(1e9, 1e9, 1e9), mx = mn.scale(-1);
      for (const m of malhas) { const b = m.getBoundingInfo().boundingBox; mn = BABYLON.Vector3.Minimize(mn, b.minimumWorld); mx = BABYLON.Vector3.Maximize(mx, b.maximumWorld); }
      const k = Math.max(c.w, c.d) * 1.2 / Math.max(mx.x - mn.x, mx.z - mn.z, 0.01);
      raiz.scaling.setAll(k); raiz.position.set(c.x - (mn.x + mx.x) / 2 * k, y - mn.y * k - 0.05, c.z - (mn.z + mx.z) / 2 * k);
      const piv = new BABYLON.TransformNode('casaPiv', cena); piv.position.set(c.x, 0, c.z); raiz.setParent(piv);
      piv.rotation.y = c.rot ?? Math.atan2(-c.x, -c.z) ;
      for (const m of malhas) { m.name = 'casa'; m.isPickable = true; m.receiveShadows = true; sombras.addShadowCaster(m); if (m.material?.metallic !== undefined) { m.material.metallic = 0; m.material.roughness = 0.85; } m.freezeWorldMatrix(); }
    }).catch(e => console.warn('casa', c.modelo, e));
}
