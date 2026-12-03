// Boneco de treino: recebe golpes, morre, renasce. Será base dos mobs na etapa 4.
import { alturaEm } from '../motor/terreno.js?v=20261203101428';
import { barraVida } from '../ui/textoFlutuante.js?v=20261203101428';

const STATS = { vidaMax: 300, ataque: 0, tipoDano: 'fisico', acerto: 12, esquiva: 0.05, critico: 0, multCritico: 1.5, defesa: 12, resistMagica: 8 };

export function criarAlvo(cena, sombras, x, z, mat) {
  const no = new BABYLON.TransformNode('alvo', cena);
  no.position.set(x, alturaEm(x, z), z);
  const corpo = BABYLON.MeshBuilder.CreateCylinder('alvoCorpo', { height: 1.4, diameterTop: 0.5, diameterBottom: 0.7 }, cena);
  corpo.position.y = 0.7;
  const cab = BABYLON.MeshBuilder.CreateSphere('alvoCab', { diameter: 0.5 }, cena);
  cab.position.y = 1.65;
  const poste = BABYLON.MeshBuilder.CreateCylinder('alvoPoste', { height: 2.2, diameter: 0.12 }, cena);
  poste.position.y = 1.1;
  const a = { nome: 'Boneco de treino', no, stats: STATS, vida: STATS.vidaMax, morto: false, raio: 0.5 };
  for (const m of [corpo, cab, poste]) {
    m.parent = no; m.material = mat; m.metadata = { entidade: a };
    sombras.addShadowCaster(m); m.receiveShadows = true;
  }
  const barra = barraVida(corpo);
  a.atualizarBarra = () => barra.set(a.vida / STATS.vidaMax);
  a.aoMorrer = () => {
    barra.visivel(false);
    let t = 0;
    const obs = cena.onBeforeRenderObservable.add(() => {
      t += cena.getEngine().getDeltaTime() / 1000;
      no.rotation.x = Math.min(Math.PI / 2, t * 4); // tomba
      if (t > 5) { // renasce
        cena.onBeforeRenderObservable.remove(obs);
        no.rotation.x = 0; a.vida = STATS.vidaMax; a.morto = false; barra.visivel(true); a.atualizarBarra();
      }
    });
  };
  return a;
}
