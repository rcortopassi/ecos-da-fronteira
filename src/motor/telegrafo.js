// Aviso visual no chão antes de um golpe (cone, círculo ou linha) que enche até o impacto.
import { alturaEm } from './terreno.js?v=20261202113457';

export function telegrafo(cena, { tipo = 'cone', pos, angulo = 0, alcance = 2, largura = 1, duracao = 0.7, cor = [1, 0.15, 0.1] }) {
  let m;
  if (tipo === 'circulo') m = BABYLON.MeshBuilder.CreateDisc('tele', { radius: alcance, tessellation: 40 }, cena);
  else if (tipo === 'linha') { m = BABYLON.MeshBuilder.CreatePlane('tele', { width: largura, height: alcance }, cena); m.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, alcance / 2, 0)); }
  else { m = BABYLON.MeshBuilder.CreateDisc('tele', { radius: alcance, tessellation: 32, arc: 1 / 3 }, cena); m.bakeTransformIntoVertices(BABYLON.Matrix.RotationZ(Math.PI / 2 - Math.PI / 3)); }
  m.rotation.x = Math.PI / 2; m.rotation.y = angulo; // plano deitado; +Y local vira +Z (frente)
  m.position.set(pos.x, alturaEm(pos.x, pos.z) + 0.08, pos.z);
  const mat = new BABYLON.StandardMaterial('matTele', cena);
  mat.emissiveColor = new BABYLON.Color3(...cor); mat.disableLighting = true; mat.alpha = 0.15; mat.backFaceCulling = false;
  m.material = mat; m.isPickable = false;
  let t = 0;
  const obs = cena.onBeforeRenderObservable.add(() => {
    t += cena.getEngine().getDeltaTime() / 1000;
    mat.alpha = 0.15 + 0.45 * Math.min(1, t / duracao);
    if (t >= duracao + 0.08) remover();
  });
  const remover = () => { cena.onBeforeRenderObservable.remove(obs); m.dispose(); mat.dispose(); };
  return { remover };
}
