// Habilidades ativas por classe: aprender/evoluir com pontos, custo de mana, recarga e execução
// (dano no alvo, em área, cura, buff, efeitos atordoar/lento/veneno). Números em dados/habilidades.json.
import { DADOS } from './dados.js?v=20261203095106';
import { textoFlutuante } from '../ui/textoFlutuante.js?v=20261203095106';
import { som, somHabilidade, vozDaClasse } from '../motor/audio.js?v=20261203095106';

const H = () => DADOS.habilidades;
export const def = id => H()[id];
export const daClasse = classe => Object.values(H()).filter(h => h.classe === classe);
export const rank = (ficha, id) => ficha.habilidades?.[id] || 0;
export const custoMana = (h, r) => Math.round(h.mana * (1 + H()._manaPorRank * (Math.max(1, r) - 1)));
const mult = (h, r) => h.mult + (h.multPorRank || 0) * (r - 1);
const valoresBuff = (h, r) => Object.fromEntries(Object.entries(h.buff).map(([k, v]) => [k, +(v + (h.buffPorRank || 0) * (r - 1)).toFixed(3)]));

export function podeAprender(ficha, id) {
  const h = def(id), r = rank(ficha, id);
  if (r >= H()._rankMax) return { ok: false, motivo: 'Nível máximo' };
  if (ficha.nivel < h.nivelMin) return { ok: false, motivo: `Requer nível ${h.nivelMin}` };
  if (ficha.pontosHabilidade < 1) return { ok: false, motivo: 'Sem pontos de habilidade' };
  return { ok: true };
}
export function aprender(ficha, id) {
  const r = podeAprender(ficha, id); if (!r.ok) return r;
  ficha.habilidades[id] = rank(ficha, id) + 1; ficha.pontosHabilidade--;
  return r;
}

// Verifica se pode lançar agora. precisaAlvo indica se é preciso aproximar do alvo antes.
export function checar(j, id) {
  const h = def(id), r = rank(j.ficha, id);
  if (!r) return { ok: false, motivo: 'Não aprendida' };
  if ((j.recargasHab[id] || 0) > 0) return { ok: false, motivo: 'Em recarga' };
  if (j.mana < custoMana(h, r)) return { ok: false, motivo: 'Mana insuficiente' };
  return { ok: true };
}

// Combate de ação: habilidades de dano seguem a mira. Corpo a corpo: arco à frente (área própria: círculo
// ao redor). À distância: projétil reto; com área, explode onde bater ou no fim do alcance.
export function lancar(j, id, cena, inimigos, mira) {
  const h = def(id), r = rank(j.ficha, id);
  j.mana -= custoMana(h, r);
  j.recargasHab[id] = h.recarga;
  j.ultimoCombate = performance.now();
  textoFlutuante(j.pivo, h.nome, '#9fd0ff', 16);
  const m = mult(h, r);
  if (h.tipo === 'cura') {
    const q = Math.round(j.stats.ataque * m);
    j.vida = Math.min(j.stats.vidaMax, j.vida + q); j.atualizarBarra();
    textoFlutuante(j.pivo, `+${q}`, '#7fe07f', 24); anel(cena, j.pivo.position, 1.5, [0.5, 1, 0.5]); somHabilidade(id, vozDaClasse(j.ficha.classe)) || som('cura');
    return;
  }
  if (h.tipo === 'buff') { j.adicionarBuff(id, valoresBuff(h, r), h.duracao); anel(cena, j.pivo.position, 1.5, [1, 0.85, 0.3]); somHabilidade(id, vozDaClasse(j.ficha.classe)) || som('cura'); return; }
  somHabilidade(id, vozDaClasse(j.ficha.classe)) || som('habilidade');
  if (h.proprio) {
    anel(cena, j.pivo.position, h.area, [1, 0.6, 0.3]);
    for (const e of vizinhos(inimigos, j.pivo.position, h.area)) j.golpearAlvo(e, m, h.efeito);
    return;
  }
  const dir = j.dirMira();
  if (!j.distancia) { // arco mais largo e longo que o golpe básico
    anel(cena, j.pivo.position.add(dir.scale(1.2)), 1.2, [1, 0.7, 0.3]);
    for (const e of j.noArco(dir, j.classe.alcance + 0.8, Math.PI / 2.4)) j.golpearAlvo(e, m, h.efeito);
    return;
  }
  const explodir = pos => { anel(cena, pos, h.area, [1, 0.5, 0.2]); for (const e of vizinhos(j.inimigos(), pos, h.area)) j.golpearAlvo(e, m, h.efeito); };
  const cor = h.efeito?.lento ? [0.6, 0.9, 1] : h.area ? [1, 0.45, 0.1] : null;
  j.disparar(dir, (e, pos) => h.area ? explodir(pos) : j.golpearAlvo(e, m, h.efeito), pos => h.area && explodir(pos), cor);
}

const vizinhos = (entidades, centro, raio) =>
  entidades.filter(e => !e.morto && Math.hypot(e.no.position.x - centro.x, e.no.position.z - centro.z) <= raio);

// Efeito visual: anel que se expande e some.
function anel(cena, pos, raio, cor) {
  const t = BABYLON.MeshBuilder.CreateTorus('efeitoAnel', { diameter: 2, thickness: 0.06, tessellation: 40 }, cena);
  const mat = new BABYLON.StandardMaterial('matEf', cena);
  mat.emissiveColor = new BABYLON.Color3(...cor); mat.disableLighting = true;
  t.material = mat; t.isPickable = false; t.position.set(pos.x, pos.y + 0.15, pos.z);
  let i = 0;
  const obs = cena.onBeforeRenderObservable.add(() => {
    i += cena.getEngine().getDeltaTime() / 400;
    t.scaling.setAll(Math.min(1, i) * raio); mat.alpha = 1 - Math.max(0, i - 0.6) * 2.5;
    if (i >= 1) { cena.onBeforeRenderObservable.remove(obs); t.dispose(); mat.dispose(); }
  });
}
