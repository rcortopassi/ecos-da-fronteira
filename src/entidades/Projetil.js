// Projéteis. dispararProjetil: teleguiado (legado). dispararReto: voa em linha reta, pode errar;
// acerta a primeira entidade viva da lista que cruzar o caminho.
export function dispararProjetil(cena, origem, alvoNo, magico, aoAtingir) {
  const { p, mat } = criarMalha(cena, origem, magico);
  const VEL = magico ? 18 : 30;
  const obs = cena.onBeforeRenderObservable.add(() => {
    const destino = alvoNo.position.add(new BABYLON.Vector3(0, 1.1, 0));
    const d = destino.subtract(p.position), dist = d.length();
    const passo = VEL * cena.getEngine().getDeltaTime() / 1000;
    if (dist <= passo) { cena.onBeforeRenderObservable.remove(obs); p.dispose(); mat.dispose(); aoAtingir(); return; }
    d.scaleInPlace(1 / dist); p.position.addInPlace(d.scale(passo));
  });
}

function criarMalha(cena, origem, magico, cor) {
  const p = magico
    ? BABYLON.MeshBuilder.CreateSphere('proj', { diameter: 0.4 }, cena)
    : BABYLON.MeshBuilder.CreateCylinder('proj', { height: 0.9, diameter: 0.06 }, cena);
  const mat = new BABYLON.StandardMaterial('matProj', cena);
  mat.emissiveColor = cor ? new BABYLON.Color3(...cor) : magico ? new BABYLON.Color3(0.4, 0.6, 1) : new BABYLON.Color3(0.7, 0.5, 0.25);
  mat.disableLighting = true;
  p.material = mat; p.isPickable = false; p.position.copyFrom(origem);
  return { p, mat };
}

// opts: { origem, dir (Vector3 horizontal normalizado), vel, alcance, magico, cor, alvos: () => [...entidades], raio, aoAtingir(ent, pos), aoFim(pos) }
export function dispararReto(cena, o) {
  const { p, mat } = criarMalha(cena, o.origem, o.magico, o.cor);
  if (!o.magico) p.rotation.set(Math.PI / 2, Math.atan2(o.dir.x, o.dir.z), 0);
  const vel = o.vel || (o.magico ? 20 : 30), raio = o.raio ?? 0.5;
  let percorrido = 0;
  const fim = () => { cena.onBeforeRenderObservable.remove(obs); p.dispose(); mat.dispose(); };
  const obs = cena.onBeforeRenderObservable.add(() => {
    const passo = vel * Math.min(0.05, cena.getEngine().getDeltaTime() / 1000);
    p.position.addInPlace(o.dir.scale(passo)); percorrido += passo;
    for (const e of o.alvos()) {
      if (e.morto || e.invulneravel) continue;
      const ep = e.no.position;
      if (Math.hypot(ep.x - p.position.x, ep.z - p.position.z) < (e.raio || 0.5) + raio && Math.abs(ep.y + 1 - p.position.y) < 1.6) {
        const pos = p.position.clone(); fim(); o.aoAtingir?.(e, pos); return;
      }
    }
    if (percorrido >= o.alcance) { const pos = p.position.clone(); fim(); o.aoFim?.(pos); }
  });
}
