// Saco de saque no chão: aparece onde o mob morreu, é recolhido ao chegar perto, some após 60 s.
import { alturaEm } from '../motor/terreno.js?v=20261203100021';
import { rotulo } from '../ui/textoFlutuante.js?v=20261203100021';

export function criarSaque(cena, x, z, conteudo, sacos) {
  const m = BABYLON.MeshBuilder.CreateSphere('saque', { diameter: 0.5, segments: 8 }, cena);
  m.scaling.y = 0.8;
  m.position.set(x, alturaEm(x, z) + 0.2, z);
  const mat = new BABYLON.StandardMaterial('matSaque', cena);
  mat.diffuseColor = new BABYLON.Color3(0.55, 0.4, 0.2); mat.emissiveColor = new BABYLON.Color3(0.25, 0.18, 0.05);
  m.material = mat;
  const s = { tipo: 'saque', no: m, conteudo, morto: false };
  m.metadata = { entidade: s };
  const r = rotulo(m, 'Saque', '#ffd23f', -30);
  let t = 0;
  const obs = cena.onBeforeRenderObservable.add(() => {
    t += cena.getEngine().getDeltaTime() / 1000;
    m.rotation.y += 0.02;
    if (t > 60) s.remover();
  });
  s.remover = () => { cena.onBeforeRenderObservable.remove(obs); r.dispose(); m.dispose(); mat.dispose(); s.morto = true; sacos.splice(sacos.indexOf(s), 1); };
  sacos.push(s);
  return s;
}
