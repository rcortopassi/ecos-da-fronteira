// Refino (+1 a +10) com chance de falha e perda de níveis; gemas em encaixes do equipamento.
// Regras e números em dados/refino.json.
import { DADOS } from './dados.js?v=20261203100021';
import { item, indiceDe, adicionar } from './itens.js?v=20261203100021';

const R = () => DADOS.refino;
const consumir = (ficha, id) => {
  const i = indiceDe(ficha, id); if (i < 0) return false;
  if (--ficha.inventario[i].qtd <= 0) ficha.inventario[i] = null;
  return true;
};
const contar = (ficha, id) => ficha.inventario.reduce((t, s) => t + (s?.id === id ? s.qtd : 0), 0);

export const refinavel = inst => !!inst && !!item(inst.id).slot;
export const encaixes = def => def.encaixes ?? R().encaixesPadrao[def.tipo] ?? 0;

// Informações para a tela: chance, custo, perda em falha, pedras e proteções disponíveis.
export function infoRefino(ficha, inst) {
  const n = inst.refino || 0, r = R();
  if (n >= r.maximo) return { maximo: true };
  return { alvo: n + 1, chance: r.chances[n], custo: r.custo[n], perda: r.perdaFalha[n],
    pedras: contar(ficha, r.pedra), protecoes: contar(ficha, r.protecao) };
}

export function tentarRefino(ficha, inst, usarProtecao = false) {
  if (!refinavel(inst)) return { ok: false, motivo: 'Item não pode ser refinado' };
  const i = infoRefino(ficha, inst), r = R();
  if (i.maximo) return { ok: false, motivo: 'Refino máximo' };
  if (!i.pedras) return { ok: false, motivo: `Falta ${item(r.pedra).nome}` };
  if (ficha.moedas < i.custo) return { ok: false, motivo: `Faltam moedas (${i.custo})` };
  const protegido = usarProtecao && i.perda > 0 && i.protecoes > 0;
  consumir(ficha, r.pedra); ficha.moedas -= i.custo;
  if (protegido) consumir(ficha, r.protecao);
  if (Math.random() < i.chance) { inst.refino = i.alvo; return { ok: true, sucesso: true, nivel: inst.refino }; }
  const perdeu = protegido ? 0 : Math.min(inst.refino || 0, i.perda);
  inst.refino = (inst.refino || 0) - perdeu;
  return { ok: true, sucesso: false, perdeu, protegido, nivel: inst.refino };
}

export function inserirGema(ficha, inst, idxGema) {
  const g = ficha.inventario[idxGema];
  if (!refinavel(inst)) return { ok: false, motivo: 'Escolha um equipamento' };
  if (!g || item(g.id).tipo !== 'gema') return { ok: false, motivo: 'Não é uma gema' };
  inst.gemas ??= [];
  if (inst.gemas.length >= encaixes(item(inst.id))) return { ok: false, motivo: 'Sem encaixe livre' };
  inst.gemas.push(g.id);
  if (--g.qtd <= 0) ficha.inventario[idxGema] = null;
  return { ok: true };
}

// Remove todas as gemas de volta para a mochila, mediante custo em moedas.
export function removerGemas(ficha, inst) {
  if (!inst?.gemas?.length) return { ok: false, motivo: 'Sem gemas' };
  const custo = R().custoRemoverGemas;
  if (ficha.moedas < custo) return { ok: false, motivo: `Faltam moedas (${custo})` };
  const livres = ficha.inventario.filter(s => !s).length;
  if (livres < inst.gemas.length) return { ok: false, motivo: 'Mochila cheia' };
  ficha.moedas -= custo;
  for (const g of inst.gemas) adicionar(ficha, g);
  inst.gemas = [];
  return { ok: true };
}
