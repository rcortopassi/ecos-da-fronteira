// Profissões: coleta (nós no mapa, tecla E) e criação por receitas na alquimia (Brena) e na forja (Tórin).
// Nível de profissão sobe com o uso e dá chance de colheita dobrada.
import { DADOS } from './dados.js?v=20261203100021';
import { adicionar, item } from './itens.js?v=20261203100021';

export const contar = (f, id) => f.inventario.reduce((t, s) => t + (s?.id === id ? s.qtd : 0), 0);
function consumir(f, id, q) {
  for (let i = 0; i < f.inventario.length && q; i++) { const s = f.inventario[i]; if (s?.id === id) { const n = Math.min(q, s.qtd); s.qtd -= n; q -= n; if (!s.qtd) f.inventario[i] = null; } }
}
export const nivelProf = (f, p) => 1 + Math.floor(Math.sqrt((f.profissoes?.[p] || 0) / 3));
function praticar(f, p) { f.profissoes ??= {}; f.profissoes[p] = (f.profissoes[p] || 0) + 1; }

export function coletar(f, idItem) {
  const dobro = Math.random() < Math.min(0.5, (nivelProf(f, 'coleta') - 1) * 0.08);
  const q = dobro ? 2 : 1;
  if (adicionar(f, idItem, q) === q) return { ok: false, motivo: 'Mochila cheia' };
  praticar(f, 'coleta');
  return { ok: true, texto: `+${q} ${item(idItem).nome}` };
}

export const receitas = estacao => DADOS.receitas.filter(r => r.estacao === estacao);
export const podeCriar = (f, r) => f.moedas >= r.moedas && r.ingredientes.every(([id, q]) => contar(f, id) >= q);
export function criar(f, idReceita) {
  const r = DADOS.receitas.find(x => x.id === idReceita);
  if (!podeCriar(f, r)) return { ok: false, motivo: 'Faltam ingredientes ou moedas' };
  if (f.inventario.every(Boolean) && !f.inventario.some(s => s.id === r.item && s.qtd < (item(r.item).empilha || 1))) return { ok: false, motivo: 'Mochila cheia' };
  r.ingredientes.forEach(([id, q]) => consumir(f, id, q)); f.moedas -= r.moedas;
  const extra = Math.random() < Math.min(0.3, (nivelProf(f, 'criacao') - 1) * 0.05) ? 1 : 0;
  adicionar(f, r.item, r.qtd + extra); praticar(f, 'criacao');
  return { ok: true, texto: `Criado: ${r.qtd + extra}x ${item(r.item).nome}` };
}
