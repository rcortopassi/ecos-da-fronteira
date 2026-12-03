// Inventário, equipamento, consumíveis e sorteio de drops. Só regras; a tela fica em ui/paineis.js.
// ficha.inventario: array de instâncias { id, qtd, refino, gemas } (null = vazio); ficha.equip: { slot: instância }.
import { DADOS } from './dados.js?v=20261203100021';

export const CAPACIDADE = 24;
export const item = id => DADOS.itens[id];

export function prepararInventario(ficha) {
  if (ficha.inventario) return;
  ficha.inventario = Array(CAPACIDADE).fill(null);
  ficha.equip = {}; ficha.moedas = 0;
  const ini = DADOS.itens._iniciais;
  for (const id of ini[ficha.classe] || []) {
    const def = item(id);
    if (podeEquipar(ficha, def).ok && !ficha.equip[def.slot]) ficha.equip[def.slot] = { id, qtd: 1, refino: 0, gemas: [] };
    else adicionar(ficha, id);
  }
  for (const [id, q] of ini.todos) adicionar(ficha, id, q);
}

// Empilha quando possível; devolve a quantidade que NÃO coube.
export function adicionar(ficha, id, qtd = 1) {
  const def = item(id), max = def.empilha || 1;
  for (const s of ficha.inventario) {
    if (!qtd) break;
    if (s && s.id === id && s.qtd < max) { const n = Math.min(qtd, max - s.qtd); s.qtd += n; qtd -= n; }
  }
  for (let i = 0; i < CAPACIDADE && qtd; i++) {
    if (!ficha.inventario[i]) { const n = Math.min(qtd, max); ficha.inventario[i] = { id, qtd: n, refino: 0, gemas: [] }; qtd -= n; }
  }
  return qtd;
}

export function podeEquipar(ficha, def) {
  if (!def?.slot) return { ok: false, motivo: 'Não é equipável' };
  if ((def.nivelMin || 1) > ficha.nivel) return { ok: false, motivo: `Requer nível ${def.nivelMin}` };
  if (def.tipoArma && !DADOS.classes[ficha.classe].armas.includes(def.tipoArma))
    return { ok: false, motivo: `${DADOS.classes[ficha.classe].nome} não usa ${def.tipoArma}` };
  if (def.classes && !def.classes.includes(ficha.classe)) return { ok: false, motivo: 'Classe não permitida' };
  return { ok: true };
}

export function equipar(ficha, idx) {
  const s = ficha.inventario[idx]; if (!s) return { ok: false };
  const def = item(s.id), r = podeEquipar(ficha, def);
  if (!r.ok) return r;
  const antigo = ficha.equip[def.slot];
  ficha.equip[def.slot] = s;
  ficha.inventario[idx] = antigo || null;
  return { ok: true };
}

export function desequipar(ficha, slot) {
  const e = ficha.equip[slot]; if (!e) return false;
  const i = ficha.inventario.indexOf(null);
  if (i < 0) return false; // inventário cheio
  ficha.inventario[i] = e;
  delete ficha.equip[slot];
  return true;
}

// Usa consumível no jogador; devolve texto do efeito ou null.
export function usar(ficha, idx, j) {
  const s = ficha.inventario[idx]; if (!s) return null;
  const def = item(s.id); if (def.tipo !== 'consumivel') return null;
  const ef = def.efeito, partes = [];
  if (ef.vida) { if (j.vida >= j.stats.vidaMax) return null; j.vida = Math.min(j.stats.vidaMax, j.vida + ef.vida); partes.push(`+${ef.vida} vida`); }
  if (ef.mana) { j.mana = Math.min(j.stats.manaMax, j.mana + ef.mana); partes.push(`+${ef.mana} mana`); }
  if (--s.qtd <= 0) ficha.inventario[idx] = null;
  return partes.join(' ');
}

export const indiceDe = (ficha, id) => ficha.inventario.findIndex(s => s?.id === id);

// Bônus de uma instância: base do item, ampliado pelo refino (ataque/defesa/res. mágica) + gemas.
const REFINAVEIS = ['ataque', 'defesa', 'resistMagica'];
export function bonusInstancia(inst) {
  const R = DADOS.refino, b = {}, n = inst.refino || 0;
  for (const [k, v] of Object.entries(item(inst.id).bonus || {}))
    b[k] = REFINAVEIS.includes(k) && n ? v + Math.round(v * R.multPorNivel * n) + R.planoPorNivel * n : v;
  for (const g of inst.gemas || [])
    for (const [k, v] of Object.entries(item(g).bonus || {})) b[k] = (b[k] || 0) + v;
  return b;
}

export const nomeInstancia = inst => (inst.refino ? `+${inst.refino} ` : '') + item(inst.id).nome;

// Peças de conjunto equipadas: { conjunto: quantidade }
export function pecasConjunto(ficha) {
  const c = {};
  for (const e of Object.values(ficha.equip || {})) { const k = item(e.id).conjunto; if (k) c[k] = (c[k] || 0) + 1; }
  return c;
}
export function bonusEquip(ficha) {
  const b = {}, soma = o => { for (const [k, v] of Object.entries(o)) b[k] = (b[k] || 0) + v; };
  for (const e of Object.values(ficha.equip || {})) soma(bonusInstancia(e));
  for (const [k, n] of Object.entries(pecasConjunto(ficha)))
    for (const [min, bon] of Object.entries(DADOS.itens._conjuntos[k]?.bonus || {})) if (n >= +min) soma(bon);
  return b;
}

export function rolarDrop(mobId) {
  const t = DADOS.drops[mobId]; if (!t) return { moedas: 0, itens: [] };
  const [a, b] = t.moedas;
  return { moedas: a + Math.floor(Math.random() * (b - a + 1)), itens: t.itens.filter(([, c]) => Math.random() < c).map(([id]) => id) };
}

// Loja: compra pelo preço; venda por 40% do preço (refino aumenta o valor).
export const precoVenda = inst => Math.max(1, Math.floor(item(inst.id).preco * 0.4 * (1 + (inst.refino || 0) * 0.5)));
export function comprar(ficha, id, qtd = 1) {
  const custo = item(id).preco * qtd;
  if (ficha.moedas < custo) return { ok: false, motivo: 'Moedas insuficientes' };
  const sobra = adicionar(ficha, id, qtd);
  if (sobra === qtd) return { ok: false, motivo: 'Mochila cheia' };
  ficha.moedas -= item(id).preco * (qtd - sobra);
  return { ok: true };
}
export function vender(ficha, idx) {
  const s = ficha.inventario[idx]; if (!s) return { ok: false };
  const valor = precoVenda(s) * s.qtd;
  ficha.moedas += valor; ficha.inventario[idx] = null;
  return { ok: true, valor };
}
